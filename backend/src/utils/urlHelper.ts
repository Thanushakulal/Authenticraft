import { Request } from 'express';

/**
 * Returns the public backend base URL.
 * Prioritizes BACKEND_URL from process.env, or derives it from the current request.
 * Falls back to http://localhost:5000.
 */
export const getBackendBaseUrl = (req?: Request): string => {
  if (process.env.BACKEND_URL && process.env.BACKEND_URL.trim()) {
    return process.env.BACKEND_URL.trim().replace(/\/+$/, '');
  }
  if (req && typeof req.get === 'function') {
    const host = req.get('host') || 'localhost:5000';
    const protocol = req.protocol || 'http';
    return `${protocol}://${host}`.replace(/\/+$/, '');
  }
  return 'http://localhost:5000';
};

/**
 * Ensures an image URL has an absolute URL without duplicate slashes.
 * If already an absolute HTTP/HTTPS URL, returns as-is.
 */
export const formatImageUrl = (url: string, baseUrl?: string): string => {
  if (!url) return '';
  if (url.startsWith('http://') || url.startsWith('https://')) {
    return url;
  }
  const base = (baseUrl || getBackendBaseUrl()).replace(/\/+$/, '');
  const cleanPath = url.startsWith('/') ? url : `/${url}`;
  return `${base}${cleanPath}`;
};
