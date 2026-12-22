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
const details = z.object({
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
      }),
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

    // Nộp hồ sơ lần đầu bắt buộc có ảnh minh chứng.
    if (!oldProfile && !input.evidence) {
      throw new HttpError(
        400,
        'Vui lòng tải ảnh minh chứng khi nộp hồ sơ lần đầu.',
      );
    }

    // Giữ minh chứng cũ nếu CLB chỉ yêu cầu bổ sung thông tin.
    // Hồ sơ bị từ chối được sửa thông tin và minh chứng.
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
    if (!nextEvidence && !nextEvidenceNote) {
      throw new HttpError(
        400,
        'Vui lòng cung cấp minh chứng hoặc mô tả minh chứng.',
      );
    }

    // Chặn nộp lại nếu hồ sơ không có thay đổi thực sự.
    if (
      oldProfile &&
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

    res.json(
      await database.tutorProfiles
        .find({}, { projection: { evidence: 0 } })
        .sort({ updatedAt: -1 })
        .toArray(),
    );
  });

  // ==================================================
  // UC03.1 - CLB XEM CHI TIẾT HỒ SƠ
  // ==================================================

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

    const allowEvidence =
      data.decision === 'changes' &&
      Boolean(data.requireEvidence);

    const result = await database.tutorProfiles.findOneAndUpdate(
      {
        _id: id.parse(req.params.id),
        status: 'pending',
      },
      {
        $set: {
          status: data.decision,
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