import { DatabaseSync } from 'node:sqlite';
import { mkdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { DEFAULT_FILTERS } from './domain.js';

export class Store {
  constructor(directory = './data') {
    if (directory !== ':memory:') mkdirSync(directory, { recursive:true });
    this.db = new DatabaseSync(directory === ':memory:' ? directory : resolve(directory, 'jobs.sqlite'));
    this.db.exec(`PRAGMA journal_mode=WAL;
      CREATE TABLE IF NOT EXISTS users (id TEXT PRIMARY KEY, filters TEXT NOT NULL, alerts INTEGER NOT NULL DEFAULT 0);
      CREATE TABLE IF NOT EXISTS saved (user_id TEXT, job_id TEXT, job TEXT NOT NULL, PRIMARY KEY(user_id,job_id));
      CREATE TABLE IF NOT EXISTS delivered (user_id TEXT, job_id TEXT, PRIMARY KEY(user_id,job_id));
      CREATE TABLE IF NOT EXISTS cache (source TEXT PRIMARY KEY, timestamp INTEGER, jobs TEXT NOT NULL);
      CREATE TABLE IF NOT EXISTS meta (key TEXT PRIMARY KEY, value TEXT NOT NULL);`);
    this.db.exec('CREATE TABLE IF NOT EXISTS career_profiles (user_id TEXT PRIMARY KEY, data TEXT NOT NULL, updated_at TEXT NOT NULL);');
  }
  user(id) {
    id = String(id);
    this.db.prepare('INSERT OR IGNORE INTO users(id,filters) VALUES (?,?)').run(id, JSON.stringify(DEFAULT_FILTERS));
    const u = this.db.prepare('SELECT * FROM users WHERE id=?').get(id);
    return { id, filters:{ ...DEFAULT_FILTERS, ...JSON.parse(u.filters) }, alerts:!!u.alerts };
  }
  setFilters(id, filters) { this.user(id); this.db.prepare('UPDATE users SET filters=? WHERE id=?').run(JSON.stringify(filters), String(id)); }
  setAlerts(id, on) { this.user(id); this.db.prepare('UPDATE users SET alerts=? WHERE id=?').run(Number(on),String(id)); }
  careerProfile(id){const row=this.db.prepare('SELECT data,updated_at FROM career_profiles WHERE user_id=?').get(String(id));return row?{profile:JSON.parse(row.data),updatedAt:row.updated_at}:null;}
  setCareerProfile(id,profile){this.user(id);const updatedAt=new Date().toISOString();this.db.prepare('INSERT OR REPLACE INTO career_profiles VALUES(?,?,?)').run(String(id),JSON.stringify(profile),updatedAt);return {profile,updatedAt};}
  subscribers() { return this.db.prepare('SELECT id FROM users WHERE alerts=1').all().map(u => this.user(u.id)); }
  toggleSaved(id, job) {
    if (this.isSaved(id, job.id)) { this.db.prepare('DELETE FROM saved WHERE user_id=? AND job_id=?').run(String(id),job.id); return false; }
    this.db.prepare('INSERT INTO saved VALUES(?,?,?)').run(String(id),job.id,JSON.stringify(job)); return true;
  }
  isSaved(id, jobId) { return !!this.db.prepare('SELECT 1 FROM saved WHERE user_id=? AND job_id=?').get(String(id),jobId); }
  saved(id) { return this.db.prepare('SELECT job FROM saved WHERE user_id=? ORDER BY rowid DESC').all(String(id)).map(r => JSON.parse(r.job)); }
  setSaved(id,job,saved) {if(saved)this.db.prepare('INSERT OR IGNORE INTO saved VALUES(?,?,?)').run(String(id),job.id,JSON.stringify(job));else this.db.prepare('DELETE FROM saved WHERE user_id=? AND job_id=?').run(String(id),job.id);return !!saved;}
  seen(id, jobId) { return !!this.db.prepare('SELECT 1 FROM delivered WHERE user_id=? AND job_id=?').get(String(id),jobId); }
  markSeen(id, jobs) {
    this.db.exec('BEGIN');
    try { const q = this.db.prepare('INSERT OR IGNORE INTO delivered VALUES(?,?)'); for (const j of jobs) q.run(String(id),j.id); this.db.exec('COMMIT'); }
    catch (e) { this.db.exec('ROLLBACK'); throw e; }
  }
  cache(key) { const row = this.db.prepare('SELECT * FROM cache WHERE source=?').get(key); return row ? { timestamp:Number(row.timestamp), jobs:JSON.parse(row.jobs) } : null; }
  setCache(key,jobs,timestamp = Date.now()) { this.db.prepare('INSERT OR REPLACE INTO cache VALUES(?,?,?)').run(key,timestamp,JSON.stringify(jobs)); }
  meta(key) { return this.db.prepare('SELECT value FROM meta WHERE key=?').get(key)?.value; }
  setMeta(key,value) { this.db.prepare('INSERT OR REPLACE INTO meta VALUES(?,?)').run(key,String(value)); }
  deleteUser(id) {
    this.db.exec('BEGIN');
    try { for (const table of ['saved','delivered','career_profiles']) this.db.prepare(`DELETE FROM ${table} WHERE user_id=?`).run(String(id)); this.db.prepare('DELETE FROM users WHERE id=?').run(String(id)); this.db.exec('COMMIT'); }
    catch(e) { this.db.exec('ROLLBACK'); throw e; }
  }
  close() { this.db.close(); }
}
