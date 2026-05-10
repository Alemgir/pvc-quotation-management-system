export type Role = "guest" | "admin" | "satici";

export interface User {
  id: string;
  username: string;
  email: string;
  role: Role;
}

export interface JwtPayload {
  id: string;
  username: string;
  email: string;
  role: Role;
}

export interface AuthContextValue {
  user: User | null;
  isLoading: boolean;
  login: (email: string, password: string) => Promise<void>;
  logout: () => void;
}
