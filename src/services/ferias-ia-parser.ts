import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { PeriodoControleFeriasLicenca, TipoControleFeriasLicenca } from "@/core/types";

const execFileAsync = promisify(execFile);

const MODELOS_GEMINI = [
  "gemini-flash-lite-latest",
  "gemini-flash-latest",
] as const;

export interface ResultadoLeituraPortariaFeriasIA {
  origem: "GEMINI_IA" | "REGEX_FALLBACK";
  modeloUsado: string | null;
  tipo: TipoControleFeriasLicenca;
  status: "VIGENTE" | "RETIFICADA" | "HISTORICO";
  inicioAquisitivo: string | null;
  fimAquisitivo: string | null;
  periodoIdSugerido: string | null;
  inicioGozo: string | null;
  fimGozo: string | null;
  diasGozo: number;
  diasPecunia: number;
  saldoRemanescenteAposAto: number | null;
  antecipacao13: boolean;
  numeroPortariaAlteradaOuRevogada: string | null;
  resumoIa: string;
}

export interface ParamsAnalisePortariaFeriasIA {
  numeroPortaria: string;
  dataAto: string;
  ementa: string;
  observacaoSapl?: string | null;
  urlPdf?: string | null;
  tipoSugerido: TipoControleFeriasLicenca;
  servidorNome: string;
  periodosDoServidor: PeriodoControleFeriasLicenca[];
}

function isIsoDate(val: unknown): val is string {
  return typeof val === "string" && /^\d{4}-\d{2}-\d{2}$/.test(val);
}

function brDateToIso(br: string): string | null {
  const m = br.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
  if (!m) return null;
  return `${m[3]}-${m[2]}-${m[1]}`;
}

