import api from './api';

export const settingsService = {
  /**
   * Retrieve all settings with optional category and search filters
   */
  async getSettings(params = {}) {
    const query = new URLSearchParams();
    if (params.category && params.category !== 'all') {
      query.append('category', params.category);
    }
    if (params.search && params.search.trim()) {
      query.append('search', params.search.trim());
    }
    const qs = query.toString() ? `?${query.toString()}` : '';
    return api.get(`/settings${qs}`);
  },

  /**
   * Retrieve a single setting by ID
   */
  async getSettingById(id) {
    return api.get(`/settings/${id}`);
  },

  /**
   * Create a new setting (Admin only)
   */
  async createSetting(settingData) {
    return api.post('/settings', settingData);
  },
};

export default settingsService;

