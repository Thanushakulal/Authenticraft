import { Request, Response } from 'express';
import mongoose from 'mongoose';

export const getHealthStatus = (_req: Request, res: Response): void => {
  const readyState = mongoose.connection.readyState;
  const states: Record<number, string> = {
    0: 'disconnected',
    1: 'connected',
    2: 'connecting',
    3: 'disconnecting'
  };

  res.status(200).json({
    success: true,
    message: 'AuthentiCraft API is running',
    database: {
      connected: readyState === 1,
      status: states[readyState] || 'unknown',
      databaseName: mongoose.connection.db?.databaseName || null
    }
  });
};
