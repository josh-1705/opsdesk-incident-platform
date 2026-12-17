import axios from 'axios';

const API_BASE_URL =
  import.meta.env.VITE_API_URL || 'http://localhost:5000/api';

const AUTH_TOKEN_KEY = 'opsdesk-auth-token';

let unauthorizedHandler = null;

export function getStoredToken() {
  try {
    return localStorage.getItem(AUTH_TOKEN_KEY);
  } catch {
    return null;
  }
}

export function setStoredToken(token) {
  try {
    if (token) {
      localStorage.setItem(AUTH_TOKEN_KEY, token);
    }
  } catch {
    // Ignore storage access errors
  }
}

export function clearStoredToken() {
  try {
    localStorage.removeItem(AUTH_TOKEN_KEY);
  } catch {
    // Ignore storage access errors
  }
}

export function setUnauthorizedHandler(handler) {
  unauthorizedHandler = handler;
}

export const apiClient = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
  timeout: 15000,
});

apiClient.interceptors.request.use(
  (config) => {
    const token = getStoredToken();
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

apiClient.interceptors.response.use(
  (response) => response,
  (error) => {
    const status = error.response?.status;
    const requestUrl = error.config?.url || '';
    const isAuthAttempt =
      requestUrl.includes('/auth/login') || requestUrl.includes('/auth/register');

    if (status === 401 && !isAuthAttempt) {
      clearStoredToken();
      if (typeof unauthorizedHandler === 'function') {
        unauthorizedHandler();
      }
    }

    return Promise.reject(error);
  }
);

export const authApi = {
  async login(credentials) {
    const { data } = await apiClient.post('/auth/login', credentials);
    return data;
  },

  async register(payload) {
    const { data } = await apiClient.post('/auth/register', payload);
    return data;
  },

  async getMe() {
    const { data } = await apiClient.get('/auth/me');
    return data;
  },
};

export const incidentsApi = {
  async list(params = {}) {
    const cleanParams = Object.fromEntries(
      Object.entries(params).filter(
        ([, value]) => value !== undefined && value !== null && value !== '' && value !== 'All'
      )
    );
    const { data } = await apiClient.get('/incidents', { params: cleanParams });
    return data;
  },

  async getById(id) {
    const { data } = await apiClient.get(`/incidents/${encodeURIComponent(id)}`);
    return data;
  },

  async create(payload) {
    const { data } = await apiClient.post('/incidents', payload);
    return data;
  },

  async update(id, payload) {
    const { data } = await apiClient.patch(`/incidents/${encodeURIComponent(id)}`, payload);
    return data;
  },

  async archive(id) {
    const { data } = await apiClient.delete(`/incidents/${encodeURIComponent(id)}`);
    return data;
  },

  async addComment(id, text) {
    const { data } = await apiClient.post(`/incidents/${encodeURIComponent(id)}/comments`, {
      text,
    });
    return data;
  },

  async getStats() {
    const { data } = await apiClient.get('/incidents/stats');
    return data;
  },
};

export const usersApi = {
  async list(params = {}) {
    const { data } = await apiClient.get('/users', { params });
    return data;
  },

  async updateAccess(id, payload) {
    const { data } = await apiClient.patch(`/users/${encodeURIComponent(id)}`, payload);
    return data;
  },
};

export const notificationsApi = {
  async list() {
    const { data } = await apiClient.get('/notifications');
    return data;
  },

  async markRead(id) {
    const { data } = await apiClient.patch(`/notifications/${encodeURIComponent(id)}/read`);
    return data;
  },

  async markAllRead() {
    const { data } = await apiClient.patch('/notifications/read-all');
    return data;
  },
};

export function extractApiError(error, fallbackMessage = 'Something went wrong. Please try again.') {
  const responseData = error?.response?.data;
  const fieldErrors = {};

  if (Array.isArray(responseData?.errors)) {
    for (const item of responseData.errors) {
      if (item?.field && item?.message && !fieldErrors[item.field]) {
        fieldErrors[item.field] = item.message;
      }
    }
  }

  if (responseData?.message) {
    return {
      message: responseData.message,
      fieldErrors,
    };
  }

  if (!error?.response) {
    return {
      message: 'Unable to reach the OpsDesk server. Verify the backend is running on port 5000.',
      fieldErrors,
    };
  }

  return {
    message: fallbackMessage,
    fieldErrors,
  };
}
