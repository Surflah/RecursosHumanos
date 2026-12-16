import { SignJWT, jwtVerify } from "jose";

export const SESSION_COOKIE_NAME = "cm_itapoa_rh_session";
export const PORTAL_SSO_COOKIE_NAME = "camara_portal_sso";

export interface SessionPayload {
  sub: string;
  username: string;
  nome: string;
  role: "ADMIN" | "RH" | "VIEWER";
}

function getSecretKey(): Uint8Array {
  const secret =
    process.env.JWT_SECRET || "cm-itapoa-rh-folha-dev-secret-change-in-production-2026";
  return new TextEncoder().encode(secret);
}

function getPortalSsoSecretKey(): Uint8Array | null {
  const secret = process.env.SSO_VIEWER_SECRET || "";
  if (secret.length < 32) return null;
  return new TextEncoder().encode(secret);
}

export async function signSessionToken(payload: SessionPayload): Promise<string> {
  return await new SignJWT({
    username: payload.username,
    nome: payload.nome,
    role: payload.role,
  })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(payload.sub)
    .setIssuedAt()
    .setExpirationTime("12h")
    .sign(getSecretKey());
}

export async function verifySessionToken(token: string): Promise<SessionPayload | null> {
  try {
    const { payload } = await jwtVerify(token, getSecretKey());
    if (!payload.sub || typeof payload.username !== "string") return null;
    return {
      sub: payload.sub,
      username: payload.username,
      nome: typeof payload.nome === "string" ? payload.nome : payload.username,
      role: payload.role === "RH" ? "RH" : "ADMIN",
    };
  } catch {
    return null;
  }
}

export async function verifyPortalSsoToken(token: string): Promise<SessionPayload | null> {
  const key = getPortalSsoSecretKey();
  if (!key || !token) return null;
  try {
    const { payload } = await jwtVerify(token, key);
    if (!payload.sub || typeof payload.username !== "string") return null;
    return {
      sub: `portal:${String(payload.sub)}`,
      username: payload.username,
      nome: typeof payload.nome === "string" ? payload.nome : "Visitante (Portal)",
      role: "VIEWER",
    };
  } catch {
    return null;
  }
}
