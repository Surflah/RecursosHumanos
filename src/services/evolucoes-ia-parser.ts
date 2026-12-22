import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { CategoriaEvolucaoVerba, Employee } from "@/core/types";

const execFileAsync = promisify(execFile);

const MODELOS_GEMINI = [
  "gemini-flash-lite-latest",
  "gemini-flash-latest",
] as const;

const CATEGORIAS_VALIDAS = new Set<CategoriaEvolucaoVerba>([
  "NOMEACAO_POSSE",
  "ANUENIO",
  "PROGRESSAO",
  "CAPACITACAO",
  "FORMACAO_ENSINO_MEDIO",
  "FORMACAO_TECNICO",
  "FORMACAO_GRADUACAO",
  "FORMACAO_POS",
  "FORMACAO_MESTRADO",
  "FORMACAO_DOUTORADO",
  "FUNCAO_GRATIFICADA",
  "COMISSAO_ART88",
  "AUXILIO_SAUDE",
  "ABONO_PERMANENCIA",
]);

export interface ItemEvolucaoExtraidoIA {
  categoria: CategoriaEvolucaoVerba;
  competenciaVigencia: string; // "YYYY-MM"
  dataAto: string; // "YYYY-MM-DD"
  referenciaAnterior: number;
  referenciaNova: number;
  codigoAuxiliar: string | null;
  processoOuCurso: string;
  status: "VIGENTE" | "HISTORICO" | "AGENDADO" | "SUSPENSO";
  resumoIa: string;
}

export interface ResultadoAnalisePortariaEvolucaoIA {
  origem: "GEMINI_IA" | "REGEX_FALLBACK";
  modeloUsado: string | null;
  itens: ItemEvolucaoExtraidoIA[];
}

export interface ParamsAnalisePortariaEvolucaoIA {
  numeroPortaria: string;
  dataAto: string;
  ementa: string;
  observacaoSapl?: string | null;
  urlPdf?: string | null;
  employee: Employee;
}

function isCompetencia(val: unknown): val is string {
  return typeof val === "string" && /^\d{4}-(0[1-9]|1[0-2])$/.test(val);
}

function isIsoDate(val: unknown): val is string {
  return typeof val === "string" && /^\d{4}-\d{2}-\d{2}$/.test(val);
}

