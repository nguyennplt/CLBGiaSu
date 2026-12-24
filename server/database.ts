import type {
  Application, Assignment, Declaration, Disbursement, Incident, Parent,
  Receipt, RefundCase, StatusEntry, TutorProfile, TutoringRequest, User,
} from '../shared/domain.ts';

export interface Account extends User {
  username?: string;
  email?: string;
  phone?: string;
  passwordHash: string;
  locked: boolean;
  createdAt?: Date;
}

export interface SessionRecord {
  _id: string;
  accountId: string;
  expiresAt: Date;
}

export type StoreSession = object;
export type Filter<T> = Record<string, unknown> & Partial<Record<keyof T, unknown>>;

export class DuplicateKeyError extends Error {
  code = 11000;
  constructor(message = 'Duplicate key') {
    super(message);
    this.name = 'DuplicateKeyError';
  }
}

type SortSpec = Record<string, 1 | -1>;
type ProjectionSpec = Record<string, 0 | 1>;
interface FindOptions {
  sort?: SortSpec;
  limit?: number;
  projection?: ProjectionSpec;
  collation?: { locale: string; strength?: number };
  session?: StoreSession;
}
interface UpdateOptions {
  upsert?: boolean;
  returnDocument?: 'before' | 'after';
  session?: StoreSession;
}
type UniqueRule<T> = (doc: T) => string | undefined;

function getPath(obj: unknown, path: string): unknown {
  let cur = obj;
  for (const part of path.split('.')) {
    if (cur == null || typeof cur !== 'object') return undefined;
    cur = (cur as Record<string, unknown>)[part];
  }
  return cur;
}

function setPath(obj: Record<string, unknown>, path: string, value: unknown) {
  const parts = path.split('.');
  let cur = obj;
  for (let i = 0; i < parts.length - 1; i++) {
    const key = parts[i];
    if (cur[key] == null || typeof cur[key] !== 'object') cur[key] = {};
    cur = cur[key] as Record<string, unknown>;
  }
  cur[parts.at(-1)!] = value;
}

function equalValues(a: unknown, b: unknown, viCaseInsensitive: boolean): boolean {
  if (a instanceof Date && b instanceof Date) return a.getTime() === b.getTime();
  if (viCaseInsensitive && typeof a === 'string' && typeof b === 'string') {
    return a.localeCompare(b, 'vi', { sensitivity: 'accent' }) === 0;
  }
  return a === b;
}

function compareValues(a: unknown, b: unknown): number {
  if (a === b) return 0;
  if (a == null) return -1;
  if (b == null) return 1;
  if (a instanceof Date && b instanceof Date) return a.getTime() - b.getTime();
  if (typeof a === 'number' && typeof b === 'number') return a - b;
  return String(a).localeCompare(String(b));
}

function matchesCondition(actual: unknown, expected: unknown, viCI: boolean): boolean {
  if (expected && typeof expected === 'object' && !(expected instanceof Date) && !Array.isArray(expected)) {
    const ops = expected as Record<string, unknown>;
    const keys = Object.keys(ops);
    if (keys.length > 0 && keys.every(k => k.startsWith('$'))) {
      for (const [op, target] of Object.entries(ops)) {
        if (op === '$in') {
          if (!Array.isArray(target) || !target.some(v => equalValues(actual, v, viCI))) return false;
        } else if (op === '$ne') {
          if (equalValues(actual, target, viCI)) return false;
        } else if (op === '$gt') {
          if (actual == null || compareValues(actual, target) <= 0) return false;
        } else if (op === '$gte') {
          if (actual == null || compareValues(actual, target) < 0) return false;
        } else if (op === '$lte') {
          if (actual == null || compareValues(actual, target) > 0) return false;
        } else if (op === '$exists') {
          const exists = actual !== undefined;
          if (exists !== Boolean(target)) return false;
        } else if (op === '$type') {
          if (target === 'string' && typeof actual !== 'string') return false;
        }
      }
      return true;
    }
  }
  return equalValues(actual, expected, viCI);
}

function matchesFilter(doc: Record<string, unknown>, filter: Record<string, unknown>, viCI = false): boolean {
  for (const [key, value] of Object.entries(filter)) {
    if (key === '$or') {
      if (!Array.isArray(value) || !value.some(branch => matchesFilter(doc, branch as Record<string, unknown>, viCI))) return false;
      continue;
    }
    if (!matchesCondition(getPath(doc, key), value, viCI)) return false;
  }
  return true;
}

