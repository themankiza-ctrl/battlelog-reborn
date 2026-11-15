import { DatabaseSync } from 'node:sqlite';
import { mkdirSync, readFileSync, readdirSync, chmodSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { createHash } from 'node:crypto';

class Prepared {
  constructor(owner, sql, args=[]) { this.owner=owner; this.sql=sql; this.args=args; }
  bind(...args) { return new Prepared(this.owner,this.sql,args.map(v=>v instanceof ArrayBuffer?new Uint8Array(v):v)); }
  statement() { return this.owner.sql.prepare(this.sql); }
  async first(column) {
    const row=this.statement().get(...this.args);
    if (!row) return null;
    if (column!==undefined) { if (!(column in row)) throw new Error('D1_COLUMN_NOTFOUND'); return row[column]; }
    return row;
  }
  execute() {
    const before=this.owner.sql.prepare('SELECT total_changes() AS n').get().n;
    const results=this.statement().all(...this.args);
    const changes=Number(this.owner.sql.prepare('SELECT total_changes() AS n').get().n-before);
    return {success:true,results,meta:{changes,last_row_id:Number(this.owner.sql.prepare('SELECT last_insert_rowid() AS n').get().n),duration:0,rows_read:results.length,rows_written:changes}};
  }
  async all() { return this.execute(); }
  async run() { return this.execute(); }
  async raw(options) {
    const stmt=this.statement();
    if (typeof stmt.setReturnArrays!=='function') throw new Error('This Node.js build needs an update: SQLite setReturnArrays is required (Node 22.16+/24+).');
    stmt.setReturnArrays(true);
    const rows=stmt.all(...this.args);
    return options?.columnNames ? [stmt.columns().map(c=>c.name),...rows] : rows;
  }
}

export class NodeDatabase {
  constructor(filename, migrations) {
    this.filename=filename;
    if (filename!==':memory:') mkdirSync(dirname(filename),{recursive:true,mode:0o700});
    this.sql=new DatabaseSync(filename);
    if (filename!==':memory:') chmodSync(filename,0o600);
    this.sql.exec('PRAGMA foreign_keys=ON; PRAGMA busy_timeout=5000; PRAGMA journal_mode=WAL; PRAGMA synchronous=NORMAL;');
    this.sql.exec('CREATE TABLE IF NOT EXISTS reborn_node_migrations(name TEXT PRIMARY KEY, hash TEXT NOT NULL, applied INTEGER NOT NULL)');
    if (migrations) this.migrate(migrations);
  }
  migrate(directory) {
    for (const name of readdirSync(directory).filter(x=>/^\d+_.+\.sql$/.test(x)).sort()) {
      const source=readFileSync(join(directory,name),'utf8');
      const hash=createHash('sha256').update(source).digest('hex');
      this.sql.exec('BEGIN IMMEDIATE');
      try {
        const old=this.sql.prepare('SELECT hash FROM reborn_node_migrations WHERE name=?').get(name);
        if (old && old.hash!==hash) throw new Error('An applied database migration was changed: '+name);
        if (!old) {
          this.sql.exec(source);
          this.sql.prepare('INSERT INTO reborn_node_migrations VALUES(?,?,?)').run(name,hash,Date.now());
        }
        this.sql.exec('COMMIT');
      } catch (e) { this.sql.exec('ROLLBACK'); throw e; }
    }
  }
  prepare(sql) { return new Prepared(this,sql); }
  async batch(statements) {
    // No await while the transaction is open: concurrent HTTP requests cannot
    // interleave statements inside this atomic batch.
    this.sql.exec('BEGIN IMMEDIATE');
    try {
      const results=statements.map(s=>{if(!(s instanceof Prepared)||s.owner!==this)throw new Error('Invalid database batch');return s.execute();});
      this.sql.exec('COMMIT'); return results;
    } catch (e) { this.sql.exec('ROLLBACK'); throw e; }
  }
  async exec(sql) { this.sql.exec(sql); return {count:1,duration:0}; }
  close() { this.sql.close(); }
}
