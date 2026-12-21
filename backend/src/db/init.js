import { initDatabase, pool } from '../config/db.js';

initDatabase()
  .then(async () => {
    console.log('[DB Init] Done');
    await pool.end();
    process.exit(0);
  })
  .catch(async (err) => {
    console.error('[DB Init] Failed:', err);
    await pool.end();
    process.exit(1);
  });

