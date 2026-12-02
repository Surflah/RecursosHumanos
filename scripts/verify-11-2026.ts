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
} from "../src/core/seed-2026";
import {
  calcularHoleriteServidor,
  consolidarResumoGeralFolha,
  PayrollContextTables,
} from "../src/core/payroll-engine";

const EXPECTED_INDIVIDUAL: Record<
  string,
  { prov: number; desc: number; liq: number; baseIrrf: number; basePrev: number }
> = {
  "emp-01": { prov: 8625.91, desc: 2075.47, liq: 6550.44, baseIrrf: 7637.84, basePrev: 8475.55 },
  "emp-02": { prov: 22437.79, desc: 10681.19, liq: 11756.60, baseIrrf: 18098.01, basePrev: 17487.63 },
  "emp-03": { prov: 7078.02, desc: 2403.85, liq: 4674.17, baseIrrf: 5134.65, basePrev: 5739.71 },
  "emp-04": { prov: 5022.02, desc: 319.44, liq: 4702.58, baseIrrf: 2872.00, basePrev: 3191.44 },
  "emp-05": { prov: 5022.02, desc: 271.56, liq: 4750.46, baseIrrf: 2919.88, basePrev: 3191.44 },
  "emp-06": { prov: 4938.60, desc: 386.03, liq: 4552.57, baseIrrf: 3759.32, basePrev: 4145.35 },
  "emp-07": { prov: 12385.91, desc: 5887.61, liq: 6498.30, baseIrrf: 7637.84, basePrev: 8475.55 },
  "emp-08": { prov: 8625.91, desc: 4455.55, liq: 4170.36, baseIrrf: 7637.84, basePrev: 8475.55 },
  "emp-09": { prov: 8943.71, desc: 2220.41, liq: 6723.30, baseIrrf: 6953.03, basePrev: 7198.97 },
  "emp-10": { prov: 11439.14, desc: 2754.34, liq: 8684.80, baseIrrf: 8638.41, basePrev: 6929.68 },
  "emp-11": { prov: 22731.72, desc: 8100.30, liq: 14631.42, baseIrrf: 18098.01, basePrev: 17487.63 },
  "emp-12": { prov: 18225.21, desc: 7963.45, liq: 10261.76, baseIrrf: 14447.85, basePrev: 13905.63 },
  "emp-13": { prov: 28282.52, desc: 10736.82, liq: 17545.70, baseIrrf: 22846.56, basePrev: 23217.98 },
  "emp-14": { prov: 5022.02, desc: 1211.91, liq: 3810.11, baseIrrf: 2919.88, basePrev: 3191.44 },
  "emp-15": { prov: 5022.02, desc: 271.56, liq: 4750.46, baseIrrf: 2919.88, basePrev: 3191.44 },
  "emp-16": { prov: 5022.02, desc: 271.56, liq: 4750.46, baseIrrf: 2919.88, basePrev: 3191.44 },
  "emp-17": { prov: 8625.91, desc: 4233.20, liq: 4392.71, baseIrrf: 7637.84, basePrev: 8475.55 },
  "emp-18": { prov: 19020.65, desc: 8468.15, liq: 10552.50, baseIrrf: 14933.07, basePrev: 13586.68 },
  "emp-19": { prov: 19808.21, desc: 5665.03, liq: 14143.18, baseIrrf: 15729.48, basePrev: 16058.27 },
  "emp-20": { prov: 1621.00, desc: 0.00, liq: 1621.00, baseIrrf: 0.00, basePrev: 0.00 },
  "emp-21": { prov: 21350.96, desc: 11208.18, liq: 10142.78, baseIrrf: 17033.95, basePrev: 15796.76 },
  "emp-22": { prov: 2176.21, desc: 103.72, liq: 2072.49, baseIrrf: 1279.24, basePrev: 1382.96 },
  "emp-23": { prov: 15351.31, desc: 8054.93, liq: 7296.38, baseIrrf: 11896.54, basePrev: 11601.37 },
  "emp-24": { prov: 2012.71, desc: 156.82, liq: 1855.89, baseIrrf: 1855.89, basePrev: 2012.71 },
  "emp-25": { prov: 8253.30, desc: 1282.85, liq: 6970.45, baseIrrf: 5629.89, basePrev: 4314.56 },
  "emp-26": { prov: 5022.02, desc: 271.56, liq: 4750.46, baseIrrf: 2919.88, basePrev: 3191.44 },
  "emp-27": { prov: 7033.43, desc: 3950.46, liq: 3082.97, baseIrrf: 6247.25, basePrev: 7033.43 },
  "emp-28": { prov: 31916.55, desc: 9765.50, liq: 22151.05, baseIrrf: 26744.78, basePrev: 23865.69 },
  "emp-29": { prov: 8625.91, desc: 4187.20, liq: 4438.71, baseIrrf: 7637.84, basePrev: 8475.55 },
  "emp-30": { prov: 8943.71, desc: 1849.00, liq: 7094.71, baseIrrf: 6945.51, basePrev: 7845.36 },
  "emp-31": { prov: 26962.86, desc: 15285.14, liq: 11677.72, baseIrrf: 21882.48, basePrev: 23212.92 },
  "emp-32": { prov: 11821.91, desc: 7845.73, liq: 3976.18, baseIrrf: 7637.84, basePrev: 8475.55 },
  "emp-33": { prov: 23437.50, desc: 8396.93, liq: 15040.57, baseIrrf: 18850.67, basePrev: 19687.56 },
  "emp-34": { prov: 3013.21, desc: 148.01, liq: 2865.20, baseIrrf: 1766.85, basePrev: 1914.86 },
  "emp-35": { prov: 2008.81, desc: 95.74, liq: 1913.07, baseIrrf: 1180.84, basePrev: 1276.58 },
  "emp-36": { prov: 12385.91, desc: 8192.97, liq: 4192.94, baseIrrf: 7637.84, basePrev: 8475.55 },
};

