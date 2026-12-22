import {
  Employee,
  EmprestimoConsignado,
  LancamentoMensalServidor,
  LinhaHolerite,
  RegimeFuncional,
  ResultadoHolerite,
} from "./types";
import { PayrollContextTables, round2 } from "./payroll-engine";

export interface LinhaReciboIpm {
  codigo: string;
  descricao: string;
  referencia: number;
  tipo: "PROVENTO" | "DESCONTO";
  valor: number;
}

export interface ReciboIpmExtraido {
  pagina: number;
  competencia: string; // "YYYY-MM"
  tipoFolha: string;
  matricula: string;
  nome: string;
  cargo: string;
  centroCusto: string;
  localTrabalho: string;
  dataAdmissao: string; // "YYYY-MM-DD"
  banco?: string;
  agencia?: string;
  conta?: string;
  linhas: LinhaReciboIpm[];
  totalProventos: number;
  totalDescontos: number;
  salarioLiquido: number;
  baseIrrf: number;
  basePrevidencia: number;
  consistente: boolean;
}

export type EscopoAjusteIpm =
  | "CONFIG_GLOBAL"
  | "LANCAMENTO_MENSAL"
  | "CADASTRO_SERVIDOR"
  | "EMPRESTIMO"
  | "NOVO_SERVIDOR"
  | "DESLIGAMENTO_SERVIDOR"
  | "IMPOSTO_MANUAL";

export type AjusteIpmPayload =
  | { tipo: "ATUALIZAR_UPM_COMISSAO"; novoValorUpm: number }
  | {
      tipo: "NOVO_SERVIDOR";
      recibo: ReciboIpmExtraido;
      employeeSugerido: Omit<Employee, "id">;
      lancamentoSugerido: Partial<LancamentoMensalServidor>;
    }
  | {
      tipo: "DESLIGAR_SERVIDOR_COMPETENCIA";
      employeeId: string;
      dataDesligamento: string;
    }
  | { tipo: "ATUALIZAR_HORAS"; employeeId: string; horasTrabalhadas: number }
  | {
      tipo: "ATUALIZAR_AUXILIO_DOENCA";
      employeeId: string;
      horasAuxilioDoencaArt118: number;
    }
  | {
      tipo: "ATUALIZAR_COMISSAO_ATAS";
      employeeId: string;
      atasComissaoArt88: number;
    }
  | { tipo: "ATUALIZAR_DIARIAS"; employeeId: string; diariasValor: number }
  | {
      tipo: "ATUALIZAR_COPARTICIPACAO";
      employeeId: string;
      despesasCoparticipacaoSaude: number;
    }
  | {
      tipo: "ATUALIZAR_CAMPO_CADASTRO";
      employeeId: string;
      campo: string;
      valor: number | boolean | string | null;
    }
  | {
      tipo: "ATUALIZAR_EMPRESTIMO";
      employeeId: string;
      emprestimoId?: string;
      codigoRubrica: string;
      descricaoBanco: string;
      valorParcela: number;
      parcelaAtual: number;
      totalParcelas: number;
      ativo: boolean;
    }
  | {
      tipo: "ADICIONAR_LINHA_MANUAL";
      employeeId: string;
      linha: LinhaHolerite;
      excluirCodigoAutomatico?: boolean;
    }
  | {
      tipo: "EXCLUIR_RUBRICA_MES";
      employeeId: string;
      codigoRubrica: string;
    }
  | { tipo: "OVERRIDE_INSS"; employeeId: string; valor: number | null }
  | { tipo: "OVERRIDE_IRRF"; employeeId: string; valor: number | null };

export interface DiferencaIpmItem {
  id: string;
  employeeId: string | null;
  matricula: string;
  nomeServidor: string;
  escopo: EscopoAjusteIpm;
  codigoRubrica: string;
  descricao: string;
  valorSistema: number | null;
  valorIpm: number | null;
  diferenca: number;
  detalheSistema: string;
  detalheIpm: string;
  acaoResumo: string;
  recomendadoPorPadrao: boolean;
  payload: AjusteIpmPayload;
}

export interface ResumoServidorConferenciaIpm {
  chave: string;
  employeeId: string | null;
  matricula: string;
  nome: string;
  cargo: string;
  status: "CONFERIDO" | "DIVERGENTE" | "NOVO_NO_PDF" | "AUSENTE_NO_PDF";
  totalProventosSistema: number;
  totalProventosIpm: number;
  totalDescontosSistema: number;
  totalDescontosIpm: number;
  liquidoSistema: number;
  liquidoIpm: number;
  diferencaLiquida: number;
  diferencas: DiferencaIpmItem[];
}

export interface RelatorioConferenciaIpm {
  competencia: string;
  totalPaginasPdf: number;
  totalRecibosExtraidos: number;
  recibosInconsistentes: number;
  totalConferidos: number;
  totalDivergentes: number;
  totalNovosNoPdf: number;
  totalAusentesNoPdf: number;
  diferencaBrutaTotal: number;
  diferencaLiquidaTotal: number;
  diferencasGlobais: DiferencaIpmItem[];
  servidores: ResumoServidorConferenciaIpm[];
}

const CODIGOS_CONSIGNADOS = new Set([
  "139",
  "969",
  "985",
  "1025",
  "1032",
  "1058",
  "1066",
  "1105",
  "1133",
  "1200",
]);

const CODIGOS_VENCIMENTO = new Set(["21", "3", "1238"]);

function round3(n: number): number {
  return Math.round((n + Number.EPSILON) * 1000) / 1000;
}

function parseBrNumber(raw: string): number {
  const cleaned = raw.trim().replace(/\./g, "").replace(",", ".");
  const n = Number(cleaned);
  return Number.isFinite(n) ? n : 0;
}

function normalizarMatricula(mat: string): string {
  const m = mat
    .replace(/\u00AD/g, "-")
    .replace(/[\u2010-\u2015]/g, "-")
    .replace(/\s+/g, "")
    .trim();
  const [base, dv] = m.split("-");
  if (!base) return m;
  const baseLimpa = base.replace(/^0+/, "") || "0";
  return dv !== undefined ? `${baseLimpa}-${dv}` : baseLimpa;
}

function normalizarNome(nome: string): string {
  return nome
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^A-Za-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .toUpperCase();
}

function parseDataBrParaIso(dataBr: string): string {
  const m = dataBr.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
  if (!m) return dataBr;
  return `${m[3]}-${m[2]}-${m[1]}`;
}

function ultimoDiaMesAnterior(competencia: string): string {
  const [ano, mes] = competencia.split("-").map(Number);
  const d = new Date(Date.UTC(ano, mes - 1, 0));
  return d.toISOString().slice(0, 10);
}

