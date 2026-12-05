import { api } from './api';

export function checkOut(token: string, checkInId: string) {
  return api(`/checkouts/${encodeURIComponent(checkInId)}`, token, { method: 'PATCH' });
}
