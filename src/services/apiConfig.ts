// Configuration for Full-Stack API Integration
export const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000/api/v1';

// Flag to switch between Local Storage Mock API and Live Express/MongoDB Backend
export const IS_MOCK_MODE = !import.meta.env.VITE_API_BASE_URL || import.meta.env.VITE_API_BASE_URL.includes('mock');

// Network latency simulator for realistic UI loading states
export const simulateNetworkDelay = async (ms = 400): Promise<void> => {
  return new Promise((resolve) => setTimeout(resolve, ms));
};
