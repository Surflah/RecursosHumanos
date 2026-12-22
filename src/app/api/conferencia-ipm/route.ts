import { NextRequest, NextResponse } from "next/server";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { getApiSession } from "@/lib/api-auth";
import {
  AjusteIpmPayload,
  compararIpmComSistema,
  detectarCompetenciaPredominante,
  parseIpmRecibosText,
  ReciboIpmExtraido,
} from "@/core/ipm-pdf-reconciler";
import {
  calcularFolhaDaCompetencia,
  ensureCompetenciaExists,
  getEmployeeById,
  getLancamentosCompetencia,
  getPayrollContextTables,
  listEmployees,
  listEmprestimos,
  logAudit,
  saveLancamentoMensal,
  saveSettingJson,
  upsertEmployee,
  upsertEmprestimo,
} from "@/services/db";
import { ConfiguracaoGeralFolha, Employee, LancamentoMensalServidor } from "@/core/types";

const execFileAsync = promisify(execFile);

const MAX_PDF_BYTES = 20 * 1024 * 1024;
const CAMPOS_CADASTRO_PERMITIDOS = new Set<keyof Employee>([
  "anuenioPct",
  "capacitacaoPct",
  "formacaoTecnicoPct",
  "formacaoEnsinoMedioPct",
  "formacaoGraduacaoPct",
  "formacaoPosPct",
  "formacaoMestradoPct",
  "formacaoDoutoradoPct",
  "funcaoGratificadaCodigo",
  "auxilioSaudeValorPlanoMensal",
  "recebeAuxilioAlimentacao",
  "mensalidadeAssociacao",
  "planoOdontoValor",
  "planoSaudeAspmiTitularValor",
  "planoSaudeDep1Valor",
  "planoSaudeDep2Valor",
]);

function validarCompetencia(comp: string): boolean {
  return /^\d{4}-(0[1-9]|1[0-2])$/.test(comp);
}

function montarRelatorio(
  competencia: string,
  recibos: ReciboIpmExtraido[],
  totalPaginasPdf?: number
) {
  const folha = calcularFolhaDaCompetencia(competencia);
  const relatorio = compararIpmComSistema({
    recibos,
    competencia,
    employees: listEmployees(true),
    holeritesSistema: folha.holerites,
    lancamentosMap: folha.lancamentosMap,
    emprestimos: listEmprestimos(),
    tables: getPayrollContextTables(),
    totalPaginasPdf,
  });
  return { folha, relatorio };
}

