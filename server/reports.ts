import writeXlsxFile from 'write-excel-file/node';
import { Router } from 'express';
import { z } from 'zod';
import { labels } from '../shared/domain.ts';
import type { Database } from './database.ts';
import { actor, date, HttpError } from './http.ts';

const reportPeriod = z.object({ from: date.optional(), to: date.optional() });

async function report(database: Database, { from, to }: z.infer<typeof reportPeriod>) {
  if (from && to && from > to) throw new HttpError(400, 'Ngày kết thúc phải từ ngày bắt đầu.');
  const after = from ? new Date(from + 'T00:00:00+07:00') : undefined;
  const before = to ? new Date(to + 'T23:59:59.999+07:00') : undefined;
  const time = { ...(after && { $gte: after }), ...(before && { $lte: before }) };
  const dateRange = { ...(from && { $gte: from }), ...(to && { $lte: to }) };
  const scoped = Boolean(from || to);
  const [receipts, disbursements, orders, people, assignments] = await Promise.all([
    database.receipts.aggregate<{ total: number }>([
      { $match: scoped ? { paidOn: dateRange } : {} }, { $group: { _id: null, total: { $sum: '$amount' } } },
    ]).next(),
    database.refundDisbursements.aggregate<{ total: number }>([
      { $match: scoped ? { at: time } : {} }, { $group: { _id: null, total: { $sum: '$amount' } } },
    ]).next(),
    database.tutoringRequests.aggregate<{ status: string; count: number }>([
      { $match: scoped ? { createdAt: time } : {} }, { $group: { _id: '$status', count: { $sum: 1 } } },
      { $project: { _id: 0, status: '$_id', count: 1 } }, { $sort: { status: 1 } },
    ]).toArray(),
    database.tutorProfiles.aggregate<{ status: string; count: number }>([
      { $group: { _id: '$status', count: { $sum: 1 } } },
      { $project: { _id: 0, status: '$_id', count: 1 } }, { $sort: { status: 1 } },
    ]).toArray(),
    database.assignments.countDocuments(scoped ? { assignedAt: time } : {}),
  ]);
  const totals = {
    received: receipts?.total ?? 0,
    disbursed: disbursements?.total ?? 0,
    requests: orders.reduce((sum, item) => sum + item.count, 0),
    tutors: people.reduce((sum, item) => sum + item.count, 0),
    assignments,
  };
  return { from, to, totals, orders, people };
}

export function reportsRouter(database: Database) {
  const router = Router();
  router.get('/reports', async (req, res) => {
    actor(req, 'staff');
    res.json(await report(database, reportPeriod.parse(req.query)));
  });
  router.get('/reports.xlsx', async (req, res) => {
    actor(req, 'staff');
    const { totals, orders, people, from, to } = await report(database, reportPeriod.parse(req.query));
    const overview = [['BÁO CÁO CLB GIA SƯ'], ['Từ ngày', from ?? 'Tất cả', 'Đến ngày', to ?? 'Tất cả'], [],
      ['Chỉ số', 'Giá trị'], ['Thực thu theo kỳ (VND)', totals.received], ['Thực chi hoàn theo kỳ (VND)', totals.disbursed],
      ['Đơn tạo trong kỳ', totals.requests], ['Lần giao trong kỳ', totals.assignments], ['Hồ sơ gia sư hiện có', totals.tutors]];
    const statusSheet = (entries: typeof orders) => [
      [{ value: 'Trạng thái', fontWeight: 'bold' as const }, { value: 'Số lượng', fontWeight: 'bold' as const }],
      ...entries.map(item => [labels[item.status as keyof typeof labels] ?? item.status, item.count]),
    ];
    const file = writeXlsxFile([
      { sheet: 'Tổng quan', columns: [{ width: 34 }, { width: 18 }], data: overview },
      { sheet: 'Đơn theo trạng thái', columns: [{ width: 28 }, { width: 16 }], data: statusSheet(orders) },
      { sheet: 'Gia sư theo hồ sơ', columns: [{ width: 28 }, { width: 16 }], data: statusSheet(people) },
    ]);
    res.attachment('bao-cao-clb-gia-su.xlsx').type('application/vnd.openxmlformats-officedocument.spreadsheetml.sheet')
      .send(await file.toBuffer());
  });
  return router;
}
