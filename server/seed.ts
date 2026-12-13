import { randomUUID } from 'node:crypto';
import { createAccount } from './accounts.ts';
import { transact, type Database } from './database.ts';
import type { RequestStatus, TutorProfile, TutoringRequest } from '../shared/domain.ts';

export const demoPassword = 'DemoGiaSu!2026';

export async function seedDemo(db: Database) {
  const now = new Date();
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
    const profile: TutorProfile = { _id: user._id, name: user.name, subjects: 'Toán, Tiếng Anh', qualifications: 'Sinh viên năm ba',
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
