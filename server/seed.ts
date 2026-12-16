import { randomUUID } from 'node:crypto';
import { createAccount } from './accounts.ts';
import { transact, type Database } from './database.ts';
import { demoRefundPolicy, type PaymentStatus, type RequestStatus, type TutorProfile, type TutoringRequest } from '../shared/domain.ts';

export const demoPassword = 'DemoGiaSu!2026';

export async function seedBase(db: Database) {
  const now = new Date();
  if (db.db.storage !== 'memory') throw new Error('Chỉ khởi tạo dữ liệu mẫu trong RAM.');
  const users = [
    { name: 'Điều phối CLB', email: 'clb@example.test', role: 'staff' },
    { name: 'Minh An', email: 'an@example.test', role: 'tutor' },
    { name: 'Gia Bình', email: 'binh@example.test', role: 'tutor' },
    { name: 'Hoài Linh', email: 'linh@example.test', role: 'tutor' },
    { name: 'Admin', username: 'admin', password: 'Admin@123', role: 'staff' },
    { name: 'GS1', username: 'gs1', password: 'GS1@123', role: 'tutor' },
  ] as const;
  for (const input of users) {
    const key = 'username' in input ? { username: input.username } : { email: input.email };
    const user = await db.accounts.findOne(key) ?? await createAccount(db, { password: demoPassword, ...input });
    if (user.role === 'staff') continue;
    const profile: TutorProfile = { _id: user._id, name: user.name, subjects: 'username' in input ? 'Toán, Tiếng Anh, Ngữ văn, Vật lý, Hóa học' : 'Toán, Tiếng Anh', qualifications: 'Sinh viên năm ba',
      experience: 'Hai năm hỗ trợ học sinh THCS', evidenceNote: 'Hồ sơ giả lập để trình diễn quy trình xét duyệt.', updatedAt: now,
      status: 'email' in input && input.email === 'linh@example.test' ? 'pending' : 'approved' };
    if (profile.status === 'approved') { profile.reviewedBy = users[0].name; profile.reviewedAt = now; }
    await db.tutorProfiles.updateOne({ _id: user._id }, { $setOnInsert: profile }, { upsert: true });
  }

  const staff = (await db.accounts.findOne({ email: users[0].email }))!;
  const samples = [
    { code: 'GS-DEMO-01', subject: 'Toán', grade: 'Lớp 8', area: 'Quận 5', mode: 'onsite', schedule: 'Thứ 3 và Thứ 5 · 18:30', monthlySalary: 2400000,
      requirements: 'Củng cố đại số và hình học. Ưu tiên gia sư có kinh nghiệm dạy học sinh THCS.', status: 'recruiting' },
    { code: 'GS-DEMO-02', subject: 'Tiếng Anh', grade: 'Lớp 6', area: 'Quận 3', mode: 'onsite', schedule: 'Thứ 4 và Thứ 7 · 19:00', monthlySalary: 2000000,
      requirements: 'Tập trung luyện giao tiếp và nền tảng ngữ pháp.', status: 'recruiting' },
    { code: 'GS-DEMO-03', subject: 'Vật lý', grade: 'Lớp 10', area: 'Bình Thạnh', mode: 'online', schedule: 'Chủ nhật · 09:00', monthlySalary: 1800000,
      requirements: 'Chờ CLB kiểm tra lịch học trước khi công khai.', status: 'ready' },
    { code: 'GS-DEMO-04', subject: 'Vật lý', grade: 'Lớp 11', area: 'Thủ Đức', mode: 'online', schedule: 'Thứ 2 và Thứ 6 · 19:30', monthlySalary: 2800000,
      requirements: 'Ôn tập điện học và hướng dẫn giải bài tập.', status: 'recruiting' },
    { code: 'GS-DEMO-05', subject: 'Ngữ văn', grade: 'Lớp 9', area: 'Tân Bình', mode: 'onsite', schedule: 'Thứ 3 và Thứ 7 · 18:00', monthlySalary: 2600000,
      requirements: 'Luyện viết bài văn nghị luận và ôn thi vào lớp 10.', status: 'recruiting' },
    { code: 'GS-DEMO-06', subject: 'Hóa học', grade: 'Lớp 12', area: 'Quận 10', mode: 'onsite', schedule: 'Thứ 2 và Thứ 4 · 18:30', monthlySalary: 3200000,
      requirements: 'Hệ thống kiến thức và luyện đề tốt nghiệp.', status: 'recruiting' },
    { code: 'GS-DEMO-07', subject: 'Tiếng Anh', grade: 'Lớp 7', area: 'Bình Thạnh', mode: 'online', schedule: 'Thứ 7 và Chủ nhật · 09:00', monthlySalary: 1800000,
      requirements: 'Luyện phát âm và hội thoại theo chủ đề.', status: 'recruiting' },
  ] as const;
  for (const [index, input] of samples.entries()) {
    if (await db.tutoringRequests.findOne({ code: input.code })) continue;
    const _id = randomUUID();
    const parentId = randomUUID();
    const statuses: RequestStatus[] = input.status === 'ready' ? ['draft', 'ready'] : ['draft', 'ready', 'recruiting'];
    const doc: TutoringRequest = { ...input, _id, parentId, version: statuses.length, activityVersion: 0, createdAt: new Date(now.getTime() - index * 1000), updatedAt: now };
    await transact(db, async session => {
      await db.parents.insertOne({ _id: parentId, name: 'Phụ huynh giả lập', phone: '0900000001', address: 'Địa chỉ lớp giả lập · ' + input.area }, { session });
      await db.tutoringRequests.insertOne(doc, { session });
      for (const [stepIdx, to] of statuses.entries()) {
        await db.requestStatusHistory.insertOne({ _id: randomUUID(), entityId: _id, version: stepIdx + 1,
          from: statuses[stepIdx - 1], to, actorId: staff._id, actorName: staff.name, at: now }, { session });
      }
    });
  }
}


