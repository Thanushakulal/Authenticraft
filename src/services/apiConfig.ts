// Dynamic Configuration for Full-Stack API Integration
const getApiBaseUrl = (): string => {
  const envApiUrl = import.meta.env.VITE_API_BASE_URL;
  if (envApiUrl) {
    if (typeof window !== 'undefined' && window.location.hostname !== 'localhost' && window.location.hostname !== '127.0.0.1' && envApiUrl.includes('localhost')) {
      return envApiUrl.replace('localhost', window.location.hostname).replace('127.0.0.1', window.location.hostname);
    }
    return envApiUrl;
  }

  if (typeof window !== 'undefined' && window.location.hostname !== 'localhost' && window.location.hostname !== '127.0.0.1') {
    return `http://${window.location.hostname}:5000/api`;
  }

  return 'http://localhost:5000/api';
};

export const API_BASE_URL = getApiBaseUrl();

// Flag to switch between Local Storage Mock API and Live Express/MongoDB Backend
export const IS_MOCK_MODE = false;

// Network latency simulator for realistic UI loading states
export const simulateNetworkDelay = async (ms = 400): Promise<void> => {
  return new Promise((resolve) => setTimeout(resolve, ms));
};
