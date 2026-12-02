import { NextRequest, NextResponse } from "next/server";
import { randomUUID } from "node:crypto";
import { getApiSession } from "@/lib/api-auth";
import { getDb, listUsers, logAudit } from "@/services/db";
import { hashPassword } from "@/lib/password";

export async function GET() {
  const session = await getApiSession();
  if (!session) return NextResponse.json({ error: "Não autenticado." }, { status: 401 });
  return NextResponse.json({ users: listUsers() });
}

export async function POST(req: NextRequest) {
  const session = await getApiSession();
  if (!session) return NextResponse.json({ error: "Não autenticado." }, { status: 401 });

  const body = await req.json();
  const acao = String(body.acao || "criar_ou_atualizar");
  const db = getDb();

  if (acao === "alterar_senha") {
    const userId = String(body.id || session.sub);
    const novaSenha = String(body.novaSenha || "");
    if (novaSenha.length < 6) {
      return NextResponse.json(
        { error: "A senha deve ter pelo menos 6 caracteres." },
        { status: 400 }
      );
    }
    db.prepare("UPDATE users SET password_hash = ? WHERE id = ?").run(
      hashPassword(novaSenha),
      userId
    );
    logAudit("ALTERAR_SENHA", userId, "Senha alterada pelo painel.", session.username);
    return NextResponse.json({ ok: true, users: listUsers() });
  }

  if (acao === "criar_usuario") {
    const username = String(body.username || "").trim();
    const nome = String(body.nome || "").trim();
    const senha = String(body.password || "");
    const role = body.role === "RH" ? "RH" : "ADMIN";

    if (!username || !nome || senha.length < 6) {
      return NextResponse.json(
        { error: "Preencha usuário, nome e senha (mínimo 6 caracteres)." },
        { status: 400 }
      );
    }

    const exists = db
      .prepare("SELECT id FROM users WHERE LOWER(username) = LOWER(?)")
      .get(username);
    if (exists) {
      return NextResponse.json({ error: "Nome de usuário já existe." }, { status: 409 });
    }

    db.prepare(
      `INSERT INTO users (id, username, nome, password_hash, role, ativo, created_at)
       VALUES (?, ?, ?, ?, ?, 1, ?)`
    ).run(randomUUID(), username, nome, hashPassword(senha), role, new Date().toISOString());

    logAudit("CRIAR_USUARIO", username, `Perfil ${role} criado para ${nome}.`, session.username);
    return NextResponse.json({ ok: true, users: listUsers() });
  }

  if (acao === "alternar_ativo") {
    const id = String(body.id || "");
    if (id === session.sub) {
      return NextResponse.json(
        { error: "Você não pode desativar seu próprio usuário ativo." },
        { status: 400 }
      );
    }
    const ativo = body.ativo ? 1 : 0;
    db.prepare("UPDATE users SET ativo = ? WHERE id = ?").run(ativo, id);
    logAudit("STATUS_USUARIO", id, `Ativo definido como ${ativo}.`, session.username);
    return NextResponse.json({ ok: true, users: listUsers() });
  }

  return NextResponse.json({ error: "Ação inválida." }, { status: 400 });
}
