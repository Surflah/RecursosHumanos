import { cookies } from "next/headers";
import {
  PORTAL_SSO_COOKIE_NAME,
  SESSION_COOKIE_NAME,
  SessionPayload,
  verifyPortalSsoToken,
  verifySessionToken,
} from "./session-token";

export async function getApiSession(): Promise<SessionPayload | null> {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE_NAME)?.value;
  if (token) {
    const localSession = await verifySessionToken(token);
    if (localSession) return localSession;
  }
  const ssoToken = store.get(PORTAL_SSO_COOKIE_NAME)?.value;
  if (ssoToken) {
    return await verifyPortalSsoToken(ssoToken);
  }
  return null;
}
