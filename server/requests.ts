import { warningCounts } from './warnings.ts';
import { randomUUID } from 'node:crypto';
import { Router } from 'express';
import { z } from 'zod';
import { demoRefundPolicy, type Application, type Assignment, type PublicClass, type RequestPreview, type RequestStatus, type StaffOverviewData, type TutoringRequest, type User } from '../shared/domain.ts';
import { transact, type Database, type Filter, type StoreSession } from './database.ts';
import { actor, HttpError, id, money, optionalText, phone, requireValue, text } from './http.ts';

import { formatSchedule, scheduleError } from '../shared/schedule.ts';
import { subjects, grades, areas, normalizeChoice, isOtherArea, isOtherGrade, isOtherSubject, isPlaceholder } from '../shared/choices.ts';

const slots = z.array(z.object({
  days: z.array(z.number().int().min(2).max(8)).min(1).max(7),
  start: z.string().max(5), end: z.string().max(5).optional(),
})).max(24).superRefine((value, ctx) => {
  const error = scheduleError(value);
  if (error) ctx.addIssue({ code: 'custom', message: error });
});

function usedOptions(values: unknown[], choices: readonly string[], other: (value: string) => boolean) {
  const names = new Set(values.filter((v): v is string => typeof v === 'string' && !isPlaceholder(v))
    .map(v => normalizeChoice(v, choices)));
  const result = choices.filter(v => names.has(v));
  if ([...names].some(other)) result.push('__other__');
  return result;
}

const fields = z.object({
  parentName: text(120), parentPhone: phone, parentAddress: optionalText(300), subject: text(120), grade: text(80),
  area: optionalText(120), mode: z.enum(['online', 'onsite']).optional(), schedule: optionalText(240), weeklySlots: slots.optional(),
  monthlySalary: money.optional(), requirements: optionalText(800),
});
const filters = z.object({ subject: optionalText(120), grade: optionalText(80), area: optionalText(120), status: z.string().optional() });
const adminStatuses = ['draft', 'ready', 'recruiting', 'awaiting_payment', 'assigned', 'cancelled'] as const;
const publicClassFields: Record<keyof PublicClass, 1> = {
  _id: 1, code: 1, subject: 1, grade: 1, area: 1, mode: 1, schedule: 1, monthlySalary: 1, status: 1,
};

function classSummary(request: TutoringRequest) {
  const { _id, code, subject, grade, area, mode, schedule, monthlySalary, requirements, status, createdAt } = request;
  return { _id, code, subject, grade, area, mode, schedule, monthlySalary, requirements, status, createdAt };
}

function classFilters({ subject, grade, area }: z.infer<typeof filters>): Filter<TutoringRequest> {
  return { ...(subject && { subject }), ...(grade && { grade }), ...(area && { area }) };
}

function unpack(input: z.infer<typeof fields>) {
  const { parentName, parentPhone, parentAddress, ...rest } = input;
  const schedule = rest.weeklySlots ? formatSchedule(rest.weeklySlots) : rest.schedule;
  if (schedule.length > 240) throw new HttpError(400, 'Lịch học vượt quá 240 ký tự.');
  return {
    parent: { name: parentName, phone: parentPhone, address: parentAddress },
    fields: { ...rest, schedule, weeklySlots: rest.weeklySlots, mode: rest.mode, monthlySalary: rest.monthlySalary,
      subject: normalizeChoice(rest.subject, subjects), grade: normalizeChoice(rest.grade, grades),
      area: rest.mode === 'online' ? 'Toàn quốc' : normalizeChoice(rest.area, areas) },
  };
}

function requirePublishable(request: TutoringRequest) {
  if (!request.area || !request.schedule || !request.mode || !request.monthlySalary) {
    throw new HttpError(409, 'Cần khu vực, hình thức dạy, lịch dự kiến và lương tháng trước khi đăng tuyển.');
  }
}

export async function moveRequest(database: Database, session: StoreSession, request: TutoringRequest, to: RequestStatus, staff: User) {
  const now = new Date();
  const updated = requireValue(await database.tutoringRequests.findOneAndUpdate({ _id: request._id, status: request.status, version: request.version },
    { $set: { status: to, updatedAt: now }, $inc: { version: 1 } }, { session, returnDocument: 'after' }), 409, 'Trạng thái đơn đã thay đổi.');
  await database.requestStatusHistory.insertOne({ _id: randomUUID(), entityId: request._id, version: updated.version,
    from: request.status, to, actorId: staff._id, actorName: staff.name, at: now }, { session });
  return updated;
}

