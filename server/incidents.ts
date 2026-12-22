import { randomUUID } from 'node:crypto';
import { Router } from 'express';
import { z } from 'zod';
import type { Incident, RefundCase } from '../shared/domain.ts';
import { transact, type Database } from './database.ts';
import { actor, evidence, date, HttpError, id, money, reference, requireValue, text } from './http.ts';
import { assignmentFor, movePayment } from './payments.ts';
import { moveRequest } from './requests.ts';

const incidentFields = z.object({
  reason: text(700), caseId: id.optional(), evidence: evidence.optional(),
  source: z.enum(['Phụ huynh', 'Gia sư', 'Thành viên CLB']).optional(),
  cause: z.enum(['Chưa xác định', 'Gia sư', 'Phụ huynh', 'Khách quan']).optional(),
  flagged: z.boolean().default(false), internalNote: z.string().trim().max(700).optional(),
});

function eventDetails(input: z.infer<typeof incidentFields>) {
  const { source, cause, flagged, caseId, evidence, internalNote } = input;
  return { source, cause, flagged, caseId, evidence, internalNote, hasEvidence: !!evidence };
}

async function checkEvent(database: Database, event: Incident, session?: object) {
  if (event.flagged && (!event.assignmentId || event.cause !== 'Gia sư' || event.action === 'reported')) {
    throw new HttpError(400, 'Chỉ đánh dấu sau khi xác minh sự cố của gia sư trong lần giao lớp.');
  }
  if (event.caseId) {
    const root = await database.incidents.findOne({ _id: event.caseId }, { session });
    if (!root || root.caseId || root.requestId !== event.requestId || root.assignmentId !== event.assignmentId) {
      throw new HttpError(400, 'Vụ việc không thuộc đúng đơn hoặc lần giao.');
    }
  }
}

const cancellation = incidentFields.extend({ stillNeeded: z.boolean(), endOn: date.optional() });

