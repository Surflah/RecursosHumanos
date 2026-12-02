import { NextRequest, NextResponse } from "next/server";
import { getApiSession } from "@/lib/api-auth";
import {
  deleteEmployee,
  deleteEmprestimo,
  deleteRubricaFixa,
  getPayrollContextTables,
  listEmployees,
  listEmprestimos,
  listRubricasFixas,
  upsertEmployee,
  upsertEmprestimo,
  upsertRubricaFixa,
} from "@/services/db";
import { Employee, EmprestimoConsignado, RubricaFixaServidor } from "@/core/types";

export async function GET() {
  const session = await getApiSession();
  if (!session) return NextResponse.json({ error: "Não autenticado." }, { status: 401 });

  return NextResponse.json({
    employees: listEmployees(true),
    emprestimos: listEmprestimos(),
    rubricasFixas: listRubricasFixas(),
    tables: getPayrollContextTables(),
  });
}

export async function POST(req: NextRequest) {
  const session = await getApiSession();
  if (!session) return NextResponse.json({ error: "Não autenticado." }, { status: 401 });

  const body = await req.json();
  const acao = String(body.acao || "salvar_servidor");

  if (acao === "salvar_servidor") {
    const emp = body.employee as Employee;
    if (!emp || !emp.nome?.trim() || !emp.matricula?.trim()) {
      return NextResponse.json(
        { error: "Matrícula e nome completo são obrigatórios." },
        { status: 400 }
      );
    }
    const saved = upsertEmployee(emp, session.username);
    return NextResponse.json({
      ok: true,
      employee: saved,
      employees: listEmployees(true),
    });
  }

  if (acao === "salvar_emprestimo") {
    const loan = body.emprestimo as EmprestimoConsignado;
    if (!loan || !loan.employeeId || !loan.descricaoBanco?.trim()) {
      return NextResponse.json(
        { error: "Informe o servidor, banco e dados da parcela." },
        { status: 400 }
      );
    }
    const saved = upsertEmprestimo(loan, session.username);
    return NextResponse.json({
      ok: true,
      emprestimo: saved,
      emprestimos: listEmprestimos(),
    });
  }

  if (acao === "salvar_rubrica_fixa") {
    const rubrica = body.rubrica as RubricaFixaServidor;
    if (!rubrica || !rubrica.employeeId || !rubrica.descricao?.trim()) {
      return NextResponse.json(
        { error: "Dados da rubrica fixa incompletos." },
        { status: 400 }
      );
    }
    const saved = upsertRubricaFixa(rubrica, session.username);
    return NextResponse.json({
      ok: true,
      rubrica: saved,
      rubricasFixas: listRubricasFixas(),
    });
  }

  return NextResponse.json({ error: "Ação inválida." }, { status: 400 });
}

export async function DELETE(req: NextRequest) {
  const session = await getApiSession();
  if (!session) return NextResponse.json({ error: "Não autenticado." }, { status: 401 });

  const tipo = req.nextUrl.searchParams.get("tipo") || "servidor";
  const id = req.nextUrl.searchParams.get("id") || "";

  if (!id) return NextResponse.json({ error: "ID não informado." }, { status: 400 });

  if (tipo === "emprestimo") {
    deleteEmprestimo(id, session.username);
    return NextResponse.json({ ok: true, emprestimos: listEmprestimos() });
  }
  if (tipo === "rubrica_fixa") {
    deleteRubricaFixa(id, session.username);
    return NextResponse.json({ ok: true, rubricasFixas: listRubricasFixas() });
  }

  deleteEmployee(id, session.username);
  return NextResponse.json({ ok: true, employees: listEmployees(true) });
}
