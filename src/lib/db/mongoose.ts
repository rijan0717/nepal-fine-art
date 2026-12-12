import mongoose from "mongoose";

/**
 * MongoDB connection.
 *
 * Cached on globalThis so Next.js hot reloads reuse one connection pool
 * rather than opening a new one on every edit and exhausting the server's
 * connection limit.
 */

// No fallback on purpose. A default here silently writes this app's data into
// whichever database the string happens to name — and on a machine running
// several projects against one mongod, that is a working app reading an
// empty database with no error anywhere. Missing config should stop us,
// loudly, and name the database it expects.
const MONGODB_URI = process.env.MONGODB_URI;

type Cached = {
  conn: typeof mongoose | null;
  promise: Promise<typeof mongoose> | null;
};

const globalForMongoose = globalThis as unknown as { mongoose?: Cached };

const cached: Cached = globalForMongoose.mongoose ?? {
  conn: null,
  promise: null,
};

if (!globalForMongoose.mongoose) globalForMongoose.mongoose = cached;

export async function connectDb(): Promise<typeof mongoose> {
  if (cached.conn) return cached.conn;

  if (!MONGODB_URI) {
    throw new Error(
      "MONGODB_URI is not set. Add it to .env.local, e.g. " +
        "mongodb://127.0.0.1:27017/nepal_fine_art",
    );
  }

  if (!cached.promise) {
    cached.promise = mongoose.connect(MONGODB_URI, {
      // Fail fast rather than hanging a page render for 30 seconds when the
      // database is down.
      serverSelectionTimeoutMS: 5000,
      maxPoolSize: 10,
      // Mongoose buffers commands while connecting by default, which turns a
      // connection failure into a silent timeout much later. Off.
      bufferCommands: false,
    });
  }

  try {
    cached.conn = await cached.promise;
  } catch (error) {
    // Clear the cached promise so the next request retries rather than
    // re-awaiting a rejected promise forever.
    cached.promise = null;
    throw error;
  }

  return cached.conn;
}

/**
 * Whether this deployment can run multi-document transactions.
 *
 * MongoDB only supports them on a replica set. A standalone `mongod` — the
 * default for a local install — cannot, and `session.startTransaction()`
 * throws. The data model is therefore designed NOT to need transactions:
 * order lines are embedded in the order document, and stock changes are
 * single-document atomic updates. This flag exists so that code which could
 * benefit from a transaction can opt into one where it is available, and
 * fall back cleanly where it is not.
 */
export async function supportsTransactions(): Promise<boolean> {
  try {
    const conn = await connectDb();
    const admin = conn.connection.db?.admin();
    if (!admin) return false;
    const hello = await admin.command({ hello: 1 });
    return Boolean(hello.setName);
  } catch {
    return false;
  }
}

export { mongoose };
