import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import path from 'path';
import { connectDatabase } from './config/database.js';
import healthRoutes from './routes/healthRoutes.js';
import authRoutes from './routes/authRoutes.js';
import productRoutes from './routes/productRoutes.js';
import adminRoutes from './routes/adminRoutes.js';
import verificationRoutes from './routes/verificationRoutes.js';
import { seedAdminUser } from './config/seedAdmin.js';
import { errorHandler } from './middleware/errorHandler.js';

import { UPLOAD_ROOT_DIR, ensureUploadDirectories } from './config/uploads.js';

// Load environment variables
dotenv.config();

const app = express();
const PORT = Number(process.env.PORT) || 5000;
const HOST = process.env.HOST || '0.0.0.0';
const FRONTEND_URL = process.env.FRONTEND_URL || 'http://localhost:5173';

// Middleware configuration
app.use(cors({
  origin: (origin, callback) => {
    if (!origin) return callback(null, true);
    if (
      origin.includes('localhost') ||
      origin.includes('127.0.0.1') ||
      origin.includes('vercel.app') ||
      origin === FRONTEND_URL ||
      /^http:\/\/(192\.168\.\d+\.\d+|10\.\d+\.\d+\.\d+|172\.(1[6-9]|2\d|3[01])\.\d+\.\d+):\d+$/.test(origin)
    ) {
      return callback(null, true);
    }
    return callback(null, true);
  },
  credentials: true
}));

app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Serve static uploaded files safely from configured upload directory
ensureUploadDirectories();
app.use('/uploads', express.static(UPLOAD_ROOT_DIR));

// Health and API Routes
app.use('/', healthRoutes);
app.use('/api', healthRoutes);
app.use('/api/auth', authRoutes);
app.use('/api/products', productRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/verification', verificationRoutes);

// Centralized Error Handling Middleware
app.use(errorHandler);

// Start Express Server & Connect Database
const startServer = async () => {
  await connectDatabase();
  await seedAdminUser();

  app.listen(PORT, HOST, () => {
    console.log(`🚀 AuthentiCraft Backend Server running on http://${HOST}:${PORT}`);
    console.log(`📍 Health Endpoint: http://${HOST}:${PORT}/api/health`);
    console.log(`🔑 Auth Endpoint: http://${HOST}:${PORT}/api/auth`);
    console.log(`📦 Product Endpoint: http://${HOST}:${PORT}/api/products`);
    console.log(`🛡️ Admin Endpoint: http://${HOST}:${PORT}/api/admin`);
    console.log(`🔍 Verification Endpoint: http://${HOST}:${PORT}/api/verification`);
  });
};

startServer();


export default app;
