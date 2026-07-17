/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import mongoose from "mongoose";
import * as fs from "fs";
import * as path from "path";

const MONGODB_URI = process.env.MONGODB_URI;
const MONGODB_DB_NAME = process.env.MONGODB_DB_NAME || "gomu_gomu_profitability";

// Global cache for Mongoose connection in development
interface MongooseCache {
  conn: mongoose.Connection | null;
  promise: Promise<mongoose.Connection> | null;
}

declare global {
  var mongooseCache: MongooseCache | undefined;
}

let cached = globalThis.mongooseCache;

if (!cached) {
  cached = globalThis.mongooseCache = { conn: null, promise: null };
}

export async function connectToDatabase(): Promise<{ isFallback: boolean; conn?: mongoose.Connection }> {
  if (!MONGODB_URI) {
    // Falls back to robust server-side JSON persistence in sandbox mode
    return { isFallback: true };
  }

  if (cached && cached.conn) {
    return { isFallback: false, conn: cached.conn };
  }

  if (cached && !cached.promise) {
    const opts = {
      bufferCommands: false,
      dbName: MONGODB_DB_NAME,
      serverSelectionTimeoutMS: 5000,
    };

    cached.promise = mongoose.connect(MONGODB_URI, opts).then((m) => {
      console.log("[DB] Connected successfully to MongoDB.");
      return m.connection;
    }).catch((err) => {
      console.error("[DB] Failed to connect to MongoDB:", err.message);
      cached!.promise = null;
      throw err;
    });
  }

  try {
    cached.conn = await cached.promise;
  } catch (e) {
    cached.promise = null;
    throw e;
  }

  return { isFallback: false, conn: cached.conn };
}

export function getDatabaseHealth() {
  const isFallback = !MONGODB_URI;
  if (isFallback) {
    return {
      status: "ok",
      database: "connected_fallback_local_persistent",
      type: "JSON File Server Storage",
      timestamp: new Date().toISOString()
    };
  }

  const state = mongoose.connection.readyState;
  const states: Record<number, string> = {
    0: "disconnected",
    1: "connected",
    2: "connecting",
    3: "disconnecting",
  };

  return {
    status: state === 1 ? "ok" : "warning",
    database: states[state] || "unknown",
    type: "MongoDB Atlas",
    timestamp: new Date().toISOString()
  };
}

// Local Persistent JSON Storage engine to make the AI Studio live preview 100% functional
const DATA_DIR = path.join(process.cwd(), "data");
const FILE_PATH = path.join(DATA_DIR, "db.json");

if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}

export function loadLocalData(): Record<string, any[]> {
  try {
    if (fs.existsSync(FILE_PATH)) {
      const content = fs.readFileSync(FILE_PATH, "utf-8");
      return JSON.parse(content);
    }
  } catch (err) {
    console.error("[DB Fallback] Failed to read db.json:", err);
  }
  return {};
}

export function saveLocalData(data: Record<string, any[]>): void {
  try {
    fs.writeFileSync(FILE_PATH, JSON.stringify(data, null, 2), "utf-8");
  } catch (err) {
    console.error("[DB Fallback] Failed to write db.json:", err);
  }
}
