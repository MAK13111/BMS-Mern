const TOKEN_STORAGE_KEY = 'bms_auth_token';

/**
 * Retrieves stored JWT session token.
 * @returns {string | null}
 */
export function getAuthToken() {
  try {
    return localStorage.getItem(TOKEN_STORAGE_KEY);
  } catch {
    return null;
  }
}

/**
 * Persists or clears JWT session token.
 * @param {string | null} token
 */
export function setAuthToken(token) {
  try {
    if (token) {
      localStorage.setItem(TOKEN_STORAGE_KEY, token);
    } else {
      localStorage.removeItem(TOKEN_STORAGE_KEY);
    }
  } catch {
    // Ignore storage failures in restricted environments
  }
}

/**
 * Generic API request helper with consistent JSON error normalization.
 * @param {string} url
 * @param {{ method?: string, body?: unknown, headers?: Record<string, string>, signal?: AbortSignal }} options
 */
export async function apiRequest(url, { method = 'GET', body, headers = {}, signal } = {}) {
  const token = getAuthToken();
  const requestHeaders = {
    ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...headers,
  };

  const response = await fetch(url, {
    method,
    headers: requestHeaders,
    body: body !== undefined ? JSON.stringify(body) : undefined,
    signal,
  });

  const payload = await response.json().catch(() => ({}));
  if (!response.ok) {
    const error = new Error(payload.message || `Request failed with status ${response.status}`);
    error.status = response.status;
    error.code = payload.code || 'REQUEST_FAILED';
    throw error;
  }

  return payload;
}

export default apiRequest;
