import { getDb } from './db';
import { ensureSeed } from './seed';

const db = getDb();
const run = async () => {
  await ensureSeed(db);
};

run();
