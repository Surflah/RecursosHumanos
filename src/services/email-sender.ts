import fs from "node:fs";
import path from "node:path";

interface GoogleOAuthCredentials {
  client_id: string;
  client_secret: string;
  redirect_uris?: string[];
}

interface StoredGmailSendToken {
  refresh_token: string;
  access_token?: string;
  expiry_date?: number;
  scope?: string;
  email?: string;
  connected_at?: string;
}

export interface StatusConexaoEmail {
  configurado: boolean;
  modo: "GMAIL_OAUTH" | "NAO_CONFIGURADO";
  emailAutenticado: string | null;
  temCredentials: boolean;
  detalhe: string;
}

const GMAIL_SEND_SCOPES = [
  "https://www.googleapis.com/auth/gmail.send",
  "https://www.googleapis.com/auth/userinfo.email",
];

function getCredentialsPath(): string {
  return (
    process.env.GMAIL_OAUTH_CREDENTIALS_PATH ||
    path.join(process.cwd(), "data", "google-credentials.json")
  );
}

function getTokenPath(): string {
  return (
    process.env.GMAIL_SEND_TOKEN_PATH ||
    path.join(process.cwd(), "data", "gmail-send-token.json")
  );
}

function lerCredentials(): GoogleOAuthCredentials | null {
  const credsPath = getCredentialsPath();
  if (!fs.existsSync(credsPath)) return null;
  try {
    const raw = JSON.parse(fs.readFileSync(credsPath, "utf8")) as {
      installed?: GoogleOAuthCredentials;
      web?: GoogleOAuthCredentials;
    };
    const cfg = raw.installed || raw.web;
    if (!cfg?.client_id || !cfg?.client_secret) return null;
    return cfg;
  } catch {
    return null;
  }
}

function lerTokenSalvo(): StoredGmailSendToken | null {
  const tokenPath = getTokenPath();
  if (!fs.existsSync(tokenPath)) return null;
  try {
    const parsed = JSON.parse(fs.readFileSync(tokenPath, "utf8")) as StoredGmailSendToken;
    if (!parsed?.refresh_token) return null;
    return parsed;
  } catch {
    return null;
  }
}

function salvarToken(token: StoredGmailSendToken): void {
  const tokenPath = getTokenPath();
  fs.mkdirSync(path.dirname(tokenPath), { recursive: true });
  fs.writeFileSync(tokenPath, JSON.stringify(token, null, 2), { mode: 0o600 });
}

export function obterStatusConexaoEmail(): StatusConexaoEmail {
  const creds = lerCredentials();
  const token = lerTokenSalvo();

  if (!creds) {
    return {
      configurado: false,
      modo: "NAO_CONFIGURADO",
      emailAutenticado: null,
      temCredentials: false,
      detalhe:
        "Arquivo de credenciais OAuth do Google (GMAIL_OAUTH_CREDENTIALS_PATH) não encontrado no servidor.",
    };
  }

  if (!token) {
    return {
      configurado: false,
      modo: "NAO_CONFIGURADO",
      emailAutenticado: null,
      temCredentials: true,
      detalhe:
        "Credenciais OAuth disponíveis. Clique em 'Autorizar conta no Google (Gmail)' para liberar o envio por controleinterno@camaraitapoa.sc.gov.br.",
    };
  }

  return {
    configurado: true,
    modo: "GMAIL_OAUTH",
    emailAutenticado: token.email || null,
    temCredentials: true,
    detalhe: token.email
      ? `Conectado via Gmail API OAuth2 como ${token.email}.`
      : "Conectado via Gmail API OAuth2.",
  };
}

export function gerarUrlAutorizacaoGmailControleInterno(loginHint: string): string {
  const creds = lerCredentials();
  if (!creds) {
    throw new Error(
      "Credenciais OAuth do Google (GMAIL_OAUTH_CREDENTIALS_PATH) não encontradas no servidor."
    );
  }
  const redirectUri = creds.redirect_uris?.[0] || "http://localhost";
  const url = new URL("https://accounts.google.com/o/oauth2/v2/auth");
  url.searchParams.set("client_id", creds.client_id);
  url.searchParams.set("redirect_uri", redirectUri);
  url.searchParams.set("response_type", "code");
  url.searchParams.set("scope", GMAIL_SEND_SCOPES.join(" "));
  url.searchParams.set("access_type", "offline");
  url.searchParams.set("prompt", "consent");
  if (loginHint.trim()) {
    url.searchParams.set("login_hint", loginHint.trim());
  }
  return url.toString();
}

function extrairCodigoOAuth(codigoOuUrl: string): string {
  const raw = codigoOuUrl.trim();
  if (!raw) throw new Error("Informe o código ou URL de retorno do Google.");
  if (raw.startsWith("http://") || raw.startsWith("https://")) {
    const u = new URL(raw);
    const code = u.searchParams.get("code");
    if (!code) {
      throw new Error("A URL colada não contém o parâmetro '?code='.");
    }
    return code;
  }
  const m = raw.match(/[?&]code=([^&]+)/);
  if (m) return decodeURIComponent(m[1]);
  return raw;
}

