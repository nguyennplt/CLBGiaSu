import { AccountIndexError, ensureAccountIndexes } from './account-indexes.ts';
import { createRequire } from 'node:module';
import type { Database, StoreSession } from './database.ts';
import { tables } from './mapping.ts';

type Row = Record<string, unknown>;
type Table = keyof typeof tables;
interface Cursor {
  sort(spec: Row): Cursor;
  project(spec: Row): Cursor;
  limit(n: number): Cursor;
  next(): Promise<Row | null>;
  toArray(): Promise<Row[]>;
}
interface Collection {
  find(query: Row, opts: Row): Cursor;
  findOne(query: Row, opts: Row): Promise<Row | null>;
  insertOne(doc: Row, opts?: Row): Promise<unknown>;
  replaceOne(query: Row, doc: Row, opts?: Row): Promise<unknown>;
  updateOne(query: Row, updates: Row, opts?: Row): Promise<unknown>;
  updateMany(query: Row, updates: Row, opts?: Row): Promise<unknown>;
  findOneAndUpdate(query: Row, updates: Row, opts: Row): Promise<Row | null>;
  deleteOne(query: Row): Promise<unknown>;
  countDocuments(query: Row): Promise<number>;
  distinct(key: string, query: Row): Promise<unknown[]>;
  aggregate(pipeline: Row[]): unknown;
}

// API identifiers are business keys (MA_*). The BSON _id stays private to MongoDB.
export function mapping(table: Table) {
  const fields: Record<string, string> = tables[table].fields;
  const entries = Object.entries(fields);
  function column(key: string) {
    if (!Object.hasOwn(fields, key)) throw new Error('Unknown field ' + table + '.' + key);
    return fields[key];
  }
  function children(key: string) {
    return entries.filter(([path]) => path.startsWith(key + '.'));
  }
  function encode(doc: Row, clear?: Row) {
    const out: Row = {};
    function assign(key: string, value: unknown) {
      if (value !== undefined) out[key] = value;
      else if (clear) clear[key] = '';
    }
    for (const [key, value] of Object.entries(doc)) {
      const nested = children(key);
      if (!nested.length) assign(column(key), value);
      else for (const [path, name] of nested) assign(name, (value as Row | undefined)?.[path.slice(key.length + 1)]);
    }
    return out;
  }
  function decode(doc: Row | null) {
    if (!doc) return null;
    const out: Row = {};
    if (fields.createdAt === 'NGAY_TAO' && !Object.hasOwn(doc, 'NGAY_TAO') && Object.hasOwn(doc, 'TAO_LUC')) {
      out.createdAt = doc.TAO_LUC;
    }
    for (const [path, name] of entries) {
      if (!Object.hasOwn(doc, name)) continue;
      const [key, child] = path.split('.');
      if (child) ((out[key] ??= {}) as Row)[child] = doc[name];
      else out[key] = doc[name];
    }
    return out;
  }
  function filter(query: Row): Row {
    const out: Row = {};
    for (const [key, value] of Object.entries(query)) {
      if (['$or', '$and', '$nor'].includes(key)) out[key] = (value as Row[]).map(filter);
      else if (key === 'lesson') out[column('lesson.startOn')] = value;
      else out[column(key)] = value;
    }
    return out;
  }
  function spec(input: Row) {
    const out: Row = {};
    for (const [key, value] of Object.entries(input)) {
      const nested = children(key);
      if (nested.length) for (const [,name] of nested) out[name] = value;
      else out[column(key)] = value;
    }
    return out;
  }
  function options(input: Row = {}) {
    const out = { ...input };
    if (input.projection) out.projection = spec(input.projection as Row);
    if (input.sort) out.sort = spec(input.sort as Row);
    return out;
  }
  function update(input: Row) {
    const unset: Row = {};
    const out: Row = {};
    for (const [op, data] of Object.entries(input)) {
      const part = encode(data as Row, op === '$set' ? unset : undefined);
      if (Object.keys(part).length) out[op] = part;
    }
    if (Object.keys(unset).length) out.$unset = { ...out.$unset as Row, ...unset };
    return out;
  }
  function groupExpr(expr: unknown): unknown {
    if (typeof expr === 'string' && expr.startsWith('$')) return '$' + column(expr.slice(1));
    if (expr && typeof expr === 'object') return Object.fromEntries(
      Object.entries(expr).map(([k,v]) => [k, groupExpr(v)]));
    return expr;
  }
  // The report's project and sort after grouping refer to result aliases.
  function pipeline(stages: Row[]) {
    return stages.map(stage => {
      if (stage.$match) return { $match: filter(stage.$match as Row) };
      if (stage.$group) return { $group: groupExpr(stage.$group) };
      return stage;
    });
  }
  return { column, encode, decode, filter, spec, options, update, pipeline };
}

