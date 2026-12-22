import { DatabaseSync } from "node:sqlite";
import fs from "node:fs";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { analisarPortariaFeriasComIA } from "@/services/ferias-ia-parser";
import { analisarPortariaEvolucaoComIA } from "@/services/evolucoes-ia-parser";
import {
  CategoriaEvolucaoVerba,
  ConfiguracaoAlertasEmail,
  ConfiguracaoGeralFolha,
  Employee,
  EmprestimoConsignado,
  FaixaAuxilioSaude,
  FaixaInss,
  FaixaIrrf,
  FuncaoGratificadaConfig,
  HistoricoEvolucaoVerba,
  LancamentoMensalServidor,
  NivelProgressao,
  PadraoVencimento,
  ParametroIndividual13,
  PeriodoControleFeriasLicenca,
  ProcessoParecerCat,
  RegistroPortariaFeriasLicenca,
  ResultadoHolerite,
  ResumoGeralFolha,
  RubricaFixaServidor,
  TipoControleFeriasLicenca,
} from "@/core/types";
import {
  DEFAULT_CONFIG_FOLHA,
  SEED_EMPLOYEES_2026,
  SEED_EMPRESTIMOS_2026,
  SEED_FAIXAS_AUXILIO_SAUDE,
  SEED_FAIXAS_INSS_2026,
  SEED_FAIXAS_IRRF_2026,
  SEED_FUNCOES_GRATIFICADAS,
  SEED_LANCAMENTOS_2026_11,
  SEED_NIVEIS_PROGRESSAO,
  SEED_PADROES,
} from "@/core/seed-2026";
import { SEED_HISTORICO_PORTARIAS_SAPL } from "@/core/sapl-portarias-seed";
import {
  SEED_PERIODOS_FERIAS_LICENCAS,
  SEED_PORTARIAS_FERIAS_LICENCAS,
} from "@/core/ferias-licencas-seed";
import { SEED_PROCESSO_CAT_2026_2027 } from "@/core/parecer-cat-seed";
import {
  calcularDatasLegaisFerias,
  calcularDatasLegaisLicencaPremio,
  gerarAlertasFeriasLicencas,
  reconciliarPeriodoComPortarias,
} from "@/core/ferias-engine";
import {
  calcularHoleriteServidor,
  consolidarResumoGeralFolha,
  PayrollContextTables,
} from "@/core/payroll-engine";
import { hashPassword } from "@/lib/password";

let dbInstance: DatabaseSync | null = null;

export function getDb(): DatabaseSync {
  if (dbInstance) return dbInstance;

  const dbRelPath = process.env.DATABASE_PATH || "./data/rh-folha.db";
  const dbAbsPath = path.isAbsolute(dbRelPath)
    ? dbRelPath
    : path.join(process.cwd(), dbRelPath);

  fs.mkdirSync(path.dirname(dbAbsPath), { recursive: true });

  const db = new DatabaseSync(dbAbsPath);
  db.exec("PRAGMA journal_mode = WAL;");
  db.exec("PRAGMA foreign_keys = ON;");
  db.exec("PRAGMA busy_timeout = 5000;");

  initSchemaAndSeed(db);
  dbInstance = db;
  return db;
}

