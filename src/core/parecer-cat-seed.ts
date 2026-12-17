import { ProcessoParecerCat } from "./types";

/**
 * Processo Oficial 2026 -> Vigência 2027 pré-preenchido integralmente a partir das
 * Atas nº 04/2026 (10/11/2026), nº 05/2026 (11/11/2026) e nº 06/2026 (18/11/2026)
 * da Comissão de Avaliação dos Cursos de Capacitação e Titulação (Edital nº 03/2026/CAT,
 * Decreto Legislativo nº 332/2026 e Resolução nº 07/2014).
 */
export const SEED_PROCESSO_CAT_2026_2027: ProcessoParecerCat = {
  id: "cat-2026-2027",
  titulo: "Edital nº 03/2026/CAT (Atas 04, 05 e 06/2026) → Impacto 2027",
  anoProcesso: 2026,
  anoVigenciaFinanceira: 2027,
  statusProcesso: "EM_ELABORACAO",
  parametros: {
    numeroParecer: "01/2026",
    anoBaseRealizado: 2026,
    anoImpacto1: 2027,
    dataEmissao: "2026-12-16",
    referenciaProcessoCat:
      "Edital n. 03/2026/CAT (Atas n. 04/2026, 05/2026 e 06/2026 da Comissão de Avaliação de Titulação — Decreto Legislativo n. 332/2026)",
    leiPpa: "PPA 2026–2029 (e suas alterações)",
    leiLdo: "LDO 2027",
    leiLoa: "LOA 2027",
    dotacoesOrcamentarias:
      "3.3.1.90 – Aplicação Direta e 3.3.1.91 – INTRAORÇAMENTÁRIA",
    normaIndiceAno1:
      "regime de “meta contínua” fixado pelo Conselho Monetário Nacional (CMN)",
    normaIndiceAno2:
      "regime de “meta contínua” fixado pelo Conselho Monetário Nacional (CMN)",
    normaIndiceAno3:
      "regime de “meta contínua” fixado pelo Conselho Monetário Nacional (CMN)",

    incluirEmDiligenciaNaEstimativa: false,
    modoReflexoFerias: "COMPLETO_COM_ABONO",
    mesesAntesRevisaoAno1: 4,
    overrideValorPadrao7Base: null,

    // Valores apurados a partir do RGF Oficial (Anexo 1 LRF — Jan a Nov/2026 liquidados) + Estimativa Dez/2026 (Folha 12/2026 + 2ª Parc 13º + Patronal Nov/Dez/13º)
    // Folha Líquida LRF Jan–Nov/2026: R$ 4.592.427,26 (bruto) - R$ 151.458,96 (indenizações demissão Art. 19 §1º LRF) = R$ 4.440.968,30 + Dez/2026 estimado R$ 524.606,67 = R$ 4.965.574,97
    gastosFolhaAnoBase: 4965574.97,
    // Patronal RGF Jan–Nov/2026 (R$ 601.037,51) + Dez/2026 fechamento competência Nov/Dez/13º (R$ 157.815,04) = R$ 758.852,55
    gastoPatronalInssAnoBase: 364414.3,
    gastoPatronalIpesiAnoBase: 394438.25,

    indiceRevisaoAno1Pct: 4.5,
    indiceRevisaoAno2Pct: 4.5,
    indiceRevisaoAno3Pct: 4.5,

    // RGA 4,50% proporcional (Mai–Dez + 13º = 9/13 sobre Folha Líquida 2026)
    aumentoRevisaoGeralAno1: 154696.76,
    progressoesAnueniosAno1: 94200.0,
    feriasVencidasExerciciosAnterioresAno1: 48500.0,
    licencaPremioAVencerAno1: 78000.0,
    novasVagasDescricaoAno1: "Previsão de provimento de cargos vagos / concurso",
    novasVagasValorAno1: 0,
    estimativaPatronalAno1: 809734.13,

    overrideAumentoRevisaoAno2: null,
    estimativaPatronalAno2: 846172.17,

    overrideAumentoRevisaoAno3: null,
    estimativaPatronalAno3: 884249.92,

    // Receita do Duodécimo e RCL do Município (editáveis manualmente conforme LOA 2027!)
    duodecimoAno1: 8850000.0,
    overrideDuodecimoAno2: null,
    overrideDuodecimoAno3: null,

    rclMunicipioAno1: 285000000.0,
    overrideRclMunicipioAno2: null,
    overrideRclMunicipioAno3: null,

    notaComplementarParecer: "",
    signatarioNome: "",
    signatarioRegistro: "",
    signatarioCargo: "",
  },
  itens: [
    // 1. FRANCISCO XAVIER SOARES FILHO (emp-13) — Ata 06/2026: Deferido Cap +2% (25% -> 27%) + Reserva Doutorado Coimbra
    {
      id: "cat26-emp13-cap",
      employeeId: "emp-13",
      tipo: "CAPACITACAO",
      percentualSolicitado: 2,
      cargaHoraria: 87,
      cursosDescricao:
        "Orçamento e Planejamento Público; Papel do Legislativo; Governança e Qualidade de Dados; Proteção de Dados Pessoais; Visualização de Dados (87h)",
      referenciaAtaProtocolo: "Atas 05 e 06/2026",
      situacao: "DEFERIDO",
      observacaoComissao:
        "Deferido sem ressalvas quanto à capacitação (evolução de 25% → 27% — Art. 22 §3º e Art. 23 Res. 07/2014).",
    },
    {
      id: "cat26-emp13-res",
      employeeId: "emp-13",
      tipo: "RESERVA_DIREITO_FUTURO",
      percentualSolicitado: 0,
      cargaHoraria: 0,
      cursosDescricao:
        "Reserva de direito ao adicional após conclusão: Doutorado em Gestão – Ciência Aplicada à Decisão (Faculdade de Economia — Universidade de Coimbra)",
      referenciaAtaProtocolo: "Ata 06/2026 • Prot. 1246/2026",
      situacao: "DEFERIDO",
      observacaoComissao:
        "Deferido após juntada do memorial descritivo (Protocolo n. 1246/2026). Sem impacto financeiro imediato até a efetiva conclusão do doutorado.",
    },

    // 2. JOPE LEÃO LOBO (emp-19) — Ata 06/2026: Cap 2% DEFERIDA (Prot. 1266/2026) | Pós 12% EM DILIGÊNCIA
    {
      id: "cat26-emp19-cap",
      employeeId: "emp-19",
      tipo: "CAPACITACAO",
      percentualSolicitado: 2,
      cargaHoraria: 84,
      cursosDescricao:
        "7 cursos de Língua Portuguesa: Acordo Ortográfico; Análise Sintática 1, 2 e 3; Coesão e Coerência Textual; Colocação Pronominal; Crase (84h)",
      referenciaAtaProtocolo: "Ata 06/2026 • Prot. 1266/2026",
      situacao: "DEFERIDO",
      observacaoComissao:
        "Deferido na reavaliação da Ata 06/2026 após confirmação da pertinência temática e memorial descritivo da capacitação (10% → 12%).",
    },
    {
      id: "cat26-emp19-pos",
      employeeId: "emp-19",
      tipo: "POS_GRADUACAO",
      percentualSolicitado: 12,
      cargaHoraria: 720,
      cursosDescricao:
        "Especialização Lato Sensu em Revisão de Texto — Instituto Líbano (720h)",
      referenciaAtaProtocolo: "Ata 06/2026 • Prot. 1266/2026",
      situacao: "EM_DILIGENCIA",
      observacaoComissao:
        "Pendente / Em diligência na Ata 06/2026: certificados autenticados, restando juntar o memorial descritivo específico da especialização conforme IN n. 01/2026.",
    },

    // 3. PATRÍCIA CARNEIRO BRAZ GUERRA DE SOUZA (emp-33) — Deferido Cap +2% (25% -> 27%)
    {
      id: "cat26-emp33-cap",
      employeeId: "emp-33",
      tipo: "CAPACITACAO",
      percentualSolicitado: 2,
      cargaHoraria: 80,
      cursosDescricao:
        "Técnicas de Elaboração, Redação e Alteração de Leis: Estrutura e Normas (40h); Modelo Lógico Aplicado ao PPA 2024/2027 (40h)",
      referenciaAtaProtocolo: "Atas 04, 05 e 06/2026",
      situacao: "DEFERIDO",
      observacaoComissao:
        "Deferido sem ressalvas (evolução de 25% → 27% — Art. 22 §3º e Art. 23 Res. 07/2014).",
    },

    // 4. FLÁVIO DE SOUZA FERREIRA (emp-12) — Deferido Cap 2% (4% -> 6%) + Pós 12% (24% -> 36% teto)
    {
      id: "cat26-emp12-cap",
      employeeId: "emp-12",
      tipo: "CAPACITACAO",
      percentualSolicitado: 2,
      cargaHoraria: 101,
      cursosDescricao:
        "Controles na Administração Pública (30h); Contratações Diretas na Nova Lei de Licitações (30h); Processo Legislativo Orçamentário – Orçamento Impositivo (21h); Regulamentação da LAI nos Municípios (20h)",
      referenciaAtaProtocolo: "Atas 04, 05 e 06/2026",
      situacao: "DEFERIDO",
      observacaoComissao:
        "Deferido sem ressalvas (evolução de 4% → 6% de adicional de capacitação).",
    },
    {
      id: "cat26-emp12-pos",
      employeeId: "emp-12",
      tipo: "POS_GRADUACAO",
      percentualSolicitado: 12,
      cargaHoraria: 360,
      cursosDescricao:
        "Especialização Lato Sensu em Administração Pública e Gerência de Cidades — Centro Universitário Uninter",
      referenciaAtaProtocolo: "Atas 04, 05 e 06/2026",
      situacao: "DEFERIDO",
      observacaoComissao:
        "Deferido sem ressalvas (evolução de 24% → 36%, atingindo o limite legal de 3 especializações do Art. 22 §4º Res. 07/2014).",
    },

    // 5. JONATAS LENNERTZ (emp-18) — Deferido Cap 2% (12% -> 14%)
    {
      id: "cat26-emp18-cap",
      employeeId: "emp-18",
      tipo: "CAPACITACAO",
      percentualSolicitado: 2,
      cargaHoraria: 92,
      cursosDescricao:
        "Excel Avançado (30h); Eixo 1 – Fundamentos, Ética e Estratégia de Dados/IA – ENAP (62h)",
      referenciaAtaProtocolo: "Atas 05 e 06/2026",
      situacao: "DEFERIDO",
      observacaoComissao:
        "Deferido sem ressalvas após autenticação digital dos certificados na Ata 05/2026 (evolução de 12% → 14%).",
    },

    // 6. MARIA INÊS VARGEM YALÇINKAYA (emp-28) — Deferido na Ata 06/2026 (+2%: 25% -> 27%)
    {
      id: "cat26-emp28-cap",
      employeeId: "emp-28",
      tipo: "CAPACITACAO",
      percentualSolicitado: 2,
      cargaHoraria: 84,
      cursosDescricao:
        "Lei de Acesso à Informação (12h); 14º EnGITEC – Legislativo Inteligente (32h); Gestão Estratégica da Administração Pública (40h)",
      referenciaAtaProtocolo: "Ata 06/2026 • Prot. 1267/2026",
      situacao: "DEFERIDO",
      observacaoComissao:
        "Deferido na Ata 06/2026 após atendimento da diligência via Prot. 1267/2026 (evolução de 25% → 27% — Art. 22 §3º e Art. 23).",
    },

    // 7. ELISAMA DE SOUZA LEITE (emp-10) — Deferido na Ata 06/2026: Cap 2% (2% -> 4%) + Pós 12% (12% -> 24%) + Reserva Pós Direito Público
    {
      id: "cat26-emp10-cap",
      employeeId: "emp-10",
      tipo: "CAPACITACAO",
      percentualSolicitado: 2,
      cargaHoraria: 87,
      cursosDescricao:
        "Nova Lei de Licitações e Contratos: Aspectos Gerais e Pontos de Atenção (40h); Contratações Diretas na Nova Lei de Licitações (30h); Seminário Estadual de Servidores de Câmaras de SC (17h)",
      referenciaAtaProtocolo: "Ata 06/2026 • Prot. 1268/2026",
      situacao: "DEFERIDO",
      observacaoComissao:
        "Deferido na Ata 06/2026 após validação documental via Prot. 1268/2026 (evolução de 2% → 4%).",
    },
    {
      id: "cat26-emp10-pos",
      employeeId: "emp-10",
      tipo: "POS_GRADUACAO",
      percentualSolicitado: 12,
      cargaHoraria: 360,
      cursosDescricao:
        "Especialização Lato Sensu em Administração Pública",
      referenciaAtaProtocolo: "Ata 06/2026 • Prot. 1268/2026",
      situacao: "DEFERIDO",
      observacaoComissao:
        "Deferido integralmente na Ata 06/2026 (evolução de 12% → 24% de adicional de pós-graduação).",
    },
    {
      id: "cat26-emp10-res",
      employeeId: "emp-10",
      tipo: "RESERVA_DIREITO_FUTURO",
      percentualSolicitado: 0,
      cargaHoraria: 0,
      cursosDescricao:
        "Reserva de direito ao adicional após conclusão: Especialização em Direito Público (Constitucional, Administrativo e Tributário)",
      referenciaAtaProtocolo: "Atas 05 e 06/2026",
      situacao: "DEFERIDO",
      observacaoComissao:
        "Direito resguardado para futura concessão após conclusão do curso (sem impacto financeiro imediato em 2027).",
    },

    // 8. FERNANDA LUZIA GUTOSKI DUARTE FIGUEREDO (emp-11) — Deferido Cap +2% (25% -> 27%)
    {
      id: "cat26-emp11-cap",
      employeeId: "emp-11",
      tipo: "CAPACITACAO",
      percentualSolicitado: 2,
      cargaHoraria: 87,
      cursosDescricao:
        "Introdução às Práticas Arquivísticas (27h); Auditoria de Gestão Documental (25h); Linguagem Simples no Governo (20h); Fundamentos da LGPD (15h)",
      referenciaAtaProtocolo: "Atas 05 e 06/2026",
      situacao: "DEFERIDO",
      observacaoComissao:
        "Deferido sem ressalvas após validação ENAP (evolução de 25% → 27% — Art. 22 §3º e Art. 23 Res. 07/2014).",
    },

    // 9. ANA PAULA KOGG STEPHANI (emp-02) — Deferido Cap +2% (25% -> 27%)
    {
      id: "cat26-emp02-cap",
      employeeId: "emp-02",
      tipo: "CAPACITACAO",
      percentualSolicitado: 2,
      cargaHoraria: 100,
      cursosDescricao:
        "Introdução ao Direito Constitucional – ILB (40h); Ouvidoria na Administração Pública – ABRAFORDES (60h)",
      referenciaAtaProtocolo: "Atas 04, 05 e 06/2026",
      situacao: "DEFERIDO",
      observacaoComissao:
        "Deferido sem ressalvas (evolução de 25% → 27% — Art. 22 §3º e Art. 23 Res. 07/2014).",
    },

    // 10. LUIZ GUILHERME FERREIRA BITTENCOURT (emp-25) — Ata 06/2026: Pendente / Em Diligência (Prot. 1269/2026)
    {
      id: "cat26-emp25-cap",
      employeeId: "emp-25",
      tipo: "CAPACITACAO",
      percentualSolicitado: 2,
      cargaHoraria: 80,
      cursosDescricao:
        "Gestão Pública (40h); Gestão de Patrimônio (40h)",
      referenciaAtaProtocolo: "Ata 06/2026 • Prot. 1269/2026",
      situacao: "EM_DILIGENCIA",
      observacaoComissao:
        "Pendente / Em diligência na Ata 06/2026: necessita adequar memorial descritivo à IN n. 01/2026 e comprovar vínculo da ementa do curso de Gestão Pública.",
    },
    {
      id: "cat26-emp25-res",
      employeeId: "emp-25",
      tipo: "RESERVA_DIREITO_FUTURO",
      percentualSolicitado: 0,
      cargaHoraria: 0,
      cursosDescricao:
        "Reserva de direito ao adicional após conclusão: Graduação em Tecnologia em Gestão Pública",
      referenciaAtaProtocolo: "Ata 06/2026 • Prot. 1269/2026",
      situacao: "EM_DILIGENCIA",
      observacaoComissao:
        "Pendente de adequação formal do memorial descritivo conforme IN n. 01/2026.",
    },

    // 11. KAROLINA VITORINO (emp-21) — Deferido Cap 2% (12% -> 14%) + Reserva Mestrado UFPR
    {
      id: "cat26-emp21-cap",
      employeeId: "emp-21",
      tipo: "CAPACITACAO",
      percentualSolicitado: 2,
      cargaHoraria: 80,
      cursosDescricao:
        "Obras Públicas: contratação e fiscalização Lei 14.133/21 (30h); Regulamentação da LAI nos Municípios (20h); Fiscalização e Controle da Adm. Pública Municipal (10h); Projetos e Minutas de Lei sobre Reurb (20h)",
      referenciaAtaProtocolo: "Atas 05 e 06/2026",
      situacao: "DEFERIDO",
      observacaoComissao:
        "Deferido sem ressalvas após parecer favorável do Controle Interno (evolução de 12% → 14%).",
    },
    {
      id: "cat26-emp21-res",
      employeeId: "emp-21",
      tipo: "RESERVA_DIREITO_FUTURO",
      percentualSolicitado: 0,
      cargaHoraria: 0,
      cursosDescricao:
        "Reserva de direito ao adicional após conclusão: Mestrado em Ciência Política — Programa de Pós-Graduação da UFPR",
      referenciaAtaProtocolo: "Atas 05 e 06/2026",
      situacao: "DEFERIDO",
      observacaoComissao:
        "Deferida a reserva de direito mediante declaração de matrícula da UFPR (sem impacto financeiro imediato em 2027).",
    },
  ],
};

export function criarNovoProcessoCatPadrao(
  anoProcesso: number,
  modeloAnterior?: ProcessoParecerCat
): ProcessoParecerCat {
  const anoVig = anoProcesso + 1;
  const hoje = new Date().toISOString().slice(0, 10);
  return {
    id: `cat-${anoProcesso}-${anoVig}`,
    titulo: `Edital CAT ${anoProcesso} → Impacto ${anoVig}`,
    anoProcesso,
    anoVigenciaFinanceira: anoVig,
    statusProcesso: "EM_ELABORACAO",
    parametros: {
      ...(modeloAnterior?.parametros || SEED_PROCESSO_CAT_2026_2027.parametros),
      numeroParecer: `01/${anoProcesso}`,
      anoBaseRealizado: anoProcesso,
      anoImpacto1: anoVig,
      dataEmissao: hoje,
      referenciaProcessoCat: `Edital CAT/${anoProcesso} (Comissão de Avaliação de Titulação — Resolução n. 07/2014)`,
      leiLdo: `LDO ${anoVig}`,
      leiLoa: `LOA ${anoVig}`,
    },
    itens: [],
  };
}
