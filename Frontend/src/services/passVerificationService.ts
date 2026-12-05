import { api } from './api';

export function verifyPass(token: string, passCode: string) {
  return api('/pass-verification', token, {
    method: 'POST',
    body: JSON.stringify({ passCode }),
  });
}
