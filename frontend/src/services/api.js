import axios from 'axios';

const api = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000/api',
  headers: {
    'Content-Type': 'application/json',
  },
  timeout: 45000,
});

// Request interceptor: Attach JWT token to Authorization header
api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('configchange_token');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

// Response interceptor: Extract data payload and handle expired sessions
api.interceptors.response.use(
  (response) => response.data,
  (error) => {
    // 401 Unauthorized / Token Expired handling
    if (error.response?.status === 401) {
      // If unauthorized on a protected route, dispatch a custom session-expired event
      if (localStorage.getItem('configchange_token')) {
        localStorage.removeItem('configchange_token');
        localStorage.removeItem('configchange_user');
        window.dispatchEvent(new Event('auth:session-expired'));
      }
    }

    const customError = {
      message:
        error.response?.data?.message ||
        error.message ||
        'An unexpected server error occurred',
      status: error.response?.status || 500,
      data: error.response?.data || null,
      errors: error.response?.data?.errors || null,
    };

    return Promise.reject(customError);
  }
);

export default api;
