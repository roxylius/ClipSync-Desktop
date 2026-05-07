const SERVER_URL = process.env.REACT_APP_SERVER_URL;

const httpClient = async (path, options = {}) => {
  const url = `${SERVER_URL}${path}`;
  const response = await fetch(url, {
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      ...options.headers,
    },
    ...options,
  });

  const data = await response.json().catch(() => null);

  return { status: response.status, data, ok: response.ok };
};

module.exports = { httpClient, SERVER_URL };
