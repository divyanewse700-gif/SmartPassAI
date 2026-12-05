import { api } from './api';

export interface LoginCredentials {
  email: string;
  password: string;
}

export function login(credentials: LoginCredentials) {
  return api<{ token: string; user: { _id: string; name: string; role: string; organizationId?: string } }>(
    '/auth/login',
    undefined,
    { method: 'POST', body: JSON.stringify(credentials) },
  );
}