export async function POST(req: NextRequest) {
  const session = await getApiSession();
  if (!session) {
    return NextResponse.json({ error: "Não autenticado." }, { status: 401 });
  }

  const contentType = req.headers.get("content-type") || "";

  // MODO 1: Upload do PDF (multipart/form-data) — Somente leitura, não altera o banco
  if (contentType.includes("multipart/form-data")) {
    let tmpDir: string | null = null;
    try {
      const formData = await req.formData();
      const file = formData.get("file");
      const competenciaParam = String(formData.get("competencia") || "").trim();

      if (!(file instanceof File)) {
        return NextResponse.json(
          { error: "Envie um arquivo PDF no campo 'file'." },
          { status: 400 }
        );
      }

      if (file.size === 0 || file.size > MAX_PDF_BYTES) {
        return NextResponse.json(
          { error: "O PDF deve ter entre 1 byte e 20 MB." },
          { status: 400 }
        );
      }

      const arrayBuf = await file.arrayBuffer();
      const buffer = Buffer.from(arrayBuf);
      if (buffer.subarray(0, 5).toString("ascii") !== "%PDF-") {
        return NextResponse.json(
          { error: "O arquivo enviado não parece ser um PDF válido." },
          { status: 400 }
        );
      }

      tmpDir = await mkdtemp(path.join(os.tmpdir(), "rh-ipm-pdf-"));
      const tmpPdfPath = path.join(tmpDir, `${randomUUID()}.pdf`);
      await writeFile(tmpPdfPath, buffer);

      const { stdout } = await execFileAsync("pdftotext", ["-layout", tmpPdfPath, "-"], {
        maxBuffer: 25 * 1024 * 1024,
        encoding: "utf8",
      });

      const totalPaginasPdf = stdout
        .split("\f")
        .filter((page) => page.trim().length > 0).length;

      const recibos = parseIpmRecibosText(stdout);
      if (recibos.length === 0) {
        return NextResponse.json(
          {
            error:
              "Não foi possível encontrar recibos de pagamento no formato IPM dentro deste PDF. Verifique se o arquivo é o relatório 'Recibos de Pagamento' da IPM.",
          },
          { status: 400 }
        );
      }

      const compDetectada = detectarCompetenciaPredominante(recibos);
      const competencia = validarCompetencia(compDetectada)
        ? compDetectada
        : validarCompetencia(competenciaParam)
        ? competenciaParam
        : "2026-12";

      const { relatorio } = montarRelatorio(competencia, recibos, totalPaginasPdf);

      return NextResponse.json({
        ok: true,
        nomeArquivo: file.name,
        competencia,
        recibos,
        relatorio,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Erro ao processar o PDF da IPM.";
      return NextResponse.json({ error: `Falha ao ler o PDF: ${msg}` }, { status: 500 });
    } finally {
      if (tmpDir) {
        await rm(tmpDir, { recursive: true, force: true }).catch(() => {});
      }
    }
  }

  // MODO 2: JSON (recomparar ou aplicar_ajustes)
  try {
    const body = (await req.json()) as {
      acao?: string;
      competencia?: string;
      recibos?: ReciboIpmExtraido[];
      ajustes?: AjusteIpmPayload[];
    };

    const acao = String(body.acao || "");
    const competencia = String(body.competencia || "").trim();

    if (!validarCompetencia(competencia)) {
      return NextResponse.json(
        { error: "Competência inválida. Use o formato AAAA-MM." },
        { status: 400 }
      );
    }

    if (acao === "recomparar") {
      const recibos = Array.isArray(body.recibos) ? body.recibos : [];
      const { relatorio } = montarRelatorio(competencia, recibos);
      return NextResponse.json({ ok: true, competencia, relatorio });
    }

    if (acao === "aplicar_ajustes") {
      const meta = ensureCompetenciaExists(competencia);
      if (meta.status === "FECHADA") {
        return NextResponse.json(
          {
            error:
              "Esta competência está FECHADA. Reabra a folha na tela Folha Mensal antes de aplicar ajustes.",
          },
          { status: 400 }
        );
      }

      const ajustes = Array.isArray(body.ajustes) ? body.ajustes : [];
      if (ajustes.length === 0) {
        return NextResponse.json(
          { error: "Nenhum ajuste selecionado para aplicar." },
          { status: 400 }
        );
      }

      const usuario = session.username;
      const detalhesLog: string[] = [];

      // 1. Configurações Globais (UPM Comissão)
      for (const aj of ajustes) {
        if (aj.tipo === "ATUALIZAR_UPM_COMISSAO") {
          const tables = getPayrollContextTables();
          const novaConfig: ConfiguracaoGeralFolha = {
            ...tables.config,
            comissaoValorUpm: aj.novoValorUpm,
          };
          saveSettingJson("config_geral", novaConfig, usuario);
          detalhesLog.push(`UPM->${aj.novoValorUpm}`);
        }
      }

      // 2. Novos Servidores
      for (const aj of ajustes) {
        if (aj.tipo === "NOVO_SERVIDOR") {
          const novoEmp = upsertEmployee(
            { ...aj.employeeSugerido, id: "" },
            usuario
          );
          if (aj.lancamentoSugerido) {
            saveLancamentoMensal(competencia, novoEmp.id, aj.lancamentoSugerido, usuario);
          }
          detalhesLog.push(`NOVO:${novoEmp.matricula}`);
        }
      }

      // 3. Desligamentos na competência
      for (const aj of ajustes) {
        if (aj.tipo === "DESLIGAR_SERVIDOR_COMPETENCIA") {
          const emp = getEmployeeById(aj.employeeId);
          if (!emp) continue;
          upsertEmployee({ ...emp, dataDesligamento: aj.dataDesligamento }, usuario);
          detalhesLog.push(`DESL:${emp.matricula}(${aj.dataDesligamento})`);
        }
      }

      // 4. Alterações de Cadastro (agrupadas por employeeId)
      const cadPorEmp = new Map<string, Array<{ campo: string; valor: number | boolean | string | null }>>();
      for (const aj of ajustes) {
        if (aj.tipo === "ATUALIZAR_CAMPO_CADASTRO") {
          const arr = cadPorEmp.get(aj.employeeId) || [];
          arr.push({ campo: aj.campo, valor: aj.valor });
          cadPorEmp.set(aj.employeeId, arr);
        }
      }
      for (const [employeeId, changes] of cadPorEmp.entries()) {
        const emp = getEmployeeById(employeeId);
        if (!emp) continue;
        const atualizado = { ...emp } as Employee & Record<string, unknown>;
        for (const ch of changes) {
          if (!CAMPOS_CADASTRO_PERMITIDOS.has(ch.campo as keyof Employee)) continue;
          atualizado[ch.campo] = ch.valor;
          if (ch.campo === "auxilioSaudeValorPlanoMensal") {
            atualizado.auxilioSaudeModo =
              Number(ch.valor || 0) > 0 ? "VALOR_FIXO" : "NENHUM";
          }
        }
        upsertEmployee(atualizado, usuario);
        detalhesLog.push(`CAD:${emp.matricula}(${changes.map((c) => c.campo).join(",")})`);
      }

      // 5. Empréstimos Consignados
      const allLoans = listEmprestimos();
      for (const aj of ajustes) {
        if (aj.tipo === "ATUALIZAR_EMPRESTIMO") {
          const existente =
            (aj.emprestimoId && allLoans.find((l) => l.id === aj.emprestimoId)) ||
            allLoans.find(
              (l) => l.employeeId === aj.employeeId && l.codigoRubrica === aj.codigoRubrica
            );
          upsertEmprestimo(
            {
              id: existente?.id || "",
              employeeId: aj.employeeId,
              codigoRubrica: aj.codigoRubrica,
              descricaoBanco: aj.descricaoBanco,
              valorParcela: aj.valorParcela,
              parcelaAtual: aj.parcelaAtual,
              totalParcelas: aj.totalParcelas,
              competenciaReferencia: competencia,
              exibirReferenciaNoRecibo: existente?.exibirReferenciaNoRecibo ?? false,
              ativo: aj.ativo,
            },
            usuario
          );
          detalhesLog.push(`EMP:${aj.employeeId}:${aj.codigoRubrica}`);
        }
      }

      // 6. Lançamentos Mensais (agrupados por employeeId para mescla atômica)
      const lancAtualMap = getLancamentosCompetencia(competencia);
      const lancModificados = new Map<string, Partial<LancamentoMensalServidor>>();

      const getLancDraft = (employeeId: string): Partial<LancamentoMensalServidor> => {
        let draft = lancModificados.get(employeeId);
        if (!draft) {
          const orig = lancAtualMap[employeeId] || {};
          draft = {
            ...orig,
            linhasManuais: orig.linhasManuais ? [...orig.linhasManuais] : [],
            codigosExcluidosMes: orig.codigosExcluidosMes
              ? [...orig.codigosExcluidosMes]
              : [],
          };
          lancModificados.set(employeeId, draft);
        }
        return draft;
      };

      for (const aj of ajustes) {
        switch (aj.tipo) {
          case "ATUALIZAR_HORAS": {
            const d = getLancDraft(aj.employeeId);
            d.horasTrabalhadas = aj.horasTrabalhadas;
            break;
          }
          case "ATUALIZAR_AUXILIO_DOENCA": {
            const d = getLancDraft(aj.employeeId);
            d.horasAuxilioDoencaArt118 = aj.horasAuxilioDoencaArt118;
            break;
          }
          case "ATUALIZAR_COMISSAO_ATAS": {
            const d = getLancDraft(aj.employeeId);
            d.atasComissaoArt88 = aj.atasComissaoArt88;
            break;
          }
          case "ATUALIZAR_DIARIAS": {
            const d = getLancDraft(aj.employeeId);
            d.diariasValor = aj.diariasValor;
            break;
          }
          case "ATUALIZAR_COPARTICIPACAO": {
            const d = getLancDraft(aj.employeeId);
            d.despesasCoparticipacaoSaude = aj.despesasCoparticipacaoSaude;
            break;
          }
          case "ADICIONAR_LINHA_MANUAL": {
            const d = getLancDraft(aj.employeeId);
            const list = (d.linhasManuais || []).filter(
              (l) => !(l.codigo === aj.linha.codigo && l.tipo === aj.linha.tipo)
            );
            list.push({ ...aj.linha, origem: "MANUAL" });
            d.linhasManuais = list;
            if (aj.excluirCodigoAutomatico) {
              const excl = new Set(d.codigosExcluidosMes || []);
              excl.add(aj.linha.codigo);
              d.codigosExcluidosMes = Array.from(excl);
            }
            break;
          }
          case "EXCLUIR_RUBRICA_MES": {
            const d = getLancDraft(aj.employeeId);
            const excl = new Set(d.codigosExcluidosMes || []);
            excl.add(aj.codigoRubrica);
            d.codigosExcluidosMes = Array.from(excl);
            // Remove também eventual linha manual com mesmo código para não reaparecer
            d.linhasManuais = (d.linhasManuais || []).filter(
              (l) => l.codigo !== aj.codigoRubrica
            );
            break;
          }
          case "OVERRIDE_INSS": {
            const d = getLancDraft(aj.employeeId);
            d.inssOverrideManual = aj.valor;
            break;
          }
          case "OVERRIDE_IRRF": {
            const d = getLancDraft(aj.employeeId);
            d.irrfOverrideManual = aj.valor;
            break;
          }
          default:
            break;
        }
      }

      for (const [employeeId, draft] of lancModificados.entries()) {
        saveLancamentoMensal(competencia, employeeId, draft, usuario);
        detalhesLog.push(`LANC:${employeeId}`);
      }

      logAudit(
        "CONFERENCIA_IPM_PDF",
        competencia,
        `Aplicados ${ajustes.length} ajuste(s) confirmado(s) via PDF IPM: ${detalhesLog.slice(0, 15).join("; ")}${
          detalhesLog.length > 15 ? "..." : ""
        }`,
        usuario
      );

      const recibos = Array.isArray(body.recibos) ? body.recibos : [];
      const { folha, relatorio } = montarRelatorio(competencia, recibos);

      return NextResponse.json({
        ok: true,
        aplicados: ajustes.length,
        competencia,
        folha,
        relatorio,
      });
    }

    return NextResponse.json({ error: "Ação desconhecida." }, { status: 400 });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Erro ao processar requisição.";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
