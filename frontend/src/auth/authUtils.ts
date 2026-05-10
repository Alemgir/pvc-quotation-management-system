export interface JwtPayload {
  exp?: number;
  Rol?: string;
  role?: string;
  SaticiId?: number;
  Adi?: string;
  Email?: string;
}

export function decodeJwt<T = JwtPayload>(token: string): T | null {
  try {
    const base64 = token.split(".")[1];
    const json = atob(base64);
    return JSON.parse(json) as T;
  } catch {
    return null;
  }
}

export function isTokenValid(token: string): boolean {
  const payload = decodeJwt<{ exp?: number }>(token);
  if (!payload?.exp) return false;
  return payload.exp * 1000 > Date.now();
}
