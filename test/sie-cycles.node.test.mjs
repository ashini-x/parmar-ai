import { readFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { it, expect } from 'vitest';
import { claimCycle, dispatchCycle, reconcileOverdueCycle } from '../src/arena-staging/sie/cycles';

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

import { reserveInference, finishReservation } from '../src/arena-staging/sie/budgets';

function budgetFixture(approved = true) {
  const sql = new DatabaseSync(':memory:');
  for (const migration of ['0001_arena_engineer', '0002_sie_cycles', '0003_sie_budget_reservations']) {
    sql.exec(readFileSync(`migrations/arena-staging/${migration}.sql`, 'utf8'));
  }
  if (approved) sql.exec('INSERT INTO sie_budget_policy VALUES(1,100,100,60,60,1,4,2,2)');
  sql.exec("UPDATE sie_control SET paused=0; INSERT INTO sie_cycles VALUES('c','manual',0,100,'active')");
  const db = {prepare: q => ({bind: (...args) => ({run: () => ({meta: sql.prepare(q).run(...args)})})})};
  const reserve = async (id, model='lab/m', tokens=1, microUsd=1, now=1) =>
    (await reserveInference(db, {cycleId:'c', reservationId:id, modelId:model, tokens, microUsd, now})).admitted;
  const finish = (id, outcome='settled') => finishReservation(db,'c',id,outcome,2);
  return {sql,reserve,finish};
}

it('requires a previously approved cycle budget, not just resume', async () => {
  const {sql,reserve}=budgetFixture(false);
  try {
    expect(await reserve('r')).toBe(false);
    sql.exec('INSERT INTO sie_budget_policy VALUES(1,100,100,60,60,1,4,2,2)');
    expect(await reserve('r')).toBe(false);
  } finally {sql.close();}
});

it('pins limits and never refunds uncertain spend or authorizes a replay', async () => {
  const {sql,reserve,finish}=budgetFixture();
  try {
    sql.exec('UPDATE sie_budget_policy SET max_model_micro_usd=600');
    expect(await reserve('too-expensive','lab/m',1,61)).toBe(false);
    expect(await reserve('too-large','lab/m',61)).toBe(false);
    expect(await Promise.all([reserve('a','lab/m',40,50), reserve('b')])).toEqual([true,false]);
    expect(await finish('a','released')).toBe(true);
    expect(await finish('a')).toBe(false);
    expect(await reserve('a')).toBe(false);
    expect(await reserve('b','lab/m',21,1)).toBe(false);
    expect(await reserve('b','lab/m',20,11)).toBe(false);
    expect(await reserve('b','lab/m',20,10)).toBe(true);
    expect(await finish('b')).toBe(true);
    expect(await reserve('c','lab/n',41,40)).toBe(false);
    expect(await reserve('c','lab/n',40,41)).toBe(false);
    expect(await reserve('c','lab/n',40,40)).toBe(true);
  } finally {sql.close();}
});

it('enforces request count, model count, pause, lease state and deadline independently', async () => {
  const {sql,reserve,finish}=budgetFixture();
  try {
    sql.exec('UPDATE sie_control SET paused=1');
    expect(await reserve('r')).toBe(false);
    sql.exec('UPDATE sie_control SET paused=0');
    expect(await reserve('expired','m',1,1,100)).toBe(false);
    for (const id of ['r1','r2']) {expect(await reserve(id)).toBe(true); await finish(id);}
    expect(await reserve('r3')).toBe(false);
    expect(await reserve('r3','n')).toBe(true); await finish('r3');
    expect(await reserve('r4','other')).toBe(false);
    expect(await reserve('r4','n')).toBe(true); await finish('r4');
    expect(await reserve('r5','n')).toBe(false);
    await expect(reserve('bad','n',0)).rejects.toThrow();
    sql.exec("UPDATE sie_cycles SET state='failed'");
    expect(await reserve('later')).toBe(false);
  } finally {sql.close();}
});

it('recovers a claimed cycle and ambiguous creation without replacing the instance', async () => {
  const sql = new DatabaseSync(':memory:');
  try {
    sql.exec(readFileSync('migrations/arena-staging/0002_sie_cycles.sql','utf8'));
    const db = {prepare: q => ({bind: (...args) => ({first: () => sql.prepare(q).get(...args),
      run: () => ({meta: sql.prepare(q).run(...args)})})})};
    const ids = new Set();
    let calls = 0, status = 'unknown';
    const workflows = { create: async ({id, params}) => {
      expect(params.cycleId).toBe(id); calls++; ids.add(id); throw Error('lost response or duplicate');
    }, get: async id => ({id, status: async () => ({status})}) };
    const dispatch = key => dispatchCycle(db, workflows, 'manual', key, 1);
    expect((await dispatch('a')).dispatched).toBe(false);
    sql.exec('UPDATE sie_control SET paused=0');
    await claimCycle(db,'manual','a',0); // process stopped before Workflow RPC
    expect((await dispatch('b')).dispatched).toBe(false);
    await expect(dispatch('a')).rejects.toThrow('unconfirmed');
    status = 'running';
    expect((await dispatch('a')).dispatched).toBe(true);
    expect([...ids]).toEqual(['manual-a']);
    sql.exec("UPDATE sie_cycles SET state='completed'");
    expect((await dispatch('a')).dispatched).toBe(false);
    expect(calls).toBe(2);
  } finally {sql.close();}
});

import { inspectCycleGate } from '../src/sie/store';

it('persists control-only outcomes for the exact admitted instance and replays them', async () => {
  const sql = new DatabaseSync(':memory:');
  try {
    for (const file of ['0002_sie_cycles','0003_sie_budget_reservations']) sql.exec(readFileSync(`migrations/arena-staging/${file}.sql`,'utf8'));
    const db = {prepare:q=>({bind:(...args)=>({first:()=>sql.prepare(q).get(...args),run:()=>({meta:sql.prepare(q).run(...args)})})})};
    const run = (key, now=2) => inspectCycleGate(db,'manual-'+key,now);
    const claim = key => claimCycle(db,'manual',key,1);
    await expect(run('missing')).rejects.toThrow('No terminal admitted');
    sql.exec('UPDATE sie_control SET paused=0');
    await claim('denied'); expect((await run('denied')).state).toBe('failed');
    sql.exec('INSERT INTO sie_budget_policy VALUES(1,10,10,10,10,1,1,1,1)');
    await claim('paused'); sql.exec('UPDATE sie_control SET paused=1');
    expect((await run('paused')).state).toBe('failed'); sql.exec('UPDATE sie_control SET paused=0');
    await claim('expired'); expect((await run('expired',900001)).state).toBe('expired');
    await claim('inspection'); const receipt = await run('inspection');
    expect(receipt).toEqual({cycleId:'manual-inspection',state:'completed',mode:'control_only',providerCalls:0});
    expect(await run('inspection',900001)).toEqual(receipt);
    expect(sql.prepare('SELECT count(*) AS n FROM sie_inference_reservations').get().n).toBe(0);
  } finally {sql.close();}
});
