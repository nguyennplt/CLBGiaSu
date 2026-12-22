import type * as Api from '../shared/domain.ts';
import type { Assignment, Evidence } from '../shared/domain.ts';

export * from '../shared/domain.ts';

// Máy chủ cũ có thể tắt phần mở rộng bằng VITE_EXTENDED_API=false.
export const extendedApi = import.meta.env.VITE_EXTENDED_API !== 'false';

export type TutoringRequest = Api.TutoringRequest;

export type StaffRequestPreview = Api.RequestPreview & {
  mode?: TutoringRequest['mode'];
  applicationCount?: number;
  pendingCount?: number;
};

export const documentKeys = ['idFront', 'idBack', 'studentCard'] as const;
export type DocumentKey = typeof documentKeys[number];
export const documentLabels: Record<DocumentKey, string> = {
  idFront: 'Căn cước mặt trước', idBack: 'Căn cước mặt sau', studentCard: 'Thẻ sinh viên HCMUE',
};

export function todayInVietnam() {
  return new Date(Date.now() + 7 * 3600000).toISOString().slice(0, 10);
}

export function hasIdentity(profile: TutorProfile) {
  return !!(profile.studentId && profile.issuedOn && profile.issuedBy && documentKeys.every(key => profile[key]?.dataUrl));
}

// Các hồ sơ cũ có thể chưa được bổ sung giấy tờ.
export type TutorProfile = Api.TutorProfile;

export const sources = ['Phụ huynh', 'Gia sư', 'Thành viên CLB'] as const;
export const causes = ['Chưa xác định', 'Gia sư', 'Phụ huynh', 'Khách quan'] as const;

export type Incident = Api.Incident;

export function flaggedCases(events: Incident[]) {
  return new Set(events.filter(e => e.assignmentId && e.flagged && e.cause === 'Gia sư'
    && e.action !== 'reported').map(e => e.caseId ?? e._id));
}

export type TutorHistoryRow = Pick<Assignment, '_id' | 'requestCode' | 'subject' | 'grade' |
  'assignedAt' | 'active' | 'cancelledAt' | 'paymentStatus' | 'lesson'> & { events: Incident[] };
