import mongoose from "mongoose";
import { getEnv } from "./env.js";
import logger from "./logger.js";
import { AppError } from "../utils/appError.js";

let transactionSupport = {
  checked: false,
  supported: false,
  topology: "unknown",
};

export const detectTransactionSupport = async () => {
  if (mongoose.connection.readyState !== 1 || !mongoose.connection.db) {
    transactionSupport = {
      checked: false,
      supported: false,
      topology: "disconnected",
    };
    return transactionSupport;
  }

  try {
    const admin = mongoose.connection.db.admin();
    const hello = await admin.command({ hello: 1 });
    const isReplicaSet = Boolean(hello.setName);
    const isMongos = hello.msg === "isdbgrid";
    const supported = isReplicaSet || isMongos;

    transactionSupport = {
      checked: true,
      supported,
      topology: isReplicaSet ? `replicaSet:${hello.setName}` : isMongos ? "sharded" : "standalone",
    };
  } catch (error) {
    logger.warn({ err: error }, "Failed to inspect MongoDB transaction capability");
    transactionSupport = {
      checked: true,
      supported: false,
      topology: "unknown",
    };
  }

  return transactionSupport;
};

export const getDbHealth = async () => {
  const connected = mongoose.connection.readyState === 1;
  if (!connected) {
    return {
      connected: false,
      transactionsSupported: false,
      topology: "disconnected",
    };
  }

  const tx = await detectTransactionSupport();
  return {
    connected: true,
    transactionsSupported: tx.supported,
    topology: tx.topology,
  };
};

export const assertTransactionsSupported = async () => {
  const tx = await detectTransactionSupport();
  if (!tx.supported) {
    throw new AppError(
      "Booking transactions require a MongoDB replica set",
      503,
      "TRANSACTION_UNAVAILABLE",
    );
  }
  return tx;
};

export const runInTransaction = async (work) => {
  await assertTransactionsSupported();
  const session = await mongoose.startSession();
  try {
    let result;
    await session.withTransaction(
      async () => {
        result = await work(session);
      },
      {
        readPreference: "primary",
        readConcern: { level: "snapshot" },
        writeConcern: { w: "majority" },
      },
    );
    return result;
  } finally {
    await session.endSession();
  }
};

const connectDb = async (uriOverride) => {
  const env = uriOverride ? { MONGODB_URI: uriOverride } : getEnv();
  await mongoose.connect(env.MONGODB_URI);
  const tx = await detectTransactionSupport();
  logger.info({ topology: tx.topology, transactionsSupported: tx.supported }, "Database connected");
  return tx;
};

export default connectDb;
