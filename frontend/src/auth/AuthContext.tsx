import React, { useEffect, useMemo, useState } from "react";
import { BASE, setAuthToken } from "../lib/api";
import { decodeJwt, isTokenValid, type JwtPayload } from "./authUtils";
import { AuthContext, type User, type AuthContextValue, type Role } from "./createAuthContext";

export { type Role, type User, type AuthContextValue } from "./createAuthContext";

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);

  useEffect(() => {
    const raw = localStorage.getItem("auth:user");
    if (!raw) return;
    try {
      const saved = JSON.parse(raw);
      if (saved?.token && isTokenValid(saved.token)) {
        setUser(saved);
      } else {
        localStorage.removeItem("auth:user");
        setUser(null);
      }
    } catch {
      localStorage.removeItem("auth:user");
      setUser(null);
    }
  }, []);

  useEffect(() => {
    if (user) localStorage.setItem("auth:user", JSON.stringify(user));
    else localStorage.removeItem("auth:user");
  }, [user]);

  const login = async (email: string, sifre: string) => {
    if (!email || !sifre) throw new Error("E-posta ve şifre gerekli!");

    const resp = await fetch(`${BASE}/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify({ email, sifre }),
    });

    if (!resp.ok) {
      const errData = await resp.json().catch(() => ({}));
      throw new Error(errData.message || "Giriş başarısız");
    }

    const data = await resp.json();
    const token: string = data.token;
    if (!token || !isTokenValid(token)) {
      throw new Error("Geçersiz veya süresi dolmuş oturum bilgisi.");
    }

    // Bearer için api.ts deposuna da yaz
    setAuthToken(token);

    const payload = decodeJwt<JwtPayload>(token)!;
    const decodedRole = String(payload.Rol ?? payload.role ?? "satici").toLowerCase();
    const role: Role = decodedRole === "admin" ? "admin" : decodedRole === "satici" ? "satici" : "guest";

    setUser({
      id: Number(payload.SaticiId ?? 0),
      ad: payload.Adi,
      email: payload.Email,
      role,
      token,
    });
  };

  const logout = () => {
    setUser(null);
    localStorage.removeItem("auth:user");
    // api.ts tarafındaki jwt'yi temizlemek istersen:
    try { 
      setAuthToken(null); 
    } catch (error) {
      console.error('Token clearance error:', error);
    }
  };

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      isAuthenticated: !!user,
      role: user?.role ?? "guest",
      token: user?.token ?? null,
      login,
      logout,
    }),
    [user]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};
