import { NextRequest, NextResponse } from "next/server";
import {
  PORTAL_SSO_COOKIE_NAME,
  SESSION_COOKIE_NAME,
  verifyPortalSsoToken,
  verifySessionToken,
} from "@/lib/session-token";

export async function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;

  if (
    pathname.startsWith("/_next") ||
    pathname.startsWith("/favicon") ||
    pathname === "/brasao-camara.png" ||
    pathname === "/login" ||
    pathname === "/api/auth/login" ||
    pathname === "/api/auth/logout" ||
    pathname === "/api/alertas-email/cron"
  ) {
    return NextResponse.next();
  }

  const token = req.cookies.get(SESSION_COOKIE_NAME)?.value;
  const session = token ? await verifySessionToken(token) : null;

  if (session) {
    return NextResponse.next();
  }

  const ssoToken = req.cookies.get(PORTAL_SSO_COOKIE_NAME)?.value;
  const ssoSession = ssoToken ? await verifyPortalSsoToken(ssoToken) : null;

  if (ssoSession) {
    if (req.method !== "GET" && req.method !== "HEAD" && req.method !== "OPTIONS") {
      return NextResponse.json(
        { error: "Acesso em modo somente visualização (Portal Central). Alterações desabilitadas." },
        { status: 403 }
      );
    }
    return NextResponse.next();
  }

  if (pathname.startsWith("/api/")) {
    return NextResponse.json({ error: "Não autenticado." }, { status: 401 });
  }
  const loginUrl = new URL("/login", req.url);
  return NextResponse.redirect(loginUrl);
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|brasao-camara.png).*)"],
};
