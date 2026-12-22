export const tables = {
  "accounts": {
    "collection": "TAI_KHOAN",
    "fields": {
      "_id": "MA_TAI_KHOAN",
      "name": "HO_TEN",
      "role": "VAI_TRO",
      "username": "TEN_DANG_NHAP",
      "email": "THU_DIEN_TU",
      "phone": "SO_DIEN_THOAI",
      "passwordHash": "MAT_KHAU_BAM",
      "locked": "BI_KHOA",
      "createdAt": "NGAY_TAO"
    }
  },
  "sessions": {
    "collection": "PHIEN_DANG_NHAP",
    "fields": {
      "_id": "MA_PHIEN",
      "accountId": "MA_TAI_KHOAN",
      "expiresAt": "THOI_DIEM_HET_HAN"
    }
  },
  "tutorProfiles": {
    "collection": "HO_SO_GIA_SU",
    "fields": {
      "_id": "MA_TAI_KHOAN",
      "name": "HO_TEN",
      "subjects": "MON_GIANG_DAY",
      "qualifications": "TRINH_DO",
      "experience": "KINH_NGHIEM",
      "evidenceNote": "MO_TA_MINH_CHUNG",
      "evidence.name": "TEN_TEP_MINH_CHUNG",
      "evidence.dataUrl": "DU_LIEU_MINH_CHUNG",
      "status": "TRANG_THAI",
      "updatedAt": "CAP_NHAT_LUC",
      "reviewedBy": "NGUOI_XET_DUYET",
      "reviewedAt": "XET_DUYET_LUC",
      "reason": "LY_DO",
      "requireEvidence": "CAN_MINH_CHUNG",
      "studentId": "MA_SINH_VIEN",
      "issuedOn": "NGAY_CAP_CCCD",
      "issuedBy": "NOI_CAP_CCCD",
      "idFront": "CCCD_MAT_TRUOC",
      "idBack": "CCCD_MAT_SAU",
      "studentCard": "THE_SINH_VIEN",
      "requestedDocuments": "GIAY_TO_CAN_BO_SUNG",
      "studentVerified": "DA_XAC_MINH_SINH_VIEN",
      "evidenceRequestNote": "YEU_CAU_BO_SUNG"
    }
  },
  "parents": {
    "collection": "PHU_HUYNH",
    "fields": {
      "_id": "MA_PHU_HUYNH",
      "name": "HO_TEN",
      "phone": "SO_DIEN_THOAI",
      "address": "DIA_CHI"
    }
  },
  "tutoringRequests": {
    "collection": "DON_TIM_GIA_SU",
    "fields": {
      "_id": "MA_DON",
      "code": "MA_LOP",
      "parentId": "MA_PHU_HUYNH",
      "subject": "MON_HOC",
      "grade": "KHOI_LOP",
      "area": "KHU_VUC",
      "mode": "HINH_THUC_DAY",
      "weeklySlots": "KHUNG_GIO_HOC",
      "schedule": "LICH_HOC",
      "monthlySalary": "LUONG_THANG",
      "requirements": "YEU_CAU",
      "status": "TRANG_THAI",
      "version": "PHIEN_BAN",
      "activityVersion": "PHIEN_BAN_HOAT_DONG",
      "createdAt": "NGAY_TAO",
      "updatedAt": "CAP_NHAT_LUC"
    }
  },
  "applications": {
    "collection": "UNG_TUYEN",
    "fields": {
      "_id": "MA_UNG_TUYEN",
      "requestId": "MA_DON",
      "requestCode": "MA_LOP",
      "subject": "MON_HOC",
      "grade": "KHOI_LOP",
      "tutorId": "MA_GIA_SU",
      "tutorName": "TEN_GIA_SU",
      "status": "TRANG_THAI",
      "createdAt": "NGAY_TAO",
      "reviewedBy": "NGUOI_XET_DUYET",
      "reviewedAt": "XET_DUYET_LUC",
      "reason": "LY_DO"
    }
  },
  "assignments": {
    "collection": "LAN_GIAO_LOP",
    "fields": {
      "_id": "MA_LAN_GIAO",
      "requestId": "MA_DON",
      "requestCode": "MA_LOP",
      "subject": "MON_HOC",
      "grade": "KHOI_LOP",
      "applicationId": "MA_UNG_TUYEN",
      "tutorId": "MA_GIA_SU",
      "tutorName": "TEN_GIA_SU",
      "staffId": "MA_DIEU_PHOI_VIEN",
      "active": "CON_HIEU_LUC",
      "assignedAt": "GIAO_LOP_LUC",
      "salary": "LUONG_THANG",
      "feeRate": "TY_LE_PHI",
      "feeAmount": "PHI_NHAN_LOP",
      "refundPolicy.name": "TEN_CHINH_SACH_HOAN",
      "refundPolicy.maxWeek": "SO_TUAN_TOI_DA",
      "refundPolicy.afterStartRate": "TY_LE_HOAN_SAU_KHI_DAY",
      "refundPolicy.beforeStartRate": "TY_LE_HOAN_TRUOC_KHI_DAY",
      "paymentStatus": "TRANG_THAI_THANH_TOAN",
      "paymentVersion": "PHIEN_BAN_THANH_TOAN",
      "receiptRevision": "PHIEN_BAN_KHOAN_THU",
      "contactGrantedAt": "CAP_QUYEN_LIEN_HE_LUC",
      "cancelledAt": "HUY_LUC",
      "cancellationReason": "LY_DO_HUY",
      "lesson.parentAgreedOn": "NGAY_PHU_HUYNH_DONG_Y",
      "lesson.tutorAgreedOn": "NGAY_GIA_SU_DONG_Y",
      "lesson.startOn": "NGAY_BAT_DAU_DAY",
      "lesson.endOn": "NGAY_KET_THUC_DAY",
      "lesson.basis": "CAN_CU_GHI_NHAN",
      "lesson.recordedBy": "NGUOI_GHI_NHAN"
    }
  },
  "requestStatusHistory": {
    "collection": "LICH_SU_TRANG_THAI_DON",
    "fields": {
      "_id": "MA_LICH_SU_DON",
      "entityId": "MA_DON",
      "version": "PHIEN_BAN",
      "from": "TRANG_THAI_CU",
      "to": "TRANG_THAI_MOI",
      "actorId": "MA_NGUOI_THUC_HIEN",
      "actorName": "TEN_NGUOI_THUC_HIEN",
      "at": "THOI_DIEM_THAY_DOI"
    }
  },
  "paymentStatusHistory": {
    "collection": "LICH_SU_TRANG_THAI_THANH_TOAN",
    "fields": {
      "_id": "MA_LICH_SU_THANH_TOAN",
      "entityId": "MA_LAN_GIAO",
      "version": "PHIEN_BAN",
      "from": "TRANG_THAI_CU",
      "to": "TRANG_THAI_MOI",
      "actorId": "MA_NGUOI_THUC_HIEN",
      "actorName": "TEN_NGUOI_THUC_HIEN",
      "at": "THOI_DIEM_THAY_DOI"
    }
  },
  "paymentDeclarations": {
    "collection": "KHAI_BAO_CHUYEN_KHOAN",
    "fields": {
      "_id": "MA_KHAI_BAO",
      "assignmentId": "MA_LAN_GIAO",
      "reference": "MA_GIAO_DICH",
      "amount": "SO_TIEN",
      "paidOn": "NGAY_CHUYEN_KHOAN",
      "evidenceNote": "MO_TA_MINH_CHUNG",
      "evidence.name": "TEN_TEP_MINH_CHUNG",
      "evidence.dataUrl": "DU_LIEU_MINH_CHUNG",
      "status": "TRANG_THAI",
      "createdAt": "NGAY_TAO",
      "late": "KHAI_BAO_TRE",
      "reviewedBy": "NGUOI_XET_DUYET",
      "reviewedAt": "XET_DUYET_LUC",
      "reason": "LY_DO"
    }
  },
  "receipts": {
    "collection": "KHOAN_THU",
    "fields": {
      "_id": "MA_KHOAN_THU",
      "reference": "MA_GIAO_DICH",
      "amount": "SO_TIEN",
      "paidOn": "NGAY_THANH_TOAN",
      "recordedAt": "GHI_NHAN_LUC",
      "actorName": "NGUOI_GHI_NHAN",
      "assignmentId": "MA_LAN_GIAO",
      "declarationId": "MA_KHAI_BAO",
      "includedInFee": "TINH_VAO_PHI",
      "reconciledAt": "DOI_SOAT_LUC",
      "note": "GHI_CHU",
      "approvedRefund": "TIEN_HOAN_DA_DUYET",
      "disbursedRefund": "TIEN_HOAN_DA_CHI"
    }
  },
  "incidents": {
    "collection": "SU_CO",
    "fields": {
      "_id": "MA_SU_CO",
      "caseId": "MA_VU_VIEC",
      "source": "NGUON_BAO_CAO",
      "cause": "NGUYEN_NHAN",
      "internalNote": "GHI_CHU_NOI_BO",
      "flagged": "CAN_LUU_Y",
      "hasEvidence": "CO_MINH_CHUNG",
      "evidence": "MINH_CHUNG_SU_CO",
      "requestId": "MA_DON",
      "assignmentId": "MA_LAN_GIAO",
      "reason": "LY_DO",
      "action": "HANH_DONG",
      "at": "THOI_DIEM",
      "staff": "TEN_DIEU_PHOI_VIEN"
    }
  },
  "refundCases": {
    "collection": "HO_SO_HOAN_TIEN",
    "fields": {
      "_id": "MA_HO_SO_HOAN",
      "assignmentId": "MA_LAN_GIAO",
      "receiptId": "MA_KHOAN_THU",
      "kind": "LOAI_HOAN",
      "weeks": "SO_TUAN",
      "basis": "CAN_CU",
      "rate": "TY_LE_HOAN",
      "entitled": "TIEN_DUOC_HUONG",
      "approved": "TIEN_DA_DUYET",
      "disbursed": "TIEN_DA_CHI",
      "status": "TRANG_THAI",
      "createdAt": "NGAY_TAO",
      "decidedAt": "QUYET_DINH_LUC",
      "decidedBy": "NGUOI_QUYET_DINH"
    }
  },
  "refundDisbursements": {
    "collection": "KHOAN_CHI_HOAN",
    "fields": {
      "_id": "MA_CHI_HOAN",
      "refundId": "MA_HO_SO_HOAN",
      "receiptId": "MA_KHOAN_THU",
      "reference": "MA_GIAO_DICH",
      "amount": "SO_TIEN",
      "staff": "TEN_DIEU_PHOI_VIEN",
      "at": "THOI_DIEM_CHI"
    }
  }
} as const;