function diffDaysInclusive(inicio: string, fim: string): number {
  const a = new Date(`${inicio}T12:00:00Z`).getTime();
  const b = new Date(`${fim}T12:00:00Z`).getTime();
  if (!Number.isFinite(a) || !Number.isFinite(b) || b < a) return 0;
  return Math.round((b - a) / 86_400_000) + 1;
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
      const resp = await fetch(u, {
        signal: AbortSignal.timeout(15_000),
      });
      if (resp.ok) {
        const ab = await resp.arrayBuffer();
        const buf = Buffer.from(ab);
        if (buf.length > 0 && buf.subarray(0, 5).toString("ascii") === "%PDF-") {
          buffer = buf;
          break;
        }
      }
    } catch {
      // tenta fallback
    }
  }

  if (!buffer) return null;

  let tmpDir: string | null = null;
  let textoExtraido = "";
  try {
    tmpDir = await mkdtemp(path.join(os.tmpdir(), "rh-ferias-ia-"));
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

function casarPeriodoId(
  periodos: PeriodoControleFeriasLicenca[],
  tipo: TipoControleFeriasLicenca,
  periodoIdIa: string | null,
  inicioAq: string | null,
  fimAq: string | null
): string | null {
  const mesmos = periodos.filter((p) => p.tipo === tipo);
  if (mesmos.length === 0) return null;

  if (periodoIdIa && mesmos.some((p) => p.id === periodoIdIa)) {
    return periodoIdIa;
  }

  if (inicioAq) {
    // Correspondência exata
    const exato = mesmos.find(
      (p) => p.inicioAquisitivo === inicioAq && (!fimAq || p.fimAquisitivo === fimAq)
    );
    if (exato) return exato.id;

    // Correspondência pelo ano/mês inicial do aquisitivo
    const porAnoMes = mesmos.find(
      (p) => p.inicioAquisitivo.slice(0, 7) === inicioAq.slice(0, 7)
    );
    if (porAnoMes) return porAnoMes.id;

    // Correspondência pelo ano inicial do aquisitivo
    const porAno = mesmos.find(
      (p) => p.inicioAquisitivo.slice(0, 4) === inicioAq.slice(0, 4)
    );
    if (porAno) return porAno.id;
  }

  if (fimAq) {
    const porFimAno = mesmos.find(
      (p) => p.fimAquisitivo.slice(0, 4) === fimAq.slice(0, 4)
    );
    if (porFimAno) return porFimAno.id;
  }

  // Fallback: primeiro período aberto com saldo > 0
  const abertos = [...mesmos]
    .filter((p) => p.diasSaldo > 0)
    .sort((a, b) => a.inicioAquisitivo.localeCompare(b.inicioAquisitivo));
  return abertos[0]?.id || mesmos[0].id;
}

function analisarComRegexFallback(
  params: ParamsAnalisePortariaFeriasIA,
  textoCompleto: string
): ResultadoLeituraPortariaFeriasIA {
  const low = textoCompleto
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();

  const isRevogacao =
    low.includes("revoga") ||
    low.includes("cancela") ||
    low.includes("torna sem efeito");
  const isLp =
    low.includes("licenca premio") ||
    low.includes("licenca-premio") ||
    params.tipoSugerido === "LICENCA_PREMIO";
  const tipo: TipoControleFeriasLicenca = isLp ? "LICENCA_PREMIO" : "FERIAS";

  // Extrai período aquisitivo
  let inicioAquisitivo: string | null = null;
  let fimAquisitivo: string | null = null;
  const mAq = low.match(
    /aquisitivo[^0-9]{0,25}(\d{2}\/\d{2}\/\d{4})\s*(?:a|ate|-)\s*(\d{2}\/\d{2}\/\d{4})/
  );
  if (mAq) {
    inicioAquisitivo = brDateToIso(mAq[1]);
    fimAquisitivo = brDateToIso(mAq[2]);
  }

  // Extrai período de gozo
  let inicioGozo: string | null = null;
  let fimGozo: string | null = null;
  const mGozo = low.match(
    /(?:a contar de|periodo de|de)\s+(\d{2}\/\d{2}\/\d{4})\s*(?:a|ate)\s*(\d{2}\/\d{2}\/\d{4})/
  );
  if (mGozo && mGozo[1] !== mAq?.[1]) {
    inicioGozo = brDateToIso(mGozo[1]);
    fimGozo = brDateToIso(mGozo[2]);
  }

  // Extrai dias de pecúnia e gozo
  let diasPecunia = 0;
  const mPec = low.match(
    /(\d{1,2})\s*(?:\([^)]+\)\s*)?dias?\s*(?:de\s+)?(?:abono\s+)?pecuni/
  );
  if (mPec) diasPecunia = Number(mPec[1]);

  let diasGozo = 0;
  if (isRevogacao) {
    diasGozo = 0;
    diasPecunia = 0;
  } else {
    const mDias = low.match(
      /(\d{1,2})\s*(?:\([^)]+\)\s*)?dias?\s*(?:de\s+)?(?:ferias|gozo|fruicao|licenca)/
    );
    if (mDias) {
      diasGozo = Number(mDias[1]);
    } else if (inicioGozo && fimGozo) {
      diasGozo = diffDaysInclusive(inicioGozo, fimGozo);
    } else if (diasPecunia > 0 && low.includes("converter") && !low.includes("usufru")) {
      diasGozo = 0;
    } else {
      diasGozo = tipo === "FERIAS" ? 30 : 30;
    }
  }

  const antecipacao13 =
    low.includes("13") &&
    (low.includes("adianta") || low.includes("antecipa") || low.includes("decimo terceiro"));

  const periodoIdSugerido = casarPeriodoId(
    params.periodosDoServidor,
    tipo,
    null,
    inicioAquisitivo,
    fimAquisitivo
  );

  return {
    origem: "REGEX_FALLBACK",
    modeloUsado: null,
    tipo,
    status: isRevogacao ? "RETIFICADA" : "VIGENTE",
    inicioAquisitivo,
    fimAquisitivo,
    periodoIdSugerido,
    inicioGozo: isRevogacao ? null : inicioGozo,
    fimGozo: isRevogacao ? null : fimGozo,
    diasGozo,
    diasPecunia,
    saldoRemanescenteAposAto: null,
    antecipacao13,
    numeroPortariaAlteradaOuRevogada: null,
    resumoIa: isRevogacao
      ? "Portaria de revogação/cancelamento detectada (leitura regex — conferir)."
      : `${diasGozo}d gozo${diasPecunia > 0 ? ` + ${diasPecunia}d pecúnia` : ""} (leitura regex — conferir).`,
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

export async function analisarPortariaFeriasComIA(
  params: ParamsAnalisePortariaFeriasIA
): Promise<ResultadoLeituraPortariaFeriasIA> {
  const apiKey = process.env.GEMINI_API_KEY || "";
  const pdfData = params.urlPdf ? await baixarPdfParaAnalise(params.urlPdf) : null;
  const textoCombinado = [
    `Portaria: ${params.numeroPortaria}`,
    `Data do ato: ${params.dataAto}`,
    `Servidor: ${params.servidorNome}`,
    `Ementa SAPL: ${params.ementa}`,
    params.observacaoSapl ? `Observação SAPL: ${params.observacaoSapl}` : "",
    pdfData?.textoExtraido ? `\n--- TEXTO INTEGRAL DO PDF ---\n${pdfData.textoExtraido}` : "",
  ]
    .filter(Boolean)
    .join("\n");

  if (!apiKey) {
    return analisarComRegexFallback(params, textoCombinado);
  }

  const periodosResumo = params.periodosDoServidor.map((p) => ({
    id: p.id,
    tipo: p.tipo,
    inicioAquisitivo: p.inicioAquisitivo,
    fimAquisitivo: p.fimAquisitivo,
    diasDireito: p.diasDireito,
    diasSaldo: p.diasSaldo,
  }));

  const prompt = `Você é um auditor especialista em Recursos Humanos da Câmara Municipal de Itapoá-SC (LC nº 44/2014).
Analise cuidadosamente a portaria abaixo (Férias ou Licença-Prêmio) e extraia TODOS os dados exatos em JSON.

REGRAS LEGAIS OBRIGATÓRIAS:
1. Férias (Arts. 60–68 LC 44/2014): 30 dias por período aquisitivo (12 meses). Pode ser fracionada (ex.: 10, 15, 20 dias). Pode converter até 10 dias em abono pecuniário.
2. Licença-Prêmio (Arts. 106–112 LC 44/2014): 90 dias por quinquênio (ou 30 dias pré-2014). Pode converter até 30 dias em pecúnia.
3. NUNCA assuma 30 dias automaticamente! Leia o texto exato da portaria.
4. ATENÇÃO CRÍTICA SOBRE ABONO PECUNIÁRIO E FRACIONAMENTO NA MESMA PORTARIA (padrão Câmara de Itapoá):
   - Quando a portaria diz "concede 30 (trinta) dias de férias... com conversão de 1/3 (ou 10 dias) em abono pecuniário", os 10 dias em pecúnia JÁ ESTÃO INCLUÍDOS dentro dos 30 dias totais!
   - Nesse caso, retorne SEMPRE diasGozo=20 e diasPecunia=10 (NUNCA diasGozo=30 e diasPecunia=10!).
   - Mesmo em férias fracionadas na mesma portaria (ex.: "24 dias com conversão de 10 dias em pecúnia + 6 dias"), some todos os subperíodos (total 30 dias) e subtraia a pecúnia -> diasGozo = 20 e diasPecunia = 10!
   - Se a portaria conceder DOIS subperíodos de gozo sem pecúnia (ex.: "10 dias de 09/12 a 18/12 e 10 dias de 12/01 a 21/01"), SOME os dias (diasGozo = 20, inicioGozo = primeira data, fimGozo = última data) e detalhe os dois intervalos em resumoIa!
   - REGRA MATEMÁTICA INQUEBRÁVEL: para FÉRIAS, diasGozo + diasPecunia <= 30.
5. Se a portaria for EXCLUSIVAMENTE de conversão em abono pecuniário / pecúnia (sem afastamento/gozo), defina diasGozo=0 e diasPecunia=<qtd>.
6. Se a portaria for de REVOGAÇÃO, CANCELAMENTO ou tornar sem efeito outra portaria (sem conceder novos dias), defina status="RETIFICADA", diasGozo=0, diasPecunia=0 e informe numeroPortariaAlteradaOuRevogada.
7. Se a portaria for RETIFICAÇÃO de outra portaria que substitui dias/datas (ex.: altera de 20 para 15 dias), extraia os dias e datas FINAIS válidos com status="VIGENTE" e informe numeroPortariaAlteradaOuRevogada.
8. Se o texto informar explicitamente dias restantes / saldo remanescente daquele período aquisitivo, preencha saldoRemanescenteAposAto (ou 0 se a portaria quitar o saldo remanescente); caso contrário null.
9. Se mencionar antecipação/adiantamento de 13º salário, defina antecipacao13=true.
10. Confira sempre a consistência entre inicioGozo, fimGozo (inclusive) e diasGozo (descontando os dias convertidos em pecúnia quando estes estiverem dentro do intervalo).
11. Para periodoIdSugerido, escolha o id exato dentre os períodos cadastrados do servidor abaixo que corresponde ao período aquisitivo citado na portaria (ou null se não corresponder a nenhum).

PERÍODOS CADASTRADOS DO SERVIDOR:
${JSON.stringify(periodosResumo, null, 2)}

DADOS DA PORTARIA:
${textoCombinado.slice(0, 18000)}

Responda APENAS com um objeto JSON válido com exatamente estas chaves:
{
  "tipo": "FERIAS" | "LICENCA_PREMIO",
  "status": "VIGENTE" | "RETIFICADA" | "HISTORICO",
  "inicioAquisitivo": "YYYY-MM-DD" | null,
  "fimAquisitivo": "YYYY-MM-DD" | null,
  "periodoIdSugerido": string | null,
  "inicioGozo": "YYYY-MM-DD" | null,
  "fimGozo": "YYYY-MM-DD" | null,
  "diasGozo": number,
  "diasPecunia": number,
  "saldoRemanescenteAposAto": number | null,
  "antecipacao13": boolean,
  "numeroPortariaAlteradaOuRevogada": string | null,
  "resumoIa": string
}`;

  const parts: Array<Record<string, unknown>> = [{ text: prompt }];
  // Se o PDF for digitalizado (sem texto extraído) e <= 6MB, envia o PDF inline para leitura visual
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

      if (!resp.ok) continue;
      const data = (await resp.json()) as {
        candidates?: Array<{
          content?: { parts?: Array<{ text?: string }> };
        }>;
      };
      const rawText = data.candidates?.[0]?.content?.parts?.[0]?.text || "";
      if (!rawText) continue;

      const parsed = JSON.parse(limparJsonGemini(rawText)) as Partial<ResultadoLeituraPortariaFeriasIA>;
      const tipo: TipoControleFeriasLicenca =
        parsed.tipo === "LICENCA_PREMIO" ? "LICENCA_PREMIO" : "FERIAS";
      const status: "VIGENTE" | "RETIFICADA" | "HISTORICO" =
        parsed.status === "RETIFICADA"
          ? "RETIFICADA"
          : parsed.status === "HISTORICO"
          ? "HISTORICO"
          : "VIGENTE";

      const inicioAquisitivo = isIsoDate(parsed.inicioAquisitivo) ? parsed.inicioAquisitivo : null;
      const fimAquisitivo = isIsoDate(parsed.fimAquisitivo) ? parsed.fimAquisitivo : null;
      const inicioGozo = isIsoDate(parsed.inicioGozo) ? parsed.inicioGozo : null;
      const fimGozo = isIsoDate(parsed.fimGozo) ? parsed.fimGozo : null;
      let diasGozo = Math.max(0, Math.round(Number(parsed.diasGozo ?? 0)));
      const diasPecunia = Math.max(0, Math.round(Number(parsed.diasPecunia ?? 0)));

      // Invariante legal estrito: em Férias (Art. 60 LC 44/2014), os dias de abono pecuniário
      // estão incluídos no total de 30 dias (ex.: 30d c/ 10d pecúnia => 20d gozo + 10d pecúnia).
      if (tipo === "FERIAS" && diasPecunia > 0 && diasGozo + diasPecunia > 30) {
        diasGozo = Math.max(0, 30 - diasPecunia);
      }
      if (status === "RETIFICADA") {
        diasGozo = 0;
      }
      const saldoRemanescenteAposAto =
        parsed.saldoRemanescenteAposAto === null || parsed.saldoRemanescenteAposAto === undefined
          ? null
          : Math.max(0, Math.round(Number(parsed.saldoRemanescenteAposAto)));

      const periodoIdSugerido = casarPeriodoId(
        params.periodosDoServidor,
        tipo,
        typeof parsed.periodoIdSugerido === "string" ? parsed.periodoIdSugerido : null,
        inicioAquisitivo,
        fimAquisitivo
      );

      return {
        origem: "GEMINI_IA",
        modeloUsado: model,
        tipo,
        status,
        inicioAquisitivo,
        fimAquisitivo,
        periodoIdSugerido,
        inicioGozo,
        fimGozo,
        diasGozo,
        diasPecunia,
        saldoRemanescenteAposAto,
        antecipacao13: Boolean(parsed.antecipacao13),
        numeroPortariaAlteradaOuRevogada:
          typeof parsed.numeroPortariaAlteradaOuRevogada === "string" &&
          parsed.numeroPortariaAlteradaOuRevogada.trim()
            ? parsed.numeroPortariaAlteradaOuRevogada.trim()
            : null,
        resumoIa:
          typeof parsed.resumoIa === "string" && parsed.resumoIa.trim()
            ? parsed.resumoIa.trim()
            : `${diasGozo}d gozo${diasPecunia > 0 ? ` + ${diasPecunia}d pecúnia` : ""}.`,
      };
    } catch {
      // tenta próximo modelo
    }
  }

  return analisarComRegexFallback(params, textoCombinado);
}