function applyProjection<T>(doc: Record<string, unknown>, projection?: ProjectionSpec): T {
  const copy = structuredClone(doc);
  if (!projection || Object.keys(projection).length === 0) return copy as T;
  const values = Object.values(projection);
  const inclusive = values.some(v => v === 1);
  if (inclusive) {
    const out: Record<string, unknown> = {};
    if (projection._id !== 0 && '_id' in copy) out._id = copy._id;
    for (const [key, flag] of Object.entries(projection)) {
      if (flag === 1 && key in copy) out[key] = copy[key];
    }
    return out as T;
  }
  for (const [key, flag] of Object.entries(projection)) {
    if (flag === 0) delete copy[key];
  }
  return copy as T;
}

function applyUpdate(doc: Record<string, unknown>, update: Record<string, unknown>) {
  if (update.$set && typeof update.$set === 'object') {
    for (const [key, value] of Object.entries(update.$set as Record<string, unknown>)) {
      setPath(doc, key, structuredClone(value));
    }
  }
  if (update.$inc && typeof update.$inc === 'object') {
    for (const [key, delta] of Object.entries(update.$inc as Record<string, number>)) {
      const current = Number(getPath(doc, key) ?? 0);
      setPath(doc, key, current + delta);
    }
  }
}

class MemoryCursor<T> {
  private rows: Record<string, unknown>[];
  private sortSpec?: SortSpec;
  private projectionSpec?: ProjectionSpec;
  private limitCount?: number;

  constructor(rows: Record<string, unknown>[], options?: FindOptions) {
    this.rows = rows;
    this.sortSpec = options?.sort;
    this.projectionSpec = options?.projection;
    this.limitCount = options?.limit;
  }

  sort(spec: SortSpec) {
    this.sortSpec = spec;
    return this;
  }

  project<R = T>(spec: ProjectionSpec): MemoryCursor<R> {
    this.projectionSpec = spec;
    return this as unknown as MemoryCursor<R>;
  }

  limit(n: number) {
    this.limitCount = n;
    return this;
  }

  async toArray(): Promise<T[]> {
    let list = [...this.rows];
    if (this.sortSpec) {
      const entries = Object.entries(this.sortSpec);
      list.sort((a, b) => {
        for (const [field, dir] of entries) {
          const diff = compareValues(getPath(a, field), getPath(b, field));
          if (diff !== 0) return diff * dir;
        }
        return 0;
      });
    }
    if (this.limitCount !== undefined) list = list.slice(0, this.limitCount);
    return list.map(row => applyProjection<T>(row, this.projectionSpec));
  }

  async next(): Promise<T | null> {
    const items = await this.limit(1).toArray();
    return items[0] ?? null;
  }
}

export class MemoryCollection<T extends { _id: string }> {
  rows: T[] = [];
  private uniqueRules: UniqueRule<T>[];

  constructor(uniqueRules: UniqueRule<T>[] = []) {
    this.uniqueRules = uniqueRules;
  }

  private assertUnique(candidate: T, ignoreId?: string) {
    for (const other of this.rows) {
      if (other._id === ignoreId) continue;
      if (other._id === candidate._id) throw new DuplicateKeyError('Duplicate _id');
      for (const rule of this.uniqueRules) {
        const a = rule(candidate);
        const b = rule(other);
        if (a !== undefined && b !== undefined && a === b) {
          throw new DuplicateKeyError('Duplicate unique field: ' + a);
        }
      }
    }
  }

  find(filter: Filter<T> = {}, options?: FindOptions): MemoryCursor<T> {
    const viCI = options?.collation?.locale === 'vi';
    const matched = this.rows.filter(row => matchesFilter(row as unknown as Record<string, unknown>, filter, viCI));
    return new MemoryCursor<T>(matched as unknown as Record<string, unknown>[], options);
  }

  async findOne(filter: Filter<T> = {}, options?: FindOptions): Promise<T | null> {
    const viCI = options?.collation?.locale === 'vi';
    const found = this.rows.find(row => matchesFilter(row as unknown as Record<string, unknown>, filter, viCI));
    return found ? applyProjection<T>(found as unknown as Record<string, unknown>, options?.projection) : null;
  }

  async insertOne(doc: T, _options?: { session?: StoreSession }) {
    const copy = structuredClone(doc);
    this.assertUnique(copy);
    this.rows.push(copy);
    return { insertedId: copy._id };
  }

