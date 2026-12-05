import { api } from './api';

export function getDashboardSummary(token: string) {
  return api('/dashboard/summary', token);
}