export function requestsRouter(database: Database) {
  const router = Router();
  // Chỉ công khai nhãn có trong danh mục, không gửi nội dung tự nhập của đơn nháp.
  router.get('/public/class-options', async (_req, res) => {
    const orders = database.tutoringRequests;
    const [subject, grade, area, mode] = await Promise.all([
      orders.distinct('subject'), orders.distinct('grade'),
      orders.distinct('area', { mode: { $ne: 'online' } }), orders.distinct('mode'),
    ]);
    res.json({
      subject: usedOptions(subject, subjects, isOtherSubject),
      grade: usedOptions(grade, grades, isOtherGrade),
      area: usedOptions(area, areas, isOtherArea),
      mode: ['onsite', 'online'].filter(value => mode.includes(value)),
    });
  });
  router.get('/public/requests', async (req, res) => {
    const query = filters.parse(req.query);
    const classes = await database.tutoringRequests.find(
      { ...classFilters(query), status: 'recruiting' },
      { collation: { locale: 'vi', strength: 2 } },
    ).sort({ createdAt: -1 }).project<PublicClass>(publicClassFields).toArray();
    res.json(classes);
  });
  router.get('/public/requests/:id', async (req, res) => {
    const _id = id.parse(req.params.id);
    const item = await database.tutoringRequests.find({ _id, status: 'recruiting' })
      .project<PublicClass>(publicClassFields).limit(1).next();
    res.json(requireValue(item, 404, 'Không tìm thấy lớp hoặc đơn đã ngừng tuyển.'));
  });

  router.get('/overview', async (req, res) => {
    actor(req, 'staff');
    const [recruiting, assigned, pendingProfiles, reviewingPayments, recentRequests] = await Promise.all([
      database.tutoringRequests.countDocuments({ status: 'recruiting' }),
      database.tutoringRequests.countDocuments({ status: 'assigned' }),
      database.tutorProfiles.countDocuments({ status: 'pending' }),
      database.assignments.countDocuments({ active: true, paymentStatus: 'reviewing' }),
      database.tutoringRequests.find({}, { sort: { createdAt: -1, _id: -1 }, limit: 7 })
        .project<RequestPreview>({ _id: 1, code: 1, subject: 1, grade: 1, area: 1, monthlySalary: 1, status: 1 }).toArray(),
    ]);
    const data: StaffOverviewData = { counts: { recruiting, assigned, pendingProfiles, reviewingPayments }, recentRequests };
    res.json(data);
  });
  router.get('/requests', async (req, res) => {
    const user = actor(req);
    const query = filters.parse(req.query);
    const filter = classFilters(query);
    if (user.role === 'tutor') filter.status = 'recruiting';
    else if (query.status) filter.status = z.enum(adminStatuses).parse(query.status);
    const results = await database.tutoringRequests.find(filter, { collation: { locale: 'vi', strength: 2 } }).sort({ createdAt: -1 }).toArray();
    if (user.role === 'tutor') {
      res.json(results.map(classSummary));
      return;
    }
    const counts = new Map<string, { applicationCount: number; pendingCount: number }>();
    const applications = await database.applications.find({ requestId: { $in: results.map(row => row._id) } },
      { projection: { requestId: 1, status: 1 } }).toArray();
    for (const item of applications) {
      const value = counts.get(item.requestId) ?? { applicationCount: 0, pendingCount: 0 };
      value.applicationCount++;
      if (item.status === 'pending') value.pendingCount++;
      counts.set(item.requestId, value);
    }
    res.json(results.map(row => ({ ...row, applicationCount: 0, pendingCount: 0, ...counts.get(row._id) })));
  });
  router.get('/requests/:id', async (req, res) => {
    const user = actor(req);
    const _id = id.parse(req.params.id);
    const filter: Filter<TutoringRequest> = user.role === 'tutor' ? { _id, status: 'recruiting' } : { _id };
    const request = requireValue(await database.tutoringRequests.findOne(filter), 404, 'Không tìm thấy lớp hoặc đơn đã ngừng tuyển.');
    if (user.role === 'tutor') {
      res.json({ request: classSummary(request) });
      return;
    }
    const [parent, history, applications, assignments, incidents] = await Promise.all([
      database.parents.findOne({ _id: request.parentId }), database.requestStatusHistory.find({ entityId: _id }).sort({ version: -1 }).toArray(),
      database.applications.find({ requestId: _id }).sort({ createdAt: -1 }).toArray(),
      database.assignments.find({ requestId: _id }).sort({ assignedAt: -1 }).toArray(),
      database.incidents.find({ requestId: _id }, { projection: { evidence: 0 } }).sort({ at: -1 }).toArray(),
    ]);
    const warnings = await warningCounts(database, applications.map(a => a.tutorId));
    res.json({ request, parent, history, assignments, incidents,
      applications: applications.map(a => ({ ...a, warningCount: warnings.get(a.tutorId) ?? 0 })) });
  });
  router.post('/requests', async (req, res) => {
    const staff = actor(req, 'staff');
    const input = unpack(fields.parse(req.body));
    const now = new Date();
    const _id = randomUUID();
    const doc: TutoringRequest = { ...input.fields, _id, code: 'GS-' + _id.substring(0, 8).toUpperCase(), parentId: randomUUID(),
      status: 'draft', version: 1, activityVersion: 0, createdAt: now, updatedAt: now };
    await transact(database, async session => {
      await database.parents.insertOne({ ...input.parent, _id: doc.parentId }, { session });
      await database.tutoringRequests.insertOne(doc, { session });
      await database.requestStatusHistory.insertOne({ _id: randomUUID(), entityId: _id, version: 1, to: 'draft', actorId: staff._id,
        actorName: staff.name, at: now }, { session });
    });
    res.status(201).json(doc);
  });
  router.put('/requests/:id', async (req, res) => {
    actor(req, 'staff');
    const _id = id.parse(req.params.id);
    const input = unpack(fields.parse(req.body));
    const result = await transact(database, async session => {
      const request = requireValue(await database.tutoringRequests.findOne({ _id, status: { $in: ['draft', 'ready'] } }, { session }), 409,
        'Chỉ sửa được đơn Nháp hoặc Chờ đăng tuyển.');
      const candidate = { ...request, ...input.fields };
      if (request.status === 'ready') requirePublishable(candidate);
      const parent = await database.parents.updateOne({ _id: request.parentId }, { $set: input.parent }, { session });
      if (!parent.matchedCount) throw new HttpError(409, 'Không tìm thấy thông tin phụ huynh của đơn.');
      return requireValue(await database.tutoringRequests.findOneAndUpdate(
        { _id, status: request.status, version: request.version },
        { $set: { ...input.fields, updatedAt: new Date() } },
        { session, returnDocument: 'after' },
      ), 409, 'Đơn đã thay đổi. Vui lòng tải lại để kiểm tra.');
    });
    res.json(result);
  });
  router.post('/requests/:id/complete', async (req, res) => {
    const staff = actor(req, 'staff');
    const _id = id.parse(req.params.id);
    res.json(await transact(database, async session => {
      const request = requireValue(await database.tutoringRequests.findOne({ _id, status: 'draft' }, { session }), 409, 'Đơn không còn ở trạng thái Nháp.');
      requirePublishable(request);
      return moveRequest(database, session, request, 'ready', staff);
    }));
  });
  router.post('/requests/:id/publish', async (req, res) => {
    const staff = actor(req, 'staff');
    const _id = id.parse(req.params.id);
    res.json(await transact(database, async session => {
      const request = requireValue(await database.tutoringRequests.findOne({ _id, status: 'ready' }, { session }), 409, 'Đơn chưa ở trạng thái Chờ đăng tuyển.');
      requirePublishable(request);
      return moveRequest(database, session, request, 'recruiting', staff);
    }));
  });
  router.get('/applications', async (req, res) => {
    const tutor = actor(req, 'tutor');
    res.json(await database.applications.find({ tutorId: tutor._id }).sort({ createdAt: -1 }).toArray());
  });
  router.post('/requests/:id/applications', async (req, res) => {
    const tutor = actor(req, 'tutor');
    const requestId = id.parse(req.params.id);
    const application = await transact(database, async session => {
      requireValue(await database.tutorProfiles.findOne({ _id: tutor._id, status: 'approved' }, { session }), 409,
        'Hồ sơ gia sư cần được CLB duyệt trước khi ứng tuyển.');
      const request = requireValue(await database.tutoringRequests.findOneAndUpdate({ _id: requestId, status: 'recruiting' },
        { $inc: { activityVersion: 1 } }, { session }), 409, 'Lớp đã ngừng nhận ứng tuyển.');
      // Chặn ứng tuyển trùng ngay trong transaction, kể cả khi MongoDB chưa có unique index.
      const existing = await database.applications.findOne({ requestId, tutorId: tutor._id }, { session });
      if (existing) throw new HttpError(409, 'Bạn đã ứng tuyển lớp này.');
      const next: Application = { _id: randomUUID(), requestId, requestCode: request.code, subject: request.subject, grade: request.grade,
        tutorId: tutor._id, tutorName: tutor.name, status: 'pending', createdAt: new Date() };
      await database.applications.insertOne(next, { session });
      return next;
    });
    res.status(201).json(application);
  });
  router.post('/applications/:id/review', async (req, res) => {
    const staff = actor(req, 'staff');
    const _id = id.parse(req.params.id);
    const data = z.object({ decision: z.enum(['accepted', 'rejected']), reason: optionalText(500) }).refine(
      item => item.decision === 'accepted' || item.reason.length > 0, 'Cần ghi lý do từ chối ứng tuyển.',
    ).parse(req.body);
    res.json(await transact(database, async session => {
      const application = requireValue(await database.applications.findOne({ _id, status: 'pending' }, { session }), 409, 'Lượt ứng tuyển đã được xử lý.');
      const stillRecruiting = await database.tutoringRequests.updateOne({ _id: application.requestId, status: 'recruiting' },
        { $inc: { activityVersion: 1 } }, { session });
      if (!stillRecruiting.modifiedCount) throw new HttpError(409, 'Đơn đã ngừng tuyển.');
      return requireValue(await database.applications.findOneAndUpdate({ _id, status: 'pending' },
        { $set: { status: data.decision, reason: data.reason, reviewedBy: staff.name, reviewedAt: new Date() } },
        { session, returnDocument: 'after' }), 409, 'Lượt ứng tuyển đã được xử lý.');
    }));
  });
  router.post('/requests/:id/assign', async (req, res) => {
    const staff = actor(req, 'staff');
    const requestId = id.parse(req.params.id);
    const data = z.object({ applicationId: id, tutorAgreed: z.literal(true), feeRate: z.number().positive().max(100).multipleOf(0.01) }).parse(req.body);
    res.status(201).json(await transact(database, async session => {
      const request = requireValue(await database.tutoringRequests.findOne({ _id: requestId, status: 'recruiting' }, { session }), 409, 'Đơn đã ngừng tuyển.');
      const application = requireValue(await database.applications.findOne({ _id: data.applicationId, requestId, status: 'accepted' }, { session }),
        409, 'Cần chọn lượt ứng tuyển đã chấp thuận của đúng đơn.');
      // RB1: Mỗi đơn chỉ có một lần giao lớp đang hiệu lực.
      const activeAssignment = await database.assignments.findOne({ requestId, active: true }, { session });
      if (activeAssignment) throw new HttpError(409, 'Lớp đã có gia sư được giao.');
      requireValue(await database.accounts.findOne({ _id: application.tutorId, locked: false, role: 'tutor' }, { session }),
        409, 'Tài khoản gia sư không tồn tại, bị khóa hoặc không hợp lệ.');
      requireValue(await database.tutorProfiles.findOne({ _id: application.tutorId, status: 'approved' }, { session }),
        409, 'Hồ sơ gia sư cần được CLB duyệt trước khi giao lớp.');
      const salary = requireValue(request.monthlySalary, 409, 'Đơn chưa có lương tháng.');
      const now = new Date();
      const assignment: Assignment = { _id: randomUUID(), requestId, requestCode: request.code, subject: request.subject, grade: request.grade,
        applicationId: application._id, tutorId: application.tutorId, tutorName: application.tutorName, staffId: staff._id, active: true,
        assignedAt: now, salary, feeRate: data.feeRate, feeAmount: Math.round(salary * Math.round(data.feeRate * 100) / 10000),
        refundPolicy: { ...demoRefundPolicy }, paymentStatus: 'unpaid', paymentVersion: 1 };
      if (assignment.feeAmount < 1) throw new HttpError(409, 'Phí đã chốt phải từ một đồng trở lên.');
      await moveRequest(database, session, request, 'awaiting_payment', staff);
      await database.assignments.insertOne(assignment, { session });
      await database.paymentStatusHistory.insertOne({ _id: randomUUID(), entityId: assignment._id, version: 1,
        to: 'unpaid', actorId: staff._id, actorName: staff.name, at: now }, { session });
      return assignment;
    }));
  });
  return router;
}

