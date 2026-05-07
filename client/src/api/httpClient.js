const SERVER_URL = process.env.REACT_APP_SERVER_URL;

/**
 * fetch wrapper with session cookie support and JSON parsing
 * @param {string} path - API path (e.g. '/api/user')
 * @param {RequestInit} options - fetch options (method, body, headers, etc.)
 * @returns {Promise<{status: number, data: any, ok: boolean}>}
 */
export const httpClient = async (path, options = {}) => {
  const url = `${SERVER_URL}${path}`;
  const response = await fetch(url, {
    // credentials: 'include' required for cross-origin session cookies
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      ...options.headers,
    },
    ...options,
  });

  // Gracefully handle non-JSON responses (e.g. 204 No Content) instead of throwing
  const data = await response.json().catch(() => null);

  return { status: response.status, data, ok: response.ok };
};

export { SERVER_URL };
