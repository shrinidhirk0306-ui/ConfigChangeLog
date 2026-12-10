import api from './api';

export const changesService = {
  /**
   * Retrieve all change proposals with optional status filter
   */
  async getChanges(params = {}) {
    const query = new URLSearchParams();
    if (params.status && params.status !== 'all') {
      query.append('status', params.status);
    }
    const qs = query.toString() ? `?${query.toString()}` : '';
    return api.get(`/changes${qs}`);
  },

  /**
   * Retrieve a single change request by ID
   */
  async getChangeById(id) {
    return api.get(`/changes/${id}`);
  },

  /**
   * Propose a new change (Admin and Editor only)
   */
  async createChange(changeData) {
    return api.post('/changes', changeData);
  },

  /**
   * Approve a pending change request (Admin only)
   */
  async approveChange(id, reviewComment = '') {
    return api.patch(`/changes/${id}/approve`, { reviewComment });
  },

  /**
   * Reject a pending change request (Admin only)
   */
  async rejectChange(id, reviewComment = '') {
    return api.patch(`/changes/${id}/reject`, { reviewComment });
  },
};

export default changesService;

