import { randomUUID } from 'node:crypto';
import { Router, type Request } from 'express';
import { z } from 'zod';
import { declarationWindowMs, type Assignment, type AssignmentSummary, type Declaration, type PaymentStatus, type Receipt, type User } from '../shared/domain.ts';
import { transact, type Database, type StoreSession } from './database.ts';
import { actor, date, evidence, HttpError, id, money, optionalText, reference, requireValue, text } from './http.ts';
import { moveRequest } from './requests.ts';

const declarationFields = z.object({ reference, amount: money, paidOn: date, evidenceNote: optionalText(400), evidence: evidence.optional() })
  .refine(data => data.evidenceNote || data.evidence, 'Cần cung cấp minh chứng hoặc mô tả minh chứng.');
const actualReceipt = z.object({ reference, amount: money, paidOn: date, note: optionalText(400) });
const tutorAssignmentFields: Record<keyof AssignmentSummary, 1> = {
  _id: 1, active: 1, feeAmount: 1, grade: 1, paymentStatus: 1, requestCode: 1, subject: 1, tutorName: 1,
};

export async function assignmentFor(database: Database, req: Request, session?: StoreSession) {
  const user = actor(req);
  const _id = id.parse(req.params.id);
  const assignment = requireValue(await database.assignments.findOne({ _id }, { session }), 404, 'Không tìm thấy lần giao.');
  if (user.role === 'tutor' && assignment.tutorId !== user._id) throw new HttpError(403, 'Bạn không có quyền truy cập lần giao này.');
  return { user, assignment };
}

export async function movePayment(database: Database, session: StoreSession, assignment: Assignment, to: PaymentStatus, user: User) {
  const now = new Date();
  const result = requireValue(await database.assignments.findOneAndUpdate({ _id: assignment._id, active: true,
    paymentStatus: assignment.paymentStatus, paymentVersion: assignment.paymentVersion }, {
    $set: to === 'paid' ? { paymentStatus: to, contactGrantedAt: now } : { paymentStatus: to }, $inc: { paymentVersion: 1 },
  }, { session, returnDocument: 'after' }), 409, 'Lần giao hoặc trạng thái thanh toán đã thay đổi.');
  await database.paymentStatusHistory.insertOne({ _id: randomUUID(), entityId: assignment._id, version: result.paymentVersion,
    from: assignment.paymentStatus, to, actorId: user._id, actorName: user.name, at: now }, { session });
  return result;
}

function newReceipt(data: z.infer<typeof actualReceipt>, staff: User): Receipt {
  return { ...data, _id: randomUUID(), recordedAt: new Date(), actorName: staff.name, approvedRefund: 0, disbursedRefund: 0 };
}

