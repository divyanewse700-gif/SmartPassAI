import { api } from './api';

export function listQueues(token: string) {
  return api('/queues', token);
}

export function createQueueEntry<T>(token: string, entry: T) {
  return api('/queues', token, { method: 'POST', body: JSON.stringify(entry) });
}

export function updateQueueEntry(token: string, id: string, status: string) {
  return api(`/queues/${encodeURIComponent(id)}/status`, token, {
    method: 'PATCH',
    body: JSON.stringify({ status }),
  });
}
