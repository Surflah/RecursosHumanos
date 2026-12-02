import { DatabaseSync } from "node:sqlite";
import fs from "node:fs";
import path from "node:path";
import { randomUUID } from "node:crypto";
import {
  ConfiguracaoGeralFolha,
  Employee,
  EmprestimoConsignado,
  FaixaAuxilioSaude,
  FaixaInss,
  FaixaIrrf,
  FuncaoGratificadaConfig,
  LancamentoMensalServidor,
  NivelProgressao,
  PadraoVencimento,
  ResultadoHolerite,
  ResumoGeralFolha,
  RubricaFixaServidor,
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
    niveisProgressao: getSettingJson<NivelProgressao[]>(
      "niveis_progressao",
      SEED_NIVEIS_PROGRESSAO
    ),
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
  const lancamentosMap = getLancamentosCompetencia(competencia);

  const holerites = employees.map((emp) => {
    const empLoans = allLoans.filter((l) => l.employeeId === emp.id && l.ativo);
    const empFixas = allFixas.filter((r) => r.employeeId === emp.id && r.ativo);
    const lanc = lancamentosMap[emp.id];
    return calcularHoleriteServidor(emp, competencia, tables, lanc, empLoans, empFixas);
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
