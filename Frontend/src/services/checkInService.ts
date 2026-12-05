import { api } from './api';

export function listActiveCheckIns(token: string) {
  return api('/checkins/active', token);
}

export function checkIn<T>(token: string, input: T) {
  return api('/checkins', token, { method: 'POST', body: JSON.stringify(input) });
}