  async updateOne(filter: Filter<T>, update: Record<string, unknown>, options?: UpdateOptions) {
    const idx = this.rows.findIndex(row => matchesFilter(row as unknown as Record<string, unknown>, filter));
    if (idx === -1) {
      if (options?.upsert && update.$setOnInsert) {
        const doc = structuredClone(update.$setOnInsert) as T;
        applyUpdate(doc as unknown as Record<string, unknown>, update);
        this.assertUnique(doc);
        this.rows.push(doc);
        return { matchedCount: 0, modifiedCount: 0, upsertedCount: 1 };
      }
      return { matchedCount: 0, modifiedCount: 0, upsertedCount: 0 };
    }
    const candidate = structuredClone(this.rows[idx]);
    applyUpdate(candidate as unknown as Record<string, unknown>, update);
    this.assertUnique(candidate, candidate._id);
    this.rows[idx] = candidate;
    return { matchedCount: 1, modifiedCount: 1, upsertedCount: 0 };
  }

  async updateMany(filter: Filter<T>, update: Record<string, unknown>, _options?: UpdateOptions) {
    let modified = 0;
    for (let i = 0; i < this.rows.length; i++) {
      if (!matchesFilter(this.rows[i] as unknown as Record<string, unknown>, filter)) continue;
      const candidate = structuredClone(this.rows[i]);
      applyUpdate(candidate as unknown as Record<string, unknown>, update);
      this.assertUnique(candidate, candidate._id);
      this.rows[i] = candidate;
      modified++;
    }
    return { matchedCount: modified, modifiedCount: modified };
  }

  async replaceOne(filter: Filter<T>, replacement: T, _options?: UpdateOptions) {
    const idx = this.rows.findIndex(row => matchesFilter(row as unknown as Record<string, unknown>, filter));
    if (idx === -1) return { matchedCount: 0, modifiedCount: 0 };
    const copy = structuredClone(replacement);
    this.assertUnique(copy, this.rows[idx]._id);
    this.rows[idx] = copy;
    return { matchedCount: 1, modifiedCount: 1 };
  }

  async findOneAndUpdate(filter: Filter<T>, update: Record<string, unknown>, options?: UpdateOptions): Promise<T | null> {
    const idx = this.rows.findIndex(row => matchesFilter(row as unknown as Record<string, unknown>, filter));
    if (idx === -1) {
      if (options?.upsert && update.$setOnInsert) {
        const doc = structuredClone(update.$setOnInsert) as T;
        applyUpdate(doc as unknown as Record<string, unknown>, update);
        this.assertUnique(doc);
        this.rows.push(doc);
        return options.returnDocument === 'after' ? structuredClone(doc) : null;
      }
      return null;
    }
    const before = structuredClone(this.rows[idx]);
    const after = structuredClone(this.rows[idx]);
    applyUpdate(after as unknown as Record<string, unknown>, update);
    this.assertUnique(after, after._id);
    this.rows[idx] = after;
    return options?.returnDocument === 'after' ? structuredClone(after) : before;
  }

  async deleteOne(filter: Filter<T>) {
    const idx = this.rows.findIndex(row => matchesFilter(row as unknown as Record<string, unknown>, filter));
    if (idx === -1) return { deletedCount: 0 };
    this.rows.splice(idx, 1);
    return { deletedCount: 1 };
  }

  async countDocuments(filter: Filter<T> = {}): Promise<number> {
    return this.rows.filter(row => matchesFilter(row as unknown as Record<string, unknown>, filter)).length;
  }

  async distinct(field: string, filter: Filter<T> = {}): Promise<unknown[]> {
    const values = new Set<unknown>();
    for (const row of this.rows) {
      if (matchesFilter(row as unknown as Record<string, unknown>, filter)) {
        const val = getPath(row, field);
        if (val !== undefined) values.add(val);
      }
    }
    return [...values];
  }

