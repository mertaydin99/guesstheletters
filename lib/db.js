import mysql from 'mysql2/promise';
import { connectionOptions } from './db-config.js';

// One pool for the server process (a long-running Node server on the VPS). DB_POOL_SIZE sets how
// many connections it may open at once (default 10; MySQL allows 151 by default).
function getPool() {
  if (!globalThis.__kelimePool) {
    const size = Math.max(1, Number(process.env.DB_POOL_SIZE) || 10);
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
