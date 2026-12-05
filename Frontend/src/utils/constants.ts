export const USER_ROLES = ['ADMIN', 'STAFF', 'HOST', 'SECURITY'] as const;
export type UserRole = (typeof USER_ROLES)[number];

const configuredApiUrl = (import.meta.env.VITE_API_URL || '').trim().replace(/\/+$/, '');

export const API_BASE_URL = !configuredApiUrl
  ? '/api'
  : /\/api$/i.test(configuredApiUrl)
    ? configuredApiUrl
    : `${configuredApiUrl}/api`;
