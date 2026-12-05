import { api } from './api';

export function createOrganization<T>(token: string, organization: T) {
  return api('/organizations', token, { method: 'POST', body: JSON.stringify(organization) });
}
