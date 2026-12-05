import { API_BASE_URL } from '../utils/constants';

export async function api<T = unknown>(
  path: string,
  token?: string,
  options: RequestInit = {},
): Promise<T> {
  const headers = {
    ...(options.body instanceof FormData ? {} : { 'Content-Type': 'application/json' }),
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...options.headers,
  };
  let response;
  try {
    response = await fetch(API_BASE_URL + path, { ...options, headers });
  } catch {
    throw new Error('Cannot connect to the SmartPass backend. Check that it is running.');
  }
  const data: unknown = await response.json().catch(() => ({}));
  if (
    response.status === 401 &&
    typeof data === 'object' &&
    data !== null &&
    'message' in data &&
    data.message === 'Invalid or expired token'
  ) {
    window.dispatchEvent(new Event('smartpass:auth-expired'));
  }
  if (!response.ok) {
    const message =
      typeof data === 'object' && data !== null && 'message' in data
        ? String(data.message)
        : response.status === 404
          ? `API route not found: ${path}. Check that VITE_API_URL points to the backend API (including /api) and restart the backend.`
          : `Request failed (${response.status})`;
    throw new Error(message);
  }
  return data as T;
}