function normalizarTexto(s: string): string {
  return (s || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function baixarPdfParaAnalise(urlPdf: string): Promise<{
  buffer: Buffer;
  textoExtraido: string;
} | null> {
  const urls = [urlPdf.replace("http://", "https://")];
  if (urlPdf.startsWith("http://")) urls.push(urlPdf);

  let buffer: Buffer | null = null;
  for (const u of urls) {
    try {
      const resp = await fetch(u, { signal: AbortSignal.timeout(15_000) });
      if (resp.ok) {
        const ab = await resp.arrayBuffer();
        const buf = Buffer.from(ab);
        if (buf.length > 0 && buf.subarray(0, 5).toString("ascii") === "%PDF-") {
          buffer = buf;
          break;
        }
      }
    } catch {
      // tenta próximo
    }
  }

  if (!buffer) return null;

  let tmpDir: string | null = null;
  let textoExtraido = "";
  try {
    tmpDir = await mkdtemp(path.join(os.tmpdir(), "rh-evolucao-ia-"));
    const tmpPath = path.join(tmpDir, `${randomUUID()}.pdf`);
    await writeFile(tmpPath, buffer);
    const { stdout } = await execFileAsync("pdftotext", ["-layout", tmpPath, "-"], {
      maxBuffer: 10 * 1024 * 1024,
      encoding: "utf8",
    });
    textoExtraido = stdout.trim();
  } catch {
    textoExtraido = "";
  } finally {
    if (tmpDir) {
      await rm(tmpDir, { recursive: true, force: true }).catch(() => {});
    }
  }

  return { buffer, textoExtraido };
}

function analisarComRegexFallback(
  params: ParamsAnalisePortariaEvolucaoIA,
  textoCompleto: string
): ResultadoAnalisePortariaEvolucaoIA {
  const emNorm = normalizarTexto(textoCompleto);
  const compDefault = (params.dataAto || new Date().toISOString().slice(0, 10)).slice(0, 7);
  const dataAto = isIsoDate(params.dataAto)
    ? params.dataAto
    : new Date().toISOString().slice(0, 10);

  const isRevogacao =
    emNorm.includes("revoga") ||
    emNorm.includes("torna sem efeito") ||
    emNorm.includes("anula");

  // Tenta capturar cláusula "a contar de DD/MM/AAAA" ou "efeitos a partir de DD/MM/AAAA"
  let compVigencia = compDefault;
  const mEf = emNorm.match(
    /(?:a contar de|efeitos? (?:financeiros )?a partir de)\s+(\d{2})\/(\d{2})\/(\d{4})/
  );
  if (mEf) {
    compVigencia = `${mEf[3]}-${mEf[2]}`;
  }

  const emp = params.employee;
  const itens: ItemEvolucaoExtraidoIA[] = [];

  if (emNorm.includes("capacitacao")) {
    itens.push({
      categoria: "CAPACITACAO",
      competenciaVigencia: compVigencia,
      dataAto,
      referenciaAnterior: emp.capacitacaoPct,
      referenciaNova: emp.capacitacaoPct + 2,
      codigoAuxiliar: null,
      processoOuCurso: params.ementa,
      status: isRevogacao ? "SUSPENSO" : "HISTORICO",
      resumoIa: "Adicional de Capacitação detectado (leitura regex — conferir PDF).",
    });
  }
  if (emNorm.includes("progressao")) {
    itens.push({
      categoria: "PROGRESSAO",
      competenciaVigencia: compVigencia,
      dataAto,
      referenciaAnterior: emp.nivelProgressao,
      referenciaNova: Math.min(15, emp.nivelProgressao + 1),
      codigoAuxiliar: null,
      processoOuCurso: params.ementa,
      status: isRevogacao ? "SUSPENSO" : "HISTORICO",
      resumoIa: "Progressão Funcional detectada (leitura regex — conferir PDF).",
    });
  }
  if (emNorm.includes("anuenio") || emNorm.includes("adicional por tempo de servico")) {
    itens.push({
      categoria: "ANUENIO",
      competenciaVigencia: compVigencia,
      dataAto,
      referenciaAnterior: emp.anuenioPct,
      referenciaNova: Math.min(35, emp.anuenioPct + 2),
      codigoAuxiliar: null,
      processoOuCurso: params.ementa,
      status: isRevogacao ? "SUSPENSO" : "HISTORICO",
      resumoIa: "Anuênio detectado (leitura regex — conferir PDF).",
    });
  }
  if (emNorm.includes("abono de permanencia")) {
    itens.push({
      categoria: "ABONO_PERMANENCIA",
      competenciaVigencia: compVigencia,
      dataAto,
      referenciaAnterior: 0,
      referenciaNova: 1,
      codigoAuxiliar: null,
      processoOuCurso: params.ementa,
      status: isRevogacao ? "SUSPENSO" : "HISTORICO",
      resumoIa: "Abono de Permanência detectado (leitura regex — conferir PDF).",
    });
  }
  if (
    emNorm.includes("responsavel pelo setor") ||
    emNorm.includes("funcao gratificada")
  ) {
    const isDispensa = emNorm.includes("dispensa") || isRevogacao;
    const codAux = isDispensa
      ? null
      : emNorm.includes("fg-01") || emNorm.includes("fg 1") || emNorm.includes("fg-1")
      ? "FG-01"
      : emp.funcaoGratificadaCodigo || "FG-03";
    itens.push({
      categoria: "FUNCAO_GRATIFICADA",
      competenciaVigencia: compVigencia,
      dataAto,
      referenciaAnterior: 0,
      referenciaNova: isDispensa ? 0 : codAux === "FG-01" ? 2879.09 : 1919.36,
      codigoAuxiliar: codAux,
      processoOuCurso: params.ementa,
      status: isRevogacao ? "SUSPENSO" : "HISTORICO",
      resumoIa: isDispensa
        ? "Dispensa de Função Gratificada detectada (regex)."
        : `Designação de Função Gratificada ${codAux} detectada (regex).`,
    });
  }
  if (emNorm.includes("doutorado")) {
    itens.push({
      categoria: "FORMACAO_DOUTORADO",
      competenciaVigencia: compVigencia,
      dataAto,
      referenciaAnterior: emp.formacaoDoutoradoPct,
      referenciaNova: emp.formacaoDoutoradoPct,
      codigoAuxiliar: null,
      processoOuCurso: params.ementa,
      status: isRevogacao ? "SUSPENSO" : "HISTORICO",
      resumoIa: "Formação Doutorado detectada (leitura regex — conferir PDF).",
    });
  } else if (emNorm.includes("mestrado")) {
    itens.push({
      categoria: "FORMACAO_MESTRADO",
      competenciaVigencia: compVigencia,
      dataAto,
      referenciaAnterior: emp.formacaoMestradoPct,
      referenciaNova: emp.formacaoMestradoPct,
      codigoAuxiliar: null,
      processoOuCurso: params.ementa,
      status: isRevogacao ? "SUSPENSO" : "HISTORICO",
      resumoIa: "Formação Mestrado detectada (leitura regex — conferir PDF).",
    });
  } else if (emNorm.includes("pos-graduacao") || emNorm.includes("especializacao")) {
    itens.push({
      categoria: "FORMACAO_POS",
      competenciaVigencia: compVigencia,
      dataAto,
      referenciaAnterior: emp.formacaoPosPct,
      referenciaNova: emp.formacaoPosPct,
      codigoAuxiliar: null,
      processoOuCurso: params.ementa,
      status: isRevogacao ? "SUSPENSO" : "HISTORICO",
      resumoIa: "Formação Pós-Graduação detectada (leitura regex — conferir PDF).",
    });
  } else if (emNorm.includes("graduacao")) {
    itens.push({
      categoria: "FORMACAO_GRADUACAO",
      competenciaVigencia: compVigencia,
      dataAto,
      referenciaAnterior: emp.formacaoGraduacaoPct,
      referenciaNova: emp.formacaoGraduacaoPct,
      codigoAuxiliar: null,
      processoOuCurso: params.ementa,
      status: isRevogacao ? "SUSPENSO" : "HISTORICO",
      resumoIa: "Formação Graduação detectada (leitura regex — conferir PDF).",
    });
  } else if (emNorm.includes("curso tecnico") || emNorm.includes("formacao tecnico")) {
    itens.push({
      categoria: "FORMACAO_TECNICO",
      competenciaVigencia: compVigencia,
      dataAto,
      referenciaAnterior: emp.formacaoTecnicoPct,
      referenciaNova: emp.formacaoTecnicoPct,
      codigoAuxiliar: null,
      processoOuCurso: params.ementa,
      status: isRevogacao ? "SUSPENSO" : "HISTORICO",
      resumoIa: "Formação Técnico detectada (leitura regex — conferir PDF).",
    });
  }
  if (
    itens.length === 0 &&
    (emNorm.includes("nomeia") ||
      emNorm.includes("exonera") ||
      emNorm.includes("posse") ||
      emNorm.includes("entrada em exercicio"))
  ) {
    itens.push({
      categoria: "NOMEACAO_POSSE",
      competenciaVigencia: compVigencia,
      dataAto,
      referenciaAnterior: 0,
      referenciaNova: 1,
      codigoAuxiliar: null,
      processoOuCurso: params.ementa,
      status: isRevogacao ? "SUSPENSO" : "HISTORICO",
      resumoIa: "Ato de Nomeação/Posse/Exoneração detectado (regex).",
    });
  }

  return {
    origem: "REGEX_FALLBACK",
    modeloUsado: null,
    itens,
  };
}

function limparJsonGemini(raw: string): string {
  return raw
    .trim()
    .replace(/^```json\s*/i, "")
    .replace(/^```\s*/i, "")
    .replace(/\s*```$/i, "")
    .trim();
}

export async function analisarPortariaEvolucaoComIA(
  params: ParamsAnalisePortariaEvolucaoIA
): Promise<ResultadoAnalisePortariaEvolucaoIA> {
  const apiKey = process.env.GEMINI_API_KEY || "";
  const pdfData = params.urlPdf ? await baixarPdfParaAnalise(params.urlPdf) : null;

  const textoCombinado = [
    `Portaria: ${params.numeroPortaria}`,
    `Data do ato: ${params.dataAto}`,
    `Servidor alvo: ${params.employee.nome} (Mat. ${params.employee.matricula}, ${params.employee.cargo})`,
    `Ementa SAPL: ${params.ementa}`,
    params.observacaoSapl ? `Observação SAPL: ${params.observacaoSapl}` : "",
    pdfData?.textoExtraido
      ? `\n--- TEXTO INTEGRAL DO PDF ---\n${pdfData.textoExtraido}`
      : "",
  ]
    .filter(Boolean)
    .join("\n");

  if (!apiKey) {
    return analisarComRegexFallback(params, textoCombinado);
  }

  const estadoAtualServidor = {
    anuenioPct: params.employee.anuenioPct,
    nivelProgressao: params.employee.nivelProgressao,
    capacitacaoPct: params.employee.capacitacaoPct,
    formacaoEnsinoMedioPct: params.employee.formacaoEnsinoMedioPct,
    formacaoTecnicoPct: params.employee.formacaoTecnicoPct,
    formacaoGraduacaoPct: params.employee.formacaoGraduacaoPct,
    formacaoPosPct: params.employee.formacaoPosPct,
    formacaoMestradoPct: params.employee.formacaoMestradoPct,
    formacaoDoutoradoPct: params.employee.formacaoDoutoradoPct,
    funcaoGratificadaCodigo: params.employee.funcaoGratificadaCodigo,
  };

  const prompt = `Você é um auditor especialista em Recursos Humanos da Câmara Municipal de Itapoá-SC (LC nº 44/2014, Resolução nº 07/2014 e LC nº 76/2019).
Analise cuidadosamente a portaria abaixo referente ao servidor "${params.employee.nome}" e extraia TODOS os eventos de evolução funcional / carreira / remuneração em JSON.

REGRAS LEGAIS E CATEGORIAS PERMITIDAS:
- "ANUENIO": adicional por tempo de serviço (+2% por ano sobre vencimento, teto 35%). referenciaAnterior/referenciaNova em % (ex.: 12 e 14).
- "PROGRESSAO": progressão funcional / subida de nível/classe (Anexo V: I/B=1, II/C=2, III/D=3, ..., XV/P=15). referenciaAnterior/referenciaNova como número inteiro de 1 a 15.
- "CAPACITACAO": adicional de capacitação (+2% por curso/ciclo de 80h sobre Padrão 7). referenciaAnterior/referenciaNova em %.
- "FORMACAO_ENSINO_MEDIO" (máx 3%), "FORMACAO_TECNICO" (3% direta / 1% indireta), "FORMACAO_GRADUACAO" (8% direta / 3% indireta, máx 16%), "FORMACAO_POS" (12% direta / 3% indireta, máx 36%), "FORMACAO_MESTRADO" (16% direta / 3% indireta), "FORMACAO_DOUTORADO" (20% direta / 3% indireta). referenciaAnterior/referenciaNova em %.
- "FUNCAO_GRATIFICADA": designação/dispensa de FG (FG-01 = 2879.09, FG-03 = 1919.36) ou responsável por setor. codigoAuxiliar = "FG-01" | "FG-03" | null (se dispensa).
- "COMISSAO_ART88", "AUXILIO_SAUDE", "ABONO_PERMANENCIA", "NOMEACAO_POSSE" (nomeação, posse, entrada em exercício, exoneração).

INSTRUÇÕES CRÍTICAS:
1. Extraia a **competenciaVigencia** real ("YYYY-MM") com base na cláusula de efeitos ("a contar de DD/MM/AAAA", "com efeitos financeiros a partir de..."). Só use o mês da data do ato se não houver data de efeito especificada.
2. Se a mesma portaria conceder MAIS DE UM benefício ao servidor (ex.: I - adicional de 2% de capacitação + II - adicional de 12% de especialização/pós-graduação, ou Anuênio + Progressão), retorne OBRIGATORIAMENTE UM objeto separado para cada benefício dentro de "itens"!
3. Use SEMPRE percentuais **ACUMULADOS** em referenciaAnterior e referenciaNova somando ao estado atual do servidor abaixo (ex.: se formacaoPosPct atual é 24 e a portaria concede +12% de especialização, retorne referenciaAnterior=24 e referenciaNova=36; se capacitacaoPct atual é 4 e ganha +2%, retorne referenciaAnterior=4 e referenciaNova=6).
4. Se a portaria for apenas de revogação/anulação de ato anterior, marque status="SUSPENSO". Caso contrário, use "HISTORICO" (ou "AGENDADO" se vigência futura em relação à data do ato).
5. Se a portaria NÃO tratar de nenhum evento de evolução/carreira/remuneração deste servidor (ex.: comissão temporária sem FG, férias, licença-prêmio, ponto facultativo, estágio probatório, substituição), retorne "itens": [].
6. Em "processoOuCurso", descreva objetivamente o curso/carga horária/interstício/cargo ou FG (ex.: "Pós-Graduação / Especialização (+12% sobre Padrão 7)" ou "Interstício 2024–2026 — Classe III para IV").
7. Em "resumoIa", escreva uma frase curta e clara em português explicando o que a portaria determina (incluindo se há efeito retroativo ou dispensa).

SITUAÇÃO ATUAL DO SERVIDOR NO SISTEMA:
${JSON.stringify(estadoAtualServidor, null, 2)}

DADOS DA PORTARIA:
${textoCombinado.slice(0, 18000)}

Responda APENAS com um objeto JSON válido neste formato:
{
  "itens": [
    {
      "categoria": "ANUENIO" | "PROGRESSAO" | "CAPACITACAO" | "FORMACAO_ENSINO_MEDIO" | "FORMACAO_TECNICO" | "FORMACAO_GRADUACAO" | "FORMACAO_POS" | "FORMACAO_MESTRADO" | "FORMACAO_DOUTORADO" | "FUNCAO_GRATIFICADA" | "COMISSAO_ART88" | "AUXILIO_SAUDE" | "ABONO_PERMANENCIA" | "NOMEACAO_POSSE",
      "competenciaVigencia": "YYYY-MM",
      "dataAto": "YYYY-MM-DD",
      "referenciaAnterior": number,
      "referenciaNova": number,
      "codigoAuxiliar": string | null,
      "processoOuCurso": string,
      "status": "VIGENTE" | "HISTORICO" | "AGENDADO" | "SUSPENSO",
      "resumoIa": string
    }
  ]
}`;

  const parts: Array<Record<string, unknown>> = [{ text: prompt }];
  if (
    pdfData &&
    pdfData.textoExtraido.length < 40 &&
    pdfData.buffer.length <= 6 * 1024 * 1024
  ) {
    parts.push({
      inlineData: {
        mimeType: "application/pdf",
        data: pdfData.buffer.toString("base64"),
      },
    });
  }

  for (const model of MODELOS_GEMINI) {
    for (let tentativa = 1; tentativa <= 2; tentativa++) {
      try {
        const resp = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(
            apiKey
          )}`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            signal: AbortSignal.timeout(30_000),
            body: JSON.stringify({
              contents: [{ role: "user", parts }],
              generationConfig: {
                temperature: 0.1,
                responseMimeType: "application/json",
              },
            }),
          }
        );

        if (resp.status === 429 && tentativa === 1) {
          await sleep(3000);
          continue;
        }
        if (!resp.ok) break;

        const data = (await resp.json()) as {
          candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
        };
        const rawText = data.candidates?.[0]?.content?.parts?.[0]?.text || "";
        if (!rawText) break;

        const parsed = JSON.parse(limparJsonGemini(rawText)) as {
          itens?: Array<Partial<ItemEvolucaoExtraidoIA>>;
        };
        const rawItens = Array.isArray(parsed.itens) ? parsed.itens : [];
        const itens: ItemEvolucaoExtraidoIA[] = [];
        const compFallback = (params.dataAto || new Date().toISOString().slice(0, 10)).slice(0, 7);
        const dataAtoFallback = isIsoDate(params.dataAto)
          ? params.dataAto
          : new Date().toISOString().slice(0, 10);

        for (const it of rawItens) {
          const cat = it.categoria as CategoriaEvolucaoVerba;
          if (!CATEGORIAS_VALIDAS.has(cat)) continue;

          const statusVal =
            it.status === "VIGENTE" ||
            it.status === "HISTORICO" ||
            it.status === "AGENDADO" ||
            it.status === "SUSPENSO"
              ? it.status
              : "HISTORICO";

          itens.push({
            categoria: cat,
            competenciaVigencia: isCompetencia(it.competenciaVigencia)
              ? it.competenciaVigencia
              : compFallback,
            dataAto: isIsoDate(it.dataAto) ? it.dataAto : dataAtoFallback,
            referenciaAnterior: Number.isFinite(Number(it.referenciaAnterior))
              ? Number(it.referenciaAnterior)
              : 0,
            referenciaNova: Number.isFinite(Number(it.referenciaNova))
              ? Number(it.referenciaNova)
              : 0,
            codigoAuxiliar:
              typeof it.codigoAuxiliar === "string" && it.codigoAuxiliar.trim()
                ? it.codigoAuxiliar.trim()
                : null,
            processoOuCurso:
              typeof it.processoOuCurso === "string" && it.processoOuCurso.trim()
                ? it.processoOuCurso.trim()
                : params.ementa,
            status: statusVal,
            resumoIa:
              typeof it.resumoIa === "string" && it.resumoIa.trim()
                ? it.resumoIa.trim()
                : params.ementa,
          });
        }

        return {
          origem: "GEMINI_IA",
          modeloUsado: model,
          itens,
        };
      } catch {
        if (tentativa === 1) await sleep(1500);
      }
    }
  }

  return analisarComRegexFallback(params, textoCombinado);
}