export function mappedCollection(table: Table, raw: Collection) {
  const m = mapping(table);
  return {
    find(query: Row = {}, opts?: Row) {
      const cursor = raw.find(m.filter(query), m.options(opts));
      return {
        sort(order: Row) { cursor.sort(m.spec(order)); return this; },
        limit(n: number) { cursor.limit(n); return this; },
        project(proj: Row) { cursor.project(m.spec(proj)); return this; },
        async toArray() { return (await cursor.toArray()).map(m.decode); },
        async next() { return m.decode(await cursor.next()); },
      };
    },
    async findOne(query: Row = {}, opts?: Row) { return m.decode(await raw.findOne(m.filter(query), m.options(opts))); },
    insertOne(doc: Row, opts?: Row) { return raw.insertOne(m.encode(doc), opts); },
    replaceOne(q: Row, d: Row, opts?: Row) { return raw.replaceOne(m.filter(q), m.encode(d), opts); },
    updateOne(q: Row, u: Row, opts?: Row) { return raw.updateOne(m.filter(q), m.update(u), opts); },
    updateMany(q: Row, u: Row, opts?: Row) { return raw.updateMany(m.filter(q), m.update(u), opts); },
    async findOneAndUpdate(q: Row, u: Row, opts?: Row) {
      return m.decode(await raw.findOneAndUpdate(m.filter(q), m.update(u), { ...opts, includeResultMetadata: false }));
    },
    deleteOne(q: Row) { return raw.deleteOne(m.filter(q)); },
    countDocuments(q: Row = {}) { return raw.countDocuments(m.filter(q)); },
    distinct(key: string, q: Row = {}) { return raw.distinct(m.column(key), m.filter(q)); },
    aggregate(stages: Row[]) { return raw.aggregate(m.pipeline(stages)); },
  };
}

// Run explicitly through db:indexes, never on ordinary startup or in demo mode.
export async function migrateCreationDates(db: import('mongodb').Db) {
  for (const { collection, fields } of Object.values(tables)) {
    if (!('createdAt' in fields) || fields.createdAt !== 'NGAY_TAO') continue;
    const records = db.collection(collection);
    const result = await records.updateMany(
      { TAO_LUC: { $exists: true }, NGAY_TAO: { $exists: false } },
      { $rename: { TAO_LUC: 'NGAY_TAO' } },
    );
    if (result.modifiedCount) console.log(collection, 'đã đổi tên trường ngày tạo cho', result.modifiedCount, 'bản ghi.');
    if (await records.findOne({ TAO_LUC: { $exists: true }, NGAY_TAO: { $exists: true } }, { projection: { _id: 1 } })) {
      console.warn(collection, 'có bản ghi chứa cả TAO_LUC và NGAY_TAO. Giữ nguyên cả hai để kiểm tra.');
    }
  }
}

const databaseName = 'CLB_GIA_SU';
const cluster = 'clbgiasu.2znds9w.mongodb.net';
export async function connectMongo({ initialize = false } = {}): Promise<Database> {
  let uri = process.env.MONGODB_URI?.trim();
  const { MONGODB_USER: user, MONGODB_PASSWORD: password } = process.env;
  if (!uri && user && password) uri = 'mongodb+srv://' + encodeURIComponent(user) + ':' +
    encodeURIComponent(password) + '@' + cluster + '/?retryWrites=true&w=majority&appName=CLBGiaSu';
  if (!uri || /[<>]/.test(uri)) throw new Error('Thiếu cấu hình MongoDB hoặc còn giá trị mẫu. Tạo .env từ .env.example nếu chưa có, rồi điền MONGODB_URI. Xem README.md hoặc chạy npm run demo.');
  if (process.env.MONGODB_DB && process.env.MONGODB_DB !== databaseName) throw new Error('Tên CSDL phải là CLB_GIA_SU.');
  const require = createRequire(import.meta.url);
  let cleanup: (() => Promise<void>) | undefined;
  try {
    const { MongoClient } = require('mongodb');
    const client = new MongoClient(uri, { serverSelectionTimeoutMS: 12000, maxPoolSize: 10, ignoreUndefined: true });
    cleanup = () => client.close();
    await client.connect();
    const db = client.db(databaseName);
    const ping = async () => { await db.command({ ping: 1 }); return { ok: 1 }; };
    await ping();
    const names = new Set((await db.listCollections({}, { nameOnly: true }).toArray()).map((row: Row) => row.name));
    const missing = Object.values(tables).filter(t => !names.has(t.collection));
    if (initialize) {
      for (const { collection } of missing) {
        try {
          await db.createCollection(collection);
        } catch (error) {
          // Another initializer may have created the same collection.
          if ((error as { code?: number }).code !== 48) throw error;
        }
      }
    } else if (missing.length) throw new MissingTables(missing.map(t => t.collection).join(', '));
    await ensureAccountIndexes(db);
    if (initialize) await migrateCreationDates(db);
    await db.collection('TAI_KHOAN').findOne({}, { projection: { _id: 1 } });
    const collections = Object.fromEntries((Object.keys(tables) as Table[]).map(key =>
      [key, mappedCollection(key, db.collection(tables[key].collection))]));
    return {
      ...collections,
      db: { command: ping, storage: 'mongodb', name: databaseName },
      client: { close: () => client.close() },
      _runTx<T>(operation: (session: StoreSession) => Promise<T>) {
        return client.withSession((session: { withTransaction(fn: () => Promise<T>): Promise<T> }) =>
          session.withTransaction(() => operation(session)));
      },
    } as unknown as Database;
  } catch (error) {
    await cleanup?.().catch(() => undefined);
    const code = (error as { code?: string | number }).code;
    if (error instanceof AccountIndexError) throw error;
    if (error instanceof MissingTables) throw new Error('Chạy npm run db:indexes để tạo các collection còn thiếu trong CLB_GIA_SU: ' + error.message);
    if (code === 'MODULE_NOT_FOUND') throw new Error('Thiếu thư viện MongoDB. Hãy chạy npm install.');
    if (code === 18 || code === 8000) throw new Error('MongoDB từ chối đăng nhập. Kiểm tra Database User và mật khẩu.');
    if (code === 13) throw new Error('Database User cần quyền readWrite trên CLB_GIA_SU.');
    throw new Error('Không kết nối được MongoDB. Kiểm tra MONGODB_URI, dịch vụ MongoDB trên máy hoặc IP Access List trên Atlas.');
  }
}
class MissingTables extends Error {}