  aggregate<R = Record<string, unknown>>(pipeline: Record<string, unknown>[]) {
    let items: Record<string, unknown>[] = this.rows.map(r => structuredClone(r) as unknown as Record<string, unknown>);
    for (const stage of pipeline) {
      if (stage.$match) {
        items = items.filter(doc => matchesFilter(doc, stage.$match as Record<string, unknown>));
      } else if (stage.$group) {
        const spec = stage.$group as Record<string, unknown>;
        const groups = new Map<unknown, Record<string, unknown>>();
        for (const doc of items) {
          const idExpr = spec._id;
          const groupKey = typeof idExpr === 'string' && idExpr.startsWith('$') ? getPath(doc, idExpr.slice(1)) : idExpr;
          let acc = groups.get(groupKey);
          if (!acc) {
            acc = { _id: groupKey };
            for (const [field, expr] of Object.entries(spec)) {
              if (field !== '_id' && expr && typeof expr === 'object' && '$sum' in expr) acc[field] = 0;
            }
            groups.set(groupKey, acc);
          }
          for (const [field, expr] of Object.entries(spec)) {
            if (field === '_id' || !expr || typeof expr !== 'object' || !('$sum' in expr)) continue;
            const sumArg = (expr as { $sum: number | string }).$sum;
            const add = typeof sumArg === 'number' ? sumArg : Number(getPath(doc, sumArg.slice(1)) ?? 0);
            acc[field] = Number(acc[field] ?? 0) + add;
          }
        }
        items = [...groups.values()];
      } else if (stage.$project) {
        const proj = stage.$project as Record<string, unknown>;
        items = items.map(doc => {
          const out: Record<string, unknown> = {};
          for (const [field, expr] of Object.entries(proj)) {
            if (expr === 0) continue;
            if (expr === 1) out[field] = doc[field];
            else if (typeof expr === 'string' && expr.startsWith('$')) out[field] = getPath(doc, expr.slice(1));
          }
          return out;
        });
      } else if (stage.$sort) {
        const entries = Object.entries(stage.$sort as SortSpec);
        items.sort((a, b) => {
          for (const [field, dir] of entries) {
            const diff = compareValues(getPath(a, field), getPath(b, field));
            if (diff !== 0) return diff * dir;
          }
          return 0;
        });
      }
    }
    return {
      async toArray(): Promise<R[]> { return items as R[]; },
      async next(): Promise<R | null> { return (items[0] as R) ?? null; },
    };
  }
}

export function createMemoryDatabase() {
  const cols = {
    accounts: new MemoryCollection<Account>([
      a => typeof a.username === 'string' ? `username:${a.username}` : undefined,
      a => typeof a.email === 'string' ? `email:${a.email}` : undefined,
      a => typeof a.phone === 'string' ? `phone:${a.phone}` : undefined,
    ]),
    sessions: new MemoryCollection<SessionRecord>(),
    tutorProfiles: new MemoryCollection<TutorProfile>([
      p => typeof p.studentId === 'string' ? `student:${p.studentId}` : undefined,
    ]),
    parents: new MemoryCollection<Parent>(),
    tutoringRequests: new MemoryCollection<TutoringRequest>([r => `code:${r.code}`]),
    applications: new MemoryCollection<Application>([a => `req-tutor:${a.requestId}:${a.tutorId}`]),
    assignments: new MemoryCollection<Assignment>([a => a.active ? `active:${a.requestId}` : undefined]),
    requestStatusHistory: new MemoryCollection<StatusEntry>([s => `ver:${s.entityId}:${s.version}`]),
    paymentStatusHistory: new MemoryCollection<StatusEntry>([s => `ver:${s.entityId}:${s.version}`]),
    paymentDeclarations: new MemoryCollection<Declaration>([d => d.status === 'pending' ? `pending:${d.assignmentId}` : undefined]),
    receipts: new MemoryCollection<Receipt>([
      r => `ref:${r.reference}`,
      r => typeof r.declarationId === 'string' ? `decl:${r.declarationId}` : undefined,
    ]),
    incidents: new MemoryCollection<Incident>(),
    refundCases: new MemoryCollection<RefundCase>(),
    refundDisbursements: new MemoryCollection<Disbursement>([d => `ref:${d.reference}`]),
  };

  let txQueue: Promise<unknown> = Promise.resolve();

  return {
    ...cols,
    db: {
      storage: 'memory' as 'memory' | 'mongodb',
      name: undefined as string | undefined,
      async command() { return { ok: 1 }; },
    },
    client: {
      async close() {},
    },
    _runTx<T>(operation: (session: StoreSession) => Promise<T>): Promise<T> {
      const next = txQueue.then(async () => {
        const snapshot = Object.fromEntries(
          Object.entries(cols).map(([k, col]) => [k, structuredClone(col.rows)]),
        );
        try {
          return await operation({});
        } catch (error) {
          for (const [k, rows] of Object.entries(snapshot)) {
            (cols[k as keyof typeof cols] as unknown as { rows: unknown[] }).rows = rows;
          }
          throw error;
        }
      });
      txQueue = next.catch(() => undefined);
      return next;
    },
  };
}

export type Database = ReturnType<typeof createMemoryDatabase>;

export function transact<T>(database: Database, operation: (session: StoreSession) => Promise<T>): Promise<T> {
  return database._runTx(operation);
}
