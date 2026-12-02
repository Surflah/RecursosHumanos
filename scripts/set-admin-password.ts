import { getDb, logAudit } from "../src/services/db";
import { hashPassword } from "../src/lib/password";
import { randomUUID } from "node:crypto";

const username = process.env.ADMIN_USER || "admin";
const password = process.env.ADMIN_PASSWORD;

if (!password || password.length < 6) {
  console.error("Defina ADMIN_PASSWORD com ao menos 6 caracteres.");
  process.exit(1);
}

const db = getDb();
const existing = db
  .prepare("SELECT id FROM users WHERE username = ?")
  .get(username) as { id: string } | undefined;

const hash = hashPassword(password);
const now = new Date().toISOString();

if (existing) {
  db.prepare("UPDATE users SET password_hash = ?, ativo = 1 WHERE id = ?").run(hash, existing.id);
} else {
  db.prepare(
    "INSERT INTO users (id, username, nome, password_hash, role, ativo, created_at) VALUES (?, ?, ?, ?, 'ADMIN', 1, ?)"
  ).run(randomUUID(), username, "Administrador RH / TI", hash, now);
}

logAudit("RESET_SENHA_ADMIN", username, "Senha do administrador atualizada via CLI.", "cli");
console.log(`✅ Senha do usuário '${username}' configurada com sucesso.`);
