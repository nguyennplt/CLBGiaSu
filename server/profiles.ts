import { warningCounts } from './warnings.ts';
import { Router } from 'express';
import { z } from 'zod';
import type { TutorProfile } from '../shared/domain.ts';
import type { Database } from './database.ts';
import {
  actor,
  evidence,
  HttpError,
  id,
  optionalText,
  requireValue,
  text,
} from './http.ts';

// Kiểm tra thông tin hồ sơ và định dạng minh chứng.
const documents = ['idFront', 'idBack', 'studentCard'] as const;
const summary = { evidence: 0, idFront: 0, idBack: 0, studentCard: 0, issuedBy: 0, issuedOn: 0 } as const;
const details = z.object({
  studentId: text(32),
  issuedOn: z.iso.date().refine(day => day <= new Date(Date.now() + 7 * 3600000).toISOString().slice(0, 10)),
  issuedBy: text(180),
  idFront: evidence.optional(), idBack: evidence.optional(), studentCard: evidence.optional(),
  subjects: text(180),
  qualifications: text(300),
  experience: text(500),
  evidenceNote: z.string().trim().max(400).optional(),
  evidence: evidence.optional(),
});

export function profilesRouter(database: Database) {
  const router = Router();

  // ==================================================
  // UC03.1 - GIA SƯ XEM HỒ SƠ CÁ NHÂN
  // ==================================================

  router.get('/profile', async (req, res) => {
    const tutor = actor(req, 'tutor');

    res.json(
      await database.tutorProfiles.findOne({
        _id: tutor._id,
      }, req.query.summary === '1' ? { projection: summary } : {}),
    );
  });

  // ==================================================
  // UC03.2 VÀ UC03.4 - NỘP VÀ BỔ SUNG HỒ SƠ
  // ==================================================

  router.put('/profile', async (req, res) => {
    const tutor = actor(req, 'tutor');
    const input = details.parse(req.body);

    const oldProfile = await database.tutorProfiles.findOne({
      _id: tutor._id,
    });

    // Chỉ được nộp lại khi cần bổ sung hoặc bị từ chối.
    if (
      oldProfile &&
      oldProfile.status !== 'changes' &&
      oldProfile.status !== 'rejected'
    ) {
      throw new HttpError(
        409,
        'Không thể nộp lại hồ sơ đang chờ duyệt hoặc đã được duyệt.',
      );
    }

    // Mỗi MSSV chỉ thuộc một hồ sơ, kể cả hồ sơ bị từ chối.
    const sameStudent = await database.tutorProfiles.findOne(
      { studentId: input.studentId, _id: { $ne: tutor._id } },
      { projection: { _id: 1 } },
    );
    if (sameStudent) {
      throw new HttpError(
        409,
        'MSSV này đã có trong hồ sơ khác. Vui lòng kiểm tra lại hoặc liên hệ CLB.',
      );
    }

    // Nộp hồ sơ lần đầu bắt buộc có ảnh minh chứng.
    const identity = { studentId: input.studentId, issuedOn: input.issuedOn, issuedBy: input.issuedBy,
      idFront: input.idFront, idBack: input.idBack, studentCard: input.studentCard };
    for (const key of documents) {
      const requested = oldProfile?.requestedDocuments?.includes(key);
      if (requested && !input[key]) throw new HttpError(400, 'Cần tải lại ảnh được yêu cầu.');
      if (oldProfile?.[key] && !requested && oldProfile.status !== 'rejected' && input[key]) {
        throw new HttpError(400, 'Chỉ thay ảnh được yêu cầu bổ sung.');
      }
      identity[key] ??= oldProfile?.[key];
      if (!identity[key]) throw new HttpError(400, 'Cần đủ hai mặt căn cước và thẻ sinh viên.');
    }

    const allowEvidenceUpdate =
      !oldProfile ||
      oldProfile.status === 'rejected' ||
      Boolean(oldProfile.requireEvidence);

    const nextEvidence = allowEvidenceUpdate
      ? (input.evidence ?? oldProfile?.evidence)
      : oldProfile?.evidence;

    const nextEvidenceNote = allowEvidenceUpdate
      ? (input.evidenceNote ?? oldProfile?.evidenceNote ?? '')
      : (oldProfile?.evidenceNote ?? '');

    // Kiểm tra yêu cầu bổ sung minh chứng của CLB.
    if (
      oldProfile?.status === 'changes' &&
      oldProfile.requireEvidence &&
      !input.evidence &&
      (
        !nextEvidenceNote ||
        nextEvidenceNote === oldProfile.evidenceNote
      )
    ) {
      throw new HttpError(
        400,
        'CLB yêu cầu nộp bổ sung minh chứng. Vui lòng tải ảnh hoặc cập nhật mô tả minh chứng.',
      );
    }

    // Kiểm tra dữ liệu minh chứng sau khi cập nhật.
    if (
      oldProfile &&
      documents.every(key => identity[key]?.dataUrl === oldProfile[key]?.dataUrl) &&
      identity.studentId === oldProfile.studentId && identity.issuedBy === oldProfile.issuedBy &&
      identity.issuedOn === oldProfile.issuedOn &&
      input.subjects === oldProfile.subjects &&
      input.qualifications === oldProfile.qualifications &&
      input.experience === oldProfile.experience &&
      nextEvidenceNote === oldProfile.evidenceNote &&
      nextEvidence?.dataUrl === oldProfile.evidence?.dataUrl
    ) {
      throw new HttpError(
        400,
        'Hồ sơ chưa được thay đổi. Vui lòng cập nhật trước khi gửi lại.',
      );
    }

    // Chuẩn bị hồ sơ để lưu vào cơ sở dữ liệu.
    const update: TutorProfile = {
      _id: tutor._id,
      name: tutor.name,
      ...identity, studentVerified: false, requestedDocuments: [],
      subjects: input.subjects,
      qualifications: input.qualifications,
      experience: input.experience,
      evidenceNote: nextEvidenceNote,
      evidence: nextEvidence,
      status: 'pending',
      updatedAt: new Date(),
    };

    if (!oldProfile) {
      // Nộp hồ sơ lần đầu.
      await database.tutorProfiles.insertOne(update);
    } else {
      // Nộp lại hồ sơ.
      // Không ghi đè nếu hồ sơ đã được xử lý hoặc thay đổi.
      const result = await database.tutorProfiles.replaceOne(
        {
          _id: tutor._id,
          status: oldProfile.status,
          updatedAt: oldProfile.updatedAt,
        },
        update,
      );

      if (!result.matchedCount) {
        throw new HttpError(
          409,
          'Hồ sơ đã thay đổi. Vui lòng tải lại và thử lại.',
        );
      }
    }

    res.json(update);
  });

  // ==================================================
  // UC03.1 - CLB XEM DANH SÁCH HỒ SƠ
  // ==================================================

  router.get('/profiles', async (req, res) => {
    actor(req, 'staff');

    const profiles = await database.tutorProfiles.find({}, { projection: summary }).sort({ updatedAt: -1 }).toArray();
    const counts = await warningCounts(database, profiles.map(p => p._id));
    res.json(profiles.map(profile => ({ ...profile, warningCount: counts.get(profile._id) ?? 0 })));
  });

  router.get('/profiles/:id/history', async (req, res) => {
    actor(req, 'staff');
    const rows = await database.assignments.find({ tutorId: id.parse(req.params.id) }).sort({ assignedAt: -1 }).toArray();
    const events = await database.incidents.find({ assignmentId: { $in: rows.map(r => r._id) } },
      { projection: { evidence: 0 } }).sort({ at: -1 }).toArray();
    res.json(rows.map(({ _id, requestCode, subject, grade, assignedAt, active, cancelledAt, paymentStatus, lesson }) =>
      ({ _id, requestCode, subject, grade, assignedAt, active, cancelledAt, paymentStatus, lesson,
        events: events.filter(e => e.assignmentId === _id) })));
  });

  router.get('/profiles/:id', async (req, res) => {
    actor(req, 'staff');

    res.json(
      requireValue(
        await database.tutorProfiles.findOne({
          _id: id.parse(req.params.id),
        }),
        404,
        'Không tìm thấy hồ sơ.',
      ),
    );
  });

  // ==================================================
  // UC03.3 - CLB XÉT DUYỆT HỒ SƠ
  // ==================================================

  router.post('/profiles/:id/review', async (req, res) => {
    const staff = actor(req, 'staff');

    const data = z.object({
      requestedDocuments: z.array(z.enum(documents)).max(3).default([]),
      studentVerified: z.boolean().optional(),
      decision: z.enum([
        'approved',
        'changes',
        'rejected',
      ]),
      reason: optionalText(500),
      requireEvidence: z.boolean().optional(),
      evidenceRequestNote: optionalText(300),
    }).refine(
      input =>
        input.decision === 'approved' ||
        input.reason.length > 0,
      'Cần ghi lý do yêu cầu bổ sung hoặc từ chối.',
    ).parse(req.body);

    const current = requireValue(await database.tutorProfiles.findOne({ _id: id.parse(req.params.id), status: 'pending' }),
      409, 'Hồ sơ không còn chờ duyệt.');
    if (data.decision === 'approved' && (!data.studentVerified || !current.studentId || !current.issuedOn ||
        !current.issuedBy || !documents.every(key => current[key]?.dataUrl))) {
      throw new HttpError(400, 'Cần kiểm tra đầy đủ giấy tờ và xác nhận sinh viên HCMUE.');
    }
    const allowEvidence =
      data.decision === 'changes' &&
      Boolean(data.requireEvidence);

    const result = await database.tutorProfiles.findOneAndUpdate(
      {
        _id: id.parse(req.params.id),
        status: 'pending', updatedAt: current.updatedAt,
      },
      {
        $set: {
          status: data.decision,
          studentVerified: data.decision === 'approved',
          requestedDocuments: data.decision === 'changes' ? [...new Set(data.requestedDocuments)] : [],
          reason: data.reason,
          requireEvidence: allowEvidence,
          evidenceRequestNote: allowEvidence
            ? data.evidenceRequestNote
            : '',
          reviewedBy: staff.name,
          reviewedAt: new Date(),
        },
      },
      {
        returnDocument: 'after',
      },
    );

    res.json(
      requireValue(
        result,
        409,
        'Hồ sơ đã được xử lý hoặc chưa ở trạng thái Chờ duyệt.',
      ),
    );
  });

  return router;
}