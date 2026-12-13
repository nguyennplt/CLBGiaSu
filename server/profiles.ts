import { Router } from 'express';
import { z } from 'zod';
import type { TutorProfile } from '../shared/domain.ts';
import type { Database } from './database.ts';
import { actor, evidence, HttpError, id, optionalText, requireValue, text } from './http.ts';

const details = z.object({
  subjects: text(180), qualifications: text(300), experience: text(500), evidenceNote: optionalText(400), evidence: evidence.optional(),
}).refine(data => data.evidence || data.evidenceNote, 'Vui lòng cung cấp minh chứng hoặc mô tả minh chứng.');

export function profilesRouter(database: Database) {
  const router = Router();
  router.get('/profile', async (req, res) => {
    res.json(await database.tutorProfiles.findOne({ _id: actor(req, 'tutor')._id }));
  });
  router.put('/profile', async (req, res) => {
    const tutor = actor(req, 'tutor');
    const input = details.parse(req.body);
    const oldProfile = await database.tutorProfiles.findOne({ _id: tutor._id });
    if (oldProfile && oldProfile.status !== 'changes') {
      throw new HttpError(409, 'Chỉ được nộp lại khi CLB yêu cầu bổ sung.');
    }
    const update: TutorProfile = {
      ...input,
      evidence: oldProfile && !oldProfile.requireEvidence ? oldProfile.evidence : input.evidence,
      evidenceNote: oldProfile && !oldProfile.requireEvidence ? oldProfile.evidenceNote : input.evidenceNote,
      _id: tutor._id,
      name: tutor.name,
      status: 'pending',
      updatedAt: new Date(),
    };
    if (oldProfile?.requireEvidence && !input.evidence && input.evidenceNote === oldProfile.evidenceNote) {
      throw new HttpError(400, 'CLB yêu cầu nộp bổ sung minh chứng. Vui lòng tải ảnh minh chứng hoặc cập nhật mô tả minh chứng.');
    }
    if (!oldProfile) {
      await database.tutorProfiles.insertOne(update);
    } else {
      const result = await database.tutorProfiles.replaceOne({ _id: tutor._id, status: 'changes' }, update);
      if (!result.modifiedCount) throw new HttpError(409, 'Chỉ được nộp lại khi CLB yêu cầu bổ sung.');
    }
    res.json(update);
  });
  router.get('/profiles', async (req, res) => {
    actor(req, 'staff');
    res.json(await database.tutorProfiles.find({}, { projection: { evidence: 0 } }).sort({ updatedAt: -1 }).toArray());
  });
  router.get('/profiles/:id', async (req, res) => {
    actor(req, 'staff');
    res.json(requireValue(await database.tutorProfiles.findOne({ _id: id.parse(req.params.id) }), 404, 'Không tìm thấy hồ sơ.'));
  });
  router.post('/profiles/:id/review', async (req, res) => {
    const staff = actor(req, 'staff');
    const data = z.object({
      decision: z.enum(['approved', 'changes', 'rejected']),
      reason: optionalText(500),
      requireEvidence: z.boolean().optional(),
      evidenceRequestNote: optionalText(300),
    }).refine(
      input => input.decision === 'approved' || input.reason.length > 0, 'Cần ghi lý do yêu cầu bổ sung hoặc từ chối.',
    ).parse(req.body);
    const allowEvidence = data.decision === 'changes' && Boolean(data.requireEvidence);
    const result = await database.tutorProfiles.findOneAndUpdate({ _id: id.parse(req.params.id), status: 'pending' }, {
      $set: {
        status: data.decision,
        reason: data.reason,
        requireEvidence: allowEvidence,
        evidenceRequestNote: allowEvidence ? data.evidenceRequestNote : '',
        reviewedBy: staff.name,
        reviewedAt: new Date(),
      },
    }, { returnDocument: 'after' });
    res.json(requireValue(result, 409, 'Hồ sơ đã được xử lý hoặc chưa ở trạng thái Chờ duyệt.'));
  });
  return router;
}
