import { test } from 'node:test';
import assert from 'node:assert/strict';
import { connectionOptions } from '../lib/db-config.js';

test('connectionOptions: DATABASE_URL, TLS only with DB_SSL=true', () => {
  const saved = { ...process.env };
  try {
    for (const k of ['DATABASE_URL', 'DB_HOST', 'DB_USER', 'DB_NAME', 'DB_PASSWORD', 'DB_PORT', 'DB_SSL']) delete process.env[k];
    process.env.DATABASE_URL = 'mysql://u:p@db.example.com:3306/kelime';
    const plain = connectionOptions();
    assert.ok(plain.uri);
    assert.equal(plain.ssl, undefined);
    process.env.DB_SSL = 'true';
    assert.ok(connectionOptions().ssl);
  } finally {
    process.env = saved;
  }
});

test('connectionOptions: separate DB_* settings, no TLS on localhost', () => {
  const saved = { ...process.env };
  try {
    for (const k of ['DATABASE_URL', 'DB_HOST', 'DB_USER', 'DB_NAME', 'DB_PASSWORD', 'DB_PORT', 'DB_SSL']) delete process.env[k];
    Object.assign(process.env, { DB_HOST: 'localhost', DB_USER: 'u', DB_NAME: 'd', DB_PASSWORD: 'p@ss:w/rd#1' });
    const local = connectionOptions();
    assert.equal(local.host, 'localhost');
    assert.equal(local.password, 'p@ss:w/rd#1');
    assert.equal(local.ssl, undefined);
  } finally {
    process.env = saved;
  }
});
