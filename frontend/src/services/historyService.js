import api from './api';

export const historyService = {
  /**
   * Retrieve finalized change history (Approved & Rejected only)
   */
  async getHistory(params = {}) {
    const query = new URLSearchParams();
    if (params.status && params.status !== 'all') {
      query.append('status', params.status);
    }
    if (params.setting) {
      query.append('setting', params.setting);
    }
    if (params.search && params.search.trim()) {
      query.append('search', params.search.trim());
    }
    const qs = query.toString() ? `?${query.toString()}` : '';
    return api.get(`/history${qs}`);
  },
};

export default historyService;

