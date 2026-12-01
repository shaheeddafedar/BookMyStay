import { MongoMemoryReplSet } from "mongodb-memory-server";
import mongoose from "mongoose";
import connectDb from "../../config/db.js";
import { resetEnvCache } from "../../config/env.js";

let replSet = null;

export const setupTestDatabase = async () => {
  process.env.NODE_ENV = "test";
  process.env.NODE_ENVIRONMENT = "test";
  process.env.JWT_SECRET = "test_jwt_secret_at_least_32_characters_long";
  process.env.CLIENT_URL = "http://localhost:5173";
  process.env.REQUIRE_TRANSACTIONS = "true";
  process.env.GEMINI_MODEL = "gemini-3.1-flash-lite";
  resetEnvCache();

  replSet = await MongoMemoryReplSet.create({
    instanceOpts: [{ launchTimeout: 30000 }],
    replSet: { count: 1, storageEngine: "wiredTiger" },
  });
  const uri = replSet.getUri();
  process.env.MONGODB_URI = uri;
  resetEnvCache();

  await connectDb(uri);
  return uri;
};

export const teardownTestDatabase = async () => {
  await mongoose.disconnect();
  if (replSet) {
    await replSet.stop();
    replSet = null;
  }
};

export const clearDatabaseCollections = async () => {
  const collections = mongoose.connection.collections;
  for (const collection of Object.values(collections)) {
    await collection.deleteMany({});
  }
};