// Các tình huống giả lập độc lập với MongoDB.
const scenarios = [
  { code: 'GS-DEMO-08', subject: 'Toán', level: 8, area: 'Quận 5', schedule: 'Thứ 3 và Thứ 5, 18:30 - 20:00', salary: 2000000,
    requirements: 'Sinh viên sư phạm, có kinh nghiệm giảng dạy Toán THCS, nhiệt tình, kiên nhẫn, hỗ trợ học sinh củng cố kiến thức cơ bản.', scenario: 'full',
  },
  { code: 'GS-DEMO-09', subject: 'Tiếng Anh', level: 6, area: 'Quận 3', schedule: 'Thứ 2 và 5, 18:30', salary: 2500000,
    requirements: '[Mẫu] Luyện nghe và giao tiếp.', scenario: 'unpaid',
  },
  { code: 'GS-DEMO-10', subject: 'Ngữ văn', level: 9, area: 'Tân Bình', schedule: 'Thứ 4 và 6, 19:00', salary: 2400000,
    requirements: '[Mẫu] Luyện viết nghị luận.', scenario: 'partial',
  },
  { code: 'GS-DEMO-11', subject: 'Vật lý', level: 11, area: 'Thủ Đức', schedule: 'Thứ 7, 09:00', salary: 3000000,
    requirements: '[Mẫu] Ôn điện học.', scenario: 'paid',
  },
  { code: 'GS-DEMO-12', subject: 'Hóa học', level: 12, area: 'Quận 10', schedule: 'Chủ nhật, 14:00', salary: 3200000,
    requirements: '[Mẫu] Luyện thi tốt nghiệp.', scenario: 'pending',
  },
  { code: 'GS-DEMO-13', subject: 'Toán', level: 5, area: 'Gò Vấp', schedule: 'Thứ 3 và 5, 17:30', salary: 1800000,
    requirements: '[Mẫu] Ôn phân số.', scenario: 'open',
  },
  { code: 'GS-DEMO-14', subject: 'Tin học', level: 10, area: 'Quận 7', schedule: 'Thứ 7, 14:00', salary: 2200000,
    requirements: '[Mẫu] Thực hành Python cơ bản.', scenario: 'open',
  },
  { code: 'GS-DEMO-15', subject: 'Sinh học', level: 12, area: 'Phú Nhuận', schedule: 'Thứ 2 và 4, 19:00', salary: 2800000,
    requirements: '[Mẫu] Luyện đề di truyền học.', scenario: 'open',
  },
  { code: 'GS-DEMO-16', subject: 'Tiếng Việt', level: 3, area: 'Quận 6', schedule: 'Thứ 4 và 6, 17:00', salary: 1600000,
    requirements: '[Mẫu] Rèn đọc hiểu và chính tả.', scenario: 'open',
  },
] as const;

