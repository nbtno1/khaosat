import mongoose from "mongoose";

interface MongooseCache {
  conn: typeof mongoose | null;
  promise: Promise<typeof mongoose> | null;
}

declare global {
  // eslint-disable-next-line no-var
  var mongooseCache: MongooseCache | undefined;
}

const cached: MongooseCache = global.mongooseCache || {
  conn: null,
  promise: null,
};

if (!global.mongooseCache) {
  global.mongooseCache = cached;
}

export async function connectToDatabase(): Promise<typeof mongoose> {
  const configuredUri = process.env.MONGODB_URI;
  if (!configuredUri && process.env.NODE_ENV === "production") throw new Error("Thiếu cấu hình kết nối MongoDB.");
  const MONGODB_URI = configuredUri || "mongodb://localhost:27017/khaosat_db";

  if (cached.conn) {
    return cached.conn;
  }

  if (!cached.promise) {
    const opts: mongoose.ConnectOptions = {
      // Model.init() can run before the first request opens the connection.
      bufferCommands: true,
      maxPoolSize: Math.min(100, Math.max(1, Math.floor(Number(process.env.MONGO_POOL_SIZE) || 24))),
      maxConnecting: 4,
      waitQueueTimeoutMS: 15000,
      serverSelectionTimeoutMS: process.env.KHAOSAT_REPORT_CHILD === "1" ? 10000 : 2000,
    };

    cached.promise = mongoose.connect(MONGODB_URI, opts).then((mongooseInstance) => {
      return mongooseInstance;
    });
  }

  try {
    cached.conn = await cached.promise;
  } catch (e) {
    cached.promise = null;
    throw e;
  }

  return cached.conn;
}

export default connectToDatabase;
