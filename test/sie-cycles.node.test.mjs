import { readFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { it, expect } from 'vitest';
import { claimCycle, reconcileOverdueCycle } from '../src/arena-staging/sie/cycles';

it('starts paused, serializes claims and never reopens a completed or expired key', async () => {
  const sql = new DatabaseSync(':memory:');
  try {
    for (const file of ['0001_arena_engineer', '0002_sie_cycles']) {
      sql.exec(readFileSync(`migrations/arena-staging/${file}.sql`, 'utf8'));
    }
    const db = { prepare: query => ({bind: (...args) => ({
      first: () => sql.prepare(query).get(...args),
      run: () => ({meta: sql.prepare(query).run(...args)}),
    })}) };
    const claim = async (key, now) => (await claimCycle(db, 'manual', key, now)).acquired;
    const overdue = status => reconcileOverdueCycle(db, {get: async id => ({id, status: async () => ({status})})}, 900000);
    expect(await claim('a', 0)).toBe(false);
    sql.exec('UPDATE sie_control SET paused=0');
    const [manual, cron] = await Promise.all([claim('a', 0), claimCycle(db, 'cron', 'slot', 0)]);
    expect([manual, cron.acquired]).toEqual([true, false]);
    expect(await claim('a', 0)).toBe(false);
    expect(await claim('b', 899999)).toBe(false);
    for (const status of ['queued','running','waiting','waitingForPause','paused','rollingBack','unknown']) {
      expect(await overdue(status)).toBe(false);
      expect(await claim('b', 900000)).toBe(false);
    }
    await expect(reconcileOverdueCycle(db, {get: async () => { throw Error('unavailable'); }}, 900000)).rejects.toThrow();
    expect(await claim('b', 900000)).toBe(false);
    let resolveStatus;
    const delayed = reconcileOverdueCycle(db, {get: async id => ({id, status: () => new Promise(resolve => {resolveStatus = resolve;})})}, 900000);
    expect(await overdue('terminated')).toBe(true);
    expect(await claim('a', 900000)).toBe(false);
    expect(await claim('b', 900000)).toBe(true);
    resolveStatus({status:'complete'});
    expect(await delayed).toBe(false);
    expect(await claim('c', 900001)).toBe(false);
    sql.exec("UPDATE sie_cycles SET state='completed' WHERE cycle_id='manual-b'");
    expect(await claim('b', 900001)).toBe(false);
    expect(await claim('c', 900001)).toBe(true);
  } finally { sql.close(); }
});