export function paymentsRouter(database: Database) {
  const router = Router();
  router.get('/assignments', async (req, res) => {
    const user = actor(req);
    if (user.role === 'tutor') {
      res.json(await database.assignments.find({ tutorId: user._id }).sort({ assignedAt: -1 })
        .project<AssignmentSummary>(tutorAssignmentFields).toArray());
      return;
    }
    res.json(await database.assignments.find().sort({ assignedAt: -1 }).toArray());
  });
  router.get('/assignments/:id', async (req, res) => {
    const { user, assignment } = await assignmentFor(database, req);
    const staff = user.role === 'staff';
    const [history, declarations, receipts, refunds, matchedReceipt] = await Promise.all([
      database.paymentStatusHistory.find({ entityId: assignment._id }).sort({ version: -1 }).toArray(),
      database.paymentDeclarations.find({ assignmentId: assignment._id }).sort({ createdAt: -1 }).toArray(),
      staff ? database.receipts.find({ assignmentId: assignment._id }).sort({ recordedAt: -1 }).toArray() : [],
      staff ? database.refundCases.find({ assignmentId: assignment._id }).sort({ createdAt: -1 }).toArray() : [],
      staff ? null : database.receipts.findOne({ assignmentId: assignment._id, declarationId: { $type: 'string' } }, { projection: { _id: 1 } }),
    ]);
    if (staff) {
      const incidents = await database.incidents.find({ assignmentId: assignment._id }, { projection: { evidence: 0 } }).sort({ at: -1 }).toArray();
      res.json({ assignment, history, declarations, receipts, refunds, incidents, canDownloadReceipt: assignment.paymentStatus === 'paid' && receipts.some(receipt => receipt.declarationId) });
      return;
    }
    const { _id, requestCode, subject, grade, tutorName, active, assignedAt, salary, feeRate, feeAmount, paymentStatus, cancellationReason } = assignment;
    res.json({
      assignment: { _id, requestCode, subject, grade, tutorName, active, assignedAt, salary, feeRate, feeAmount, paymentStatus, cancellationReason },
      history: history.map(({ _id, from, to, at, actorId }) => ({ _id, from, to, at, actorName: actorId === user._id ? user.name : 'Thành viên CLB' })),
      declarations: declarations.map(({ reviewedBy: _reviewedBy, ...declaration }) => declaration),
      receipts, refunds, canDownloadReceipt: assignment.paymentStatus === 'paid' && Boolean(matchedReceipt),
    });
  });
  router.get('/assignments/:id/contact', async (req, res) => {
    actor(req, 'tutor');
    res.json(await transact(database, async session => {
      const { assignment } = await assignmentFor(database, req, session);
      if (!assignment.active || assignment.paymentStatus !== 'paid' || !assignment.contactGrantedAt) {
        throw new HttpError(403, 'Liên hệ chỉ hiển thị cho gia sư được giao lớp còn hiệu lực sau khi CLB xác nhận đủ phí.');
      }
      const request = requireValue(await database.tutoringRequests.findOne({ _id: assignment.requestId, status: 'assigned' }, { session }), 409, 'Đơn đã thay đổi.');
      const { name, phone, address } = requireValue(await database.parents.findOne({ _id: request.parentId }, { session }), 404, 'Không tìm thấy liên hệ.');
      return { name, phone, address };
    }));
  });
  router.post('/assignments/:id/declarations', async (req, res) => {
    const tutor = actor(req, 'tutor');
    const input = declarationFields.parse(req.body);
    res.status(201).json(await transact(database, async session => {
      const { assignment } = await assignmentFor(database, req, session);
      if (!assignment.active || assignment.paymentStatus !== 'unpaid') throw new HttpError(409, 'Lần giao không nhận thêm khai báo thanh toán.');
      const createdAt = new Date();
      const item: Declaration = { ...input, _id: randomUUID(), assignmentId: assignment._id, status: 'pending', createdAt,
        late: createdAt.getTime() > assignment.assignedAt.getTime() + declarationWindowMs };
      await movePayment(database, session, assignment, 'reviewing', tutor);
      await database.paymentDeclarations.insertOne(item, { session });
      return { ...item, evidence: undefined };
    }));
  });
  router.post('/assignments/:id/reconcile', async (req, res) => {
    const staff = actor(req, 'staff');
    const data = z.object({ declarationId: id, reference, amount: money, paidOn: date.optional() }).parse(req.body);
    res.json(await transact(database, async session => {
      const { assignment } = await assignmentFor(database, req, session);
      if (!assignment.active || assignment.paymentStatus !== 'reviewing') throw new HttpError(409, 'Lần giao đã hủy hoặc không còn chờ xác nhận.');
      const declaration = requireValue(await database.paymentDeclarations.findOne({ _id: data.declarationId, assignmentId: assignment._id,
        status: 'pending' }, { session }), 409, 'Khai báo không thuộc lần giao hoặc đã được xử lý.');
      if (data.reference !== declaration.reference) throw new HttpError(409, 'Tham chiếu không khớp khai báo.');
      const existing = await database.receipts.findOne({ reference: data.reference }, { session });
      if (existing && (existing.declarationId || (existing.assignmentId && existing.assignmentId !== assignment._id) || existing.amount !== data.amount)) {
        throw new HttpError(409, 'Khoản thu đã dùng hoặc không khớp số tiền/lần giao.');
      }
      if (existing && data.paidOn && existing.paidOn !== data.paidOn) {
        throw new HttpError(409, 'Ngày thực nhận không khớp với khoản thu trong sổ đối soát.');
      }
      const otherReceipts = await database.receipts.find({ assignmentId: assignment._id, reference: { $ne: data.reference } }, { session }).toArray();
      const total = otherReceipts.reduce((sum, item) => sum + item.amount, data.amount);
      if (total < assignment.feeAmount) throw new HttpError(409, 'Tổng số tiền thực nhận chưa đủ phí đã chốt.');
      const request = requireValue(await database.tutoringRequests.findOne({ _id: assignment.requestId, status: 'awaiting_payment' }, { session }), 409, 'Đơn không còn chờ thanh toán.');
      const now = new Date();
      const details = { assignmentId: assignment._id, declarationId: declaration._id, includedInFee: true, reconciledAt: now, actorName: staff.name };
      if (existing) await database.receipts.updateOne({ _id: existing._id }, { $set: details }, { session });
      else await database.receipts.insertOne({ ...newReceipt({ reference: data.reference, amount: data.amount, paidOn: data.paidOn ?? declaration.paidOn,
        note: '' }, staff), ...details }, { session });
      if (otherReceipts.length) await database.receipts.updateMany({ _id: { $in: otherReceipts.map(receipt => receipt._id) } }, { $set: { includedInFee: true } }, { session });
      await database.paymentDeclarations.updateOne({ _id: declaration._id, status: 'pending' },
        { $set: { status: 'confirmed', reviewedBy: staff.name, reviewedAt: now } }, { session });
      const updated = await movePayment(database, session, assignment, 'paid', staff);
      await moveRequest(database, session, request, 'assigned', staff);
      return updated;
    }));
  });
  router.post('/assignments/:id/reject-declaration', async (req, res) => {
    const staff = actor(req, 'staff');
    const data = z.object({ declarationId: id, reason: text(500) }).parse(req.body);
    res.json(await transact(database, async session => {
      const { assignment } = await assignmentFor(database, req, session);
      if (!assignment.active || assignment.paymentStatus !== 'reviewing') throw new HttpError(409, 'Lần giao không còn chờ xác nhận.');
      const result = await database.paymentDeclarations.updateOne({ _id: data.declarationId, assignmentId: assignment._id, status: 'pending' }, {
        $set: { status: 'rejected', reason: data.reason, reviewedBy: staff.name, reviewedAt: new Date() },
      }, { session });
      if (!result.modifiedCount) throw new HttpError(409, 'Khai báo đã được xử lý hoặc không thuộc lần giao.');
      return movePayment(database, session, assignment, 'unpaid', staff);
    }));
  });
  router.get('/receipts', async (req, res) => {
    actor(req, 'staff');
    res.json(await database.receipts.find().sort({ recordedAt: -1 }).toArray());
  });
  router.post('/receipts', async (req, res) => {
    const staff = actor(req, 'staff');
    const data = actualReceipt.parse(req.body);
    const receipt = newReceipt(data, staff);
    const existing = await transact(database, session => database.receipts.findOneAndUpdate(
      { reference: data.reference }, { $setOnInsert: receipt }, { upsert: true, returnDocument: 'before', session },
    ));
    if (existing) {
      if (existing.amount !== data.amount || existing.paidOn !== data.paidOn) {
        throw new HttpError(409, 'Mã tham chiếu đã có số tiền hoặc ngày nhận khác. Vui lòng kiểm tra sổ đối soát.');
      }
      res.json(existing);
      return;
    }
    res.status(201).json(receipt);
  });
  router.post('/receipts/:id/link', async (req, res) => {
    actor(req, 'staff');
    const _id = id.parse(req.params.id);
    const data = z.object({ assignmentId: id, note: text(500) }).parse(req.body);
    res.json(await transact(database, async session => {
      const assignment = requireValue(await database.assignments.findOne({ _id: data.assignmentId }, { session }), 404, 'Không tìm thấy lần giao.');
      await database.assignments.updateOne({ _id: assignment._id }, { $inc: { receiptRevision: 1 } }, { session });
      return requireValue(await database.receipts.findOneAndUpdate({ _id, assignmentId: { $exists: false } },
        { $set: { ...data, reconciledAt: new Date() } }, { session, returnDocument: 'after' }), 409, 'Khoản thu đã được gắn với một lần giao.');
    }));
  });
  router.get('/assignments/:id/receipt', async (req, res) => {
    const { assignment, receipt, additionalReceipts } = await transact(database, async session => {
      const { assignment } = await assignmentFor(database, req, session);
      const unavailable = 'Chưa có phiếu xác nhận thanh toán cho lần giao này.';
      if (assignment.paymentStatus !== 'paid') throw new HttpError(404, unavailable);
      const receipt = requireValue(await database.receipts.findOne(
        { assignmentId: assignment._id, declarationId: { $type: 'string' } }, { session },
      ), 404, unavailable);
      const additionalReceipts = await database.receipts.find({
        assignmentId: assignment._id, _id: { $ne: receipt._id }, includedInFee: true,
      }, { session }).sort({ paidOn: 1, reference: 1 }).toArray();
      return { assignment, receipt, additionalReceipts };
    });
    const total = additionalReceipts.reduce((sum, item) => sum + item.amount, receipt.amount);
    const rows = [['Mã khoản thu', receipt._id], ['Mã lớp', assignment.requestCode], ['Lần giao', assignment._id],
      ['Gia sư', assignment.tutorName], ['Tham chiếu', receipt.reference], ['Số tiền thực nhận (VND)', String(total)],
      ['Ngày nhận', receipt.paidOn], ['Thời điểm xác nhận', receipt.reconciledAt?.toISOString() ?? ''], ['Người xác nhận', receipt.actorName]];
    if (additionalReceipts.length) {
      for (const item of [receipt, ...additionalReceipts]) {
        rows.push(['Chi tiết khoản thu', `${item.reference} · ${item.paidOn} · ${item.amount} VND`]);
      }
    }
    res.attachment('phieu-xac-nhan-' + assignment.requestCode + '.txt').type('text/plain; charset=UTF-8')
      .send('\uFEFFPHIẾU XÁC NHẬN THANH TOÁN PHÍ NHẬN LỚP\n\n' + rows.map(([key, value]) => `${key}: ${value}`).join('\n') + '\n');
  });
  return router;
}
