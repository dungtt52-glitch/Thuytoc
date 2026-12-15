import path from 'node:path';
import fs from 'node:fs';
import EmbeddedPostgres from 'embedded-postgres';

const DATA_DIR = path.resolve(process.cwd(), '../../.pg-embedded/data');
const DB_NAME = 'thuytoc_db';
const DB_USER = 'thuytoc';
const DB_PASS = 'thuytoc_dev_pass';
const DB_PORT = Number(process.env.PG_PORT || 5432);

async function run() {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  const isInitialized = fs.existsSync(path.join(DATA_DIR, 'PG_VERSION'));

  const pg = new EmbeddedPostgres({
    databaseDir: DATA_DIR,
    user: DB_USER,
    password: DB_PASS,
    port: DB_PORT,
    persistent: true,
    initdbFlags: ['-E', 'UTF8', '--locale=C'],
  });

  if (!isInitialized) {
    console.log(`[LocalPG] Initializing native PostgreSQL 16 cluster at ${DATA_DIR}...`);
    await pg.initialise();
  }

  console.log(`[LocalPG] Starting native PostgreSQL 16 on localhost:${DB_PORT}...`);
  await pg.start();

  try {
    await pg.createDatabase(DB_NAME);
    console.log(`[LocalPG] Created database "${DB_NAME}".`);
  } catch (err) {
    if (!String(err?.message || err).includes('already exists')) {
      console.log(`[LocalPG] Database "${DB_NAME}" already exists (ready).`);
    }
  }

  console.log(`[LocalPG] READY -> postgresql://${DB_USER}:${DB_PASS}@localhost:${DB_PORT}/${DB_NAME}?schema=public`);

  const shutdown = async () => {
    console.log('\n[LocalPG] Stopping PostgreSQL gracefully...');
    await pg.stop();
    process.exit(0);
  };
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

run().catch((err) => {
  console.error('[LocalPG] Fatal error:', err);
  process.exit(1);
});
