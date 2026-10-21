import mongoose from 'mongoose';

export const connectDatabase = async (): Promise<void> => {
  const mongoUri = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/authenticraft';
  const targetDbName = process.env.DB_NAME || 'test';

  try {
    await mongoose.connect(mongoUri, {
      serverSelectionTimeoutMS: 30000,
      dbName: targetDbName
    });
    console.log(`✅ MongoDB Connected Successfully: ${mongoose.connection.host} (Database: ${mongoose.connection.db?.databaseName || targetDbName})`);
    return;
  } catch (error: any) {
    console.error(`❌ Primary MongoDB Connection Failed:`, error?.message || error);

    // In production, do not fall back to local MongoDB or MongoMemoryServer.
    // Rethrow error to abort startup and prevent running with an empty ephemeral database.
    if (process.env.NODE_ENV === 'production') {
      console.error(`🛑 Production environment: halting server startup to prevent silent fallback to an empty database.`);
      throw error;
    }

    try {
      const fallbackUri = 'mongodb://127.0.0.1:27017/authenticraft';
      console.log(`🔄 Attempting connection to local MongoDB fallback (${fallbackUri})...`);
      await mongoose.connect(fallbackUri, { serverSelectionTimeoutMS: 3000 });
      console.log(`✅ Local MongoDB Fallback Connected Successfully`);
      return;
    } catch (fallbackErr: any) {
      console.warn(`⚠️ Local MongoDB fallback skipped or unavailable.`);
    }

    try {
      console.log(`🔄 Attempting MongoMemoryServer in-memory fallback...`);
      const { MongoMemoryServer } = await import('mongodb-memory-server');
      const mongod = await MongoMemoryServer.create();
      const uri = mongod.getUri();
      await mongoose.connect(uri);
      console.log(`✅ MongoDB In-Memory Fallback Server Connected Successfully: ${uri}`);
      return;
    } catch (memErr: any) {
      console.error(`❌ MongoMemoryServer Fallback Failed:`, memErr?.message || memErr);
    }

    throw new Error('All database connection attempts failed (Primary, local fallback, and in-memory server).');
  }
};
