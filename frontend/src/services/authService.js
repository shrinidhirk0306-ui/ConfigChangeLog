import api from './api';

export const authService = {
  /**
   * Log in user with email & password
   */
  async login(email, password) {
    const res = await api.post('/auth/login', { email, password });
    if (res.token) {
      localStorage.setItem('configchange_token', res.token);
      localStorage.setItem('configchange_user', JSON.stringify(res.data));
    }
    return res;
  },

  /**
   * Register a new user (always assigned viewer role)
   */
  async register(name, email, password) {
    const res = await api.post('/auth/register', { name, email, password });
    if (res.token) {
      localStorage.setItem('configchange_token', res.token);
      localStorage.setItem('configchange_user', JSON.stringify(res.data));
    }
    return res;
  },

  /**
   * Fetch current authenticated user profile
   */
  async getMe() {
    return api.get('/auth/me');
  },

  /**
   * Log out and clear local credentials
   */
  logout() {
    localStorage.removeItem('configchange_token');
    localStorage.removeItem('configchange_user');
  },

  /**
   * Check if token exists locally
   */
  getToken() {
    return localStorage.getItem('configchange_token');
  },

  /**
   * Get cached user profile
   */
  getCachedUser() {
    const userStr = localStorage.getItem('configchange_user');
    try {
      return userStr ? JSON.parse(userStr) : null;
    } catch {
      return null;
    }
  },
};

export default authService;

