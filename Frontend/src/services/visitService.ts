import { api } from './api';

export function listVisits(token: string) {
  return api('/visits', token);
}

export function createVisit<T>(token: string, visit: T) {
  return api('/visits', token, { method: 'POST', body: JSON.stringify(visit) });
}

export function updateVisitStatus(token: string, id: string, status: string) {
  return api(`/visits/${encodeURIComponent(id)}/status`, token, {
    method: 'PATCH',
    body: JSON.stringify({ status }),
  });
}