export async function trocarCodigoOAuthPorTokenGmail(codigoOuUrl: string): Promise<{
  email: string | null;
  scope: string;
}> {
  const creds = lerCredentials();
  if (!creds) {
    throw new Error(
      "Credenciais OAuth do Google (GMAIL_OAUTH_CREDENTIALS_PATH) não encontradas no servidor."
    );
  }

  const code = extrairCodigoOAuth(codigoOuUrl);
  const redirectUri = creds.redirect_uris?.[0] || "http://localhost";

  const tokenResp = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      code,
      client_id: creds.client_id,
      client_secret: creds.client_secret,
      redirect_uri: redirectUri,
      grant_type: "authorization_code",
    }),
  });

  const tokenData = (await tokenResp.json()) as {
    access_token?: string;
    refresh_token?: string;
    expires_in?: number;
    scope?: string;
    error?: string;
    error_description?: string;
  };

  if (!tokenResp.ok || !tokenData.access_token) {
    throw new Error(
      `Falha ao autorizar no Google: ${tokenData.error_description || tokenData.error || "código inválido ou expirado."}`
    );
  }

  if (!tokenData.refresh_token) {
    throw new Error(
      "O Google não retornou refresh_token. Remova o acesso anterior ou refaça a autorização confirmando todas as permissões."
    );
  }

  let email: string | null = null;
  try {
    const infoResp = await fetch("https://www.googleapis.com/oauth2/v2/userinfo", {
      headers: { Authorization: `Bearer ${tokenData.access_token}` },
    });
    if (infoResp.ok) {
      const info = (await infoResp.json()) as { email?: string };
      email = info.email || null;
    }
  } catch {
    email = null;
  }

  salvarToken({
    refresh_token: tokenData.refresh_token,
    access_token: tokenData.access_token,
    expiry_date: Date.now() + (tokenData.expires_in || 3600) * 1000,
    scope: tokenData.scope || GMAIL_SEND_SCOPES.join(" "),
    email: email || undefined,
    connected_at: new Date().toISOString(),
  });

  return {
    email,
    scope: tokenData.scope || GMAIL_SEND_SCOPES.join(" "),
  };
}

async function obterAccessTokenValido(): Promise<{
  accessToken: string;
  email: string | null;
}> {
  const creds = lerCredentials();
  const token = lerTokenSalvo();
  if (!creds || !token) {
    throw new Error(
      "Conta Google de envio não está autorizada. Acesse Configurações → Alertas por E-mail e autorize controleinterno@camaraitapoa.sc.gov.br."
    );
  }

  const resp = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: creds.client_id,
      client_secret: creds.client_secret,
      refresh_token: token.refresh_token,
      grant_type: "refresh_token",
    }),
  });

  const data = (await resp.json()) as {
    access_token?: string;
    expires_in?: number;
    error?: string;
    error_description?: string;
  };

  if (!resp.ok || !data.access_token) {
    throw new Error(
      `Falha ao renovar token do Gmail: ${data.error_description || data.error || "reautorize a conta em Configurações."}`
    );
  }

  return { accessToken: data.access_token, email: token.email || null };
}

function encodeMimeHeaderUtf8(str: string): string {
  return `=?UTF-8?B?${Buffer.from(str, "utf8").toString("base64")}?=`;
}

function formatBase64Url(input: string): string {
  return Buffer.from(input, "utf8")
    .toString("base64")
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
}

function buildMimeMessage(params: {
  fromEmail: string;
  fromName: string;
  to: string[];
  cc?: string[];
  subject: string;
  html: string;
  text: string;
}): string {
  const boundary = `rh_camara_${Date.now().toString(16)}`;
  const headers = [
    `From: ${encodeMimeHeaderUtf8(params.fromName)} <${params.fromEmail}>`,
    `To: ${params.to.join(", ")}`,
    ...(params.cc && params.cc.length > 0 ? [`Cc: ${params.cc.join(", ")}`] : []),
    `Reply-To: ${params.fromEmail}`,
    `Subject: ${encodeMimeHeaderUtf8(params.subject)}`,
    "MIME-Version: 1.0",
    `Content-Type: multipart/alternative; boundary="${boundary}"`,
  ];

  const body = [
    `--${boundary}`,
    'Content-Type: text/plain; charset="UTF-8"',
    "Content-Transfer-Encoding: base64",
    "",
    Buffer.from(params.text, "utf8").toString("base64"),
    "",
    `--${boundary}`,
    'Content-Type: text/html; charset="UTF-8"',
    "Content-Transfer-Encoding: base64",
    "",
    Buffer.from(params.html, "utf8").toString("base64"),
    "",
    `--${boundary}--`,
  ];

  return `${headers.join("\r\n")}\r\n\r\n${body.join("\r\n")}`;
}

export async function enviarEmailAlertas(params: {
  fromEmail: string;
  fromName: string;
  to: string[];
  cc?: string[];
  subject: string;
  html: string;
  text: string;
}): Promise<{ ok: true; messageId: string; remetenteUsado: string }> {
  const destinatarios = params.to.map((e) => e.trim()).filter(Boolean);
  if (destinatarios.length === 0) {
    throw new Error("Nenhum destinatário configurado para envio.");
  }

  const { accessToken, email } = await obterAccessTokenValido();
  const remetenteEfetivo = email || params.fromEmail;

  const rawMime = buildMimeMessage({
    fromEmail: remetenteEfetivo,
    fromName: params.fromName,
    to: destinatarios,
    cc: (params.cc || []).map((e) => e.trim()).filter(Boolean),
    subject: params.subject,
    html: params.html,
    text: params.text,
  });

  const resp = await fetch("https://gmail.googleapis.com/gmail/v1/users/me/messages/send", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${accessToken}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ raw: formatBase64Url(rawMime) }),
  });

  const data = (await resp.json()) as { id?: string; error?: { message?: string } };
  if (!resp.ok || !data.id) {
    throw new Error(
      `Erro ao enviar e-mail pela API do Gmail: ${data.error?.message || resp.statusText}`
    );
  }

  return {
    ok: true,
    messageId: data.id,
    remetenteUsado: remetenteEfetivo,
  };
}
