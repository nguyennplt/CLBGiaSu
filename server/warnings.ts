import type { Database } from './database.ts';

// Một vụ việc có thể được ghi nhận nhiều lần, nhưng chỉ tính một lần cho mỗi gia sư.
export async function warningCounts(database: Database, ids: string[]) {
  const counts = new Map<string, number>();
  if (!ids.length) return counts;
  const rows = await database.assignments.find({ tutorId: { $in: ids } }, { projection: { _id: 1, tutorId: 1 } }).toArray();
  if (!rows.length) return counts;
  const owners = new Map(rows.map(row => [row._id, row.tutorId]));
  const events = await database.incidents.find({
    assignmentId: { $in: [...owners.keys()] }, cause: 'Gia sư', flagged: true, action: { $ne: 'reported' },
  }, { projection: { _id: 1, assignmentId: 1, caseId: 1 } }).toArray();
  const seen = new Set<string>();
  for (const event of events) {
    const owner = owners.get(event.assignmentId ?? '');
    const key = event.caseId ?? event._id;
    if (!owner || seen.has(key)) continue;
    seen.add(key);
    counts.set(owner, (counts.get(owner) ?? 0) + 1);
  }
  return counts;
}
