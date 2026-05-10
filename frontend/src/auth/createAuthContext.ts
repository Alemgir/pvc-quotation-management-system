import { createContext } from "react";

export type Role = "guest" | "admin" | "satici";

export interface User {
  id: number;
  ad?: string;
  email?: string;
  role: Role;
  token: string;
}

export interface AuthContextValue {
  user: User | null;
  isAuthenticated: boolean;
  role: Role;
  token: string | null;
  login: (email: string, sifre: string) => Promise<void>;
  logout: () => void;
}

export const AuthContext = createContext<AuthContextValue | undefined>(undefined);
