import { api } from './api';

export function analyzeVisitorDocument(token: string, document: FormData) {
  return api('/documents/analyze', token, { method: 'POST', body: document });
}