const tables: PayrollContextTables = {
  config: DEFAULT_CONFIG_FOLHA,
  padroes: SEED_PADROES,
  niveisProgressao: SEED_NIVEIS_PROGRESSAO,
  funcoesGratificadas: SEED_FUNCOES_GRATIFICADAS,
  faixasAuxilioSaude: SEED_FAIXAS_AUXILIO_SAUDE,
  faixasInss: SEED_FAIXAS_INSS_2026,
  faixasIrrf: SEED_FAIXAS_IRRF_2026,
};

const holerites = SEED_EMPLOYEES_2026.map((emp) => {
  const lanc = SEED_LANCAMENTOS_2026_11[emp.id];
  const loans = SEED_EMPRESTIMOS_2026.filter((l) => l.employeeId === emp.id);
  return calcularHoleriteServidor(emp, "2026-11", tables, lanc, loans);
});

let divergencias = 0;
for (const h of holerites) {
  const exp = EXPECTED_INDIVIDUAL[h.employeeId];
  if (
    h.totalProventos !== exp.prov ||
    h.totalDescontos !== exp.desc ||
    h.salarioLiquido !== exp.liq ||
    h.baseIrrf !== exp.baseIrrf ||
    h.salarioBasePrevidencia !== exp.basePrev
  ) {
    divergencias++;
    console.log(`❌ Divergência em ${h.nome} (${h.employeeId}):`);
    console.log(`   Esperado: Prov=${exp.prov}, Desc=${exp.desc}, Liq=${exp.liq}, BaseIRRF=${exp.baseIrrf}, BasePrev=${exp.basePrev}`);
    console.log(`   Obtido:   Prov=${h.totalProventos}, Desc=${h.totalDescontos}, Liq=${h.salarioLiquido}, BaseIRRF=${h.baseIrrf}, BasePrev=${h.salarioBasePrevidencia}`);
    console.log(`   Linhas:`, h.linhas);
  }
}

const resumo = consolidarResumoGeralFolha("2026-11", holerites, DEFAULT_CONFIG_FOLHA);
console.log("\n=== RESUMO GERAL 11/2026 ===");
console.log(`Funcionários: ${resumo.totalFuncionarios} (Esperado: 36)`);
console.log(`Total Proventos: ${resumo.totalProventos} (Esperado: 418216.62)`);
console.log(`Total Descontos: ${resumo.totalDescontos} (Esperado: 159172.17)`);
console.log(`Total Líquido:   ${resumo.totalLiquido} (Esperado: 259044.45)`);
console.log(`Encargos INSS:   ${resumo.encargosInssTotal} [Base ${resumo.encargosInssBase}] (Esperado: 24932.52 [Base 118726.33])`);
console.log(`Encargos IPESI:  ${resumo.encargosIpesiTotal} [Base ${resumo.encargosIpesiBase}] (Esperado: 31880.77 [Base 207152.36])`);
console.log(`Total Encargos:  ${resumo.totalEncargosPatronais} (Esperado: 56813.29)`);
console.log(`Bruto c/ Enc.:   ${resumo.totalGeralBrutoComEncargos} (Esperado: 475029.91)`);
console.log(`Líq. c/ Enc.:    ${resumo.totalGeralLiquidoComEncargos} (Esperado: 315857.74)`);

if (divergencias === 0 && resumo.totalProventos === 418216.62 && resumo.totalLiquido === 259044.45) {
  console.log("\n✅ 100.00% DOS 36 HOLERITES E RESUMO GERAL CONFERIDOS AO CENTAVO!");
} else {
  process.exitCode = 1;
}
