import { readFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { it, expect } from 'vitest';
import { claimCycle } from '../src/arena-staging/sie/cycles';

it('starts paused, serializes claims and never reopens a completed or expired key', async () => {
  const sql = new DatabaseSync(':memory:');
  try {
    for (const file of ['0001_arena_engineer', '0002_sie_cycles']) {
      sql.exec(readFileSync(`migrations/arena-staging/${file}.sql`, 'utf8'));
    }
    const db = {
      prepare: query => ({bind: (...args) => () => ({meta: sql.prepare(query).run(...args)})}),
      batch,
    };
    function batch(statements) {
      sql.exec('BEGIN');
      try { const results = statements.map(run => run()); sql.exec('COMMIT'); return results; }
      catch (err) { sql.exec('ROLLBACK'); throw err; }
    }
    const claim = async (key, now) => (await claimCycle(db, 'manual', key, now)).acquired;
    expect(await claim('a', 0)).toBe(false);
    sql.exec('UPDATE sie_control SET paused=0');
    expect(await claim('a', 0)).toBe(true);
    expect(await claim('b', 899999)).toBe(false);
    expect(await claim('a', 900000)).toBe(false);
    expect(await claim('b', 900000)).toBe(true);
    sql.exec("UPDATE sie_cycles SET state='completed' WHERE cycle_id='manual-b'");
    expect(await claim('b', 900001)).toBe(false);
    expect(await claim('c', 900001)).toBe(true);
  } finally { sql.close(); }
});
