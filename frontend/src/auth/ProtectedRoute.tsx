// src/auth/ProtectedRoute.tsx  (senin dosyanın yerine)
import React from "react";
import { Navigate, Outlet } from "react-router-dom";
import { useAuth } from "./useAuth";
import type { Role } from "./createAuthContext";

type Props = {
  roles?: Role[];          // örn: ["admin"] veya ["satici"]
  redirect?: string;       // oturum yoksa nereye
  children?: React.ReactNode;
};

export default function ProtectedRoute({ roles, redirect = "/giris", children }: Props) {
  const { isAuthenticated, role } = useAuth();

  if (!isAuthenticated) return <Navigate to={redirect} replace />;
  if (roles && !roles.includes(role)) return <Navigate to="/" replace />;

  return children ? <>{children}</> : <Outlet />;
}
