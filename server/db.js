import postgres from 'postgres';

let connection;
export function productionDatabase() {
  if (!process.env.DATABASE_URL || !process.env.ADMIN_PASSWORD || process.env.ADMIN_PASSWORD.length < 14) {
    throw new Error('Live configuration is incomplete.');
  }
  connection ??= postgres(process.env.DATABASE_URL, {
    ssl: process.env.DATABASE_CA_CERT
      ? { ca: process.env.DATABASE_CA_CERT, rejectUnauthorized: true }
      : 'verify-full',
    prepare: false, max: 1, idle_timeout: 10, connect_timeout: 10
  });
  const wrap = sql => (query, params = []) => sql.unsafe(query, params.map(value => Array.isArray(value) ? sql.array(value, 25) : value));
  return { query: wrap(connection), transaction: fn => connection.begin(sql => fn(wrap(sql))) };
}