export function incidentsRouter(database: Database) {
  const router = Router();
  router.get('/incidents/:id/evidence', async (req, res) => {
    actor(req, 'staff');
    const row = await database.incidents.findOne({ _id: id.parse(req.params.id) });
    res.json(requireValue(row?.evidence ?? null, 404, 'Không có minh chứng.'));
  });
  router.post('/requests/:id/incidents', async (req, res) => {
    const staff = actor(req, 'staff');
    const requestId = id.parse(req.params.id);
    const input = incidentFields.extend({ assignmentId: id.optional(), action: z.enum(['reported', 'resolved']).default('reported') }).parse(req.body);
    requireValue(await database.tutoringRequests.findOne({ _id: requestId }), 404, 'Không tìm thấy đơn.');
    if (input.assignmentId) {
      requireValue(await database.assignments.findOne({ _id: input.assignmentId, requestId }), 400, 'Lần giao không thuộc đơn.');
    }
    const item: Incident = { ...input, hasEvidence: !!input.evidence, _id: randomUUID(), requestId, at: new Date(), staff: staff.name };
    await checkEvent(database, item);
    await database.incidents.insertOne(item);
    res.status(201).json(item);
  });
  router.post('/requests/:id/cancel', async (req, res) => {
    const staff = actor(req, 'staff');
    const _id = id.parse(req.params.id);
    const input = z.object({ reason: text(700) }).parse(req.body);
    res.json(await transact(database, async session => {
      const request = requireValue(await database.tutoringRequests.findOne({ _id, status: { $in: ['draft', 'ready', 'recruiting'] } }, { session }), 409,
        'Đơn đã hủy hoặc cần hủy qua lần giao đang hiệu lực.');
      const result = await moveRequest(database, session, request, 'cancelled', staff);
      await database.incidents.insertOne({ ...input, _id: randomUUID(), requestId: _id, action: 'cancelled', at: new Date(), staff: staff.name }, { session });
      return result;
    }));
  });
  router.post('/assignments/:id/cancel', async (req, res) => {
    const staff = actor(req, 'staff');
    const input = cancellation.parse(req.body);
    res.json(await transact(database, async session => {
      const { assignment } = await assignmentFor(database, req, session);
      if (!assignment.active) throw new HttpError(409, 'Lần giao đã bị hủy.');
      if (input.endOn && (!assignment.lesson || input.endOn < assignment.lesson.startOn)) {
        throw new HttpError(409, 'Ngày kết thúc phải từ ngày bắt đầu dạy đã ghi nhận.');
      }
      const request = requireValue(await database.tutoringRequests.findOne({ _id: assignment.requestId, status: { $in: ['awaiting_payment', 'assigned'] } }, { session }),
        409, 'Trạng thái đơn không còn phù hợp để hủy lần giao.');
      const now = new Date();
      if (assignment.paymentStatus === 'reviewing') {
        await movePayment(database, session, assignment, 'unpaid', staff);
        await database.paymentDeclarations.updateOne({ assignmentId: assignment._id, status: 'pending' },
          { $set: { status: 'rejected', reason: 'Lần giao đã bị hủy.', reviewedBy: staff.name, reviewedAt: now } }, { session });
      }
      const result = await database.assignments.findOneAndUpdate({ _id: assignment._id, active: true },
        { $set: { active: false, cancelledAt: now, cancellationReason: input.reason,
          ...(input.endOn && { 'lesson.endOn': input.endOn }) } }, { session, returnDocument: 'after' });
      await moveRequest(database, session, request, input.stillNeeded ? 'recruiting' : 'cancelled', staff);
      const event: Incident = { ...eventDetails(input), _id: randomUUID(), requestId: request._id, assignmentId: assignment._id,
        action: input.stillNeeded ? 'reopened' : 'cancelled', reason: input.reason, at: now, staff: staff.name };
      await checkEvent(database, event, session);
      await database.incidents.insertOne(event, { session });
      return result;
    }));
  });
  router.post('/assignments/:id/lesson', async (req, res) => {
    const staff = actor(req, 'staff');
    const input = z.object({ parentAgreedOn: date, tutorAgreedOn: date, startOn: date, endOn: date.optional(), basis: text(700) }).parse(req.body);
    if (input.startOn < input.parentAgreedOn || input.startOn < input.tutorAgreedOn || (input.endOn && input.endOn < input.startOn)) {
      throw new HttpError(409, 'Mốc bắt đầu phải từ ngày cả hai bên đồng ý. Mốc kết thúc phải từ ngày bắt đầu.');
    }
    const _id = id.parse(req.params.id);
    res.json(await transact(database, async session => {
      const { assignment } = await assignmentFor(database, req, session);
      const existingDates = { 'lesson.startOn': input.startOn, 'lesson.parentAgreedOn': input.parentAgreedOn, 'lesson.tutorAgreedOn': input.tutorAgreedOn };
      const filter = { _id, active: assignment.active, paymentStatus: 'paid', contactGrantedAt: { $exists: true } };
      if (assignment.active) {
        const endOn = input.endOn ?? assignment.lesson?.endOn;
        const lesson = { ...input, ...(endOn && { endOn }), recordedBy: staff.name };
        return requireValue(await database.assignments.findOneAndUpdate({
          ...filter, $or: [{ lesson: { $exists: false } }, existingDates],
        }, { $set: { lesson } }, { session, returnDocument: 'after' }), 409, 'Cần lần giao đã bàn giao liên hệ và mốc xác nhận nhất quán.');
      }
      // Cancellation can revoke contact before staff verify the final lesson date.
      if (!input.endOn) throw new HttpError(409, 'Cần bổ sung ngày kết thúc dạy.');
      return requireValue(await database.assignments.findOneAndUpdate({
        ...filter, ...existingDates, cancelledAt: { $exists: true }, 'lesson.endOn': { $exists: false },
      }, { $set: { 'lesson.endOn': input.endOn } }, { session, returnDocument: 'after' }),
      409, 'Lần giao đã hủy chỉ được bổ sung ngày kết thúc còn thiếu khi các mốc đã lưu khớp.');
    }));
  });
  router.post('/assignments/:id/refunds', async (req, res) => {
    actor(req, 'staff');
    const input = z.object({ receiptId: id, kind: z.enum(['refund', 'return']), weeks: z.number().int().min(0).max(520), basis: text(700) }).parse(req.body);
    res.status(201).json(await transact(database, async session => {
      const { assignment } = await assignmentFor(database, req, session);
      if (assignment.active || !assignment.cancelledAt || !assignment.cancellationReason) throw new HttpError(409, 'Cần hủy lần giao có căn cứ trước khi lập hồ sơ hoàn.');
      const receipt = requireValue(await database.receipts.findOne({ _id: input.receiptId, assignmentId: assignment._id }, { session }), 409,
        'Khoản thu chưa được đối soát vào đúng lần giao.');
      if ((input.kind === 'refund') !== Boolean(receipt.includedInFee ?? receipt.declarationId)) throw new HttpError(409, 'Chọn loại xử lý phù hợp với khoản phí đã xác nhận hoặc khoản thu chưa dùng để xác nhận.');
      const policy = assignment.refundPolicy;
      if (input.kind === 'refund' && ((!assignment.lesson && input.weeks !== 0) || (assignment.lesson && !assignment.lesson.endOn))) {
        throw new HttpError(409, 'Xác minh số tuần và mốc kết thúc. Lớp chưa bắt đầu dạy có số tuần bằng 0.');
      }
      const rate = input.kind === 'return' ? 100 : !assignment.lesson ? policy.beforeStartRate : input.weeks <= policy.maxWeek ? policy.afterStartRate : 0;
      const item: RefundCase = { ...input, _id: randomUUID(), assignmentId: assignment._id, rate, entitled: Math.round(receipt.amount * rate / 100),
        approved: 0, disbursed: 0, status: 'proposed', createdAt: new Date() };
      await database.refundCases.insertOne(item, { session });
      return item;
    }));
  });
  router.post('/refunds/:id/approve', async (req, res) => {
    const staff = actor(req, 'staff');
    const _id = id.parse(req.params.id);
    const { amount } = z.object({ amount: z.number().int().min(0).max(1_000_000_000) }).parse(req.body);
    res.json(await transact(database, async session => {
      const item = requireValue(await database.refundCases.findOne({ _id, status: 'proposed' }, { session }), 409, 'Hồ sơ hoàn đã được xử lý.');
      const receipt = requireValue(await database.receipts.findOne({ _id: item.receiptId }, { session }), 409, 'Thiếu khoản thu làm căn cứ.');
      if (amount > item.entitled || (amount > 0 && receipt.approvedRefund + amount > Math.min(receipt.amount, item.entitled))) {
        throw new HttpError(409, 'Tiền duyệt vượt hạn mức hoặc vượt số tiền thực nhận.');
      }
      await database.receipts.updateOne({ _id: receipt._id }, { $inc: { approvedRefund: amount } }, { session });
      return database.refundCases.findOneAndUpdate({ _id }, { $set: { approved: amount, status: amount ? 'authorized' : 'completed',
        decidedAt: new Date(), decidedBy: staff.name } }, { session, returnDocument: 'after' });
    }));
  });
  router.post('/refunds/:id/disburse', async (req, res) => {
    const staff = actor(req, 'staff');
    const _id = id.parse(req.params.id);
    const input = z.object({ reference, amount: money }).parse(req.body);
    res.json(await transact(database, async session => {
      const previous = await database.refundDisbursements.findOne({ reference: input.reference }, { session });
      if (previous) {
        if (previous.refundId !== _id || previous.amount !== input.amount) {
          throw new HttpError(409, 'Tham chiếu thực chi đã dùng cho giao dịch khác.');
        }
        return requireValue(await database.refundCases.findOne({ _id }, { session }), 409, 'Không tìm thấy hồ sơ của khoản thực chi.');
      }
      const item = requireValue(await database.refundCases.findOne({ _id, status: 'authorized' }, { session }), 409, 'Hồ sơ chưa được duyệt hoặc đã chi đủ.');
      const receipt = requireValue(await database.receipts.findOne({ _id: item.receiptId }, { session }), 409, 'Thiếu khoản thu làm căn cứ.');
      const total = item.disbursed + input.amount;
      if (total > item.approved || receipt.disbursedRefund + input.amount > Math.min(receipt.amount, receipt.approvedRefund)) {
        throw new HttpError(409, 'Tiền thực chi vượt số đã duyệt hoặc hạn mức của khoản thu.');
      }
      await database.receipts.updateOne({ _id: receipt._id }, { $inc: { disbursedRefund: input.amount } }, { session });
      await database.refundDisbursements.insertOne({ ...input, _id: randomUUID(), refundId: _id, receiptId: receipt._id, staff: staff.name, at: new Date() }, { session });
      return database.refundCases.findOneAndUpdate({ _id }, { $set: { disbursed: total, status: total === item.approved ? 'completed' : 'authorized' } },
        { session, returnDocument: 'after' });
    }));
  });
  return router;
}
