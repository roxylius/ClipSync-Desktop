const { httpClient } = require('./httpClient');

const authApi = {
  async signup({ name, email, password }) {
    return httpClient('/api/signup', {
      method: 'POST',
      body: JSON.stringify({ name, email, password }),
    });
  },

  async login({ email, password }) {
    return httpClient('/api/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    });
  },

  async getUser() {
    return httpClient('/api/user', { method: 'GET' });
  },

  async logout() {
    return httpClient('/api/logout', { method: 'DELETE' });
  },
};

module.exports = { authApi };