function fmtMoeda(v: number | null): string {
  if (v === null) return "—";
  return v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

function fmtNum(v: number): string {
  return v.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function extrairParcelaDescricao(desc: string): {
  descricaoBanco: string;
  parcelaAtual: number;
  totalParcelas: number;
} | null {
  const m = desc.match(/\[\s*(\d+)\s*\/\s*(\d+)\s*\]/);
  if (!m) return null;
  const descricaoBanco = desc.replace(/\[\s*\d+\s*\/\s*\d+\s*\]/, "").replace(/\s+/g, " ").trim();
  return {
    descricaoBanco,
    parcelaAtual: Number(m[1]),
    totalParcelas: Number(m[2]),
  };
}

/**
 * Extrai todos os recibos mensais de um PDF "Recibo de Pagamento" da IPM
 * convertido via `pdftotext -layout`.
 */
export function parseIpmRecibosText(layoutText: string): ReciboIpmExtraido[] {
  const normalized = layoutText
    .replace(/\r\n/g, "\n")
    .replace(/\u00AD/g, "-")
    .replace(/[\u2010-\u2015]/g, "-");

  const paginas = normalized.split("\f");
  const recibos: ReciboIpmExtraido[] = [];

  for (let pIdx = 0; pIdx < paginas.length; pIdx++) {
    const pageText = paginas[pIdx];
    if (!pageText || !pageText.includes("Cód. Verba")) continue;

    const lines = pageText.split("\n");

    // 1. Tipo Folha
    let tipoFolha = "Mensal";
    for (const line of lines) {
      const mTipo = line.match(/Tipo Folha:\s*(.+?)\s*$/);
      if (mTipo) {
        tipoFolha = mTipo[1].trim();
        break;
      }
    }

    // 2. Cabeçalho Funcionário / Período / Banco / Agência / Conta
    const funcHeaderIdx = lines.findIndex(
      (l) => l.includes("Funcionário:") && l.includes("Período Folha:")
    );
    if (funcHeaderIdx < 0) continue;
    const funcHeader = lines[funcHeaderIdx];
    const colNome = funcHeader.indexOf("Nome Funcionário:");
    const colPeriodo = funcHeader.indexOf("Período Folha:");
    const colBanco = funcHeader.indexOf("Banco:");
    const colAgencia = funcHeader.indexOf("Agência:");
    const colConta = funcHeader.indexOf("Conta:");

    const cargoHeaderIdx = lines.findIndex(
      (l, i) => i > funcHeaderIdx && l.includes("Cargo:") && l.includes("Centro de Custo:")
    );
    if (cargoHeaderIdx < 0) continue;

    let matricula = "";
    let competencia = "";
    const nomeParts: string[] = [];
    let banco: string | undefined;
    let agencia: string | undefined;
    let conta: string | undefined;

    for (let i = funcHeaderIdx + 1; i < cargoHeaderIdx; i++) {
      const l = lines[i];
      if (!l.trim()) continue;

      if (!matricula) {
        const mMat = l.match(/^\s*(\d+-\d+)\s+/);
        if (mMat) {
          matricula = mMat[1].trim();
          const startNome = Math.max(mMat[0].length, colNome >= 0 ? Math.min(colNome, mMat[0].length) : 0);
          const endNome = colPeriodo > startNome ? colPeriodo : l.length;
          const parteNome = l.slice(mMat[0].length, endNome).trim();
          if (parteNome) nomeParts.push(parteNome);

          // Período Folha (MM/YYYY)
          const rest = colPeriodo >= 0 ? l.slice(Math.max(0, colPeriodo - 2)) : l;
          const mPer = rest.match(/(0[1-9]|1[0-2])\/(20\d{2})/);
          if (mPer) {
            competencia = `${mPer[2]}-${mPer[1]}`;
          }

          if (colBanco >= 0 && colAgencia > colBanco) {
            const b = l.slice(colBanco - 2, colAgencia - 2).trim();
            if (b) banco = b;
          }
          if (colAgencia >= 0 && colConta > colAgencia) {
            const a = l.slice(colAgencia - 2, colConta - 2).trim();
            if (a) agencia = a;
          }
          if (colConta >= 0) {
            const c = l.slice(colConta - 2).trim();
            if (c) conta = c;
          }
          continue;
        }
      }

      // Continuação de nome/banco nas linhas intermediárias antes de "Cargo:"
      if (matricula && colNome >= 0) {
        const endNome = colPeriodo > colNome ? colPeriodo : l.length;
        const contNome = l.slice(Math.max(0, colNome - 2), endNome).trim();
        if (contNome) nomeParts.push(contNome);
      }
      if (matricula && colAgencia >= 0 && colConta > colAgencia && agencia) {
        const contAg = l.slice(Math.max(0, colAgencia - 2), colConta - 2).trim();
        if (contAg) agencia = `${agencia} ${contAg}`.trim();
      }
    }

    const nome = nomeParts.join(" ").replace(/\s+/g, " ").trim();

    // 3. Cargo, Centro de Custo, Local de Trabalho, Data Admissão
    const cargoHeader = lines[cargoHeaderIdx];
    const colCentro = cargoHeader.indexOf("Centro de Custo:");
    const colLocal = cargoHeader.indexOf("Local Trabalho:");
    const colAdm = cargoHeader.indexOf("Data Admissão:");

    const tableHeaderIdx = lines.findIndex(
      (l, i) =>
        i > cargoHeaderIdx &&
        l.includes("Cód. Verba") &&
        l.includes("Vencimentos") &&
        l.includes("Descontos")
    );
    if (tableHeaderIdx < 0) continue;

    let cargo = "";
    let centroCusto = "";
    let localTrabalho = "";
    let dataAdmissao = "";
    const cargoParts: string[] = [];
    const localParts: string[] = [];

    for (let i = cargoHeaderIdx + 1; i < tableHeaderIdx; i++) {
      const l = lines[i];
      if (!l.trim()) continue;

      if (!centroCusto) {
        const mCentro = l.match(/(\d{2}\.\d{3}\.\d{3})/);
        if (mCentro) centroCusto = mCentro[1];
      }
      if (!dataAdmissao) {
        const sliceAdm = colAdm >= 0 ? l.slice(Math.max(0, colAdm - 2)) : l;
        const mAdm = sliceAdm.match(/(\d{2}\/\d{2}\/\d{4})/);
        if (mAdm) dataAdmissao = parseDataBrParaIso(mAdm[1]);
      }

      if (colCentro > 0) {
        const cPart = l.slice(0, colCentro).trim();
        if (cPart) cargoParts.push(cPart);
      }
      if (colLocal > 0) {
        const endLocal = colAdm > colLocal ? colAdm - 2 : l.length;
        const locPart = l.slice(Math.max(0, colLocal - 2), endLocal).trim();
        if (locPart) localParts.push(locPart);
      }
    }

    cargo = cargoParts.join(" ").replace(/\s+/g, " ").trim();
    localTrabalho = localParts.join(" ").replace(/\s+/g, " ").trim();

    // 4. Posições das colunas Vencimentos / Descontos
    const tableHeader = lines[tableHeaderIdx];
    const colVencStart = tableHeader.indexOf("Vencimentos");
    const colVencEnd = colVencStart + "Vencimentos".length;
    const colDescStart = tableHeader.indexOf("Descontos");
    const colDescEnd = colDescStart + "Descontos".length;
    // Ponto de corte entre o final de Vencimentos e o início/fim de Descontos
    const splitCol = Math.floor((colVencEnd + Math.max(colDescStart, colVencEnd)) / 2);
    const splitColFallback = Math.floor((colVencEnd + colDescEnd) / 2);
    const corteColuna = splitCol > colVencEnd ? splitCol : splitColFallback;

    // 5. Extrair linhas de verbas e totais
    const linhas: LinhaReciboIpm[] = [];
    let totalProventos = 0;
    let totalDescontos = 0;
    let salarioLiquido = 0;
    let baseIrrf = 0;
    let basePrevidencia = 0;

    for (let i = tableHeaderIdx + 1; i < lines.length; i++) {
      const l = lines[i];
      if (!l.trim()) continue;

      if (l.includes("Aviso:") || l.includes("Salário Líquido")) {
        const mLiq = l.match(/Salário Líquido\s+(-?\d{1,3}(?:\.\d{3})*,\d{2})/);
        if (mLiq) salarioLiquido = parseBrNumber(mLiq[1]);
        // Continua para ler Base IRRF / Salário Base da Previdência
        for (let j = i; j < Math.min(lines.length, i + 8); j++) {
          const fl = lines[j];
          if (!salarioLiquido) {
            const mL2 = fl.match(/Salário Líquido\s+(-?\d{1,3}(?:\.\d{3})*,\d{2})/);
            if (mL2) salarioLiquido = parseBrNumber(mL2[1]);
          }
          const mIrrf = fl.match(/Base IRRF:\s*(-?\d{1,3}(?:\.\d{3})*,\d{2})/);
          if (mIrrf) baseIrrf = parseBrNumber(mIrrf[1]);
          const mPrev = fl.match(/Salário Base da Previdência:\s*(-?\d{1,3}(?:\.\d{3})*,\d{2})/);
          if (mPrev) basePrevidencia = parseBrNumber(mPrev[1]);
          if (fl.includes("Obs:")) break;
        }
        break;
      }

      // Linha de verba: começa com código numérico de 1 a 5 dígitos
      const mCod = l.match(/^\s*(\d{1,5})\s+/);
      const numRegex = /-?\d{1,3}(?:\.\d{3})*,\d{2}/g;
      const tokens: Array<{ raw: string; value: number; start: number; end: number }> = [];
      let mNum: RegExpExecArray | null;
      while ((mNum = numRegex.exec(l)) !== null) {
        tokens.push({
          raw: mNum[0],
          value: parseBrNumber(mNum[0]),
          start: mNum.index,
          end: mNum.index + mNum[0].length,
        });
      }

      if (mCod && tokens.length >= 1) {
        const codigo = mCod[1];
        const valorToken = tokens[tokens.length - 1];
        const refToken = tokens.length >= 2 ? tokens[tokens.length - 2] : null;
        const tipo: "PROVENTO" | "DESCONTO" =
          valorToken.end <= corteColuna + 2 ? "PROVENTO" : "DESCONTO";
        const descEnd = refToken ? refToken.start : valorToken.start;
        const descricao = l.slice(mCod[0].length, descEnd).replace(/\s+/g, " ").trim();

        linhas.push({
          codigo,
          descricao,
          referencia: refToken ? refToken.value : 0,
          tipo,
          valor: valorToken.value,
        });
      } else if (!mCod && tokens.length >= 1) {
        // Linha de totais (sem código inicial): separa por coluna
        let provTot = 0;
        let descTot = 0;
        let foundTot = false;
        for (const t of tokens) {
          if (t.end <= corteColuna + 2) {
            provTot = t.value;
            foundTot = true;
          } else {
            descTot = t.value;
            foundTot = true;
          }
        }
        if (foundTot) {
          totalProventos = provTot;
          totalDescontos = descTot;
        }
      }
    }

    if (!matricula || !nome) continue;

    const sumProv = round2(
      linhas.filter((x) => x.tipo === "PROVENTO").reduce((s, x) => s + x.valor, 0)
    );
    const sumDesc = round2(
      linhas.filter((x) => x.tipo === "DESCONTO").reduce((s, x) => s + x.valor, 0)
    );
    const liqCalc = round2(sumProv - sumDesc);

    const consistente =
      Math.abs(sumProv - totalProventos) <= 0.02 &&
      Math.abs(sumDesc - totalDescontos) <= 0.02 &&
      Math.abs(liqCalc - salarioLiquido) <= 0.02;

    recibos.push({
      pagina: pIdx + 1,
      competencia: competencia || "",
      tipoFolha,
      matricula,
      nome,
      cargo,
      centroCusto,
      localTrabalho,
      dataAdmissao,
      banco,
      agencia,
      conta,
      linhas,
      totalProventos: totalProventos || sumProv,
      totalDescontos: totalDescontos || sumDesc,
      salarioLiquido: salarioLiquido || liqCalc,
      baseIrrf,
      basePrevidencia,
      consistente,
    });
  }

  return recibos;
}

export function detectarCompetenciaPredominante(recibos: ReciboIpmExtraido[]): string {
  const contagem = new Map<string, number>();
  for (const r of recibos) {
    if (!r.competencia) continue;
    contagem.set(r.competencia, (contagem.get(r.competencia) || 0) + 1);
  }
  let melhor = "";
  let max = -1;
  for (const [comp, qtd] of contagem.entries()) {
    if (qtd > max) {
      max = qtd;
      melhor = comp;
    }
  }
  return melhor;
}

function inferirRegimeECargo(
  recibo: ReciboIpmExtraido,
  tables: PayrollContextTables
): { regime: RegimeFuncional; padraoCodigo: string; cargaHorariaSemanal: number } {
  const cargoNorm = normalizarNome(recibo.cargo);
  const temSubsidio = recibo.linhas.some((l) => l.codigo === "3");
  const temBolsa = recibo.linhas.some((l) => l.codigo === "1238");
  const temIpesi = recibo.linhas.some((l) => l.codigo === "564");

  if (temSubsidio || cargoNorm.includes("VEREADOR")) {
    const isPres = cargoNorm.includes("PRESIDENTE");
    return {
      regime: "AGENTE_POLITICO",
      padraoCodigo: isPres ? "SUB_PRES" : "SUB_VER",
      cargaHorariaSemanal: 30,
    };
  }
  if (temBolsa || cargoNorm.includes("ESTAGI")) {
    return { regime: "ESTAGIARIO", padraoCodigo: "ESTAGIO", cargaHorariaSemanal: 30 };
  }

  const regime: RegimeFuncional = temIpesi ? "ESTATUTARIO" : "COMISSIONADO";
  const linhaVenc = recibo.linhas.find((l) => l.codigo === "21");
  const horasPadrao = tables.config.horasMensaisPadrao || 180;
  const vencCheioEst =
    linhaVenc && linhaVenc.referencia > 0
      ? round2((linhaVenc.valor * horasPadrao) / linhaVenc.referencia)
      : 0;

  let melhorPadrao = regime === "ESTATUTARIO" ? "1" : "2";
  let menorDist = Infinity;
  for (const p of tables.padroes) {
    if (p.categoria === "POLITICO" || p.categoria === "ESTAGIO") continue;
    const dist = Math.abs(p.valorBase - vencCheioEst);
    if (dist < menorDist) {
      menorDist = dist;
      melhorPadrao = p.codigo;
    }
  }

  return { regime, padraoCodigo: melhorPadrao, cargaHorariaSemanal: 30 };
}

function inferirIncidenciasRubricaExtra(
  linha: LinhaReciboIpm,
  recibo: ReciboIpmExtraido,
  holerite?: ResultadoHolerite
): { incidePrevidencia: boolean; incideIrrf: boolean } {
  if (linha.tipo === "DESCONTO") {
    return { incidePrevidencia: false, incideIrrf: false };
  }
  // Códigos sabidamente indenizatórios / isentos
  if (
    linha.codigo === "1239" || // Abono Extraordinário de Natal Lei 1586/26
    linha.codigo === "1160" || // Diárias
    linha.codigo === "258" || // Auxílio Alimentação
    linha.codigo === "187" // Auxílio Saúde Art. 93
  ) {
    return { incidePrevidencia: false, incideIrrf: false };
  }

  if (!holerite) {
    return { incidePrevidencia: false, incideIrrf: false };
  }

  const basePrevSist = holerite.salarioBasePrevidencia;
  const distPrevSem = Math.abs(basePrevSist - recibo.basePrevidencia);
  const distPrevCom = Math.abs(basePrevSist + linha.valor - recibo.basePrevidencia);
  const incidePrevidencia = distPrevCom + 1 < distPrevSem;

  const baseIrrfSist = holerite.baseIrrf;
  const distIrrfSem = Math.abs(baseIrrfSist - recibo.baseIrrf);
  const distIrrfCom = Math.abs(baseIrrfSist + linha.valor - recibo.baseIrrf);
  const incideIrrf = distIrrfCom + 1 < distIrrfSem;

  return { incidePrevidencia, incideIrrf };
}

export function compararIpmComSistema(params: {
  recibos: ReciboIpmExtraido[];
  competencia: string;
  employees: Employee[];
  holeritesSistema: ResultadoHolerite[];
  lancamentosMap: Record<string, Partial<LancamentoMensalServidor>>;
  emprestimos: EmprestimoConsignado[];
  tables: PayrollContextTables;
  totalPaginasPdf?: number;
}): RelatorioConferenciaIpm {
  const {
    recibos,
    competencia,
    employees,
    holeritesSistema,
    lancamentosMap,
    emprestimos,
    tables,
    totalPaginasPdf,
  } = params;

  const config = tables.config;
  const horasPadrao = config.horasMensaisPadrao || 180;

  // Índices para casamento rápido
  const empByMat = new Map<string, Employee>();
  const empByNome = new Map<string, Employee>();
  for (const e of employees) {
    empByMat.set(normalizarMatricula(e.matricula), e);
    empByNome.set(normalizarNome(e.nome), e);
  }

  const holByEmpId = new Map<string, ResultadoHolerite>();
  for (const h of holeritesSistema) {
    holByEmpId.set(h.employeeId, h);
  }

  // 1. Detecção global de alteração no valor da UPM (via Cód. 1086)
  const diferencasGlobais: DiferencaIpmItem[] = [];
  const upmCandidatos = new Map<number, number>();
  for (const r of recibos) {
    const l1086 = r.linhas.find((l) => l.codigo === "1086" && l.tipo === "PROVENTO");
    if (l1086 && l1086.referencia > 0 && config.comissaoUpmPorAta > 0) {
      const upmDetectada = round3(l1086.valor / l1086.referencia / config.comissaoUpmPorAta);
      upmCandidatos.set(upmDetectada, (upmCandidatos.get(upmDetectada) || 0) + 1);
    }
  }
  if (upmCandidatos.size > 0) {
    let upmPredominante = config.comissaoValorUpm;
    let maxOcorr = 0;
    for (const [upm, qtd] of upmCandidatos.entries()) {
      if (qtd > maxOcorr) {
        maxOcorr = qtd;
        upmPredominante = upm;
      }
    }
    if (Math.abs(upmPredominante - config.comissaoValorUpm) >= 0.0005) {
      const valAtaSist = round2(config.comissaoValorUpm * config.comissaoUpmPorAta);
      const valAtaIpm = round2(upmPredominante * config.comissaoUpmPorAta);
      diferencasGlobais.push({
        id: "global-upm-1086",
        employeeId: null,
        matricula: "GLOBAL",
        nomeServidor: "Configuração Geral da Folha",
        escopo: "CONFIG_GLOBAL",
        codigoRubrica: "1086",
        descricao: `Valor da UPM (Comissão Art. 88 — detectado em ${maxOcorr} recibo[s])`,
        valorSistema: valAtaSist,
        valorIpm: valAtaIpm,
        diferenca: round2(valAtaIpm - valAtaSist),
        detalheSistema: `UPM ${config.comissaoValorUpm.toFixed(3)} (${fmtMoeda(valAtaSist)}/ata)`,
        detalheIpm: `UPM ${upmPredominante.toFixed(3)} (${fmtMoeda(valAtaIpm)}/ata)`,
        acaoResumo: `Atualizar comissaoValorUpm para ${upmPredominante.toFixed(3)} nas Configurações Gerais`,
        recomendadoPorPadrao: true,
        payload: {
          tipo: "ATUALIZAR_UPM_COMISSAO",
          novoValorUpm: upmPredominante,
        },
      });
    }
  }

  const empCasadosIds = new Set<string>();
  const servidores: ResumoServidorConferenciaIpm[] = [];

  let totalConferidos = 0;
  let totalDivergentes = 0;
  let totalNovosNoPdf = 0;
  let totalAusentesNoPdf = 0;
  let diferencaBrutaTotal = 0;
  let diferencaLiquidaTotal = 0;

  // Mapa de rubricas de cadastro para comparação limpa
  const mapFormacaoPorCodigo: Record<string, { campo: keyof Employee; label: string }> = {
    "27": { campo: "formacaoTecnicoPct", label: "Adic. Formação Técnico (%)" },
    "121": { campo: "formacaoEnsinoMedioPct", label: "Adic. Formação Ensino Médio (%)" },
    "980": { campo: "formacaoGraduacaoPct", label: "Adic. Formação Graduação (%)" },
    "981": { campo: "formacaoPosPct", label: "Adic. Formação Pós-Graduação (%)" },
    "982": { campo: "formacaoMestradoPct", label: "Adic. Formação Mestrado (%)" },
    "983": { campo: "formacaoDoutoradoPct", label: "Adic. Formação Doutorado (%)" },
  };

  for (const recibo of recibos) {
    const matNorm = normalizarMatricula(recibo.matricula);
    const nomeNorm = normalizarNome(recibo.nome);
    const emp = empByMat.get(matNorm) || empByNome.get(nomeNorm) || null;

    if (!emp) {
      // Servidor NOVO no PDF da IPM (não cadastrado no sistema)
      totalNovosNoPdf++;
      const { regime, padraoCodigo, cargaHorariaSemanal } = inferirRegimeECargo(recibo, tables);
      const linhaVenc = recibo.linhas.find((l) => CODIGOS_VENCIMENTO.has(l.codigo));
      const linhaAuxAlim = recibo.linhas.find((l) => l.codigo === "258");
      const linhaAuxSaude = recibo.linhas.find((l) => l.codigo === "187");
      const linhaComissao = recibo.linhas.find((l) => l.codigo === "1086");
      const linhaDiarias = recibo.linhas.find((l) => l.codigo === "1160");
      const linhaCopart = recibo.linhas.find((l) => l.codigo === "190");

      const horas = linhaVenc && linhaVenc.referencia > 0 ? linhaVenc.referencia : horasPadrao;
      const fatorRem = Math.min(1, horas / horasPadrao);
      const auxSaudeCheio =
        linhaAuxSaude && fatorRem > 0 ? round2(linhaAuxSaude.valor / fatorRem) : 0;

      const employeeSugerido: Omit<Employee, "id"> = {
        matricula: recibo.matricula,
        nome: recibo.nome,
        cargo: recibo.cargo,
        regime,
        gabineteOuSetor: recibo.localTrabalho || "Câmara de Vereadores de Itapoá",
        centroCusto: recibo.centroCusto || "01.001.026",
        dataAdmissao: recibo.dataAdmissao || `${competencia}-01`,
        dataDesligamento: null,
        banco: recibo.banco,
        agencia: recibo.agencia,
        conta: recibo.conta,
        ativo: true,
        padraoCodigo,
        cargaHorariaSemanal,
        nivelProgressao: 1,
        mesProgressao: null,
        anoProximaProgressao: null,
        anuenioPct: 0,
        mesAniversarioAnuenio: null,
        anoUltimoAnuenioAplicado: null,
        capacitacaoPct: 0,
        formacaoEnsinoMedioPct: 0,
        formacaoTecnicoPct: 0,
        formacaoGraduacaoPct: 0,
        formacaoPosPct: 0,
        formacaoMestradoPct: 0,
        formacaoDoutoradoPct: 0,
        funcaoGratificadaCodigo: null,
        abonoPermanencia: false,
        recebeAuxilioAlimentacao: Boolean(linhaAuxAlim),
        auxilioSaudeModo: linhaAuxSaude ? "VALOR_FIXO" : "NENHUM",
        auxilioSaudeFaixaId: null,
        auxilioSaudeValorPlanoMensal: auxSaudeCheio,
        mensalidadeAssociacao: recibo.linhas.some((l) => l.codigo === "120"),
        planoSaudeAspmiTitularValor: recibo.linhas.find((l) => l.codigo === "1082")?.valor || 0,
        planoSaudeDep1Valor: recibo.linhas.find((l) => l.codigo === "188")?.valor || 0,
        planoSaudeDep2Valor: recibo.linhas.find((l) => l.codigo === "976")?.valor || 0,
        planoOdontoValor: recibo.linhas.find((l) => l.codigo === "182")?.valor || 0,
        dependentesIrrf: 0,
        forcarDescontoSimplificadoIrrf: true,
        outroVinculoBaseInss: 0,
        outroVinculoInssRetido: 0,
        outroVinculoBaseIrrf: 0,
        irrfComplementarFixo: 0,
      };

      const linhasManuais: LinhaHolerite[] = [];
      for (const l of recibo.linhas) {
        if (
          CODIGOS_VENCIMENTO.has(l.codigo) ||
          l.codigo === "258" ||
          l.codigo === "187" ||
          l.codigo === "1086" ||
          l.codigo === "1160" ||
          l.codigo === "1161" ||
          l.codigo === "190" ||
          l.codigo === "120" ||
          l.codigo === "182" ||
          l.codigo === "188" ||
          l.codigo === "976" ||
          l.codigo === "1082" ||
          l.codigo === "528" ||
          l.codigo === "564" ||
          l.codigo === "531"
        ) {
          continue;
        }
        const inc = inferirIncidenciasRubricaExtra(l, recibo);
        linhasManuais.push({
          codigo: l.codigo,
          descricao: l.descricao,
          tipo: l.tipo,
          referencia: l.referencia,
          valor: l.valor,
          incidePrevidencia: inc.incidePrevidencia,
          incideIrrf: inc.incideIrrf,
          origem: "MANUAL",
        });
      }

      const lancamentoSugerido: Partial<LancamentoMensalServidor> = {
        horasTrabalhadas: horas,
        horasAuxilioDoencaArt118: 0,
        atasComissaoArt88: linhaComissao?.referencia || 0,
        despesasCoparticipacaoSaude: linhaCopart?.valor || 0,
        diariasValor: linhaDiarias?.valor || 0,
        linhasManuais,
      };

      const diffItem: DiferencaIpmItem = {
        id: `novo-${matNorm}`,
        employeeId: null,
        matricula: recibo.matricula,
        nomeServidor: recibo.nome,
        escopo: "NOVO_SERVIDOR",
        codigoRubrica: "CAD",
        descricao: "Servidor presente no PDF IPM e não cadastrado no sistema",
        valorSistema: null,
        valorIpm: recibo.salarioLiquido,
        diferenca: recibo.salarioLiquido,
        detalheSistema: "Não existe no cadastro / folha",
        detalheIpm: `${recibo.cargo} • Adm. ${recibo.dataAdmissao} • Padrão sugerido: ${padraoCodigo} • ${fmtNum(horas)}h`,
        acaoResumo: `Cadastrar ${recibo.nome} (${regime}, Padrão ${padraoCodigo}) e lançar ${fmtNum(horas)}h${
          linhasManuais.length > 0 ? ` + ${linhasManuais.length} verba(s) avulsa(s)` : ""
        }`,
        recomendadoPorPadrao: true,
        payload: {
          tipo: "NOVO_SERVIDOR",
          recibo,
          employeeSugerido,
          lancamentoSugerido,
        },
      };

      diferencaBrutaTotal = round2(diferencaBrutaTotal + recibo.totalProventos);
      diferencaLiquidaTotal = round2(diferencaLiquidaTotal + recibo.salarioLiquido);

      servidores.push({
        chave: `novo-${matNorm}`,
        employeeId: null,
        matricula: recibo.matricula,
        nome: recibo.nome,
        cargo: recibo.cargo,
        status: "NOVO_NO_PDF",
        totalProventosSistema: 0,
        totalProventosIpm: recibo.totalProventos,
        totalDescontosSistema: 0,
        totalDescontosIpm: recibo.totalDescontos,
        liquidoSistema: 0,
        liquidoIpm: recibo.salarioLiquido,
        diferencaLiquida: recibo.salarioLiquido,
        diferencas: [diffItem],
      });
      continue;
    }

    // Servidor casado com cadastro do sistema
    empCasadosIds.add(emp.id);
    const hol = holByEmpId.get(emp.id);
    const lanc = lancamentosMap[emp.id] || {};
    const empLoans = emprestimos.filter((l) => l.employeeId === emp.id);

    const difs: DiferencaIpmItem[] = [];
    const codigosTratados = new Set<string>();

    const ipmMap = new Map<string, LinhaReciboIpm[]>();
    for (const l of recibo.linhas) {
      const k = `${l.tipo}:${l.codigo}`;
      const arr = ipmMap.get(k) || [];
      arr.push(l);
      ipmMap.set(k, arr);
    }
    const sistMap = new Map<string, LinhaHolerite[]>();
    if (hol) {
      for (const l of hol.linhas) {
        const k = `${l.tipo}:${l.codigo}`;
        const arr = sistMap.get(k) || [];
        arr.push(l);
        sistMap.set(k, arr);
      }
    }

    // A) Horas trabalhadas (21 / 3 / 1238)
    const ipmVenc = recibo.linhas.find((l) => CODIGOS_VENCIMENTO.has(l.codigo));
    const sistVenc = hol?.linhas.find((l) => CODIGOS_VENCIMENTO.has(l.codigo));
    if (ipmVenc) codigosTratados.add(`PROVENTO:${ipmVenc.codigo}`);
    if (sistVenc) codigosTratados.add(`PROVENTO:${sistVenc.codigo}`);

    const horasIpm = ipmVenc?.referencia ?? 0;
    const horasSist = lanc.horasTrabalhadas ?? sistVenc?.referencia ?? horasPadrao;
    if (ipmVenc && Math.abs(horasIpm - horasSist) >= 0.01) {
      difs.push({
        id: `${emp.id}-horas`,
        employeeId: emp.id,
        matricula: emp.matricula,
        nomeServidor: emp.nome,
        escopo: "LANCAMENTO_MENSAL",
        codigoRubrica: ipmVenc.codigo,
        descricao: `${ipmVenc.descricao} (Horas Trabalhadas)`,
        valorSistema: sistVenc?.valor ?? 0,
        valorIpm: ipmVenc.valor,
        diferenca: round2(ipmVenc.valor - (sistVenc?.valor ?? 0)),
        detalheSistema: `${fmtNum(horasSist)}h (${fmtMoeda(sistVenc?.valor ?? 0)})`,
        detalheIpm: `${fmtNum(horasIpm)}h (${fmtMoeda(ipmVenc.valor)})`,
        acaoResumo: `Ajustar horas trabalhadas em ${competencia} para ${fmtNum(horasIpm)}h`,
        recomendadoPorPadrao: true,
        payload: { tipo: "ATUALIZAR_HORAS", employeeId: emp.id, horasTrabalhadas: horasIpm },
      });
    } else if (ipmVenc && sistVenc && Math.abs(ipmVenc.valor - sistVenc.valor) >= 0.02) {
      // Horas iguais, mas valor diferente (ex.: padrão/progressão mudou)
      difs.push({
        id: `${emp.id}-venc-val-${ipmVenc.codigo}`,
        employeeId: emp.id,
        matricula: emp.matricula,
        nomeServidor: emp.nome,
        escopo: "LANCAMENTO_MENSAL",
        codigoRubrica: ipmVenc.codigo,
        descricao: `${ipmVenc.descricao} (Valor divergente p/ mesmas horas)`,
        valorSistema: sistVenc.valor,
        valorIpm: ipmVenc.valor,
        diferenca: round2(ipmVenc.valor - sistVenc.valor),
        detalheSistema: `${fmtNum(horasSist)}h • ${fmtMoeda(sistVenc.valor)}`,
        detalheIpm: `${fmtNum(horasIpm)}h • ${fmtMoeda(ipmVenc.valor)}`,
        acaoResumo: `Substituir ${ipmVenc.codigo} no mês por ${fmtMoeda(ipmVenc.valor)}`,
        recomendadoPorPadrao: false,
        payload: {
          tipo: "ADICIONAR_LINHA_MANUAL",
          employeeId: emp.id,
          excluirCodigoAutomatico: true,
          linha: {
            codigo: ipmVenc.codigo,
            descricao: ipmVenc.descricao,
            tipo: "PROVENTO",
            referencia: ipmVenc.referencia,
            valor: ipmVenc.valor,
            incidePrevidencia: emp.regime !== "ESTAGIARIO",
            incideIrrf: emp.regime !== "ESTAGIARIO",
            origem: "MANUAL",
          },
        },
      });
    }

    // B) Auxílio-Doença Art. 118 (Cód. 1081)
    const ipm1081 = recibo.linhas.find((l) => l.codigo === "1081");
    const sist1081 = hol?.linhas.find((l) => l.codigo === "1081");
    codigosTratados.add("PROVENTO:1081");
    const h1081Ipm = ipm1081?.referencia ?? 0;
    const h1081Sist = lanc.horasAuxilioDoencaArt118 ?? sist1081?.referencia ?? 0;
    if (
      Math.abs(h1081Ipm - h1081Sist) >= 0.01 ||
      (ipm1081 && !sist1081) ||
      (!ipm1081 && sist1081)
    ) {
      difs.push({
        id: `${emp.id}-1081`,
        employeeId: emp.id,
        matricula: emp.matricula,
        nomeServidor: emp.nome,
        escopo: "LANCAMENTO_MENSAL",
        codigoRubrica: "1081",
        descricao: "Auxílio-Doença Art. 118 LC 44/2014",
        valorSistema: sist1081?.valor ?? 0,
        valorIpm: ipm1081?.valor ?? 0,
        diferenca: round2((ipm1081?.valor ?? 0) - (sist1081?.valor ?? 0)),
        detalheSistema: `${fmtNum(h1081Sist)}h`,
        detalheIpm: `${fmtNum(h1081Ipm)}h`,
        acaoResumo: `Ajustar horas de Auxílio-Doença (Art. 118) para ${fmtNum(h1081Ipm)}h`,
        recomendadoPorPadrao: true,
        payload: {
          tipo: "ATUALIZAR_AUXILIO_DOENCA",
          employeeId: emp.id,
          horasAuxilioDoencaArt118: h1081Ipm,
        },
      });
    }

    // C) Gratificação Comissão Art. 88 (Cód. 1086)
    const ipm1086 = recibo.linhas.find((l) => l.codigo === "1086" && l.tipo === "PROVENTO");
    const sist1086 = hol?.linhas.find((l) => l.codigo === "1086" && l.tipo === "PROVENTO");
    codigosTratados.add("PROVENTO:1086");
    const atasIpm = ipm1086?.referencia ?? 0;
    const atasSist = lanc.atasComissaoArt88 ?? sist1086?.referencia ?? 0;
    if (
      Math.abs(atasIpm - atasSist) >= 0.01 ||
      (ipm1086 && !sist1086) ||
      (!ipm1086 && sist1086)
    ) {
      difs.push({
        id: `${emp.id}-1086`,
        employeeId: emp.id,
        matricula: emp.matricula,
        nomeServidor: emp.nome,
        escopo: "LANCAMENTO_MENSAL",
        codigoRubrica: "1086",
        descricao: "Gratificação Participação Comissão Art. 88",
        valorSistema: sist1086?.valor ?? 0,
        valorIpm: ipm1086?.valor ?? 0,
        diferenca: round2((ipm1086?.valor ?? 0) - (sist1086?.valor ?? 0)),
        detalheSistema: `${atasSist} ata(s) • ${fmtMoeda(sist1086?.valor ?? 0)}`,
        detalheIpm: `${atasIpm} ata(s) • ${fmtMoeda(ipm1086?.valor ?? 0)}`,
        acaoResumo: `Ajustar atas de comissão em ${competencia} para ${atasIpm} ata(s)`,
        recomendadoPorPadrao: true,
        payload: {
          tipo: "ATUALIZAR_COMISSAO_ATAS",
          employeeId: emp.id,
          atasComissaoArt88: atasIpm,
        },
      });
    }

    // D) Diárias (Cód. 1160 Provento + 1161 Desconto espelhado)
    const ipm1160 = recibo.linhas.find((l) => l.codigo === "1160");
    const sist1160 = hol?.linhas.find((l) => l.codigo === "1160");
    codigosTratados.add("PROVENTO:1160");
    codigosTratados.add("DESCONTO:1161");
    const diariasIpm = ipm1160?.valor ?? 0;
    const diariasSist = lanc.diariasValor ?? sist1160?.valor ?? 0;
    if (Math.abs(diariasIpm - diariasSist) >= 0.01) {
      difs.push({
        id: `${emp.id}-diarias`,
        employeeId: emp.id,
        matricula: emp.matricula,
        nomeServidor: emp.nome,
        escopo: "LANCAMENTO_MENSAL",
        codigoRubrica: "1160/1161",
        descricao: "Diárias (Provento + Desconto demonstrativo)",
        valorSistema: diariasSist,
        valorIpm: diariasIpm,
        diferenca: round2(diariasIpm - diariasSist),
        detalheSistema: fmtMoeda(diariasSist),
        detalheIpm: fmtMoeda(diariasIpm),
        acaoResumo: `Atualizar valor de diárias no mês para ${fmtMoeda(diariasIpm)}`,
        recomendadoPorPadrao: true,
        payload: { tipo: "ATUALIZAR_DIARIAS", employeeId: emp.id, diariasValor: diariasIpm },
      });
    }

    // E) Coparticipação Saúde (Cód. 190)
    const ipm190 = recibo.linhas.find((l) => l.codigo === "190");
    const sist190 = hol?.linhas.find((l) => l.codigo === "190");
    codigosTratados.add("DESCONTO:190");
    const copartIpm = ipm190?.valor ?? 0;
    const copartSist = lanc.despesasCoparticipacaoSaude ?? sist190?.valor ?? 0;
    if (Math.abs(copartIpm - copartSist) >= 0.01) {
      difs.push({
        id: `${emp.id}-190`,
        employeeId: emp.id,
        matricula: emp.matricula,
        nomeServidor: emp.nome,
        escopo: "LANCAMENTO_MENSAL",
        codigoRubrica: "190",
        descricao: "Despesas / Coparticipação Plano de Saúde",
        valorSistema: copartSist,
        valorIpm: copartIpm,
        diferenca: round2(copartIpm - copartSist),
        detalheSistema: fmtMoeda(copartSist),
        detalheIpm: fmtMoeda(copartIpm),
        acaoResumo: `Atualizar coparticipação no mês para ${fmtMoeda(copartIpm)}`,
        recomendadoPorPadrao: true,
        payload: {
          tipo: "ATUALIZAR_COPARTICIPACAO",
          employeeId: emp.id,
          despesasCoparticipacaoSaude: copartIpm,
        },
      });
    }

    // F) Anuênio (12) e Capacitação (26)
    if (emp.regime === "ESTATUTARIO") {
      const ipm12 = recibo.linhas.find((l) => l.codigo === "12");
      const sist12 = hol?.linhas.find((l) => l.codigo === "12");
      codigosTratados.add("PROVENTO:12");
      const pct12Ipm = ipm12?.referencia ?? 0;
      const pct12Sist = hol?.anuenioPctAplicado ?? emp.anuenioPct;
      if (Math.abs(pct12Ipm - pct12Sist) >= 0.01 && (ipm12 || sist12)) {
        difs.push({
          id: `${emp.id}-12`,
          employeeId: emp.id,
          matricula: emp.matricula,
          nomeServidor: emp.nome,
          escopo: "CADASTRO_SERVIDOR",
          codigoRubrica: "12",
          descricao: "Anuênio (%)",
          valorSistema: sist12?.valor ?? 0,
          valorIpm: ipm12?.valor ?? 0,
          diferenca: round2((ipm12?.valor ?? 0) - (sist12?.valor ?? 0)),
          detalheSistema: `${pct12Sist.toFixed(2)}%`,
          detalheIpm: `${pct12Ipm.toFixed(2)}%`,
          acaoResumo: `Atualizar anuenioPct no cadastro para ${pct12Ipm.toFixed(2)}%`,
          recomendadoPorPadrao: true,
          payload: {
            tipo: "ATUALIZAR_CAMPO_CADASTRO",
            employeeId: emp.id,
            campo: "anuenioPct",
            valor: pct12Ipm,
          },
        });
      }

      const ipm26 = recibo.linhas.find((l) => l.codigo === "26");
      const sist26 = hol?.linhas.find((l) => l.codigo === "26");
      codigosTratados.add("PROVENTO:26");
      const pct26Ipm = ipm26?.referencia ?? 0;
      const pct26Sist = emp.capacitacaoPct;
      if (Math.abs(pct26Ipm - pct26Sist) >= 0.01 && (ipm26 || sist26)) {
        difs.push({
          id: `${emp.id}-26`,
          employeeId: emp.id,
          matricula: emp.matricula,
          nomeServidor: emp.nome,
          escopo: "CADASTRO_SERVIDOR",
          codigoRubrica: "26",
          descricao: "Adicional de Capacitação (%)",
          valorSistema: sist26?.valor ?? 0,
          valorIpm: ipm26?.valor ?? 0,
          diferenca: round2((ipm26?.valor ?? 0) - (sist26?.valor ?? 0)),
          detalheSistema: `${pct26Sist.toFixed(2)}%`,
          detalheIpm: `${pct26Ipm.toFixed(2)}%`,
          acaoResumo: `Atualizar capacitacaoPct no cadastro para ${pct26Ipm.toFixed(2)}%`,
          recomendadoPorPadrao: true,
          payload: {
            tipo: "ATUALIZAR_CAMPO_CADASTRO",
            employeeId: emp.id,
            campo: "capacitacaoPct",
            valor: pct26Ipm,
          },
        });
      }

      // Formações (27, 121, 980, 981, 982, 983)
      for (const [cod, meta] of Object.entries(mapFormacaoPorCodigo)) {
        codigosTratados.add(`PROVENTO:${cod}`);
        const lIpm = recibo.linhas.find((l) => l.codigo === cod);
        const lSist = hol?.linhas.find((l) => l.codigo === cod);
        const pctIpm = lIpm?.referencia ?? 0;
        const pctSist = Number(emp[meta.campo] || 0);
        if (Math.abs(pctIpm - pctSist) >= 0.01 && (lIpm || lSist)) {
          difs.push({
            id: `${emp.id}-form-${cod}`,
            employeeId: emp.id,
            matricula: emp.matricula,
            nomeServidor: emp.nome,
            escopo: "CADASTRO_SERVIDOR",
            codigoRubrica: cod,
            descricao: meta.label,
            valorSistema: lSist?.valor ?? 0,
            valorIpm: lIpm?.valor ?? 0,
            diferenca: round2((lIpm?.valor ?? 0) - (lSist?.valor ?? 0)),
            detalheSistema: `${pctSist.toFixed(2)}%`,
            detalheIpm: `${pctIpm.toFixed(2)}%`,
            acaoResumo: `Atualizar ${meta.campo} no cadastro para ${pctIpm.toFixed(2)}%`,
            recomendadoPorPadrao: true,
            payload: {
              tipo: "ATUALIZAR_CAMPO_CADASTRO",
              employeeId: emp.id,
              campo: meta.campo,
              valor: pctIpm,
            },
          });
        }
      }

      // Função Gratificada (63 / 62 / 1106)
      const codsFg = new Set(tables.funcoesGratificadas.map((f) => f.codigoRubrica));
      codsFg.add("63");
      codsFg.add("62");
      codsFg.add("1106");
      for (const c of codsFg) codigosTratados.add(`PROVENTO:${c}`);
      const fgIpm = recibo.linhas.find((l) => l.tipo === "PROVENTO" && codsFg.has(l.codigo));
      const fgSist = hol?.linhas.find((l) => l.tipo === "PROVENTO" && codsFg.has(l.codigo));
      if (fgIpm?.codigo !== fgSist?.codigo) {
        const fgConfig = fgIpm
          ? tables.funcoesGratificadas.find((f) => f.codigoRubrica === fgIpm.codigo)
          : null;
        difs.push({
          id: `${emp.id}-fg`,
          employeeId: emp.id,
          matricula: emp.matricula,
          nomeServidor: emp.nome,
          escopo: "CADASTRO_SERVIDOR",
          codigoRubrica: fgIpm?.codigo || fgSist?.codigo || "FG",
          descricao: "Função Gratificada",
          valorSistema: fgSist?.valor ?? 0,
          valorIpm: fgIpm?.valor ?? 0,
          diferenca: round2((fgIpm?.valor ?? 0) - (fgSist?.valor ?? 0)),
          detalheSistema: fgSist ? `${emp.funcaoGratificadaCodigo || fgSist.codigo} (${fmtMoeda(fgSist.valor)})` : "Sem FG",
          detalheIpm: fgIpm ? `${fgConfig?.codigo || fgIpm.descricao} (${fmtMoeda(fgIpm.valor)})` : "Sem FG",
          acaoResumo: fgConfig
            ? `Definir Função Gratificada como ${fgConfig.codigo}`
            : fgIpm
            ? `Adicionar FG ${fgIpm.codigo} manualmente no mês`
            : "Remover Função Gratificada do cadastro",
          recomendadoPorPadrao: true,
          payload:
            fgIpm && !fgConfig
              ? {
                  tipo: "ADICIONAR_LINHA_MANUAL",
                  employeeId: emp.id,
                  linha: {
                    codigo: fgIpm.codigo,
                    descricao: fgIpm.descricao,
                    tipo: "PROVENTO",
                    referencia: fgIpm.referencia,
                    valor: fgIpm.valor,
                    incidePrevidencia: false,
                    incideIrrf: true,
                    origem: "MANUAL",
                  },
                }
              : {
                  tipo: "ATUALIZAR_CAMPO_CADASTRO",
                  employeeId: emp.id,
                  campo: "funcaoGratificadaCodigo",
                  valor: fgConfig ? fgConfig.codigo : null,
                },
        });
      }
    }

    // G) Auxílio Saúde Art. 93 (Cód. 187)
    codigosTratados.add("PROVENTO:187");
    const ipm187 = recibo.linhas.find((l) => l.codigo === "187");
    const sist187 = hol?.linhas.find((l) => l.codigo === "187");
    if (Math.abs((ipm187?.valor ?? 0) - (sist187?.valor ?? 0)) >= 0.02) {
      const fatorRem = Math.min(1, Math.max(0.01, (horasIpm + h1081Ipm) / horasPadrao));
      const valCheioIpm = ipm187 ? round2(ipm187.valor / fatorRem) : 0;
      difs.push({
        id: `${emp.id}-187`,
        employeeId: emp.id,
        matricula: emp.matricula,
        nomeServidor: emp.nome,
        escopo: "CADASTRO_SERVIDOR",
        codigoRubrica: "187",
        descricao: "Auxílio Saúde Art. 93 LC 44/2014",
        valorSistema: sist187?.valor ?? 0,
        valorIpm: ipm187?.valor ?? 0,
        diferenca: round2((ipm187?.valor ?? 0) - (sist187?.valor ?? 0)),
        detalheSistema: fmtMoeda(sist187?.valor ?? 0),
        detalheIpm: fmtMoeda(ipm187?.valor ?? 0),
        acaoResumo: ipm187
          ? `Atualizar Aux. Saúde no cadastro (valor fixo ${fmtMoeda(valCheioIpm)})`
          : "Desativar Aux. Saúde no cadastro (NENHUM)",
        recomendadoPorPadrao: true,
        payload: {
          tipo: "ATUALIZAR_CAMPO_CADASTRO",
          employeeId: emp.id,
          campo: "auxilioSaudeValorPlanoMensal",
          valor: valCheioIpm,
        },
      });
    }

    // H) Auxílio Alimentação (Cód. 258) — se divergir além das horas
    codigosTratados.add("PROVENTO:258");
    const ipm258 = recibo.linhas.find((l) => l.codigo === "258");
    const sist258 = hol?.linhas.find((l) => l.codigo === "258");
    if (ipm258 && !sist258 && !emp.recebeAuxilioAlimentacao) {
      difs.push({
        id: `${emp.id}-258-enable`,
        employeeId: emp.id,
        matricula: emp.matricula,
        nomeServidor: emp.nome,
        escopo: "CADASTRO_SERVIDOR",
        codigoRubrica: "258",
        descricao: "Auxílio Alimentação",
        valorSistema: 0,
        valorIpm: ipm258.valor,
        diferenca: ipm258.valor,
        detalheSistema: "Desativado no cadastro",
        detalheIpm: fmtMoeda(ipm258.valor),
        acaoResumo: "Ativar recebimento de Auxílio Alimentação no cadastro",
        recomendadoPorPadrao: true,
        payload: {
          tipo: "ATUALIZAR_CAMPO_CADASTRO",
          employeeId: emp.id,
          campo: "recebeAuxilioAlimentacao",
          valor: true,
        },
      });
    } else if (!ipm258 && sist258) {
      difs.push({
        id: `${emp.id}-258-disable`,
        employeeId: emp.id,
        matricula: emp.matricula,
        nomeServidor: emp.nome,
        escopo: "LANCAMENTO_MENSAL",
        codigoRubrica: "258",
        descricao: "Auxílio Alimentação ausente no PDF IPM",
        valorSistema: sist258.valor,
        valorIpm: 0,
        diferenca: -sist258.valor,
        detalheSistema: fmtMoeda(sist258.valor),
        detalheIpm: "Ausente",
        acaoResumo: `Excluir rubrica 258 somente em ${competencia}`,
        recomendadoPorPadrao: true,
        payload: { tipo: "EXCLUIR_RUBRICA_MES", employeeId: emp.id, codigoRubrica: "258" },
      });
    } else if (ipm258 && sist258) {
      // Só sinaliza se a diferença não for explicada pela alteração de horas já detectada
      const horasMudaram = Math.abs(horasIpm - horasSist) >= 0.01 || Math.abs(h1081Ipm - h1081Sist) >= 0.01;
      if (!horasMudaram && Math.abs(ipm258.valor - sist258.valor) >= 0.02) {
        difs.push({
          id: `${emp.id}-258-val`,
          employeeId: emp.id,
          matricula: emp.matricula,
          nomeServidor: emp.nome,
          escopo: "LANCAMENTO_MENSAL",
          codigoRubrica: "258",
          descricao: "Auxílio Alimentação (Valor divergente)",
          valorSistema: sist258.valor,
          valorIpm: ipm258.valor,
          diferenca: round2(ipm258.valor - sist258.valor),
          detalheSistema: fmtMoeda(sist258.valor),
          detalheIpm: fmtMoeda(ipm258.valor),
          acaoResumo: `Substituir Aux. Alimentação no mês por ${fmtMoeda(ipm258.valor)}`,
          recomendadoPorPadrao: true,
          payload: {
            tipo: "ADICIONAR_LINHA_MANUAL",
            employeeId: emp.id,
            excluirCodigoAutomatico: true,
            linha: {
              codigo: "258",
              descricao: "Auxilio Alimentacao",
              tipo: "PROVENTO",
              referencia: ipm258.referencia,
              valor: ipm258.valor,
              incidePrevidencia: false,
              incideIrrf: false,
              origem: "MANUAL",
            },
          },
        });
      }
    }

    // I) Descontos cadastrais fixos: Associação (120), Odonto (182), ASPMI (1082, 188, 976)
    const descontosCad: Array<{
      cod: string;
      label: string;
      campo: keyof Employee;
      isBool?: boolean;
    }> = [
      { cod: "120", label: "Mensalidade Associação", campo: "mensalidadeAssociacao", isBool: true },
      { cod: "182", label: "Desconto Plano Odontológico", campo: "planoOdontoValor" },
      { cod: "1082", label: "Plano de Saúde ASPMI Titular", campo: "planoSaudeAspmiTitularValor" },
      { cod: "188", label: "Dependente Plano Saúde 1", campo: "planoSaudeDep1Valor" },
      { cod: "976", label: "Dependente Plano Saúde 2", campo: "planoSaudeDep2Valor" },
    ];
    for (const d of descontosCad) {
      codigosTratados.add(`DESCONTO:${d.cod}`);
      const lIpm = recibo.linhas.find((l) => l.tipo === "DESCONTO" && l.codigo === d.cod);
      const lSist = hol?.linhas.find((l) => l.tipo === "DESCONTO" && l.codigo === d.cod);
      const vIpm = lIpm?.valor ?? 0;
      const vSist = lSist?.valor ?? 0;
      if (Math.abs(vIpm - vSist) >= 0.02) {
        difs.push({
          id: `${emp.id}-cad-${d.cod}`,
          employeeId: emp.id,
          matricula: emp.matricula,
          nomeServidor: emp.nome,
          escopo: "CADASTRO_SERVIDOR",
          codigoRubrica: d.cod,
          descricao: d.label,
          valorSistema: vSist,
          valorIpm: vIpm,
          diferenca: round2(vIpm - vSist),
          detalheSistema: fmtMoeda(vSist),
          detalheIpm: fmtMoeda(vIpm),
          acaoResumo: d.isBool
            ? `${lIpm ? "Ativar" : "Desativar"} ${d.label} no cadastro`
            : `Atualizar ${d.label} no cadastro para ${fmtMoeda(vIpm)}`,
          recomendadoPorPadrao: true,
          payload: {
            tipo: "ATUALIZAR_CAMPO_CADASTRO",
            employeeId: emp.id,
            campo: d.campo,
            valor: d.isBool ? Boolean(lIpm) : vIpm,
          },
        });
      }
    }

    // J) Empréstimos Consignados
    const codsEmprestimoPresentes = new Set<string>();
    for (const l of recibo.linhas) {
      if (l.tipo === "DESCONTO" && CODIGOS_CONSIGNADOS.has(l.codigo)) {
        codsEmprestimoPresentes.add(l.codigo);
      }
    }
    if (hol) {
      for (const l of hol.linhas) {
        if (l.tipo === "DESCONTO" && CODIGOS_CONSIGNADOS.has(l.codigo)) {
          codsEmprestimoPresentes.add(l.codigo);
        }
      }
    }
    for (const cod of codsEmprestimoPresentes) {
      codigosTratados.add(`DESCONTO:${cod}`);
      const lIpm = recibo.linhas.find((l) => l.tipo === "DESCONTO" && l.codigo === cod);
      const lSist = hol?.linhas.find((l) => l.tipo === "DESCONTO" && l.codigo === cod);
      const loanDb = empLoans.find((em) => em.codigoRubrica === cod);
      const parcIpm = lIpm ? extrairParcelaDescricao(lIpm.descricao) : null;
      const parcSist = lSist ? extrairParcelaDescricao(lSist.descricao) : null;

      const valDif = Math.abs((lIpm?.valor ?? 0) - (lSist?.valor ?? 0)) >= 0.02;
      const parcDif =
        Boolean(lIpm && lSist) &&
        Boolean(
          parcIpm &&
            parcSist &&
            (parcIpm.parcelaAtual !== parcSist.parcelaAtual ||
              parcIpm.totalParcelas !== parcSist.totalParcelas)
        );
      if (valDif || parcDif) {
        difs.push({
          id: `${emp.id}-emp-${cod}`,
          employeeId: emp.id,
          matricula: emp.matricula,
          nomeServidor: emp.nome,
          escopo: "EMPRESTIMO",
          codigoRubrica: cod,
          descricao: lIpm?.descricao || lSist?.descricao || `Empréstimo Cód. ${cod}`,
          valorSistema: lSist?.valor ?? 0,
          valorIpm: lIpm?.valor ?? 0,
          diferenca: round2((lIpm?.valor ?? 0) - (lSist?.valor ?? 0)),
          detalheSistema: lSist ? `${lSist.descricao} • ${fmtMoeda(lSist.valor)}` : "Não lançado",
          detalheIpm: lIpm ? `${lIpm.descricao} • ${fmtMoeda(lIpm.valor)}` : "Quitado / Ausente",
          acaoResumo: lIpm
            ? `${loanDb ? "Atualizar" : "Cadastrar"} empréstimo ${cod} (${fmtMoeda(lIpm.valor)}${
                parcIpm ? ` • parcela ${parcIpm.parcelaAtual}/${parcIpm.totalParcelas}` : ""
              })`
            : `Desativar empréstimo ${cod} (ausente no PDF IPM)`,
          recomendadoPorPadrao: true,
          payload: {
            tipo: "ATUALIZAR_EMPRESTIMO",
            employeeId: emp.id,
            emprestimoId: loanDb?.id,
            codigoRubrica: cod,
            descricaoBanco: parcIpm?.descricaoBanco || loanDb?.descricaoBanco || lIpm?.descricao || `Empréstimo ${cod}`,
            valorParcela: lIpm?.valor ?? loanDb?.valorParcela ?? 0,
            parcelaAtual: parcIpm?.parcelaAtual ?? loanDb?.parcelaAtual ?? 1,
            totalParcelas: parcIpm?.totalParcelas ?? loanDb?.totalParcelas ?? 1,
            ativo: Boolean(lIpm),
          },
        });
      }
    }

    // K) Demais rubricas presentes no PDF IPM (ex.: 1239 Abono Natal, 92 Devolução Diária, 952 Falta, 1012 Abate teto)
    for (const [key, linhasIpm] of ipmMap.entries()) {
      if (codigosTratados.has(key)) continue;
      const [tipoStr, codigo] = key.split(":");
      if (codigo === "528" || codigo === "564" || codigo === "531") continue; // tratados depois

      const lIpm = linhasIpm[0];
      const lSist = sistMap.get(key)?.[0];
      if (!lSist) {
        const inc = inferirIncidenciasRubricaExtra(lIpm, recibo, hol);
        difs.push({
          id: `${emp.id}-extra-${tipoStr}-${codigo}`,
          employeeId: emp.id,
          matricula: emp.matricula,
          nomeServidor: emp.nome,
          escopo: "LANCAMENTO_MENSAL",
          codigoRubrica: codigo,
          descricao: `${lIpm.descricao} (Extra no PDF IPM)`,
          valorSistema: 0,
          valorIpm: lIpm.valor,
          diferenca: lIpm.tipo === "PROVENTO" ? lIpm.valor : -lIpm.valor,
          detalheSistema: "Ausente no sistema",
          detalheIpm: `${lIpm.tipo} • Ref. ${fmtNum(lIpm.referencia)} • ${fmtMoeda(lIpm.valor)}`,
          acaoResumo: `Adicionar linha manual ${codigo} (${fmtMoeda(lIpm.valor)}) em ${competencia}${
            lIpm.tipo === "PROVENTO"
              ? ` [Prev: ${inc.incidePrevidencia ? "Sim" : "Não"}, IRRF: ${inc.incideIrrf ? "Sim" : "Não"}]`
              : ""
          }`,
          recomendadoPorPadrao: true,
          payload: {
            tipo: "ADICIONAR_LINHA_MANUAL",
            employeeId: emp.id,
            linha: {
              codigo: lIpm.codigo,
              descricao: lIpm.descricao,
              tipo: lIpm.tipo,
              referencia: lIpm.referencia,
              valor: lIpm.valor,
              incidePrevidencia: inc.incidePrevidencia,
              incideIrrf: inc.incideIrrf,
              origem: "MANUAL",
            },
          },
        });
      } else if (Math.abs(lIpm.valor - lSist.valor) >= 0.02) {
        difs.push({
          id: `${emp.id}-diff-${tipoStr}-${codigo}`,
          employeeId: emp.id,
          matricula: emp.matricula,
          nomeServidor: emp.nome,
          escopo: "LANCAMENTO_MENSAL",
          codigoRubrica: codigo,
          descricao: lIpm.descricao,
          valorSistema: lSist.valor,
          valorIpm: lIpm.valor,
          diferenca: round2(lIpm.valor - lSist.valor),
          detalheSistema: fmtMoeda(lSist.valor),
          detalheIpm: fmtMoeda(lIpm.valor),
          acaoResumo: `Substituir ${codigo} no mês para ${fmtMoeda(lIpm.valor)}`,
          recomendadoPorPadrao: true,
          payload: {
            tipo: "ADICIONAR_LINHA_MANUAL",
            employeeId: emp.id,
            excluirCodigoAutomatico: true,
            linha: {
              codigo: lIpm.codigo,
              descricao: lIpm.descricao,
              tipo: lIpm.tipo,
              referencia: lIpm.referencia,
              valor: lIpm.valor,
              incidePrevidencia: lSist.incidePrevidencia,
              incideIrrf: lSist.incideIrrf,
              origem: "MANUAL",
            },
          },
        });
      }
      codigosTratados.add(key);
    }

    // L) Demais rubricas no sistema ausentes no PDF IPM
    for (const [key, linhasSist] of sistMap.entries()) {
      if (codigosTratados.has(key)) continue;
      const [tipoStr, codigo] = key.split(":");
      if (codigo === "528" || codigo === "564" || codigo === "531") continue;
      const lSist = linhasSist[0];
      difs.push({
        id: `${emp.id}-ausente-${tipoStr}-${codigo}`,
        employeeId: emp.id,
        matricula: emp.matricula,
        nomeServidor: emp.nome,
        escopo: "LANCAMENTO_MENSAL",
        codigoRubrica: codigo,
        descricao: `${lSist.descricao} (Ausente no PDF IPM)`,
        valorSistema: lSist.valor,
        valorIpm: 0,
        diferenca: lSist.tipo === "PROVENTO" ? -lSist.valor : lSist.valor,
        detalheSistema: fmtMoeda(lSist.valor),
        detalheIpm: "Ausente no PDF IPM",
        acaoResumo: `Excluir rubrica ${codigo} somente em ${competencia}`,
        recomendadoPorPadrao: true,
        payload: {
          tipo: "EXCLUIR_RUBRICA_MES",
          employeeId: emp.id,
          codigoRubrica: codigo,
        },
      });
    }

    // M) Impostos: INSS (528) / IPESI (564) e IRRF (531)
    const temOutrasDivergencias = difs.length > 0;
    const codPrev = emp.regime === "ESTATUTARIO" ? "564" : "528";
    const ipmPrev = recibo.linhas.find((l) => l.codigo === "528" || l.codigo === "564");
    const sistPrev = hol?.linhas.find((l) => l.codigo === "528" || l.codigo === "564");
    if (Math.abs((ipmPrev?.valor ?? 0) - (sistPrev?.valor ?? 0)) >= 0.02) {
      difs.push({
        id: `${emp.id}-prev`,
        employeeId: emp.id,
        matricula: emp.matricula,
        nomeServidor: emp.nome,
        escopo: "IMPOSTO_MANUAL",
        codigoRubrica: ipmPrev?.codigo || sistPrev?.codigo || codPrev,
        descricao: ipmPrev?.descricao || sistPrev?.descricao || "Previdência",
        valorSistema: sistPrev?.valor ?? 0,
        valorIpm: ipmPrev?.valor ?? 0,
        diferenca: round2((ipmPrev?.valor ?? 0) - (sistPrev?.valor ?? 0)),
        detalheSistema: fmtMoeda(sistPrev?.valor ?? 0),
        detalheIpm: fmtMoeda(ipmPrev?.valor ?? 0),
        acaoResumo: temOutrasDivergencias
          ? `Será recalculado ao aplicar os outros itens (ou force ${fmtMoeda(ipmPrev?.valor ?? 0)})`
          : `Forçar override manual de previdência em ${competencia} p/ ${fmtMoeda(ipmPrev?.valor ?? 0)}`,
        recomendadoPorPadrao: !temOutrasDivergencias,
        payload: {
          tipo: "OVERRIDE_INSS",
          employeeId: emp.id,
          valor: ipmPrev ? ipmPrev.valor : 0,
        },
      });
    }

    const ipmIrrf = recibo.linhas.find((l) => l.codigo === "531");
    const sistIrrf = hol?.linhas.find((l) => l.codigo === "531");
    if (Math.abs((ipmIrrf?.valor ?? 0) - (sistIrrf?.valor ?? 0)) >= 0.02) {
      difs.push({
        id: `${emp.id}-irrf`,
        employeeId: emp.id,
        matricula: emp.matricula,
        nomeServidor: emp.nome,
        escopo: "IMPOSTO_MANUAL",
        codigoRubrica: "531",
        descricao: "IRRF",
        valorSistema: sistIrrf?.valor ?? 0,
        valorIpm: ipmIrrf?.valor ?? 0,
        diferenca: round2((ipmIrrf?.valor ?? 0) - (sistIrrf?.valor ?? 0)),
        detalheSistema: fmtMoeda(sistIrrf?.valor ?? 0),
        detalheIpm: fmtMoeda(ipmIrrf?.valor ?? 0),
        acaoResumo: temOutrasDivergencias
          ? `Será recalculado ao aplicar os outros itens (ou force ${fmtMoeda(ipmIrrf?.valor ?? 0)})`
          : `Forçar override manual de IRRF em ${competencia} p/ ${fmtMoeda(ipmIrrf?.valor ?? 0)}`,
        recomendadoPorPadrao: !temOutrasDivergencias,
        payload: {
          tipo: "OVERRIDE_IRRF",
          employeeId: emp.id,
          valor: ipmIrrf ? ipmIrrf.valor : 0,
        },
      });
    }

    const provSist = hol?.totalProventos ?? 0;
    const descSist = hol?.totalDescontos ?? 0;
    const liqSist = hol?.salarioLiquido ?? 0;
    const difLiq = round2(recibo.salarioLiquido - liqSist);
    const difBruta = round2(recibo.totalProventos - provSist);

    diferencaBrutaTotal = round2(diferencaBrutaTotal + difBruta);
    diferencaLiquidaTotal = round2(diferencaLiquidaTotal + difLiq);

    const status = difs.length === 0 && Math.abs(difLiq) < 0.02 ? "CONFERIDO" : "DIVERGENTE";
    if (status === "CONFERIDO") totalConferidos++;
    else totalDivergentes++;

    servidores.push({
      chave: emp.id,
      employeeId: emp.id,
      matricula: emp.matricula,
      nome: emp.nome,
      cargo: emp.cargo,
      status,
      totalProventosSistema: provSist,
      totalProventosIpm: recibo.totalProventos,
      totalDescontosSistema: descSist,
      totalDescontosIpm: recibo.totalDescontos,
      liquidoSistema: liqSist,
      liquidoIpm: recibo.salarioLiquido,
      diferencaLiquida: difLiq,
      diferencas: difs,
    });
  }

  // 2. Servidores ativos na folha do sistema, mas AUSENTES no PDF da IPM
  const dataDeslSugerida = ultimoDiaMesAnterior(competencia);
  for (const hol of holeritesSistema) {
    if (empCasadosIds.has(hol.employeeId)) continue;
    totalAusentesNoPdf++;
    diferencaBrutaTotal = round2(diferencaBrutaTotal - hol.totalProventos);
    diferencaLiquidaTotal = round2(diferencaLiquidaTotal - hol.salarioLiquido);

    servidores.push({
      chave: `ausente-${hol.employeeId}`,
      employeeId: hol.employeeId,
      matricula: hol.matricula,
      nome: hol.nome,
      cargo: hol.cargo,
      status: "AUSENTE_NO_PDF",
      totalProventosSistema: hol.totalProventos,
      totalProventosIpm: 0,
      totalDescontosSistema: hol.totalDescontos,
      totalDescontosIpm: 0,
      liquidoSistema: hol.salarioLiquido,
      liquidoIpm: 0,
      diferencaLiquida: -hol.salarioLiquido,
      diferencas: [
        {
          id: `ausente-${hol.employeeId}`,
          employeeId: hol.employeeId,
          matricula: hol.matricula,
          nomeServidor: hol.nome,
          escopo: "DESLIGAMENTO_SERVIDOR",
          codigoRubrica: "DESL",
          descricao: "Servidor presente no sistema, ausente no PDF IPM",
          valorSistema: hol.salarioLiquido,
          valorIpm: 0,
          diferenca: -hol.salarioLiquido,
          detalheSistema: `Ativo na folha ${competencia} (${fmtMoeda(hol.salarioLiquido)})`,
          detalheIpm: "Não consta no PDF enviado",
          acaoResumo: `Registrar desligamento em ${dataDeslSugerida} (preserva competências anteriores)`,
          recomendadoPorPadrao: false,
          payload: {
            tipo: "DESLIGAR_SERVIDOR_COMPETENCIA",
            employeeId: hol.employeeId,
            dataDesligamento: dataDeslSugerida,
          },
        },
      ],
    });
  }

  // Ordenar: NOVO_NO_PDF e AUSENTE_NO_PDF e DIVERGENTE primeiro, CONFERIDO por último
  const pesoStatus: Record<ResumoServidorConferenciaIpm["status"], number> = {
    NOVO_NO_PDF: 0,
    AUSENTE_NO_PDF: 1,
    DIVERGENTE: 2,
    CONFERIDO: 3,
  };
  servidores.sort((a, b) => {
    const pDiff = pesoStatus[a.status] - pesoStatus[b.status];
    if (pDiff !== 0) return pDiff;
    return a.nome.localeCompare(b.nome, "pt-BR");
  });

  return {
    competencia,
    totalPaginasPdf: totalPaginasPdf ?? recibos.length,
    totalRecibosExtraidos: recibos.length,
    recibosInconsistentes: recibos.filter((r) => !r.consistente).length,
    totalConferidos,
    totalDivergentes,
    totalNovosNoPdf,
    totalAusentesNoPdf,
    diferencaBrutaTotal,
    diferencaLiquidaTotal,
    diferencasGlobais,
    servidores,
  };
}
