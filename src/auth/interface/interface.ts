export interface RegisterInterface {
  email: string;
  name: string;
  password: string;
  role?: string;
}

export interface LoginInterface {
  email: string;
  password: string;
}

export type UserRole = 'user' | 'admin';
