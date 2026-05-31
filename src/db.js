import pg from "pg";

const { Pool } = pg;

export const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  max: 10,
  idleTimeoutMillis: 30000
});

export async function migrate() {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS drips (
      id           BIGSERIAL PRIMARY KEY,
      address      TEXT NOT NULL,
      ip           TEXT NOT NULL,
      tx_hash      TEXT,
      amount_wei   NUMERIC NOT NULL,
      created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
  `);
  await pool.query(`CREATE INDEX IF NOT EXISTS idx_drips_address_time ON drips (LOWER(address), created_at DESC);`);
  await pool.query(`CREATE INDEX IF NOT EXISTS idx_drips_ip_time ON drips (ip, created_at DESC);`);
}

export async function getLastDripForAddress(address) {
  const r = await pool.query(
    `SELECT created_at FROM drips WHERE LOWER(address) = LOWER($1) ORDER BY created_at DESC LIMIT 1`,
    [address]
  );
  return r.rows[0]?.created_at || null;
}

export async function countDripsForIpToday(ip) {
  const r = await pool.query(
    `SELECT COUNT(*)::int AS n FROM drips WHERE ip = $1 AND created_at > NOW() - INTERVAL '24 hours'`,
    [ip]
  );
  return r.rows[0].n;
}

export async function recordDrip({ address, ip, txHash, amountWei }) {
  await pool.query(
    `INSERT INTO drips (address, ip, tx_hash, amount_wei) VALUES ($1, $2, $3, $4)`,
    [address.toLowerCase(), ip, txHash, amountWei.toString()]
  );
}

export async function getStats() {
  const r = await pool.query(`
    SELECT
      COUNT(*)::int AS total_drips,
      COUNT(*) FILTER (WHERE created_at > NOW() - INTERVAL '24 hours')::int AS drips_24h,
      COUNT(DISTINCT LOWER(address))::int AS unique_addresses
    FROM drips
  `);
  return r.rows[0];
}
