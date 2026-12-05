import { api } from './api';

export function updateQueueStatus(token: string, id: string, status: string) {
  return api(`/queues/${encodeURIComponent(id)}/status`, token, {
    method: 'PATCH',
    body: JSON.stringify({ status }),
  });
}
