import { api } from './api';

export function createVisitor<T>(token: string, visitor: T) {
  return api('/visitors', token, { method: 'POST', body: JSON.stringify(visitor) });
}
