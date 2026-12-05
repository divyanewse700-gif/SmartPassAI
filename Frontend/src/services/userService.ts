import { api } from './api';

export function createUser<T>(token: string, user: T) {
  return api('/users', token, { method: 'POST', body: JSON.stringify(user) });
}
