import type { Db } from 'mongodb';
import { tables } from './mapping.ts';

export class AccountIndexError extends Error {}

export async function ensureAccountIndexes(db: Db) {
  const { collection, fields } = tables.accounts;
  await ensureUnique(db, collection, [fields._id, fields.email, fields.phone, fields.username], fields._id);
  const profiles = tables.tutorProfiles;
  await ensureUnique(db, profiles.collection, [profiles.fields.studentId]);
}

async function ensureUnique(db: Db, collection: string, fields: string[], requiredField?: string) {
  const records = db.collection(collection);
  const indexes = await records.listIndexes().toArray();
  for (const field of fields) {
    const covered = indexes.some(index => {
      if (!index.unique || Object.keys(index.key).length !== 1 || !Object.hasOwn(index.key, field)) return false;
      const filter = index.partialFilterExpression;
      if (!filter) return true;
      if (field === requiredField) return false;
      const condition = filter[field];
      return Object.keys(filter).length === 1 && condition && Object.keys(condition).length === 1 &&
        (condition.$type === 'string' || condition.$type === 2 || condition.$exists === true);
    });
    if (covered) continue;
    try {
      await records.createIndex({ [field]: 1 }, {
        name: 'uq_' + field, unique: true,
        sparse: field !== requiredField,
      });
    } catch (error) {
      const code = (error as {code?: number}).code;
      if (code === 11000) throw new AccountIndexError('Dữ liệu trùng tại ' + collection + '.' + field + '. Kiểm tra dữ liệu trước khi tạo lại index.');
      if (code === 85 || code === 86) throw new AccountIndexError('Xung đột index tại ' + collection + '.' + field + '. Kiểm tra index hiện có.');
      throw error;
    }
  }
}
