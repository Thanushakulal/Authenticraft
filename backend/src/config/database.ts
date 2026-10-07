import mongoose from 'mongoose';

export const connectDatabase = async (): Promise<void> => {
  const mongoUri = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/authenticraft';

  try {
    await mongoose.connect(mongoUri, { serverSelectionTimeoutMS: 5000 });
    console.log(`✅ MongoDB Connected Successfully: ${mongoose.connection.host}`);
    return;
  } catch (error: any) {
    console.error(`❌ Primary MongoDB Connection Failed:`, error?.message || error);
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
  }
};
