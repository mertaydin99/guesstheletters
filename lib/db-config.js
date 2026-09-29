// MySQL connection options, shared by the app and the scripts.
//
// Two ways to configure the database:
//   1. DB_HOST, DB_PORT, DB_USER, DB_PASSWORD, DB_NAME          (docker-compose.yml sets these; no need
//      to URL-encode special characters in the password)
//   2. DATABASE_URL=mysql://user:password@host:port/database
//
// The database runs next to the app (its own MySQL server or container on the VPS), so TLS is off
// by default. For a database on another machine set DB_SSL=true (and DB_SSL_CA if it needs a CA).

export function connectionOptions(extra = {}) {
  const env = process.env;
  let base;

  if (env.DB_HOST || env.DB_USER || env.DB_NAME) {
    for (const key of ['DB_HOST', 'DB_USER', 'DB_NAME']) {
      if (!env[key]) throw new Error(`${key} is not set (needed when using DB_HOST / DB_USER / DB_NAME).`);
    }
    base = {
      host: env.DB_HOST,
      port: Number(env.DB_PORT || 3306),
      user: env.DB_USER,
      password: env.DB_PASSWORD ?? '',
      database: env.DB_NAME,
    };
  } else if (env.DATABASE_URL) {
    base = { uri: env.DATABASE_URL };
    try {
      new URL(env.DATABASE_URL); // eslint-disable-line no-new
    } catch {
      throw new Error('DATABASE_URL is not a valid mysql://user:password@host:port/database address.');
    }
  } else {
    throw new Error('Database is not configured. Set DATABASE_URL, or DB_HOST, DB_USER, DB_PASSWORD and DB_NAME.');
  }

  const useSsl = env.DB_SSL === 'true';
  let ssl;
  if (useSsl) {
    ssl = { minVersion: 'TLSv1.2', rejectUnauthorized: true };
    if (env.DB_SSL_CA) ssl.ca = env.DB_SSL_CA.replace(/\\n/g, '\n');
  }

  return {
    ...base,
    ssl,
    charset: 'utf8mb4',
    timezone: 'Z', // read and write DATETIME values as UTC
    ...extra,
  };
}
