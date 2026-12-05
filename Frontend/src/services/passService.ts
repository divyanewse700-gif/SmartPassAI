import { api } from './api';

export function generatePass<T>(token: string, pass: T) {
  return api('/passes', token, { method: 'POST', body: JSON.stringify(pass) });
}
