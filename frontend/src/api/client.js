import axios from 'axios';

const baseURL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';

const client = axios.create({ baseURL });

// Attach the JWT (if any) to every request.
client.interceptors.request.use((config) => {
  const token = localStorage.getItem('linkeagle_token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// On a 401, clear the stored session so the app falls back to the login page.
client.interceptors.response.use(
  (res) => res,
  (error) => {
    if (error.response && error.response.status === 401) {
      const url = error.config?.url || '';
      // Don't nuke the session on a failed login attempt itself.
      if (!url.includes('/auth/login') && !url.includes('/auth/register')) {
        localStorage.removeItem('linkeagle_token');
        if (window.location.pathname !== '/login') {
          window.location.href = '/login';
        }
      }
    }
    return Promise.reject(error);
  }
);

/** Extract a human-friendly message from an axios error. */
export function apiError(error, fallback = 'Something went wrong') {
  return (
    error?.response?.data?.message ||
    error?.message ||
    fallback
  );
}

export default client;