export async function seedDemo(db: Database) {
  if (db.db.storage !== 'memory') throw new Error('Dữ liệu demo chỉ chạy trong RAM.');
  await seedBase(db);
  const admin = (await db.accounts.findOne({ username: 'admin' }))!;
  const tutor = (await db.accounts.findOne({ username: 'gs1' }))!;
  const start = Date.now() - 12000;
  const at = (step: number) => new Date(start + step * 1000);
  const day = new Date(at(7).getTime() + 7 * 3600000).toISOString().slice(0, 10);

  for (const { code, subject, level, area, schedule, salary, requirements, scenario } of scenarios) {
    if (await db.tutoringRequests.findOne({ code })) continue;
    const grade = 'Lớp ' + level;
    const parentId = randomUUID(), requestId = randomUUID(), assignmentId = randomUUID();
    const applied = scenario !== 'open';
    const assigned = applied && scenario !== 'pending';
    const paid = assigned && scenario !== 'unpaid';
    const cancelled = scenario === 'partial' || scenario === 'full';
    const taught = scenario === 'partial';
    const reason = taught ? '[Mẫu] Gia đình chuyển nơi ở sau buổi đầu, không tiếp tục học. Đề nghị hoàn 50% phí.' : 'Phụ huynh thay đổi kế hoạch học tập, gia sư chưa bắt đầu dạy.';
    const order: [RequestStatus, number][] = [['draft', 0], ['ready', 1], ['recruiting', 2]];
    if (assigned) order.push(['awaiting_payment', 5]);
    if (paid) order.push(['assigned', 7]);
    if (cancelled) order.push(['cancelled', 9]);

    await transact(db, async session => {
      const opts = { session };
      const [status, last] = order[order.length - 1];
      await db.parents.insertOne({ _id: parentId, name: 'Phụ huynh mẫu ' + code.slice(-2),
        phone: '00000000' + code.slice(-2), address: 'Địa chỉ giả lập tại ' + area }, opts);
      await db.tutoringRequests.insertOne({ _id: requestId, parentId, code, subject, grade, area, schedule,
        monthlySalary: salary, requirements, mode: 'onsite', status,
        version: order.length, activityVersion: assigned ? 2 : applied ? 1 : 0, createdAt: at(0), updatedAt: at(last) }, opts);
      for (const [j, [to, step]] of order.entries()) {
        await db.requestStatusHistory.insertOne({ _id: randomUUID(), entityId: requestId, version: j + 1,
          from: order[j - 1]?.[0], to, at: at(step), actorId: admin._id, actorName: admin.name }, opts);
      }
      if (!applied) return;
      const shared = { requestId, requestCode: code, subject, grade, tutorId: tutor._id, tutorName: tutor.name };
      const applicationId = randomUUID();
      await db.applications.insertOne({ ...shared, _id: applicationId, createdAt: at(3),
        status: assigned ? 'accepted' : 'pending', ...(assigned && { reviewedAt: at(4), reviewedBy: admin.name }) }, opts);
      if (!assigned) return;
      const amount = salary / 5;
      const payments: PaymentStatus[] = paid ? ['unpaid', 'reviewing', 'paid'] : ['unpaid'];
      await db.assignments.insertOne({ ...shared, _id: assignmentId, applicationId, staffId: admin._id,
        active: !cancelled, assignedAt: at(5), salary, feeRate: 20, feeAmount: amount,
        refundPolicy: { ...demoRefundPolicy }, paymentStatus: paid ? 'paid' : 'unpaid', paymentVersion: payments.length,
        ...(paid && { contactGrantedAt: at(7) }),
        ...(cancelled && { cancelledAt: at(9), cancellationReason: reason }),
        ...(taught && { lesson: { parentAgreedOn: day, tutorAgreedOn: day, startOn: day, endOn: day,
          basis: 'Đã dạy một buổi trong tuần đầu.', recordedBy: admin.name } }) }, opts);
      for (const [j, to] of payments.entries()) {
        const actor = to === 'reviewing' ? tutor : admin;
        await db.paymentStatusHistory.insertOne({ _id: randomUUID(), entityId: assignmentId, version: j + 1,
          from: payments[j - 1], to, actorId: actor._id, actorName: actor.name, at: at(5 + j) }, opts);
      }
      if (!paid) return;
      const declarationId = randomUUID(), receiptId = randomUUID(), refundId = randomUUID();
      const reference = 'THU-' + code;
      const evidenceNote = 'Minh chứng giả lập cho lớp ' + code;
      const payment = { assignmentId, amount, reference, paidOn: day };
      const rate = taught ? demoRefundPolicy.afterStartRate : demoRefundPolicy.beforeStartRate;
      const refund = cancelled ? amount * rate / 100 : 0;
      await db.paymentDeclarations.insertOne({ ...payment, _id: declarationId, evidenceNote,
        status: 'confirmed', late: false, createdAt: at(6), reviewedAt: at(7), reviewedBy: admin.name }, opts);
      await db.receipts.insertOne({ ...payment, _id: receiptId, declarationId, recordedAt: at(7), reconciledAt: at(7),
        actorName: admin.name, includedInFee: true, approvedRefund: refund, disbursedRefund: refund }, opts);
      if (!cancelled) return;
      await db.incidents.insertOne({ _id: randomUUID(), requestId, assignmentId, action: 'cancelled',
        reason, staff: admin.name, at: at(9) }, opts);
      await db.refundCases.insertOne({ _id: refundId, assignmentId, receiptId, kind: 'refund', weeks: taught ? 1 : 0,
        basis: taught ? 'Đã dạy một buổi trong tuần đầu.' : 'Hủy trước buổi đầu.', rate, entitled: refund, approved: refund, disbursed: refund, status: 'completed',
        createdAt: at(10), decidedAt: at(11), decidedBy: admin.name }, opts);
      await db.refundDisbursements.insertOne({ _id: randomUUID(), refundId, receiptId, reference: 'HOAN-' + code,
        amount: refund, at: at(12), staff: admin.name }, opts);
    });
  }
}