function initSchemaAndSeed(db: DatabaseSync): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      username TEXT NOT NULL UNIQUE,
      nome TEXT NOT NULL,
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL DEFAULT 'ADMIN',
      ativo INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS settings (
      key TEXT PRIMARY KEY,
      value_json TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS padroes_vencimento (
      id TEXT PRIMARY KEY,
      codigo TEXT NOT NULL UNIQUE,
      nome TEXT NOT NULL,
      categoria TEXT NOT NULL,
      valor_base REAL NOT NULL,
      carga_horaria_ref REAL NOT NULL DEFAULT 30,
      cargos_vinculados TEXT NOT NULL DEFAULT '',
      observacao TEXT NOT NULL DEFAULT '',
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS employees (
      id TEXT PRIMARY KEY,
      matricula TEXT NOT NULL,
      nome TEXT NOT NULL,
      regime TEXT NOT NULL,
      ativo INTEGER NOT NULL DEFAULT 1,
      data_json TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS emprestimos (
      id TEXT PRIMARY KEY,
      employee_id TEXT NOT NULL,
      ativo INTEGER NOT NULL DEFAULT 1,
      data_json TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      FOREIGN KEY (employee_id) REFERENCES employees(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS rubricas_fixas (
      id TEXT PRIMARY KEY,
      employee_id TEXT NOT NULL,
      ativo INTEGER NOT NULL DEFAULT 1,
      data_json TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      FOREIGN KEY (employee_id) REFERENCES employees(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS competencias (
      competencia TEXT PRIMARY KEY,
      status TEXT NOT NULL DEFAULT 'ABERTA',
      observacoes TEXT NOT NULL DEFAULT '',
      snapshot_json TEXT,
      fechada_em TEXT,
      fechada_por TEXT,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS lancamentos_mensais (
      competencia TEXT NOT NULL,
      employee_id TEXT NOT NULL,
      data_json TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      PRIMARY KEY (competencia, employee_id),
      FOREIGN KEY (employee_id) REFERENCES employees(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS historico_evolucoes (
      id TEXT PRIMARY KEY,
      employee_id TEXT NOT NULL,
      categoria TEXT NOT NULL,
      competencia_vigencia TEXT NOT NULL,
      data_json TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      FOREIGN KEY (employee_id) REFERENCES employees(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS parametros_13 (
      ano INTEGER NOT NULL,
      employee_id TEXT NOT NULL,
      data_json TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      PRIMARY KEY (ano, employee_id),
      FOREIGN KEY (employee_id) REFERENCES employees(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS periodos_ferias_licencas (
      id TEXT PRIMARY KEY,
      employee_id TEXT NOT NULL,
      tipo TEXT NOT NULL,
      inicio_aquisitivo TEXT NOT NULL,
      data_json TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      FOREIGN KEY (employee_id) REFERENCES employees(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS historico_ferias_licencas (
      id TEXT PRIMARY KEY,
      employee_id TEXT NOT NULL,
      periodo_id TEXT,
      tipo TEXT NOT NULL,
      data_ato TEXT NOT NULL,
      data_json TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      FOREIGN KEY (employee_id) REFERENCES employees(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS processos_parecer_cat (
      id TEXT PRIMARY KEY,
      ano_processo INTEGER NOT NULL,
      data_json TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS audit_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      acao TEXT NOT NULL,
      entidade TEXT NOT NULL,
      detalhes TEXT NOT NULL,
      usuario TEXT NOT NULL,
      created_at TEXT NOT NULL
    );
  `);

  const now = new Date().toISOString();

  // Seed Usuário Admin Inicial
  const userCount = db.prepare("SELECT COUNT(*) as c FROM users").get() as { c: number };
  if (userCount.c === 0) {
    const initialUser = process.env.ADMIN_INITIAL_USER || "admin";
    const initialPass = process.env.ADMIN_INITIAL_PASSWORD || "CamaraRH@2026";
    db.prepare(
      `INSERT INTO users (id, username, nome, password_hash, role, ativo, created_at)
       VALUES (?, ?, ?, ?, 'ADMIN', 1, ?)`
    ).run(randomUUID(), initialUser, "Administrador RH / TI", hashPassword(initialPass), now);
  }

  // Seed Settings / Tabelas Globais
  const upsertSetting = db.prepare(
    `INSERT OR IGNORE INTO settings (key, value_json, updated_at) VALUES (?, ?, ?)`
  );
  upsertSetting.run("config_geral", JSON.stringify(DEFAULT_CONFIG_FOLHA), now);
  upsertSetting.run("niveis_progressao", JSON.stringify(SEED_NIVEIS_PROGRESSAO), now);
  upsertSetting.run("funcoes_gratificadas", JSON.stringify(SEED_FUNCOES_GRATIFICADAS), now);
  upsertSetting.run("faixas_auxilio_saude", JSON.stringify(SEED_FAIXAS_AUXILIO_SAUDE), now);
  upsertSetting.run("faixas_inss", JSON.stringify(SEED_FAIXAS_INSS_2026), now);
  upsertSetting.run("faixas_irrf", JSON.stringify(SEED_FAIXAS_IRRF_2026), now);

  // Seed Padrões de Vencimento
  const padCount = db
    .prepare("SELECT COUNT(*) as c FROM padroes_vencimento")
    .get() as { c: number };
  if (padCount.c === 0) {
    const insPad = db.prepare(
      `INSERT INTO padroes_vencimento
       (id, codigo, nome, categoria, valor_base, carga_horaria_ref, cargos_vinculados, observacao, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
    );
    for (const p of SEED_PADROES) {
      insPad.run(
        p.id,
        p.codigo,
        p.nome,
        p.categoria,
        p.valorBase,
        p.cargaHorariaSemanalRef,
        p.cargosVinculados,
        p.observacao || "",
        now
      );
    }
  }

  // Seed 36 Vínculos Reais + Empréstimos + Competência 2026-11 e 2026-12
  const empCount = db.prepare("SELECT COUNT(*) as c FROM employees").get() as { c: number };
  if (empCount.c === 0) {
    const insEmp = db.prepare(
      `INSERT INTO employees (id, matricula, nome, regime, ativo, data_json, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)`
    );
    for (const emp of SEED_EMPLOYEES_2026) {
      insEmp.run(
        emp.id,
        emp.matricula,
        emp.nome,
        emp.regime,
        emp.ativo ? 1 : 0,
        JSON.stringify(emp),
        now
      );
    }

    const insLoan = db.prepare(
      `INSERT INTO emprestimos (id, employee_id, ativo, data_json, updated_at)
       VALUES (?, ?, ?, ?, ?)`
    );
    for (const loan of SEED_EMPRESTIMOS_2026) {
      insLoan.run(loan.id, loan.employeeId, loan.ativo ? 1 : 0, JSON.stringify(loan), now);
    }

    db.prepare(
      `INSERT OR IGNORE INTO competencias (competencia, status, observacoes, updated_at)
       VALUES ('2026-11', 'ABERTA', 'Competência 11/2026 importada e conferida 100% ao centavo com o Resumo Geral oficial.', ?)`
    ).run(now);

    db.prepare(
      `INSERT OR IGNORE INTO competencias (competencia, status, observacoes, updated_at)
       VALUES ('2026-12', 'ABERTA', 'Competência 12/2026 aberta para gestão mensal.', ?)`
    ).run(now);

    const insLanc = db.prepare(
      `INSERT INTO lancamentos_mensais (competencia, employee_id, data_json, updated_at)
       VALUES (?, ?, ?, ?)`
    );
    for (const [empId, lanc] of Object.entries(SEED_LANCAMENTOS_2026_11)) {
      insLanc.run("2026-11", empId, JSON.stringify(lanc), now);
    }
  }

  // Migração / Seed Oficial de Portarias e Decretos Legislativos dos Dados Abertos do SAPL
  const migSaplRow = db
    .prepare("SELECT value_json FROM settings WHERE key = 'migracao_sapl_portarias_v1'")
    .get() as { value_json: string } | undefined;

  const histCount = db
    .prepare("SELECT COUNT(*) as c FROM historico_evolucoes")
    .get() as { c: number };

  if (!migSaplRow || histCount.c === 0) {
    // Remove placeholders sintéticos sem nº de portaria gerados antes da importação do SAPL
    db.prepare(
      `DELETE FROM historico_evolucoes
       WHERE id LIKE 'hist-%'
         AND (
           json_extract(data_json, '$.numeroPortaria') = ''
           OR json_extract(data_json, '$.numeroPortaria') = 'Portaria de Nomeação / Posse'
         )`
    ).run();

    const upsertSaplHist = db.prepare(
      `INSERT INTO historico_evolucoes
       (id, employee_id, categoria, competencia_vigencia, data_json, updated_at)
       VALUES (?, ?, ?, ?, ?, ?)
       ON CONFLICT(id) DO UPDATE SET
         employee_id = excluded.employee_id,
         categoria = excluded.categoria,
         competencia_vigencia = excluded.competencia_vigencia,
         data_json = excluded.data_json,
         updated_at = excluded.updated_at`
    );

    // Filtra apenas funcionários existentes na base para respeitar a FK
    const existingEmpIds = new Set(
      (db.prepare("SELECT id FROM employees").all() as Array<{ id: string }>).map((r) => r.id)
    );

    for (const item of SEED_HISTORICO_PORTARIAS_SAPL) {
      if (!existingEmpIds.has(item.employeeId)) continue;
      upsertSaplHist.run(
        item.id,
        item.employeeId,
        item.categoria,
        item.competenciaVigencia,
        JSON.stringify({ ...item, updatedAt: now }),
        now
      );
    }

    // Alinha mesProgressao dos estatutários conforme tabelas oficiais das Portarias do SAPL
    const seedProgMap = new Map(
      SEED_EMPLOYEES_2026.map((e) => [e.id, e.mesProgressao])
    );
    const empRows = db
      .prepare("SELECT id, data_json FROM employees WHERE regime = 'ESTATUTARIO'")
      .all() as Array<{ id: string; data_json: string }>;
    const updEmp = db.prepare(
      "UPDATE employees SET data_json = ?, updated_at = ? WHERE id = ?"
    );
    for (const er of empRows) {
      const novoMes = seedProgMap.get(er.id);
      if (novoMes !== undefined) {
        const parsedEmp = JSON.parse(er.data_json) as Employee;
        if (parsedEmp.mesProgressao !== novoMes) {
          parsedEmp.mesProgressao = novoMes;
          updEmp.run(JSON.stringify(parsedEmp), now, er.id);
        }
      }
    }

    db.prepare(
      `INSERT INTO settings (key, value_json, updated_at)
       VALUES ('migracao_sapl_portarias_v1', ?, ?)
       ON CONFLICT(key) DO UPDATE SET value_json = excluded.value_json, updated_at = excluded.updated_at`
    ).run(JSON.stringify({ appliedAt: now, totalRecords: SEED_HISTORICO_PORTARIAS_SAPL.length }), now);
  }

  // Migração / Seed Oficial de Férias (Arts. 60-68) e Licença-Prêmio (Arts. 106-112) dos Dados Abertos do SAPL
  const migFeriasRow = db
    .prepare("SELECT value_json FROM settings WHERE key = 'migracao_ferias_licencas_sapl_v1'")
    .get() as { value_json: string } | undefined;

  const perFlCount = db
    .prepare("SELECT COUNT(*) as c FROM periodos_ferias_licencas")
    .get() as { c: number };

  if (!migFeriasRow || perFlCount.c === 0) {
    const existingEmpIds = new Set(
      (db.prepare("SELECT id FROM employees").all() as Array<{ id: string }>).map((r) => r.id)
    );

    const insPer = db.prepare(
      `INSERT INTO periodos_ferias_licencas
       (id, employee_id, tipo, inicio_aquisitivo, data_json, updated_at)
       VALUES (?, ?, ?, ?, ?, ?)
       ON CONFLICT(id) DO UPDATE SET
         employee_id = excluded.employee_id,
         tipo = excluded.tipo,
         inicio_aquisitivo = excluded.inicio_aquisitivo,
         data_json = excluded.data_json,
         updated_at = excluded.updated_at`
    );

    for (const per of SEED_PERIODOS_FERIAS_LICENCAS) {
      if (!existingEmpIds.has(per.employeeId)) continue;
      insPer.run(
        per.id,
        per.employeeId,
        per.tipo,
        per.inicioAquisitivo,
        JSON.stringify({ ...per, updatedAt: now }),
        now
      );
    }

    const insPort = db.prepare(
      `INSERT INTO historico_ferias_licencas
       (id, employee_id, periodo_id, tipo, data_ato, data_json, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(id) DO UPDATE SET
         employee_id = excluded.employee_id,
         periodo_id = excluded.periodo_id,
         tipo = excluded.tipo,
         data_ato = excluded.data_ato,
         data_json = excluded.data_json,
         updated_at = excluded.updated_at`
    );

    for (const port of SEED_PORTARIAS_FERIAS_LICENCAS) {
      if (!existingEmpIds.has(port.employeeId)) continue;
      insPort.run(
        port.id,
        port.employeeId,
        port.periodoId || null,
        port.tipo,
        port.dataAto,
        JSON.stringify({ ...port, updatedAt: now }),
        now
      );
    }

    db.prepare(
      `INSERT INTO settings (key, value_json, updated_at)
       VALUES ('migracao_ferias_licencas_sapl_v1', ?, ?)
       ON CONFLICT(key) DO UPDATE SET value_json = excluded.value_json, updated_at = excluded.updated_at`
    ).run(
      JSON.stringify({
        appliedAt: now,
        totalPeriodos: SEED_PERIODOS_FERIAS_LICENCAS.length,
        totalPortarias: SEED_PORTARIAS_FERIAS_LICENCAS.length,
      }),
      now
    );
  }

  // Migração / Seed do Processo CAT 2026 -> Vigência 2027 (Atas nº 04, 05 e 06/2026 — Edital 03/2026/CAT)
  const migCatRow = db
    .prepare("SELECT value_json FROM settings WHERE key = 'migracao_parecer_cat_2026_v1'")
    .get() as { value_json: string } | undefined;

  const catCount = db
    .prepare("SELECT COUNT(*) as c FROM processos_parecer_cat")
    .get() as { c: number };

  if (!migCatRow || catCount.c === 0) {
    db.prepare(
      `INSERT INTO processos_parecer_cat (id, ano_processo, data_json, updated_at)
       VALUES (?, ?, ?, ?)
       ON CONFLICT(id) DO NOTHING`
    ).run(
      SEED_PROCESSO_CAT_2026_2027.id,
      SEED_PROCESSO_CAT_2026_2027.anoProcesso,
      JSON.stringify({ ...SEED_PROCESSO_CAT_2026_2027, updatedAt: now }),
      now
    );

    db.prepare(
      `INSERT INTO settings (key, value_json, updated_at)
       VALUES ('migracao_parecer_cat_2026_v1', ?, ?)
       ON CONFLICT(key) DO UPDATE SET value_json = excluded.value_json, updated_at = excluded.updated_at`
    ).run(JSON.stringify({ appliedAt: now }), now);
  }

  // Migração v2: Resolução nº 07/2014 (Arts. 22 e 23 consolidados até Res. 25/2025)
  // - Remove falso teto de 25% do Adicional de Capacitação (capacitacaoTetoPct = 0 = sem limite acumulado na carreira; mantidos todos os limites das Formações Acadêmicas, Anuênio 35% e Progressão 73,84%)
  // - Atualiza histórico SAPL de Capacitação dos 5 servidores veteranos (0->1% pré-2015 + 12x 2% = 25% em 2026)
  // - Limpa campos de assinatura contábil do Parecer CAT 2026/2027 (para preenchimento pelo contador responsável)
  const migRes07V2 = db
    .prepare("SELECT value_json FROM settings WHERE key = 'migracao_res07_limites_art22_art23_v2'")
    .get() as { value_json: string } | undefined;

  if (!migRes07V2) {
    // 1. Atualiza config_geral.capacitacaoTetoPct = 0 se ainda estiver em 25
    const cfgRow = db
      .prepare("SELECT value_json FROM settings WHERE key = 'config_geral'")
      .get() as { value_json: string } | undefined;
    if (cfgRow) {
      const cfgObj = JSON.parse(cfgRow.value_json) as ConfiguracaoGeralFolha;
      if (cfgObj.capacitacaoTetoPct === 25) {
        cfgObj.capacitacaoTetoPct = 0;
        db.prepare(
          "UPDATE settings SET value_json = ?, updated_at = ? WHERE key = 'config_geral'"
        ).run(JSON.stringify(cfgObj), now);
      }
    }

    // 2. Atualiza cadeias históricas de CAPACITACAO dos 5 servidores veteranos
    const empVeteranosIds = ["emp-02", "emp-11", "emp-13", "emp-28", "emp-33"];
    const existingEmpSet = new Set(
      (db.prepare("SELECT id FROM employees").all() as Array<{ id: string }>).map((r) => r.id)
    );
    const delHistCap = db.prepare(
      "DELETE FROM historico_evolucoes WHERE employee_id = ? AND categoria = 'CAPACITACAO' AND id LIKE 'hist-sapl-%'"
    );
    const insHistCap = db.prepare(
      `INSERT INTO historico_evolucoes
       (id, employee_id, categoria, competencia_vigencia, data_json, updated_at)
       VALUES (?, ?, ?, ?, ?, ?)
       ON CONFLICT(id) DO UPDATE SET
         competencia_vigencia = excluded.competencia_vigencia,
         data_json = excluded.data_json,
         updated_at = excluded.updated_at`
    );
    for (const vid of empVeteranosIds) {
      if (!existingEmpSet.has(vid)) continue;
      delHistCap.run(vid);
      for (const h of SEED_HISTORICO_PORTARIAS_SAPL.filter(
        (x) => x.employeeId === vid && x.categoria === "CAPACITACAO"
      )) {
        insHistCap.run(
          h.id,
          h.employeeId,
          h.categoria,
          h.competenciaVigencia,
          JSON.stringify(h),
          now
        );
      }
    }

    // 3. Atualiza processo cat-2026-2027 (limpa assinatura do contador e atualiza observações dos 5 veteranos)
    const procRow = db
      .prepare("SELECT data_json FROM processos_parecer_cat WHERE id = 'cat-2026-2027'")
      .get() as { data_json: string } | undefined;
    if (procRow) {
      const procObj = JSON.parse(procRow.data_json) as ProcessoParecerCat;
      if (
        procObj.parametros.signatarioNome.includes("Flávio") ||
        procObj.parametros.signatarioNome.includes("Flavio")
      ) {
        procObj.parametros.signatarioNome = "";
        procObj.parametros.signatarioRegistro = "";
        procObj.parametros.signatarioCargo = "";
      }
      const seedItensMap = new Map(
        SEED_PROCESSO_CAT_2026_2027.itens.map((it) => [it.id, it.observacaoComissao])
      );
      procObj.itens = procObj.itens.map((it) => {
        if (it.observacaoComissao.includes("teto de 25%") && seedItensMap.has(it.id)) {
          return { ...it, observacaoComissao: seedItensMap.get(it.id)! };
        }
        return it;
      });
      procObj.updatedAt = now;
      db.prepare(
        "UPDATE processos_parecer_cat SET data_json = ?, updated_at = ? WHERE id = 'cat-2026-2027'"
      ).run(JSON.stringify(procObj), now);
    }

    db.prepare(
      `INSERT INTO settings (key, value_json, updated_at)
       VALUES ('migracao_res07_limites_art22_art23_v2', ?, ?)
       ON CONFLICT(key) DO UPDATE SET value_json = excluded.value_json, updated_at = excluded.updated_at`
    ).run(JSON.stringify({ appliedAt: now }), now);
  }

  // Migração v3: Atualiza base 2026 e reflexos 2027-2029 no Parecer CAT 2026/2027 com RGF real Jan-Nov/2026 + Dez/2026 estimado
  const migRgf2026V3 = db
    .prepare("SELECT value_json FROM settings WHERE key = 'migracao_parecer_cat_rgf_2026_v3'")
    .get() as { value_json: string } | undefined;

  if (!migRgf2026V3) {
    const procRow = db
      .prepare("SELECT data_json FROM processos_parecer_cat WHERE id = 'cat-2026-2027'")
      .get() as { data_json: string } | undefined;
    if (procRow) {
      const procObj = JSON.parse(procRow.data_json) as ProcessoParecerCat;
      const p = procObj.parametros;
      if (p.gastosFolhaAnoBase === 5180000) p.gastosFolhaAnoBase = 4965574.97;
      if (p.gastoPatronalInssAnoBase === 315000) p.gastoPatronalInssAnoBase = 364414.3;
      if (p.gastoPatronalIpesiAnoBase === 412000) p.gastoPatronalIpesiAnoBase = 394438.25;
      if (p.aumentoRevisaoGeralAno1 === 168500) p.aumentoRevisaoGeralAno1 = 154696.76;
      if (p.estimativaPatronalAno1 === 775000) p.estimativaPatronalAno1 = 809734.13;
      if (p.estimativaPatronalAno2 === 798000) p.estimativaPatronalAno2 = 846172.17;
      if (p.estimativaPatronalAno3 === 833910) p.estimativaPatronalAno3 = 884249.92;
      procObj.updatedAt = now;
      db.prepare(
        "UPDATE processos_parecer_cat SET data_json = ?, updated_at = ? WHERE id = 'cat-2026-2027'"
      ).run(JSON.stringify(procObj), now);
    }

    db.prepare(
      `INSERT INTO settings (key, value_json, updated_at)
       VALUES ('migracao_parecer_cat_rgf_2026_v3', ?, ?)
       ON CONFLICT(key) DO UPDATE SET value_json = excluded.value_json, updated_at = excluded.updated_at`
    ).run(JSON.stringify({ appliedAt: now }), now);
  }
}

function construirHistoricoInicialDoServidor(emp: Employee): HistoricoEvolucaoVerba[] {
  const lista: HistoricoEvolucaoVerba[] = [];
  const admAno = Number(emp.dataAdmissao.slice(0, 4)) || 2025;
  const admMes = Number(emp.dataAdmissao.slice(5, 7)) || 1;
  const compAdm = `${admAno}-${String(admMes).padStart(2, "0")}`;

  if (emp.regime === "ESTATUTARIO") {
    // 1. Progressão Funcional: ingresso Nível I + evolução até nível atual
    lista.push({
      id: `hist-prog-adm-${emp.id}`,
      employeeId: emp.id,
      categoria: "PROGRESSAO",
      competenciaVigencia: compAdm,
      dataAto: emp.dataAdmissao,
      numeroPortaria: "Portaria de Nomeação / Posse",
      processoOuCurso: `Ingresso no cargo de ${emp.cargo} — Padrão ${emp.padraoCodigo} (Nível I / Classe B)`,
      referenciaAnterior: 1,
      referenciaNova: 1,
      status: emp.nivelProgressao === 1 ? "VIGENTE" : "HISTORICO",
      observacoes: "Enquadramento inicial na posse.",
    });

    if (emp.nivelProgressao > 1) {
      // Reconstrói os degraus intermediários até o nível atual para consulta e preenchimento das portarias
      const mesProg = emp.mesProgressao || admMes;
      const ultimoAnoProg = (emp.anoProximaProgressao || 2027) - 2;
      const qtdSubidas = emp.nivelProgressao - 1;
      for (let step = 1; step <= qtdSubidas; step++) {
        const nivNovo = 1 + step;
        const anoStep = ultimoAnoProg - (qtdSubidas - step) * 2;
        const compStep = `${Math.max(admAno + 2, anoStep)}-${String(mesProg).padStart(2, "0")}`;
        const nivInfo = SEED_NIVEIS_PROGRESSAO.find((n) => n.nivel === nivNovo);
        lista.push({
          id: `hist-prog-${emp.id}-${nivNovo}`,
          employeeId: emp.id,
          categoria: "PROGRESSAO",
          competenciaVigencia: compStep > "2026-11" ? "2026-11" : compStep,
          dataAto: `${compStep.slice(0, 4)}-${compStep.slice(5, 7)}-01`,
          numeroPortaria: "",
          processoOuCurso: `Progressão Funcional para Nível ${nivInfo?.romano} / Classe ${nivInfo?.classeLetra} (+${nivInfo?.percentual}%)`,
          referenciaAnterior: nivNovo - 1,
          referenciaNova: nivNovo,
          status: nivNovo === emp.nivelProgressao ? "VIGENTE" : "HISTORICO",
          observacoes: "Informe o nº da Portaria correspondente para arquivo histórico.",
        });
      }
    }

    // 2. Anuênio: degraus de +2% ao ano até o percentual atual
    if (emp.anuenioPct > 0) {
      const mesAnu = emp.mesAniversarioAnuenio || admMes;
      if (emp.anuenioPct <= 14) {
        const passos = Math.floor(emp.anuenioPct / 2);
        for (let i = 1; i <= passos; i++) {
          const pctNovo = i * 2;
          const anoRef = (emp.anoUltimoAnuenioAplicado || 2026) - (passos - i);
          const compRef = `${anoRef}-${String(mesAnu).padStart(2, "0")}`;
          lista.push({
            id: `hist-anu-${emp.id}-${pctNovo}`,
            employeeId: emp.id,
            categoria: "ANUENIO",
            competenciaVigencia: compRef > "2026-11" ? "2026-11" : compRef,
            dataAto: `${anoRef}-${String(mesAnu).padStart(2, "0")}-01`,
            numeroPortaria: "",
            processoOuCurso: `${i}º Anuênio por Tempo de Serviço (+2%)`,
            referenciaAnterior: pctNovo - 2,
            referenciaNova: pctNovo,
            status: i === passos ? "VIGENTE" : "HISTORICO",
            observacoes: "Art. 84 LC 44/2014 e Art. 23 Res. 07/2014.",
          });
        }
      } else {
        lista.push({
          id: `hist-anu-atual-${emp.id}`,
          employeeId: emp.id,
          categoria: "ANUENIO",
          competenciaVigencia: `${emp.anoUltimoAnuenioAplicado || 2026}-${String(mesAnu).padStart(2, "0")}`,
          dataAto: `${emp.anoUltimoAnuenioAplicado || 2026}-${String(mesAnu).padStart(2, "0")}-01`,
          numeroPortaria: "",
          processoOuCurso:
            emp.anuenioPct >= 35
              ? "Teto Legal de Anuênio atingido (35,00%)"
              : `Posição acumulada de Anuênio (${emp.anuenioPct}%)`,
          referenciaAnterior: Math.max(0, emp.anuenioPct - 2),
          referenciaNova: emp.anuenioPct,
          status: "VIGENTE",
          observacoes: "Você pode adicionar os marcos anteriores ou registrar a portaria vigente.",
        });
      }
    }

    // 3. Adicional de Capacitação (2%/curso sobre Padrão 7)
    if (emp.capacitacaoPct > 0) {
      const qtdCursosEstimada = Math.round(emp.capacitacaoPct / 2);
      lista.push({
        id: `hist-cap-${emp.id}`,
        employeeId: emp.id,
        categoria: "CAPACITACAO",
        competenciaVigencia: "2026-01",
        dataAto: "2026-01-02",
        numeroPortaria: "",
        processoOuCurso: `Incentivo à Capacitação acumulado (${emp.capacitacaoPct}% sobre Padrão 7${
          emp.capacitacaoPct < 25 ? ` — ~${qtdCursosEstimada} curso(s) de 80h` : " — Teto 25%"
        })`,
        referenciaAnterior: 0,
        referenciaNova: emp.capacitacaoPct,
        status: "VIGENTE",
        observacoes: "Art. 22 §§ 1º a 3º da Resolução nº 07/2014.",
      });
    }

    // 4. Formações Acadêmicas (sobre Padrão 7)
    const formMap: Array<{
      cat: CategoriaEvolucaoVerba;
      pct: number;
      titulo: string;
    }> = [
      {
        cat: "FORMACAO_ENSINO_MEDIO",
        pct: emp.formacaoEnsinoMedioPct,
        titulo: "Adicional Formação Ensino Médio",
      },
      {
        cat: "FORMACAO_TECNICO",
        pct: emp.formacaoTecnicoPct,
        titulo: "Adicional Formação Curso Técnico",
      },
      {
        cat: "FORMACAO_GRADUACAO",
        pct: emp.formacaoGraduacaoPct,
        titulo: `Adicional Formação Graduação (${Math.round(emp.formacaoGraduacaoPct / 8) || 1} curso[s])`,
      },
      {
        cat: "FORMACAO_POS",
        pct: emp.formacaoPosPct,
        titulo: `Adicional Pós-Graduação / Especialização (${Math.round(emp.formacaoPosPct / 12) || 1} curso[s])`,
      },
      {
        cat: "FORMACAO_MESTRADO",
        pct: emp.formacaoMestradoPct,
        titulo: "Adicional Mestrado Stricto Sensu",
      },
      {
        cat: "FORMACAO_DOUTORADO",
        pct: emp.formacaoDoutoradoPct,
        titulo: "Adicional Doutorado Stricto Sensu",
      },
    ];

    for (const fm of formMap) {
      if (fm.pct > 0) {
        lista.push({
          id: `hist-${fm.cat.toLowerCase()}-${emp.id}`,
          employeeId: emp.id,
          categoria: fm.cat,
          competenciaVigencia: "2026-01",
          dataAto: "2026-01-02",
          numeroPortaria: "",
          processoOuCurso: `${fm.titulo} — ${fm.pct}% sobre Padrão 7`,
          referenciaAnterior: 0,
          referenciaNova: fm.pct,
          status: "VIGENTE",
          observacoes: "Homologado pela Comissão de Avaliação de Titulação (Art. 22 §4º).",
        });
      }
    }

    // 5. Função Gratificada
    if (emp.funcaoGratificadaCodigo) {
      const fgSeed = SEED_FUNCOES_GRATIFICADAS.find(
        (f) => f.codigo === emp.funcaoGratificadaCodigo
      );
      lista.push({
        id: `hist-fg-${emp.id}`,
        employeeId: emp.id,
        categoria: "FUNCAO_GRATIFICADA",
        competenciaVigencia: "2026-01",
        dataAto: "2026-01-02",
        numeroPortaria: "",
        processoOuCurso: `Designação para ${emp.funcaoGratificadaCodigo} (${fgSeed?.descricao || ""})`,
        referenciaAnterior: 0,
        referenciaNova: fgSeed?.valor || 1,
        codigoAuxiliar: emp.funcaoGratificadaCodigo,
        status: "VIGENTE",
        observacoes: "Designação por Portaria da Presidência da Mesa.",
      });
    }

    // 6. Abono de Permanência
    if (emp.abonoPermanencia) {
      lista.push({
        id: `hist-abono-${emp.id}`,
        employeeId: emp.id,
        categoria: "ABONO_PERMANENCIA",
        competenciaVigencia: "2026-01",
        dataAto: "2026-01-02",
        numeroPortaria: "",
        processoOuCurso: "Concessão de Abono de Permanência (equivalente à contribuição IPESI)",
        referenciaAnterior: 0,
        referenciaNova: 14,
        status: "VIGENTE",
        observacoes: "Reembolso integral da contribuição previdenciária municipal.",
      });
    }
  }

  return lista;
}

export function logAudit(acao: string, entidade: string, detalhes: string, usuario: string): void {
  const db = getDb();
  db.prepare(
    `INSERT INTO audit_logs (acao, entidade, detalhes, usuario, created_at)
     VALUES (?, ?, ?, ?, ?)`
  ).run(acao, entidade, detalhes, usuario, new Date().toISOString());
}

export function getSettingJson<T>(key: string, fallback: T): T {
  const db = getDb();
  const row = db
    .prepare("SELECT value_json FROM settings WHERE key = ?")
    .get(key) as { value_json: string } | undefined;
  if (!row) return fallback;
  try {
    return JSON.parse(row.value_json) as T;
  } catch {
    return fallback;
  }
}

export function saveSettingJson<T>(key: string, value: T, usuario = "sistema"): void {
  const db = getDb();
  const now = new Date().toISOString();
  db.prepare(
    `INSERT INTO settings (key, value_json, updated_at)
     VALUES (?, ?, ?)
     ON CONFLICT(key) DO UPDATE SET value_json = excluded.value_json, updated_at = excluded.updated_at`
  ).run(key, JSON.stringify(value), now);
  logAudit("ATUALIZAR_CONFIG", key, `Configuração '${key}' atualizada.`, usuario);
}

export function listPadroes(): PadraoVencimento[] {
  const db = getDb();
  const rows = db
    .prepare(
      `SELECT id, codigo, nome, categoria, valor_base, carga_horaria_ref, cargos_vinculados, observacao, updated_at
       FROM padroes_vencimento
       ORDER BY
         CASE WHEN codigo GLOB '[0-9]*' THEN CAST(codigo AS INTEGER) ELSE 999 END ASC,
         codigo ASC`
    )
    .all() as Array<{
    id: string;
    codigo: string;
    nome: string;
    categoria: PadraoVencimento["categoria"];
    valor_base: number;
    carga_horaria_ref: number;
    cargos_vinculados: string;
    observacao: string;
    updated_at: string;
  }>;

  return rows.map((r) => ({
    id: r.id,
    codigo: r.codigo,
    nome: r.nome,
    categoria: r.categoria,
    valorBase: r.valor_base,
    cargaHorariaSemanalRef: r.carga_horaria_ref,
    cargosVinculados: r.cargos_vinculados,
    observacao: r.observacao,
    updatedAt: r.updated_at,
  }));
}

export function upsertPadrao(padrao: PadraoVencimento, usuario: string): PadraoVencimento {
  const db = getDb();
  const now = new Date().toISOString();
  const id = padrao.id || `pad-${randomUUID().slice(0, 8)}`;

  db.prepare(
    `INSERT INTO padroes_vencimento
     (id, codigo, nome, categoria, valor_base, carga_horaria_ref, cargos_vinculados, observacao, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(id) DO UPDATE SET
       codigo = excluded.codigo,
       nome = excluded.nome,
       categoria = excluded.categoria,
       valor_base = excluded.valor_base,
       carga_horaria_ref = excluded.carga_horaria_ref,
       cargos_vinculados = excluded.cargos_vinculados,
       observacao = excluded.observacao,
       updated_at = excluded.updated_at`
  ).run(
    id,
    padrao.codigo.trim(),
    padrao.nome.trim(),
    padrao.categoria,
    Number(padrao.valorBase),
    Number(padrao.cargaHorariaSemanalRef || 30),
    padrao.cargosVinculados || "",
    padrao.observacao || "",
    now
  );

  logAudit(
    "SALVAR_PADRAO",
    `Padrão ${padrao.codigo}`,
    `Valor base definido em R$ ${Number(padrao.valorBase).toFixed(2)}`,
    usuario
  );

  return { ...padrao, id, updatedAt: now };
}

export function deletePadrao(id: string, usuario: string): void {
  const db = getDb();
  db.prepare("DELETE FROM padroes_vencimento WHERE id = ?").run(id);
  logAudit("REMOVER_PADRAO", id, `Padrão removido.`, usuario);
}

export function getPayrollContextTables(): PayrollContextTables {
  return {
    config: {
      ...DEFAULT_CONFIG_FOLHA,
      ...getSettingJson<Partial<ConfiguracaoGeralFolha>>("config_geral", DEFAULT_CONFIG_FOLHA),
    },
    padroes: listPadroes(),
    // Percentuais de progressão fixados em lei (Art. 2º da LC nº 76/2019 — não editáveis)
    niveisProgressao: SEED_NIVEIS_PROGRESSAO,
    funcoesGratificadas: getSettingJson<FuncaoGratificadaConfig[]>(
      "funcoes_gratificadas",
      SEED_FUNCOES_GRATIFICADAS
    ),
    faixasAuxilioSaude: getSettingJson<FaixaAuxilioSaude[]>(
      "faixas_auxilio_saude",
      SEED_FAIXAS_AUXILIO_SAUDE
    ),
    faixasInss: getSettingJson<FaixaInss[]>("faixas_inss", SEED_FAIXAS_INSS_2026),
    faixasIrrf: getSettingJson<FaixaIrrf[]>("faixas_irrf", SEED_FAIXAS_IRRF_2026),
  };
}

export function listEmployees(includeInactive = true): Employee[] {
  const db = getDb();
  const sql = includeInactive
    ? "SELECT data_json FROM employees ORDER BY nome ASC"
    : "SELECT data_json FROM employees WHERE ativo = 1 ORDER BY nome ASC";
  const rows = db.prepare(sql).all() as Array<{ data_json: string }>;
  return rows.map((r) => JSON.parse(r.data_json) as Employee);
}

export function getEmployeeById(id: string): Employee | null {
  const db = getDb();
  const row = db
    .prepare("SELECT data_json FROM employees WHERE id = ?")
    .get(id) as { data_json: string } | undefined;
  return row ? (JSON.parse(row.data_json) as Employee) : null;
}

export function upsertEmployee(emp: Employee, usuario: string): Employee {
  const db = getDb();
  const now = new Date().toISOString();
  const id = emp.id || `emp-${randomUUID().slice(0, 8)}`;
  const normalized: Employee = { ...emp, id };

  db.prepare(
    `INSERT INTO employees (id, matricula, nome, regime, ativo, data_json, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(id) DO UPDATE SET
       matricula = excluded.matricula,
       nome = excluded.nome,
       regime = excluded.regime,
       ativo = excluded.ativo,
       data_json = excluded.data_json,
       updated_at = excluded.updated_at`
  ).run(
    id,
    normalized.matricula.trim(),
    normalized.nome.trim(),
    normalized.regime,
    normalized.ativo ? 1 : 0,
    JSON.stringify(normalized),
    now
  );

  logAudit(
    "SALVAR_SERVIDOR",
    `${normalized.matricula} - ${normalized.nome}`,
    `Cargo: ${normalized.cargo} (${normalized.regime})`,
    usuario
  );

  return normalized;
}

export function deleteEmployee(id: string, usuario: string): void {
  const emp = getEmployeeById(id);
  const db = getDb();
  db.prepare("DELETE FROM employees WHERE id = ?").run(id);
  logAudit("REMOVER_SERVIDOR", id, `Removido cadastro de ${emp?.nome || id}`, usuario);
}

export function listEmprestimos(employeeId?: string): EmprestimoConsignado[] {
  const db = getDb();
  const rows = employeeId
    ? (db
        .prepare("SELECT data_json FROM emprestimos WHERE employee_id = ? ORDER BY id ASC")
        .all(employeeId) as Array<{ data_json: string }>)
    : (db.prepare("SELECT data_json FROM emprestimos ORDER BY id ASC").all() as Array<{
        data_json: string;
      }>);
  return rows.map((r) => JSON.parse(r.data_json) as EmprestimoConsignado);
}

export function upsertEmprestimo(
  loan: EmprestimoConsignado,
  usuario: string
): EmprestimoConsignado {
  const db = getDb();
  const now = new Date().toISOString();
  const id = loan.id || `loan-${randomUUID().slice(0, 8)}`;
  const normalized: EmprestimoConsignado = { ...loan, id };

  db.prepare(
    `INSERT INTO emprestimos (id, employee_id, ativo, data_json, updated_at)
     VALUES (?, ?, ?, ?, ?)
     ON CONFLICT(id) DO UPDATE SET
       employee_id = excluded.employee_id,
       ativo = excluded.ativo,
       data_json = excluded.data_json,
       updated_at = excluded.updated_at`
  ).run(id, normalized.employeeId, normalized.ativo ? 1 : 0, JSON.stringify(normalized), now);

  logAudit(
    "SALVAR_EMPRESTIMO",
    normalized.descricaoBanco,
    `Parcela R$ ${normalized.valorParcela.toFixed(2)} [${normalized.parcelaAtual}/${normalized.totalParcelas}]`,
    usuario
  );

  return normalized;
}

export function deleteEmprestimo(id: string, usuario: string): void {
  const db = getDb();
  db.prepare("DELETE FROM emprestimos WHERE id = ?").run(id);
  logAudit("REMOVER_EMPRESTIMO", id, "Empréstimo consignado removido.", usuario);
}

export function listRubricasFixas(employeeId?: string): RubricaFixaServidor[] {
  const db = getDb();
  const rows = employeeId
    ? (db
        .prepare("SELECT data_json FROM rubricas_fixas WHERE employee_id = ? ORDER BY id ASC")
        .all(employeeId) as Array<{ data_json: string }>)
    : (db.prepare("SELECT data_json FROM rubricas_fixas ORDER BY id ASC").all() as Array<{
        data_json: string;
      }>);
  return rows.map((r) => JSON.parse(r.data_json) as RubricaFixaServidor);
}

export function upsertRubricaFixa(
  rubrica: RubricaFixaServidor,
  usuario: string
): RubricaFixaServidor {
  const db = getDb();
  const now = new Date().toISOString();
  const id = rubrica.id || `rub-${randomUUID().slice(0, 8)}`;
  const normalized: RubricaFixaServidor = { ...rubrica, id };

  db.prepare(
    `INSERT INTO rubricas_fixas (id, employee_id, ativo, data_json, updated_at)
     VALUES (?, ?, ?, ?, ?)
     ON CONFLICT(id) DO UPDATE SET
       employee_id = excluded.employee_id,
       ativo = excluded.ativo,
       data_json = excluded.data_json,
       updated_at = excluded.updated_at`
  ).run(id, normalized.employeeId, normalized.ativo ? 1 : 0, JSON.stringify(normalized), now);

  logAudit("SALVAR_RUBRICA_FIXA", normalized.descricao, `Valor R$ ${normalized.valor.toFixed(2)}`, usuario);
  return normalized;
}

export function deleteRubricaFixa(id: string, usuario: string): void {
  const db = getDb();
  db.prepare("DELETE FROM rubricas_fixas WHERE id = ?").run(id);
  logAudit("REMOVER_RUBRICA_FIXA", id, "Rubrica fixa removida.", usuario);
}

export interface CompetenciaMetadata {
  competencia: string;
  status: "ABERTA" | "FECHADA";
  observacoes: string;
  fechadaEm: string | null;
  fechadaPor: string | null;
  updatedAt: string;
}

export function listCompetencias(): CompetenciaMetadata[] {
  const db = getDb();
  const rows = db
    .prepare(
      `SELECT competencia, status, observacoes, fechada_em, fechada_por, updated_at
       FROM competencias ORDER BY competencia DESC`
    )
    .all() as Array<{
    competencia: string;
    status: "ABERTA" | "FECHADA";
    observacoes: string;
    fechada_em: string | null;
    fechada_por: string | null;
    updated_at: string;
  }>;

  return rows.map((r) => ({
    competencia: r.competencia,
    status: r.status,
    observacoes: r.observacoes,
    fechadaEm: r.fechada_em,
    fechadaPor: r.fechada_por,
    updatedAt: r.updated_at,
  }));
}

export function ensureCompetenciaExists(competencia: string): CompetenciaMetadata {
  const db = getDb();
  const now = new Date().toISOString();
  db.prepare(
    `INSERT OR IGNORE INTO competencias (competencia, status, observacoes, updated_at)
     VALUES (?, 'ABERTA', '', ?)`
  ).run(competencia, now);

  const row = db
    .prepare(
      `SELECT competencia, status, observacoes, fechada_em, fechada_por, updated_at
       FROM competencias WHERE competencia = ?`
    )
    .get(competencia) as {
    competencia: string;
    status: "ABERTA" | "FECHADA";
    observacoes: string;
    fechada_em: string | null;
    fechada_por: string | null;
    updated_at: string;
  };

  return {
    competencia: row.competencia,
    status: row.status,
    observacoes: row.observacoes,
    fechadaEm: row.fechada_em,
    fechadaPor: row.fechada_por,
    updatedAt: row.updated_at,
  };
}

export function getLancamentosCompetencia(
  competencia: string
): Record<string, Partial<LancamentoMensalServidor>> {
  const db = getDb();
  const rows = db
    .prepare("SELECT employee_id, data_json FROM lancamentos_mensais WHERE competencia = ?")
    .all(competencia) as Array<{ employee_id: string; data_json: string }>;

  const map: Record<string, Partial<LancamentoMensalServidor>> = {};
  for (const r of rows) {
    try {
      map[r.employee_id] = JSON.parse(r.data_json) as Partial<LancamentoMensalServidor>;
    } catch {
      map[r.employee_id] = {};
    }
  }
  return map;
}

export function saveLancamentoMensal(
  competencia: string,
  employeeId: string,
  lancamento: Partial<LancamentoMensalServidor>,
  usuario: string
): void {
  const db = getDb();
  const now = new Date().toISOString();
  ensureCompetenciaExists(competencia);

  db.prepare(
    `INSERT INTO lancamentos_mensais (competencia, employee_id, data_json, updated_at)
     VALUES (?, ?, ?, ?)
     ON CONFLICT(competencia, employee_id) DO UPDATE SET
       data_json = excluded.data_json,
       updated_at = excluded.updated_at`
  ).run(competencia, employeeId, JSON.stringify(lancamento), now);

  logAudit(
    "LANCAMENTO_MENSAL",
    `${competencia} / ${employeeId}`,
    `Variáveis mensais atualizadas na folha ${competencia}.`,
    usuario
  );
}

export interface FolhaCalculadaCompleta {
  meta: CompetenciaMetadata;
  holerites: ResultadoHolerite[];
  resumo: ResumoGeralFolha;
  lancamentosMap: Record<string, Partial<LancamentoMensalServidor>>;
}

export function calcularFolhaDaCompetencia(competencia: string): FolhaCalculadaCompleta {
  const db = getDb();
  const meta = ensureCompetenciaExists(competencia);

  // Se estiver FECHADA e tiver snapshot salvo, retorna o snapshot histórico imutável!
  if (meta.status === "FECHADA") {
    const snapRow = db
      .prepare("SELECT snapshot_json FROM competencias WHERE competencia = ?")
      .get(competencia) as { snapshot_json: string | null } | undefined;
    if (snapRow?.snapshot_json) {
      const parsed = JSON.parse(snapRow.snapshot_json) as {
        holerites: ResultadoHolerite[];
        resumo: ResumoGeralFolha;
        lancamentosMap: Record<string, Partial<LancamentoMensalServidor>>;
      };
      return {
        meta,
        holerites: parsed.holerites,
        resumo: parsed.resumo,
        lancamentosMap: parsed.lancamentosMap || {},
      };
    }
  }

  const tables = getPayrollContextTables();
  const employees = listEmployees(false).filter((emp) => {
    // Filtra quem já estava admitido até o fim da competência e não desligado antes do início
    const [ano, mes] = competencia.split("-").map(Number);
    const ultimoDiaMes = new Date(ano, mes, 0).toISOString().slice(0, 10);
    const primeiroDiaMes = `${competencia}-01`;
    if (emp.dataAdmissao && emp.dataAdmissao > ultimoDiaMes) return false;
    if (emp.dataDesligamento && emp.dataDesligamento < primeiroDiaMes) return false;
    return true;
  });

  const allLoans = listEmprestimos();
  const allFixas = listRubricasFixas();
  const allHistorico = listHistoricoEvolucoes();
  const lancamentosMap = getLancamentosCompetencia(competencia);

  const holerites = employees.map((emp) => {
    const empLoans = allLoans.filter((l) => l.employeeId === emp.id && l.ativo);
    const empFixas = allFixas.filter((r) => r.employeeId === emp.id && r.ativo);
    const empHist = allHistorico.filter((h) => h.employeeId === emp.id);
    const lanc = lancamentosMap[emp.id];
    return calcularHoleriteServidor(
      emp,
      competencia,
      tables,
      lanc,
      empLoans,
      empFixas,
      empHist
    );
  });

  const resumo = consolidarResumoGeralFolha(competencia, holerites, tables.config);

  return { meta, holerites, resumo, lancamentosMap };
}

export function fecharFolhaCompetencia(
  competencia: string,
  efetivarEvolucoesNoCadastro: boolean,
  usuario: string
): FolhaCalculadaCompleta {
  const db = getDb();
  const calculada = calcularFolhaDaCompetencia(competencia);
  const now = new Date().toISOString();
  const [anoComp, mesComp] = competencia.split("-").map(Number);
  const tables = getPayrollContextTables();

  if (efetivarEvolucoesNoCadastro) {
    for (const h of calculada.holerites) {
      const emp = getEmployeeById(h.employeeId);
      if (!emp || emp.regime !== "ESTATUTARIO") continue;
      let mudou = false;
      if (h.anuenioPctAplicado !== emp.anuenioPct) {
        emp.anuenioPct = h.anuenioPctAplicado;
        emp.anoUltimoAnuenioAplicado = anoComp;
        mudou = true;
      } else if (emp.mesAniversarioAnuenio === mesComp && emp.anoUltimoAnuenioAplicado !== anoComp) {
        emp.anoUltimoAnuenioAplicado = anoComp;
        mudou = true;
      }
      if (h.nivelProgressao !== emp.nivelProgressao) {
        emp.nivelProgressao = h.nivelProgressao;
        emp.anoProximaProgressao =
          h.nivelProgressao >= 15 ? null : anoComp + tables.config.progressaoIntersticioAnos;
        mudou = true;
      }
      if (mudou) {
        upsertEmployee(emp, usuario);
      }
    }
  }

  const snapshot = JSON.stringify({
    holerites: calculada.holerites,
    resumo: calculada.resumo,
    lancamentosMap: calculada.lancamentosMap,
  });

  db.prepare(
    `UPDATE competencias
     SET status = 'FECHADA', snapshot_json = ?, fechada_em = ?, fechada_por = ?, updated_at = ?
     WHERE competencia = ?`
  ).run(snapshot, now, usuario, now, competencia);

  logAudit(
    "FECHAR_FOLHA",
    competencia,
    `Folha fechada com ${calculada.holerites.length} vínculos. Líquido: R$ ${calculada.resumo.totalLiquido.toFixed(2)}`,
    usuario
  );

  return calcularFolhaDaCompetencia(competencia);
}

export function reabrirFolhaCompetencia(competencia: string, usuario: string): CompetenciaMetadata {
  const db = getDb();
  const now = new Date().toISOString();
  db.prepare(
    `UPDATE competencias
     SET status = 'ABERTA', snapshot_json = NULL, fechada_em = NULL, fechada_por = NULL, updated_at = ?
     WHERE competencia = ?`
  ).run(now, competencia);
  logAudit("REABRIR_FOLHA", competencia, `Competência ${competencia} reaberta.`, usuario);
  return ensureCompetenciaExists(competencia);
}

export interface UserSummary {
  id: string;
  username: string;
  nome: string;
  role: "ADMIN" | "RH";
  ativo: boolean;
  createdAt: string;
}

export function listUsers(): UserSummary[] {
  const db = getDb();
  const rows = db
    .prepare("SELECT id, username, nome, role, ativo, created_at FROM users ORDER BY username ASC")
    .all() as Array<{
    id: string;
    username: string;
    nome: string;
    role: "ADMIN" | "RH";
    ativo: number;
    created_at: string;
  }>;
  return rows.map((r) => ({
    id: r.id,
    username: r.username,
    nome: r.nome,
    role: r.role,
    ativo: Boolean(r.ativo),
    createdAt: r.created_at,
  }));
}

export function listRecentAuditLogs(limit = 40): Array<{
  id: number;
  acao: string;
  entidade: string;
  detalhes: string;
  usuario: string;
  createdAt: string;
}> {
  const db = getDb();
  const rows = db
    .prepare(
      "SELECT id, acao, entidade, detalhes, usuario, created_at FROM audit_logs ORDER BY id DESC LIMIT ?"
    )
    .all(limit) as Array<{
    id: number;
    acao: string;
    entidade: string;
    detalhes: string;
    usuario: string;
    created_at: string;
  }>;
  return rows.map((r) => ({
    id: r.id,
    acao: r.acao,
    entidade: r.entidade,
    detalhes: r.detalhes,
    usuario: r.usuario,
    createdAt: r.created_at,
  }));
}

export function listHistoricoEvolucoes(
  employeeId?: string,
  categoria?: CategoriaEvolucaoVerba
): HistoricoEvolucaoVerba[] {
  const db = getDb();
  let sql = "SELECT data_json FROM historico_evolucoes WHERE 1=1";
  const params: string[] = [];

  if (employeeId) {
    sql += " AND employee_id = ?";
    params.push(employeeId);
  }
  if (categoria) {
    sql += " AND categoria = ?";
    params.push(categoria);
  }
  sql += " ORDER BY competencia_vigencia DESC, updated_at DESC";

  const rows = db.prepare(sql).all(...params) as Array<{ data_json: string }>;
  return rows.map((r) => JSON.parse(r.data_json) as HistoricoEvolucaoVerba);
}

/**
 * Sincroniza a ficha funcional do servidor com o registro vigente mais recente daquela categoria
 * (para que alterações em Portarias/Histórico produzam efeito imediato no cadastro e no cálculo).
 */
export function sincronizarServidorPorCategoriaHistorico(
  employeeId: string,
  categoria: CategoriaEvolucaoVerba,
  usuario: string
): void {
  const emp = getEmployeeById(employeeId);
  if (!emp) return;

  const hojeComp = new Date().toISOString().slice(0, 7);
  const compRef = hojeComp < "2026-11" ? "2026-12" : hojeComp;

  const itens = listHistoricoEvolucoes(employeeId, categoria)
    .filter((h) => h.status !== "SUSPENSO" && h.competenciaVigencia <= compRef)
    .sort((a, b) => a.competenciaVigencia.localeCompare(b.competenciaVigencia));

  const ultimo = itens.length > 0 ? itens[itens.length - 1] : null;
  const tables = getPayrollContextTables();

  switch (categoria) {
    case "ANUENIO":
      if (ultimo) {
        emp.anuenioPct = ultimo.referenciaNova;
        const [anoVig] = ultimo.competenciaVigencia.split("-").map(Number);
        if (anoVig) emp.anoUltimoAnuenioAplicado = anoVig;
      } else {
        emp.anuenioPct = 0;
      }
      break;
    case "PROGRESSAO":
      if (ultimo) {
        const niv = Math.max(1, Math.min(15, Math.round(ultimo.referenciaNova)));
        emp.nivelProgressao = niv;
        const [anoVig, mesVig] = ultimo.competenciaVigencia.split("-").map(Number);
        if (niv >= 15) {
          emp.anoProximaProgressao = null;
        } else if (anoVig && mesVig) {
          emp.mesProgressao = emp.mesProgressao || mesVig;
          emp.anoProximaProgressao = anoVig + tables.config.progressaoIntersticioAnos;
        }
      } else {
        emp.nivelProgressao = 1;
      }
      break;
    case "CAPACITACAO":
      emp.capacitacaoPct = ultimo ? ultimo.referenciaNova : 0;
      break;
    case "FORMACAO_ENSINO_MEDIO":
      emp.formacaoEnsinoMedioPct = ultimo ? ultimo.referenciaNova : 0;
      break;
    case "FORMACAO_TECNICO":
      emp.formacaoTecnicoPct = ultimo ? ultimo.referenciaNova : 0;
      break;
    case "FORMACAO_GRADUACAO":
      emp.formacaoGraduacaoPct = ultimo ? ultimo.referenciaNova : 0;
      break;
    case "FORMACAO_POS":
      emp.formacaoPosPct = ultimo ? ultimo.referenciaNova : 0;
      break;
    case "FORMACAO_MESTRADO":
      emp.formacaoMestradoPct = ultimo ? ultimo.referenciaNova : 0;
      break;
    case "FORMACAO_DOUTORADO":
      emp.formacaoDoutoradoPct = ultimo ? ultimo.referenciaNova : 0;
      break;
    case "FUNCAO_GRATIFICADA":
      emp.funcaoGratificadaCodigo =
        ultimo && ultimo.referenciaNova > 0 && ultimo.codigoAuxiliar
          ? ultimo.codigoAuxiliar
          : null;
      break;
    case "ABONO_PERMANENCIA":
      emp.abonoPermanencia = ultimo ? ultimo.referenciaNova > 0 : false;
      break;
    default:
      break;
  }

  upsertEmployee(emp, usuario);
}

export function upsertHistoricoEvolucao(
  item: HistoricoEvolucaoVerba,
  usuario: string
): HistoricoEvolucaoVerba {
  const db = getDb();
  const now = new Date().toISOString();
  const id = item.id || `hist-${randomUUID().slice(0, 8)}`;
  const normalized: HistoricoEvolucaoVerba = {
    ...item,
    id,
    updatedAt: now,
  };

  db.prepare(
    `INSERT INTO historico_evolucoes
     (id, employee_id, categoria, competencia_vigencia, data_json, updated_at)
     VALUES (?, ?, ?, ?, ?, ?)
     ON CONFLICT(id) DO UPDATE SET
       employee_id = excluded.employee_id,
       categoria = excluded.categoria,
       competencia_vigencia = excluded.competencia_vigencia,
       data_json = excluded.data_json,
       updated_at = excluded.updated_at`
  ).run(
    id,
    normalized.employeeId,
    normalized.categoria,
    normalized.competenciaVigencia,
    JSON.stringify(normalized),
    now
  );

  sincronizarServidorPorCategoriaHistorico(
    normalized.employeeId,
    normalized.categoria,
    usuario
  );

  logAudit(
    "SALVAR_HISTORICO_VERBA",
    `${normalized.categoria} (${normalized.competenciaVigencia})`,
    `Portaria: ${normalized.numeroPortaria || "s/n"} • Ref: ${normalized.referenciaAnterior} -> ${normalized.referenciaNova}`,
    usuario
  );

  return normalized;
}

export function deleteHistoricoEvolucao(id: string, usuario: string): void {
  const db = getDb();
  const row = db
    .prepare("SELECT data_json FROM historico_evolucoes WHERE id = ?")
    .get(id) as { data_json: string } | undefined;

  db.prepare("DELETE FROM historico_evolucoes WHERE id = ?").run(id);

  if (row) {
    const parsed = JSON.parse(row.data_json) as HistoricoEvolucaoVerba;
    sincronizarServidorPorCategoriaHistorico(parsed.employeeId, parsed.categoria, usuario);
    logAudit(
      "REMOVER_HISTORICO_VERBA",
      `${parsed.categoria} (${parsed.competenciaVigencia})`,
      `Registro histórico ${id} removido.`,
      usuario
    );
  }
}

export function getParametros13PorAno(ano: number): Record<string, ParametroIndividual13> {
  const db = getDb();
  const rows = db
    .prepare("SELECT employee_id, data_json FROM parametros_13 WHERE ano = ?")
    .all(ano) as Array<{ employee_id: string; data_json: string }>;

  const map: Record<string, ParametroIndividual13> = {};
  for (const r of rows) {
    try {
      map[r.employee_id] = JSON.parse(r.data_json) as ParametroIndividual13;
    } catch {
      // ignore invalid
    }
  }
  return map;
}

export function saveParametro13(
  ano: number,
  param: ParametroIndividual13,
  usuario: string
): void {
  const db = getDb();
  const now = new Date().toISOString();
  db.prepare(
    `INSERT INTO parametros_13 (ano, employee_id, data_json, updated_at)
     VALUES (?, ?, ?, ?)
     ON CONFLICT(ano, employee_id) DO UPDATE SET
       data_json = excluded.data_json,
       updated_at = excluded.updated_at`
  ).run(ano, param.employeeId, JSON.stringify(param), now);

  logAudit(
    "SIMULACAO_13",
    `${ano} / ${param.employeeId}`,
    "Parâmetros de simulação do 13º salário salvos.",
    usuario
  );
}

function normalizarTextoBusca(str: string): string {
  return (str || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}

export async function sincronizarPortariasSaplOnline(usuario: string): Promise<{
  totalAcervoCurado: number;
  novasPortariasDetectadas: number;
}> {
  const db = getDb();
  const now = new Date().toISOString();
  const employees = listEmployees(true);
  const existingEmpIds = new Set(employees.map((e) => e.id));

  const insertSeedStmt = db.prepare(
    `INSERT INTO historico_evolucoes
     (id, employee_id, categoria, competencia_vigencia, data_json, updated_at)
     VALUES (?, ?, ?, ?, ?, ?)
     ON CONFLICT(id) DO NOTHING`
  );

  const upsertStmt = db.prepare(
    `INSERT INTO historico_evolucoes
     (id, employee_id, categoria, competencia_vigencia, data_json, updated_at)
     VALUES (?, ?, ?, ?, ?, ?)
     ON CONFLICT(id) DO UPDATE SET
       employee_id = excluded.employee_id,
       categoria = excluded.categoria,
       competencia_vigencia = excluded.competencia_vigencia,
       data_json = excluded.data_json,
       updated_at = excluded.updated_at`
  );

  let totalAcervoCurado = 0;
  for (const item of SEED_HISTORICO_PORTARIAS_SAPL) {
    if (!existingEmpIds.has(item.employeeId)) continue;
    insertSeedStmt.run(
      item.id,
      item.employeeId,
      item.categoria,
      item.competenciaVigencia,
      JSON.stringify({ ...item, updatedAt: now }),
      now
    );
    totalAcervoCurado++;
  }

  // Consulta ao vivo a API de Dados Abertos do SAPL (ano atual e anterior, paginando)
  const historicoAtual = listHistoricoEvolucoes();
  const urlsJaRegistradas = new Set(
    historicoAtual.map((h) => h.urlSapl).filter(Boolean)
  );
  const chavesJaRegistradas = new Set(
    historicoAtual
      .filter((h) => h.urlSapl)
      .map((h) => `${h.urlSapl}|${h.categoria}`)
  );

  let novasPortariasDetectadas = 0;
  let lidasPorIa = 0;
  try {
    const anoAtual = new Date().getFullYear();
    const anosConsultar = [anoAtual, anoAtual - 1];
    const todasPortariasSapl: Array<{
      id: number;
      numero: string;
      ano: number;
      data: string;
      ementa: string;
      observacao?: string;
      texto_integral?: string | null;
    }> = [];

    for (const anoConsulta of anosConsultar) {
      for (let page = 1; page <= 3; page++) {
        const resp = await fetch(
          `https://sapl.itapoa.sc.leg.br/api/norma/normajuridica/?tipo=6&ano=${anoConsulta}&page_size=100&page=${page}`,
          {
            headers: { Accept: "application/json" },
            signal: AbortSignal.timeout(12000),
          }
        );
        if (!resp.ok) break;
        const data = (await resp.json()) as {
          pagination?: { next_page?: number | null };
          results?: Array<{
            id: number;
            numero: string;
            ano: number;
            data: string;
            ementa: string;
            observacao?: string;
            texto_integral?: string | null;
          }>;
        };
        const results = data.results || [];
        todasPortariasSapl.push(...results);
        if (!data.pagination?.next_page) break;
      }
    }

    for (const p of todasPortariasSapl) {
      const urlSapl = `https://sapl.itapoa.sc.leg.br/norma/${p.id}`;
      // Não gasta chamadas de IA para portarias já importadas
      if (urlsJaRegistradas.has(urlSapl)) continue;

      const emNorm = normalizarTextoBusca(p.ementa || "");
      if (
        emNorm.includes("ferias") ||
        emNorm.includes("licenca premio") ||
        emNorm.includes("licenca-premio") ||
        emNorm.includes("ponto facultativo") ||
        emNorm.includes("estagio probatorio") ||
        emNorm.includes("substituicao") ||
        emNorm.includes("substituir")
      ) {
        continue;
      }

      // Pré-filtro rápido por termos de carreira/verba/pessoal antes de acionar a IA
      const pareceAtoPessoal =
        emNorm.includes("capacitacao") ||
        emNorm.includes("titulacao") ||
        emNorm.includes("progressao") ||
        emNorm.includes("anuenio") ||
        emNorm.includes("adicional") ||
        emNorm.includes("formacao") ||
        emNorm.includes("graduacao") ||
        emNorm.includes("especializacao") ||
        emNorm.includes("pos-graduacao") ||
        emNorm.includes("mestrado") ||
        emNorm.includes("doutorado") ||
        emNorm.includes("funcao gratificada") ||
        emNorm.includes("responsavel pelo setor") ||
        emNorm.includes("abono de permanencia") ||
        emNorm.includes("auxilio saude") ||
        emNorm.includes("nomeia") ||
        emNorm.includes("exonera") ||
        emNorm.includes("posse") ||
        emNorm.includes("entrada em exercicio");

      if (!pareceAtoPessoal) continue;

      for (const emp of employees) {
        const nomeNorm = normalizarTextoBusca(emp.nome);
        if (!nomeNorm || !emNorm.includes(nomeNorm)) continue;

        const urlPdf = p.texto_integral
          ? p.texto_integral.replace("http://", "https://")
          : null;

        const analise = await analisarPortariaEvolucaoComIA({
          numeroPortaria: `Portaria nº ${p.numero}/${p.ano}`,
          dataAto: p.data || now.slice(0, 10),
          ementa: p.ementa,
          observacaoSapl: p.observacao,
          urlPdf,
          employee: emp,
        });

        if (analise.origem === "GEMINI_IA") lidasPorIa++;

        for (const it of analise.itens) {
          const chaveUnica = `${urlSapl}|${it.categoria}`;
          if (chavesJaRegistradas.has(chaveUnica)) continue;

          const seloLeitura =
            analise.origem === "GEMINI_IA"
              ? `🤖 Lida por IA (${analise.modeloUsado || "Gemini"}): ${it.resumoIa}`
              : `⚠️ Leitura automática (regex): ${it.resumoIa}`;

          const novoItem: HistoricoEvolucaoVerba = {
            id: `sapl-live-${p.id}-${emp.id}-${it.categoria.toLowerCase()}`,
            employeeId: emp.id,
            categoria: it.categoria,
            competenciaVigencia: it.competenciaVigencia,
            dataAto: it.dataAto,
            numeroPortaria: `Portaria nº ${p.numero}/${p.ano}`,
            processoOuCurso: it.processoOuCurso || p.ementa,
            referenciaAnterior: it.referenciaAnterior,
            referenciaNova: it.referenciaNova,
            codigoAuxiliar: it.codigoAuxiliar,
            status: it.status,
            observacoes: [p.observacao?.trim(), seloLeitura]
              .filter(Boolean)
              .join(" • "),
            urlSapl,
            urlPdf,
            updatedAt: now,
          };

          upsertStmt.run(
            novoItem.id,
            novoItem.employeeId,
            novoItem.categoria,
            novoItem.competenciaVigencia,
            JSON.stringify(novoItem),
            now
          );
          chavesJaRegistradas.add(chaveUnica);
          urlsJaRegistradas.add(urlSapl);
          novasPortariasDetectadas++;
        }
      }
    }
  } catch {
    // Caso o SAPL esteja temporariamente indisponível, mantém o acervo curado intacto
  }

  logAudit(
    "SINCRONIZAR_SAPL",
    "historico_evolucoes",
    `Acervo oficial SAPL sincronizado (${totalAcervoCurado} registros oficiais, ${novasPortariasDetectadas} novas portarias detectadas, ${lidasPorIa} lidas por IA).`,
    usuario
  );

  return { totalAcervoCurado, novasPortariasDetectadas };
}

export interface ResultadoReanaliseEvolucaoIA {
  registroId: string;
  numeroPortaria: string;
  servidorNome: string;
  origem: "GEMINI_IA" | "REGEX_FALLBACK";
  modeloUsado: string | null;
  mudou: boolean;
  resumoIa: string;
}

export async function reanalisarEvolucoesSaplComIA(
  usuario: string,
  opcoes?: { registroId?: string; aPartirDe?: string }
): Promise<ResultadoReanaliseEvolucaoIA[]> {
  const db = getDb();
  const now = new Date().toISOString();
  const employees = listEmployees(true);
  const empMap = new Map(employees.map((e) => [e.id, e]));

  let alvos = listHistoricoEvolucoes().filter((h) => Boolean(h.urlPdf));
  if (opcoes?.registroId) {
    alvos = alvos.filter((h) => h.id === opcoes.registroId);
  } else if (opcoes?.aPartirDe) {
    alvos = alvos.filter((h) => h.dataAto >= opcoes.aPartirDe!);
  }

  const updStmt = db.prepare(
    `UPDATE historico_evolucoes
     SET categoria = ?, competencia_vigencia = ?, data_json = ?, updated_at = ?
     WHERE id = ?`
  );

  const upsertExtraStmt = db.prepare(
    `INSERT INTO historico_evolucoes
     (id, employee_id, categoria, competencia_vigencia, data_json, updated_at)
     VALUES (?, ?, ?, ?, ?, ?)
     ON CONFLICT(id) DO UPDATE SET
       employee_id = excluded.employee_id,
       categoria = excluded.categoria,
       competencia_vigencia = excluded.competencia_vigencia,
       data_json = excluded.data_json,
       updated_at = excluded.updated_at`
  );

  const chavesExistentes = new Set(
    listHistoricoEvolucoes().map(
      (h) => `${h.employeeId}|${h.urlSapl || h.numeroPortaria}|${h.categoria}`
    )
  );

  const resultados: ResultadoReanaliseEvolucaoIA[] = [];

  for (const reg of alvos) {
    const emp = empMap.get(reg.employeeId);
    if (!emp) continue;

    const analise = await analisarPortariaEvolucaoComIA({
      numeroPortaria: reg.numeroPortaria,
      dataAto: reg.dataAto,
      ementa: reg.processoOuCurso,
      observacaoSapl: reg.observacoes,
      urlPdf: reg.urlPdf,
      employee: emp,
    });

    const matchItem =
      analise.itens.find((it) => it.categoria === reg.categoria) ||
      analise.itens[0];

    if (!matchItem) {
      resultados.push({
        registroId: reg.id,
        numeroPortaria: reg.numeroPortaria,
        servidorNome: emp.nome,
        origem: analise.origem,
        modeloUsado: analise.modeloUsado,
        mudou: false,
        resumoIa: "Sem alteração detectada no PDF.",
      });
      continue;
    }

    const seloIa =
      analise.origem === "GEMINI_IA"
        ? `🤖 Lida por IA (${analise.modeloUsado || "Gemini"}): ${matchItem.resumoIa}`
        : `⚠️ Leitura automática (regex): ${matchItem.resumoIa}`;

    const obsLimpa = (reg.observacoes || "")
      .replace(/•?\s*Importada automaticamente via API de Dados Abertos do SAPL[^•]*/gi, "")
      .replace(/•?\s*🤖 Lida por IA[^•]*/gi, "")
      .replace(/•?\s*⚠️ Leitura automática[^•]*/gi, "")
      .trim();

    const atualizado: HistoricoEvolucaoVerba = {
      ...reg,
      categoria: matchItem.categoria,
      competenciaVigencia: matchItem.competenciaVigencia,
      dataAto: matchItem.dataAto,
      referenciaAnterior: matchItem.referenciaAnterior,
      referenciaNova: matchItem.referenciaNova,
      codigoAuxiliar: matchItem.codigoAuxiliar,
      processoOuCurso: matchItem.processoOuCurso || reg.processoOuCurso,
      status: matchItem.status,
      observacoes: [obsLimpa, seloIa].filter(Boolean).join(" • "),
      updatedAt: now,
    };

    const mudouPrincipal =
      reg.categoria !== atualizado.categoria ||
      reg.competenciaVigencia !== atualizado.competenciaVigencia ||
      reg.referenciaAnterior !== atualizado.referenciaAnterior ||
      reg.referenciaNova !== atualizado.referenciaNova ||
      reg.codigoAuxiliar !== atualizado.codigoAuxiliar ||
      reg.status !== atualizado.status;

    updStmt.run(
      atualizado.categoria,
      atualizado.competenciaVigencia,
      JSON.stringify(atualizado),
      now,
      atualizado.id
    );
    chavesExistentes.add(`${emp.id}|${reg.urlSapl || reg.numeroPortaria}|${atualizado.categoria}`);

    // Desdobra automaticamente benefícios adicionais encontrados na mesma portaria (ex.: Capacitação + Especialização!)
    const idBaseMatch = (reg.urlSapl || "").match(/\/norma\/(\d+)/);
    const idBase = idBaseMatch
      ? idBaseMatch[1]
      : reg.numeroPortaria.replace(/\D+/g, "") || randomUUID().slice(0, 8);
    let extrasCriados = 0;

    for (const extraItem of analise.itens) {
      if (extraItem === matchItem) continue;
      const chaveExtra = `${emp.id}|${reg.urlSapl || reg.numeroPortaria}|${extraItem.categoria}`;
      if (chavesExistentes.has(chaveExtra)) continue;

      const seloExtra =
        analise.origem === "GEMINI_IA"
          ? `🤖 Lida por IA (${analise.modeloUsado || "Gemini"}): ${extraItem.resumoIa}`
          : `⚠️ Leitura automática (regex): ${extraItem.resumoIa}`;

      const novoExtra: HistoricoEvolucaoVerba = {
        id: `sapl-live-${idBase}-${emp.id}-${extraItem.categoria.toLowerCase()}`,
        employeeId: emp.id,
        categoria: extraItem.categoria,
        competenciaVigencia: extraItem.competenciaVigencia,
        dataAto: extraItem.dataAto,
        numeroPortaria: reg.numeroPortaria,
        processoOuCurso: extraItem.processoOuCurso || reg.processoOuCurso,
        referenciaAnterior: extraItem.referenciaAnterior,
        referenciaNova: extraItem.referenciaNova,
        codigoAuxiliar: extraItem.codigoAuxiliar,
        status: extraItem.status,
        observacoes: [seloExtra, "Desdobrada automaticamente da mesma portaria."].join(" • "),
        urlSapl: reg.urlSapl || null,
        urlPdf: reg.urlPdf || null,
        updatedAt: now,
      };

      upsertExtraStmt.run(
        novoExtra.id,
        novoExtra.employeeId,
        novoExtra.categoria,
        novoExtra.competenciaVigencia,
        JSON.stringify(novoExtra),
        now
      );
      chavesExistentes.add(chaveExtra);
      extrasCriados++;
    }

    resultados.push({
      registroId: atualizado.id,
      numeroPortaria: atualizado.numeroPortaria,
      servidorNome: emp.nome,
      origem: analise.origem,
      modeloUsado: analise.modeloUsado,
      mudou: mudouPrincipal || extrasCriados > 0,
      resumoIa:
        extrasCriados > 0
          ? `${matchItem.resumoIa} (+${extrasCriados} benefício(s) adicional(is) desdobrado(s) da mesma portaria!)`
          : matchItem.resumoIa,
    });
  }

  logAudit(
    "REANALISAR_EVOLUCOES_IA",
    "historico_evolucoes",
    `${resultados.length} portaria(s) de evolução/carreira lida(s) por IA (${resultados.filter((r) => r.mudou).length} atualizada(s)).`,
    usuario
  );

  return resultados;
}

export function listPeriodosFeriasLicencas(
  employeeId?: string,
  tipo?: TipoControleFeriasLicenca
): PeriodoControleFeriasLicenca[] {
  const db = getDb();
  let sql = "SELECT data_json FROM periodos_ferias_licencas WHERE 1=1";
  const params: string[] = [];

  if (employeeId) {
    sql += " AND employee_id = ?";
    params.push(employeeId);
  }
  if (tipo) {
    sql += " AND tipo = ?";
    params.push(tipo);
  }
  sql += " ORDER BY inicio_aquisitivo DESC";

  const rows = db.prepare(sql).all(...params) as Array<{ data_json: string }>;
  return rows.map((r) => JSON.parse(r.data_json) as PeriodoControleFeriasLicenca);
}

export function listPortariasFeriasLicencas(
  employeeId?: string,
  tipo?: TipoControleFeriasLicenca
): RegistroPortariaFeriasLicenca[] {
  const db = getDb();
  let sql = "SELECT data_json FROM historico_ferias_licencas WHERE 1=1";
  const params: string[] = [];

  if (employeeId) {
    sql += " AND employee_id = ?";
    params.push(employeeId);
  }
  if (tipo) {
    sql += " AND tipo = ?";
    params.push(tipo);
  }
  sql += " ORDER BY data_ato DESC, id DESC";

  const rows = db.prepare(sql).all(...params) as Array<{ data_json: string }>;
  return rows.map((r) => JSON.parse(r.data_json) as RegistroPortariaFeriasLicenca);
}

export function reconciliarPeriodosDoServidor(
  employeeId: string,
  tipo?: TipoControleFeriasLicenca
): void {
  const db = getDb();
  const now = new Date().toISOString();
  const periodos = listPeriodosFeriasLicencas(employeeId, tipo);
  const portarias = listPortariasFeriasLicencas(employeeId, tipo);

  const updStmt = db.prepare(
    `UPDATE periodos_ferias_licencas
     SET data_json = ?, updated_at = ?
     WHERE id = ?`
  );

  for (const per of periodos) {
    // Preserva períodos históricos pré-digitalização quitados sem portaria digital
    if (
      per.employeeId === "emp-28" &&
      per.tipo === "FERIAS" &&
      per.inicioAquisitivo === "2017-06-03" &&
      per.status === "QUITADO"
    ) {
      continue;
    }
    const rec = reconciliarPeriodoComPortarias(per, portarias);
    updStmt.run(JSON.stringify({ ...rec, updatedAt: now }), now, per.id);
  }
}

export function salvarAnotacaoLimitePeriodo(
  periodoId: string,
  dataLimiteAnotadaRh: string | null,
  anotacaoLimite: string,
  usuario: string
): PeriodoControleFeriasLicenca | null {
  const db = getDb();
  const row = db
    .prepare("SELECT data_json FROM periodos_ferias_licencas WHERE id = ?")
    .get(periodoId) as { data_json: string } | undefined;

  if (!row) return null;

  const now = new Date().toISOString();
  const atual = JSON.parse(row.data_json) as PeriodoControleFeriasLicenca;
  const atualizadoBase: PeriodoControleFeriasLicenca = {
    ...atual,
    dataLimiteAnotadaRh: dataLimiteAnotadaRh?.trim() ? dataLimiteAnotadaRh.trim() : null,
    anotacaoLimite: anotacaoLimite || "",
    updatedAt: now,
  };

  const portarias = listPortariasFeriasLicencas(atual.employeeId, atual.tipo);
  const reconciliado = reconciliarPeriodoComPortarias(atualizadoBase, portarias);

  db.prepare(
    `UPDATE periodos_ferias_licencas
     SET data_json = ?, updated_at = ?
     WHERE id = ?`
  ).run(JSON.stringify({ ...reconciliado, updatedAt: now }), now, periodoId);

  logAudit(
    "ANOTAR_LIMITE_FERIAS_LP",
    `${reconciliado.tipo} (${reconciliado.inicioAquisitivo} a ${reconciliado.fimAquisitivo})`,
    `Data limite RH: ${reconciliado.dataLimiteAnotadaRh || "Padrão legal"} • Nota: ${reconciliado.anotacaoLimite || "—"}`,
    usuario
  );

  return reconciliado;
}

export function upsertPeriodoFeriasLicenca(
  item: Partial<PeriodoControleFeriasLicenca> & {
    employeeId: string;
    tipo: TipoControleFeriasLicenca;
    inicioAquisitivo: string;
  },
  usuario: string
): PeriodoControleFeriasLicenca {
  const db = getDb();
  const now = new Date().toISOString();
  const datasLegais =
    item.tipo === "FERIAS"
      ? calcularDatasLegaisFerias(item.inicioAquisitivo, item.fimAquisitivo)
      : calcularDatasLegaisLicencaPremio(
          item.inicioAquisitivo,
          item.fimAquisitivo,
          item.diasDireito === 30
        );

  const id =
    item.id ||
    `per-${item.tipo === "FERIAS" ? "fer" : "lp"}-${item.employeeId}-${item.inicioAquisitivo.slice(0, 4)}-${datasLegais.fimAquisitivo.slice(0, 4)}-${randomUUID().slice(0, 4)}`;

  const base: PeriodoControleFeriasLicenca = {
    id,
    employeeId: item.employeeId,
    tipo: item.tipo,
    inicioAquisitivo: datasLegais.inicioAquisitivo,
    fimAquisitivo: datasLegais.fimAquisitivo,
    inicioConcessivo: datasLegais.inicioConcessivo,
    fimConcessivoIdeal: datasLegais.fimConcessivoIdeal,
    dataLimiteLegal: datasLegais.dataLimiteLegal,
    textoLimiteLegal: item.textoLimiteLegal || datasLegais.textoLimiteLegal,
    dataLimiteAnotadaRh: item.dataLimiteAnotadaRh?.trim() || null,
    anotacaoLimite: item.anotacaoLimite || "",
    diasDireito: Number(item.diasDireito || (item.tipo === "FERIAS" ? 30 : 90)),
    diasGozados: Number(item.diasGozados || 0),
    diasConvertidosPecunia: Number(item.diasConvertidosPecunia || 0),
    diasSaldo: Number(item.diasDireito || (item.tipo === "FERIAS" ? 30 : 90)),
    status: "DISPONIVEL",
    observacoes: item.observacoes || "",
    updatedAt: now,
  };

  const portarias = listPortariasFeriasLicencas(item.employeeId, item.tipo);
  const reconciliado = reconciliarPeriodoComPortarias(base, portarias);

  db.prepare(
    `INSERT INTO periodos_ferias_licencas
     (id, employee_id, tipo, inicio_aquisitivo, data_json, updated_at)
     VALUES (?, ?, ?, ?, ?, ?)
     ON CONFLICT(id) DO UPDATE SET
       employee_id = excluded.employee_id,
       tipo = excluded.tipo,
       inicio_aquisitivo = excluded.inicio_aquisitivo,
       data_json = excluded.data_json,
       updated_at = excluded.updated_at`
  ).run(
    reconciliado.id,
    reconciliado.employeeId,
    reconciliado.tipo,
    reconciliado.inicioAquisitivo,
    JSON.stringify({ ...reconciliado, updatedAt: now }),
    now
  );

  logAudit(
    "SALVAR_PERIODO_FERIAS_LP",
    `${reconciliado.tipo} (${reconciliado.inicioAquisitivo}..${reconciliado.fimAquisitivo})`,
    `Direito: ${reconciliado.diasDireito}d • Saldo: ${reconciliado.diasSaldo}d`,
    usuario
  );

  return reconciliado;
}

export function deletePeriodoFeriasLicenca(id: string, usuario: string): void {
  const db = getDb();
  db.prepare("DELETE FROM periodos_ferias_licencas WHERE id = ?").run(id);
  logAudit("REMOVER_PERIODO_FERIAS_LP", id, "Período aquisitivo removido.", usuario);
}

export function upsertPortariaFeriasLicenca(
  item: RegistroPortariaFeriasLicenca,
  usuario: string
): RegistroPortariaFeriasLicenca {
  const db = getDb();
  const now = new Date().toISOString();
  const id = item.id || `port-fl-${randomUUID().slice(0, 8)}`;

  // Auto-vincula ao período aquisitivo correspondente caso periodoId não tenha sido informado
  let periodoId = item.periodoId || null;
  if (!periodoId && !item.vinculoAnterior && item.inicioAquisitivo) {
    const periodosServidor = listPeriodosFeriasLicencas(item.employeeId, item.tipo);
    const match =
      periodosServidor.find(
        (p) => p.inicioAquisitivo.slice(0, 7) === item.inicioAquisitivo.slice(0, 7)
      ) ||
      periodosServidor.find(
        (p) => p.inicioAquisitivo.slice(0, 4) === item.inicioAquisitivo.slice(0, 4)
      );
    if (match) periodoId = match.id;
  }

  const normalized: RegistroPortariaFeriasLicenca = {
    ...item,
    id,
    periodoId,
    diasGozo: Number(item.diasGozo || 0),
    diasPecunia: Number(item.diasPecunia || 0),
    updatedAt: now,
  };

  db.prepare(
    `INSERT INTO historico_ferias_licencas
     (id, employee_id, periodo_id, tipo, data_ato, data_json, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(id) DO UPDATE SET
       employee_id = excluded.employee_id,
       periodo_id = excluded.periodo_id,
       tipo = excluded.tipo,
       data_ato = excluded.data_ato,
       data_json = excluded.data_json,
       updated_at = excluded.updated_at`
  ).run(
    normalized.id,
    normalized.employeeId,
    normalized.periodoId || null,
    normalized.tipo,
    normalized.dataAto,
    JSON.stringify(normalized),
    now
  );

  reconciliarPeriodosDoServidor(normalized.employeeId, normalized.tipo);

  logAudit(
    "SALVAR_PORTARIA_FERIAS_LP",
    `${normalized.tipo} • ${normalized.numeroPortaria || "s/n"}`,
    `Gozo: ${normalized.diasGozo}d • Pecúnia: ${normalized.diasPecunia}d (${normalized.inicioGozo} a ${normalized.fimGozo})`,
    usuario
  );

  return normalized;
}

export function deletePortariaFeriasLicenca(id: string, usuario: string): void {
  const db = getDb();
  const row = db
    .prepare("SELECT data_json FROM historico_ferias_licencas WHERE id = ?")
    .get(id) as { data_json: string } | undefined;

  db.prepare("DELETE FROM historico_ferias_licencas WHERE id = ?").run(id);

  if (row) {
    const parsed = JSON.parse(row.data_json) as RegistroPortariaFeriasLicenca;
    reconciliarPeriodosDoServidor(parsed.employeeId, parsed.tipo);
    logAudit(
      "REMOVER_PORTARIA_FERIAS_LP",
      `${parsed.tipo} • ${parsed.numeroPortaria}`,
      `Portaria ${id} removida e saldo do período recalculado.`,
      usuario
    );
  }
}

export async function sincronizarFeriasLicencasSaplOnline(usuario: string): Promise<{
  totalPortariasAcervo: number;
  novasPortariasDetectadas: number;
}> {
  const db = getDb();
  const now = new Date().toISOString();
  const employees = listEmployees(true);
  const existingEmpIds = new Set(employees.map((e) => e.id));

  // Preserva anotações manuais do RH já feitas nos períodos existentes
  const periodosAtuaisMap = new Map(
    listPeriodosFeriasLicencas().map((p) => [p.id, p])
  );

  const upsertPerStmt = db.prepare(
    `INSERT INTO periodos_ferias_licencas
     (id, employee_id, tipo, inicio_aquisitivo, data_json, updated_at)
     VALUES (?, ?, ?, ?, ?, ?)
     ON CONFLICT(id) DO UPDATE SET
       data_json = excluded.data_json,
       updated_at = excluded.updated_at`
  );

  for (const seedPer of SEED_PERIODOS_FERIAS_LICENCAS) {
    if (!existingEmpIds.has(seedPer.employeeId)) continue;
    const prev = periodosAtuaisMap.get(seedPer.id);
    const merged: PeriodoControleFeriasLicenca = {
      ...seedPer,
      dataLimiteAnotadaRh:
        prev?.dataLimiteAnotadaRh !== undefined
          ? prev.dataLimiteAnotadaRh
          : seedPer.dataLimiteAnotadaRh,
      anotacaoLimite: prev?.anotacaoLimite || seedPer.anotacaoLimite,
      observacoes: prev?.observacoes || seedPer.observacoes,
      updatedAt: now,
    };
    upsertPerStmt.run(
      merged.id,
      merged.employeeId,
      merged.tipo,
      merged.inicioAquisitivo,
      JSON.stringify(merged),
      now
    );
  }

  const insertSeedPortStmt = db.prepare(
    `INSERT INTO historico_ferias_licencas
     (id, employee_id, periodo_id, tipo, data_ato, data_json, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(id) DO NOTHING`
  );

  const upsertPortStmt = db.prepare(
    `INSERT INTO historico_ferias_licencas
     (id, employee_id, periodo_id, tipo, data_ato, data_json, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(id) DO UPDATE SET
       periodo_id = excluded.periodo_id,
       tipo = excluded.tipo,
       data_ato = excluded.data_ato,
       data_json = excluded.data_json,
       updated_at = excluded.updated_at`
  );

  let totalPortariasAcervo = 0;
  for (const port of SEED_PORTARIAS_FERIAS_LICENCAS) {
    if (!existingEmpIds.has(port.employeeId)) continue;
    insertSeedPortStmt.run(
      port.id,
      port.employeeId,
      port.periodoId || null,
      port.tipo,
      port.dataAto,
      JSON.stringify({ ...port, updatedAt: now }),
      now
    );
    totalPortariasAcervo++;
  }

  const urlsJaRegistradas = new Set(
    listPortariasFeriasLicencas()
      .map((p) => p.urlSapl)
      .filter(Boolean)
  );

  let novasPortariasDetectadas = 0;
  let lidasPorIa = 0;
  try {
    const anoAtual = new Date().getFullYear();
    const anosConsultar = [anoAtual, anoAtual - 1];
    const portariasSapl: Array<{
      id: number;
      numero: string;
      ano: number;
      data: string;
      ementa: string;
      observacao?: string;
      texto_integral?: string | null;
    }> = [];

    for (const anoConsulta of anosConsultar) {
      for (let page = 1; page <= 3; page++) {
        const resp = await fetch(
          `https://sapl.itapoa.sc.leg.br/api/norma/normajuridica/?tipo=6&ano=${anoConsulta}&page_size=100&page=${page}`,
          {
            headers: { Accept: "application/json" },
            signal: AbortSignal.timeout(12000),
          }
        );
        if (!resp.ok) break;
        const data = (await resp.json()) as {
          pagination?: { next_page?: number | null };
          results?: Array<{
            id: number;
            numero: string;
            ano: number;
            data: string;
            ementa: string;
            observacao?: string;
            texto_integral?: string | null;
          }>;
        };
        portariasSapl.push(...(data.results || []));
        if (!data.pagination?.next_page) break;
      }
    }

    for (const p of portariasSapl) {
      const urlSapl = `https://sapl.itapoa.sc.leg.br/norma/${p.id}`;
      if (urlsJaRegistradas.has(urlSapl)) continue;

      const emNorm = normalizarTextoBusca(p.ementa || "");
      if (emNorm.includes("substituicao") || emNorm.includes("substituir")) continue;

      const isFerias = emNorm.includes("ferias");
      const isLp = emNorm.includes("licenca premio") || emNorm.includes("licenca-premio");
      if (!isFerias && !isLp) continue;

      for (const emp of employees) {
        if (emp.regime !== "ESTATUTARIO" && emp.regime !== "COMISSIONADO") continue;
        const nomeNorm = normalizarTextoBusca(emp.nome);
        if (!nomeNorm || !emNorm.includes(nomeNorm)) continue;

        const tipoSugerido: TipoControleFeriasLicenca = isLp ? "LICENCA_PREMIO" : "FERIAS";
        const periodosEmp = listPeriodosFeriasLicencas(emp.id);
        const urlPdf = p.texto_integral
          ? p.texto_integral.replace("http://", "https://")
          : null;

        const analise = await analisarPortariaFeriasComIA({
          numeroPortaria: `Portaria nº ${p.numero}/${p.ano}`,
          dataAto: p.data || now.slice(0, 10),
          ementa: p.ementa,
          observacaoSapl: p.observacao,
          urlPdf,
          tipoSugerido,
          servidorNome: emp.nome,
          periodosDoServidor: periodosEmp,
        });

        if (analise.origem === "GEMINI_IA") lidasPorIa++;

        let periodoIdFinal = analise.periodoIdSugerido;
        let inicioAqFinal = analise.inicioAquisitivo;
        let fimAqFinal = analise.fimAquisitivo;

        // Se a IA identificou um período aquisitivo válido ainda não cadastrado, cria automaticamente
        if (!periodoIdFinal && inicioAqFinal) {
          const novoPer = upsertPeriodoFeriasLicenca(
            {
              employeeId: emp.id,
              tipo: analise.tipo,
              inicioAquisitivo: inicioAqFinal,
              fimAquisitivo: fimAqFinal || undefined,
              observacoes: `Período criado automaticamente ao ler ${`Portaria nº ${p.numero}/${p.ano}`}.`,
            },
            usuario
          );
          periodoIdFinal = novoPer.id;
          inicioAqFinal = novoPer.inicioAquisitivo;
          fimAqFinal = novoPer.fimAquisitivo;
        }

        const perObj = periodoIdFinal
          ? listPeriodosFeriasLicencas(emp.id, analise.tipo).find((x) => x.id === periodoIdFinal)
          : null;

        const seloLeitura =
          analise.origem === "GEMINI_IA"
            ? `🤖 Lida por IA (${analise.modeloUsado || "Gemini"}): ${analise.resumoIa}`
            : `⚠️ Leitura automática (regex): ${analise.resumoIa}`;

        const novaPortaria: RegistroPortariaFeriasLicenca = {
          id: `sapl-fl-live-${p.id}-${emp.id}`,
          employeeId: emp.id,
          periodoId: perObj?.id || periodoIdFinal || null,
          tipo: analise.tipo,
          numeroPortaria: `Portaria nº ${p.numero}/${p.ano}`,
          dataAto: p.data || now.slice(0, 10),
          inicioAquisitivo: inicioAqFinal || perObj?.inicioAquisitivo || emp.dataAdmissao,
          fimAquisitivo: fimAqFinal || perObj?.fimAquisitivo || emp.dataAdmissao,
          inicioGozo: analise.inicioGozo || p.data || now.slice(0, 10),
          fimGozo: analise.fimGozo || analise.inicioGozo || p.data || now.slice(0, 10),
          diasGozo: analise.diasGozo,
          diasPecunia: analise.diasPecunia,
          saldoRemanescenteAposAto: analise.saldoRemanescenteAposAto,
          antecipacao13: analise.antecipacao13,
          status: analise.status,
          processoOuResumo: p.ementa,
          observacoes: [p.observacao?.trim(), seloLeitura]
            .filter(Boolean)
            .join(" • "),
          urlSapl,
          urlPdf,
          updatedAt: now,
        };

        upsertPortStmt.run(
          novaPortaria.id,
          novaPortaria.employeeId,
          novaPortaria.periodoId || null,
          novaPortaria.tipo,
          novaPortaria.dataAto,
          JSON.stringify(novaPortaria),
          now
        );
        urlsJaRegistradas.add(urlSapl);
        novasPortariasDetectadas++;
      }
    }
  } catch {
    // Mantém acervo curado caso SAPL esteja temporariamente indisponível
  }

  for (const emp of employees) {
    if (emp.regime === "ESTATUTARIO" || emp.regime === "COMISSIONADO") {
      reconciliarPeriodosDoServidor(emp.id);
    }
  }

  logAudit(
    "SINCRONIZAR_FERIAS_SAPL",
    "historico_ferias_licencas",
    `Acervo SAPL de Férias e Licença-Prêmio sincronizado (${totalPortariasAcervo} portarias curadas, ${novasPortariasDetectadas} novas detectadas, ${lidasPorIa} lidas por IA).`,
    usuario
  );

  return { totalPortariasAcervo, novasPortariasDetectadas };
}

export interface ResultadoReanalisePortariaIA {
  portariaId: string;
  numeroPortaria: string;
  servidorNome: string;
  origem: "GEMINI_IA" | "REGEX_FALLBACK";
  modeloUsado: string | null;
  antes: {
    diasGozo: number;
    diasPecunia: number;
    inicioGozo: string;
    fimGozo: string;
    inicioAquisitivo: string;
    fimAquisitivo: string;
    status: string;
  };
  depois: {
    diasGozo: number;
    diasPecunia: number;
    inicioGozo: string;
    fimGozo: string;
    inicioAquisitivo: string;
    fimAquisitivo: string;
    status: string;
    saldoRemanescenteAposAto: number | null;
    antecipacao13: boolean;
  };
  resumoIa: string;
  mudou: boolean;
}

export async function reanalisarPortariasFeriasComIA(
  usuario: string,
  opcoes?: { portariaId?: string; aPartirDe?: string; apenasMecanicas?: boolean }
): Promise<ResultadoReanalisePortariaIA[]> {
  const db = getDb();
  const now = new Date().toISOString();
  const employees = listEmployees(true);
  const empMap = new Map(employees.map((e) => [e.id, e]));

  let alvos = listPortariasFeriasLicencas();
  if (opcoes?.portariaId) {
    alvos = alvos.filter((p) => p.id === opcoes.portariaId);
  } else {
    if (opcoes?.aPartirDe) {
      alvos = alvos.filter((p) => p.dataAto >= opcoes.aPartirDe!);
    }
    if (opcoes?.apenasMecanicas) {
      alvos = alvos.filter(
        (p) =>
          p.id.startsWith("sapl-fl-live-") ||
          (p.observacoes || "").toLowerCase().includes("conferir dias de gozo")
      );
    }
  }

  const updStmt = db.prepare(
    `UPDATE historico_ferias_licencas
     SET periodo_id = ?, tipo = ?, data_json = ?, updated_at = ?
     WHERE id = ?`
  );

  const resultados: ResultadoReanalisePortariaIA[] = [];
  const afetados = new Set<string>();

  for (const pt of alvos) {
    const emp = empMap.get(pt.employeeId);
    if (!emp) continue;

    const periodosEmp = listPeriodosFeriasLicencas(emp.id);
    const antes = {
      diasGozo: pt.diasGozo,
      diasPecunia: pt.diasPecunia,
      inicioGozo: pt.inicioGozo,
      fimGozo: pt.fimGozo,
      inicioAquisitivo: pt.inicioAquisitivo,
      fimAquisitivo: pt.fimAquisitivo,
      status: pt.status,
    };

    const analise = await analisarPortariaFeriasComIA({
      numeroPortaria: pt.numeroPortaria,
      dataAto: pt.dataAto,
      ementa: pt.processoOuResumo,
      observacaoSapl: pt.observacoes,
      urlPdf: pt.urlPdf,
      tipoSugerido: pt.tipo,
      servidorNome: emp.nome,
      periodosDoServidor: periodosEmp,
    });

    let periodoIdFinal = analise.periodoIdSugerido;
    let inicioAqFinal = analise.inicioAquisitivo || pt.inicioAquisitivo;
    let fimAqFinal = analise.fimAquisitivo || pt.fimAquisitivo;

    if (!periodoIdFinal && analise.inicioAquisitivo) {
      const novoPer = upsertPeriodoFeriasLicenca(
        {
          employeeId: emp.id,
          tipo: analise.tipo,
          inicioAquisitivo: analise.inicioAquisitivo,
          fimAquisitivo: analise.fimAquisitivo || undefined,
          observacoes: `Período criado automaticamente ao reler ${pt.numeroPortaria} com IA.`,
        },
        usuario
      );
      periodoIdFinal = novoPer.id;
      inicioAqFinal = novoPer.inicioAquisitivo;
      fimAqFinal = novoPer.fimAquisitivo;
    }

    const perObj = periodoIdFinal
      ? listPeriodosFeriasLicencas(emp.id, analise.tipo).find((x) => x.id === periodoIdFinal)
      : null;

    const seloIa =
      analise.origem === "GEMINI_IA"
        ? `🤖 Lida por IA (${analise.modeloUsado || "Gemini"}): ${analise.resumoIa}`
        : `⚠️ Leitura automática (regex): ${analise.resumoIa}`;

    const obsLimpa = (pt.observacoes || "")
      .replace(/•?\s*Importada automaticamente via API de Dados Abertos do SAPL[^•]*/gi, "")
      .replace(/•?\s*🤖 Lida por IA[^•]*/gi, "")
      .replace(/•?\s*⚠️ Leitura automática[^•]*/gi, "")
      .trim();

    const atualizada: RegistroPortariaFeriasLicenca = {
      ...pt,
      tipo: analise.tipo,
      periodoId: perObj?.id || pt.periodoId || null,
      inicioAquisitivo: analise.inicioAquisitivo || perObj?.inicioAquisitivo || inicioAqFinal,
      fimAquisitivo: analise.fimAquisitivo || perObj?.fimAquisitivo || fimAqFinal,
      inicioGozo: analise.inicioGozo || pt.inicioGozo,
      fimGozo: analise.fimGozo || analise.inicioGozo || pt.fimGozo,
      diasGozo: analise.diasGozo,
      diasPecunia: analise.diasPecunia,
      saldoRemanescenteAposAto: analise.saldoRemanescenteAposAto,
      antecipacao13: analise.antecipacao13,
      status: analise.status,
      observacoes: [obsLimpa, seloIa].filter(Boolean).join(" • "),
      updatedAt: now,
    };

    updStmt.run(
      atualizada.periodoId || null,
      atualizada.tipo,
      JSON.stringify(atualizada),
      now,
      atualizada.id
    );

    afetados.add(emp.id);

    const depois = {
      diasGozo: atualizada.diasGozo,
      diasPecunia: atualizada.diasPecunia,
      inicioGozo: atualizada.inicioGozo,
      fimGozo: atualizada.fimGozo,
      inicioAquisitivo: atualizada.inicioAquisitivo,
      fimAquisitivo: atualizada.fimAquisitivo,
      status: atualizada.status,
      saldoRemanescenteAposAto: atualizada.saldoRemanescenteAposAto ?? null,
      antecipacao13: Boolean(atualizada.antecipacao13),
    };

    const mudou =
      antes.diasGozo !== depois.diasGozo ||
      antes.diasPecunia !== depois.diasPecunia ||
      antes.inicioGozo !== depois.inicioGozo ||
      antes.fimGozo !== depois.fimGozo ||
      antes.inicioAquisitivo !== depois.inicioAquisitivo ||
      antes.status !== depois.status;

    resultados.push({
      portariaId: atualizada.id,
      numeroPortaria: atualizada.numeroPortaria,
      servidorNome: emp.nome,
      origem: analise.origem,
      modeloUsado: analise.modeloUsado,
      antes,
      depois,
      resumoIa: analise.resumoIa,
      mudou,
    });
  }

  for (const empId of afetados) {
    reconciliarPeriodosDoServidor(empId);
  }

  const qtdMudou = resultados.filter((r) => r.mudou).length;
  logAudit(
    "REANALISAR_FERIAS_IA",
    "historico_ferias_licencas",
    `${resultados.length} portaria(s) lida(s) por IA (${qtdMudou} ajustada(s) e saldos recalculados).`,
    usuario
  );

  return resultados;
}

export function getPainelFeriasLicencas(employeeId?: string) {
  const employees = listEmployees(false).filter(
    (e) => e.regime === "ESTATUTARIO" || e.regime === "COMISSIONADO"
  );
  const periodos = listPeriodosFeriasLicencas(employeeId);
  const portarias = listPortariasFeriasLicencas(employeeId);
  const alertas = gerarAlertasFeriasLicencas(employees, listPeriodosFeriasLicencas());
  const tables = getPayrollContextTables();
  const historicoEvolucoes = listHistoricoEvolucoes(employeeId);

  return {
    employees,
    periodos,
    portarias,
    alertas,
    tables,
    historicoEvolucoes,
  };
}

export function listProcessosParecerCat(): ProcessoParecerCat[] {
  const db = getDb();
  const rows = db
    .prepare("SELECT data_json FROM processos_parecer_cat ORDER BY ano_processo DESC, id DESC")
    .all() as Array<{ data_json: string }>;
  return rows.map((r) => JSON.parse(r.data_json) as ProcessoParecerCat);
}

export function upsertProcessoParecerCat(
  proc: ProcessoParecerCat,
  usuario: string
): ProcessoParecerCat {
  const db = getDb();
  const now = new Date().toISOString();
  const id = proc.id || `cat-${proc.anoProcesso}-${randomUUID().slice(0, 6)}`;
  const normalized: ProcessoParecerCat = {
    ...proc,
    id,
    updatedAt: now,
  };

  db.prepare(
    `INSERT INTO processos_parecer_cat (id, ano_processo, data_json, updated_at)
     VALUES (?, ?, ?, ?)
     ON CONFLICT(id) DO UPDATE SET
       ano_processo = excluded.ano_processo,
       data_json = excluded.data_json,
       updated_at = excluded.updated_at`
  ).run(id, Number(normalized.anoProcesso || 2026), JSON.stringify(normalized), now);

  logAudit(
    "SALVAR_PARECER_CAT",
    `${normalized.titulo} (Parecer nº ${normalized.parametros.numeroParecer})`,
    `${normalized.itens.length} requerimento(s) registrados.`,
    usuario
  );

  return normalized;
}

export function deleteProcessoParecerCat(id: string, usuario: string): void {
  const db = getDb();
  db.prepare("DELETE FROM processos_parecer_cat WHERE id = ?").run(id);
  logAudit("REMOVER_PARECER_CAT", id, "Processo CAT removido.", usuario);
}

export function getPainelParecerContabilCat() {
  const employees = listEmployees(false).filter((e) => e.regime === "ESTATUTARIO");
  const processos = listProcessosParecerCat();
  const tables = getPayrollContextTables();
  return {
    employees,
    processos,
    tables,
  };
}

export const DEFAULT_CONFIG_ALERTAS_EMAIL: ConfiguracaoAlertasEmail = {
  ativo: true,
  remetenteEmail: "controleinterno@camaraitapoa.sc.gov.br",
  remetenteNome: "Controle Interno — Câmara Municipal de Itapoá",
  destinatarios: [
    "anapaula@camaraitapoa.sc.gov.br",
    "elisama@camaraitapoa.sc.gov.br",
  ],
  copiaCc: [],
  diaEnvioMes: 1,
  horaEnvio: "08:00",
  mesesRetroativosVerificacaoSapl: 6,
  mesesAntecedencia: 2,
  enviarMesmoSemPendencias: false,
  ultimoEnvioCompetencia: null,
  ultimoEnvioEm: null,
  ultimoEnvioStatus: null,
  ultimoEnvioResumo: null,
};

export function getConfigAlertasEmail(): ConfiguracaoAlertasEmail {
  const saved = getSettingJson<Partial<ConfiguracaoAlertasEmail>>(
    "config_alertas_email",
    {}
  );
  return {
    ...DEFAULT_CONFIG_ALERTAS_EMAIL,
    ...saved,
    destinatarios:
      Array.isArray(saved.destinatarios) && saved.destinatarios.length > 0
        ? saved.destinatarios
        : DEFAULT_CONFIG_ALERTAS_EMAIL.destinatarios,
    copiaCc: Array.isArray(saved.copiaCc) ? saved.copiaCc : [],
  };
}

export function saveConfigAlertasEmail(
  cfg: ConfiguracaoAlertasEmail,
  usuario: string
): ConfiguracaoAlertasEmail {
  saveSettingJson("config_alertas_email", cfg, usuario);
  return cfg;
}
