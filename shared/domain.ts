export const labels = {
  draft: 'Nháp', ready: 'Chờ đăng tuyển', recruiting: 'Đang tuyển', awaiting_payment: 'Chờ thanh toán',
  assigned: 'Đã giao', cancelled: 'Đã hủy', pending: 'Chờ duyệt', changes: 'Yêu cầu bổ sung', approved: 'Đã duyệt',
  rejected: 'Từ chối', accepted: 'Chấp thuận', unpaid: 'Chưa thanh toán', reviewing: 'Chờ xác nhận', paid: 'Đã thanh toán',
  proposed: 'Đề nghị hoàn', authorized: 'Được duyệt', completed: 'Đã hoàn tiền',
} as const;

export type Role = 'staff' | 'tutor';
export type RequestStatus = 'draft' | 'ready' | 'recruiting' | 'awaiting_payment' | 'assigned' | 'cancelled';
export type ProfileStatus = 'pending' | 'changes' | 'approved' | 'rejected';
export type ApplicationStatus = 'pending' | 'accepted' | 'rejected';
export type PaymentStatus = 'unpaid' | 'reviewing' | 'paid';

export interface User {
  _id: string;
  name: string;
  role: Role;
}

export interface Evidence {
  name: string;
  dataUrl: string;
}

export type DocumentKey = 'idFront' | 'idBack' | 'studentCard';
export interface TutorProfile {
  studentId?: string;
  issuedOn?: string;
  issuedBy?: string;
  idFront?: Evidence;
  idBack?: Evidence;
  studentCard?: Evidence;
  requestedDocuments?: DocumentKey[];
  studentVerified?: boolean;
  _id: string;
  name: string;
  subjects: string;
  qualifications: string;
  experience: string;
  evidenceNote: string;
  evidence?: Evidence;
  status: ProfileStatus;
  updatedAt: Date;
  reviewedBy?: string;
  reviewedAt?: Date;
  reason?: string;
  requireEvidence?: boolean;
  evidenceRequestNote?: string;
}

export interface Parent {
  _id: string;
  name: string;
  phone: string;
  address: string;
}

export interface TutoringRequest {
  weeklySlots?: import('./schedule.ts').WeeklySlot[];
  _id: string;
  code: string;
  parentId: string;
  subject: string;
  grade: string;
  area: string;
  mode?: 'online' | 'onsite';
  schedule: string;
  monthlySalary?: number;
  requirements: string;
  status: RequestStatus;
  version: number;
  activityVersion: number;
  createdAt: Date;
  updatedAt: Date;
}

export type RequestPreview = Pick<TutoringRequest, '_id' | 'code' | 'subject' | 'grade' | 'area' | 'monthlySalary' | 'status'>;
export type PublicClass = RequestPreview & Pick<TutoringRequest, 'mode' | 'schedule'>;

export interface StaffOverviewData {
  counts: { recruiting: number; assigned: number; pendingProfiles: number; reviewingPayments: number };
  recentRequests: RequestPreview[];
}

export interface Application {
  _id: string;
  requestId: string;
  requestCode: string;
  subject: string;
  grade: string;
  tutorId: string;
  tutorName: string;
  status: ApplicationStatus;
  createdAt: Date;
  reviewedBy?: string;
  reviewedAt?: Date;
  reason?: string;
}

export interface StatusEntry {
  _id: string;
  entityId: string;
  version: number;
  from?: RequestStatus | PaymentStatus;
  to: RequestStatus | PaymentStatus;
  actorId: string;
  actorName: string;
  at: Date;
}

export interface Assignment {
  _id: string;
  requestId: string;
  requestCode: string;
  subject: string;
  grade: string;
  applicationId: string;
  tutorId: string;
  tutorName: string;
  staffId: string;
  active: boolean;
  assignedAt: Date;
  salary: number;
  feeRate: number;
  feeAmount: number;
  refundPolicy: { name: string; maxWeek: number; afterStartRate: number; beforeStartRate: number };
  paymentStatus: PaymentStatus;
  paymentVersion: number;
  receiptRevision?: number;
  contactGrantedAt?: Date;
  cancelledAt?: Date;
  cancellationReason?: string;
  lesson?: { parentAgreedOn: string; tutorAgreedOn: string; startOn: string; endOn?: string; basis: string; recordedBy: string };
}

export type AssignmentSummary = Pick<Assignment,
  '_id' | 'requestCode' | 'subject' | 'grade' | 'tutorName' | 'active' | 'feeAmount' | 'paymentStatus'>;

export interface Declaration {
  _id: string;
  assignmentId: string;
  reference: string;
  amount: number;
  paidOn: string;
  evidenceNote: string;
  evidence?: Evidence;
  status: 'pending' | 'confirmed' | 'rejected';
  createdAt: Date;
  late: boolean;
  reviewedBy?: string;
  reviewedAt?: Date;
  reason?: string;
}

export interface Receipt {
  _id: string;
  reference: string;
  amount: number;
  paidOn: string;
  recordedAt: Date;
  actorName: string;
  assignmentId?: string;
  declarationId?: string;
  includedInFee?: boolean;
  reconciledAt?: Date;
  note?: string;
  approvedRefund: number;
  disbursedRefund: number;
}

export interface Incident {
  caseId?: string;
  source?: 'Phụ huynh' | 'Gia sư' | 'Thành viên CLB';
  cause?: 'Chưa xác định' | 'Gia sư' | 'Phụ huynh' | 'Khách quan';
  internalNote?: string;
  flagged?: boolean;
  evidence?: Evidence;
  hasEvidence?: boolean;
  _id: string;
  requestId: string;
  assignmentId?: string;
  reason: string;
  action: 'reported' | 'reopened' | 'cancelled' | 'resolved';
  at: Date;
  staff: string;
}

export interface RefundCase {
  _id: string;
  assignmentId: string;
  receiptId: string;
  kind: 'refund' | 'return';
  weeks: number;
  basis: string;
  rate: number;
  entitled: number;
  approved: number;
  disbursed: number;
  status: 'proposed' | 'authorized' | 'completed';
  createdAt: Date;
  decidedAt?: Date;
  decidedBy?: string;
}

export interface Disbursement {
  _id: string;
  refundId: string;
  receiptId: string;
  reference: string;
  amount: number;
  staff: string;
  at: Date;
}

export const demoRefundPolicy = { name: 'Chính sách giả lập cho demo', maxWeek: 2, afterStartRate: 50, beforeStartRate: 100 } as const;
export const declarationWindowMs = 24 * 60 * 60 * 1000;
