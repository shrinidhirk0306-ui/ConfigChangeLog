import api from './api';

export const dashboardService = {
  /**
   * Retrieve aggregate statistics & recent activity
   */
  async getStats() {
    return api.get('/dashboard/stats');
  },
};

export default dashboardService;

