import path from 'path';
import fs from 'fs';

// Configurable upload root directory (defaults to ./uploads in cwd for local development)
export const UPLOAD_ROOT_DIR = process.env.UPLOAD_DIR && process.env.UPLOAD_DIR.trim()
  ? path.resolve(process.env.UPLOAD_DIR.trim())
  : path.join(process.cwd(), 'uploads');

export const PRODUCT_UPLOAD_DIR = path.join(UPLOAD_ROOT_DIR, 'products');

// Ensure upload directories exist
export const ensureUploadDirectories = (): void => {
  if (!fs.existsSync(UPLOAD_ROOT_DIR)) {
    fs.mkdirSync(UPLOAD_ROOT_DIR, { recursive: true });
  }
  if (!fs.existsSync(PRODUCT_UPLOAD_DIR)) {
    fs.mkdirSync(PRODUCT_UPLOAD_DIR, { recursive: true });
  }
};
