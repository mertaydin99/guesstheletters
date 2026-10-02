import mysql from 'mysql2/promise';
import { connectionOptions } from './db-config.js';

// One pool for the server process (a long-running Node server on the VPS). DB_POOL_SIZE sets how
// many connections it may open at once (default 20). With PM2 cluster mode every copy has its own
// pool: copies × pool size must stay under MySQL's max_connections (151 by default), e.g. 4 × 20 = 80.
function getPool() {
  if (!globalThis.__kelimePool) {
    const size = Math.max(1, Number(process.env.DB_POOL_SIZE) || 20);
    globalThis.__kelimePool = mysql.createPool(
      connectionOptions({ connectionLimit: size, waitForConnections: true, enableKeepAlive: true }),
    );
  }
  return globalThis.__kelimePool;
}

/** Run one query and return its rows (or the result header for writes). */
export async function query(sql, params = []) {
  const [rows] = await getPool().query(sql, params);
  return rows;
}

/** Run fn(conn) inside a transaction; commits on success, rolls back on error. */
export async function withTransaction(fn) {
  const conn = await getPool().getConnection();
  try {
    await conn.beginTransaction();
    const result = await fn(conn);
    await conn.commit();
    return result;
  } catch (err) {
    await conn.rollback().catch(() => {});
    throw err;
  } finally {
    conn.release();
  }
}

/**
 * Run fn() only if no other server copy is running the same job (MySQL GET_LOCK, released when done
 * or if the connection drops). Returns fn's result, or null when another copy holds the lock.
 */
export async function withNamedLock(name, fn) {
  const conn = await getPool().getConnection();
  try {
    const [[row]] = await conn.query('SELECT GET_LOCK(?, 0) AS ok', [name]);
    if (Number(row?.ok) !== 1) return null;
    try {
      return await fn();
    } finally {
      await conn.query('SELECT RELEASE_LOCK(?)', [name]).catch(() => {});
    }
  } finally {
    conn.release();
  }
}

export function isDuplicateError(err) {
  return err?.code === 'ER_DUP_ENTRY';
}

/** Close the pool (scripts only: lets the process end). */
export async function closePool() {
  if (globalThis.__kelimePool) {
    await globalThis.__kelimePool.end();
    globalThis.__kelimePool = null;
  }
}
