export interface Part1PositionOption {
  code: string;
  basePositionCode: string;
  defaultName: string;
  name: string;
  isEnabled: boolean;
  isCustom?: boolean;
}

export interface Part1AgencyOption {
  code: string;
  baseAgencyCode: string;
  defaultName: string;
  name: string;
  isEnabled: boolean;
  positions: Part1PositionOption[];
}

export const RAW_DEFAULT_AGENCIES: Array<{
  code: string;
  name: string;
  positions: Array<{ code: string; name: string }>;
}> = [
  {
    code: "UBND",
    name: "Lãnh đạo Ủy ban nhân dân xã/phường",
    positions: [
      { code: "CHU_TICH_UBND", name: "Chủ tịch Ủy ban nhân dân" },
      { code: "PHO_CHU_TICH_UBND", name: "Phó Chủ tịch Ủy ban nhân dân" },
      { code: "UBND_VI_TRI_KHAC", name: "Vị trí khác" },
    ],
  },
  {
    code: "HDND",
    name: "Hội đồng nhân dân xã/phường",
    positions: [
      { code: "LANH_DAO_HDND", name: "Chủ tịch, Phó Chủ tịch Hội đồng nhân dân" },
      { code: "BAN_KT_NS_HDND", name: "Trưởng, Phó Trưởng Ban Kinh tế-Ngân sách Hội đồng nhân dân" },
      { code: "DAI_BIEU_HDND_KHAC", name: "Đại biểu Hội đồng nhân dân khác" },
      { code: "HDND_VI_TRI_KHAC", name: "Vị trí khác" },
    ],
  },
  {
    code: "VP_HDND_UBND",
    name: "Văn phòng Hội đồng nhân dân và Ủy ban nhân dân",
    positions: [
      { code: "LANH_DAO_VP", name: "Chánh, Phó Chánh Văn phòng" },
      { code: "VP_CC_TAI_CHINH_KT", name: "Công chức phụ trách tài chính, kế toán của cơ quan" },
      { code: "VP_CC_QUAN_TRI_TAI_SAN", name: "Công chức phụ trách quản trị, tài sản, mua sắm của cơ quan" },
      { code: "VP_THU_QUY", name: "Thủ quỹ" },
      { code: "VP_VI_TRI_KHAC", name: "Vị trí khác" },
    ],
  },
  {
    code: "PHONG_KINH_TE",
    name: "Phòng Kinh tế (xã) / Phòng Kinh tế, Hạ tầng và Đô thị (phường)",
    positions: [
      { code: "LANH_DAO_PHONG_KT", name: "Trưởng phòng, Phó Trưởng phòng" },
      { code: "KT_CC_TAI_CHINH_NS", name: "Công chức tài chính-ngân sách" },
      { code: "KT_CC_KE_TOAN_NS", name: "Công chức kế toán ngân sách, kế toán Ủy ban nhân dân" },
      { code: "KT_CC_TAI_SAN_MUA_SAM", name: "Công chức phụ trách tài sản công, mua sắm" },
      { code: "KT_CC_DAU_TU_XAY_DUNG", name: "Công chức phụ trách đầu tư công, xây dựng, hạ tầng" },
      { code: "KT_CC_DAT_DAI_TAI_NGUYEN", name: "Công chức phụ trách đất đai, tài nguyên" },
      { code: "KT_VI_TRI_KHAC", name: "Vị trí khác" },
    ],
  },
  {
    code: "PHONG_VAN_HOA_XA_HOI",
    name: "Phòng Văn hóa-Xã hội",
    positions: [
      {
        code: "VHXH_QL_CHI_TRA_KINH_PHI",
        name: "Vị trí có quản lý, chi trả kinh phí (chính sách xã hội, giáo dục, y tế, văn hóa)",
      },
      { code: "VHXH_VI_TRI_KHAC", name: "Vị trí khác" },
    ],
  },
  {
    code: "TT_HANH_CHINH_CONG",
    name: "Trung tâm phục vụ hành chính công",
    positions: [
      { code: "LANH_DAO_TTHCC", name: "Giám đốc, Phó Giám đốc Trung tâm" },
      { code: "TTHCC_THU_PHI_LE_PHI", name: "Người thu phí, lệ phí, quản lý tài chính của Trung tâm" },
      { code: "TTHCC_VI_TRI_KHAC", name: "Vị trí khác" },
    ],
  },
  {
    code: "DON_VI_SU_NGHIEP",
    name: "Đơn vị sự nghiệp công lập trực thuộc (trường học, trạm y tế, trung tâm…)",
    positions: [
      { code: "DVSN_THU_TRUONG", name: "Thủ trưởng, Phó thủ trưởng đơn vị" },
      { code: "DVSN_KE_TOAN", name: "Kế toán đơn vị" },
      { code: "DVSN_QL_TAI_SAN", name: "Người quản lý tài sản, thiết bị, mua sắm của đơn vị" },
      { code: "DVSN_VI_TRI_KHAC", name: "Vị trí khác" },
    ],
  },
  {
    code: "BAN_QLDA",
    name: "Ban quản lý dự án, tổ hoặc người được giao quản lý dự án",
    positions: [
      { code: "BQLDA_TRUONG_BAN", name: "Trưởng ban, Phó Trưởng ban hoặc người được giao quản lý dự án" },
      { code: "BQLDA_CAN_BO_KT", name: "Cán bộ kỹ thuật, giám sát, kế toán dự án" },
      { code: "BQLDA_VI_TRI_KHAC", name: "Vị trí khác" },
    ],
  },
  {
    code: "VP_DANG_UY",
    name: "Văn phòng Đảng ủy xã/phường",
    positions: [
      { code: "VPDU_LANH_DAO", name: "Chánh, Phó Chánh Văn phòng phụ trách tài chính" },
      { code: "VPDU_KE_TOAN", name: "Kế toán, người phụ trách tài chính, tài sản" },
      { code: "VPDU_VI_TRI_KHAC", name: "Vị trí khác" },
    ],
  },
  {
    code: "CO_QUAN_MTTQ_DOAN_THE",
    name: "Cơ quan Ủy ban Mặt trận Tổ quốc Việt Nam và các tổ chức chính trị-xã hội cấp xã",
    positions: [
      { code: "MTTQ_NGUOI_DUNG_DAU", name: "Người đứng đầu, cấp phó phụ trách tài chính" },
      { code: "MTTQ_KE_TOAN", name: "Kế toán, người phụ trách tài chính, tài sản" },
      { code: "MTTQ_VI_TRI_KHAC", name: "Vị trí khác" },
    ],
  },
  {
    code: "DON_VI_KHAC",
    name: "Đơn vị khác được giao dự toán từ ngân sách cấp xã",
    positions: [
      { code: "DVKHAC_NGUOI_DUNG_DAU", name: "Người đứng đầu, cấp phó phụ trách tài chính" },
      { code: "DVKHAC_KE_TOAN", name: "Kế toán, người phụ trách tài chính, tài sản" },
      { code: "DVKHAC_VI_TRI_KHAC", name: "Vị trí khác" },
    ],
  },
];

export const VALID_BASE_AGENCY_CODES = new Set(RAW_DEFAULT_AGENCIES.map((a) => a.code));

export function buildDefaultProvinceAgencies(): Part1AgencyOption[] {
  return RAW_DEFAULT_AGENCIES.map((agency) => ({
    code: agency.code,
    baseAgencyCode: agency.code,
    defaultName: agency.name,
    name: agency.name,
    isEnabled: true,
    positions: agency.positions.map((pos) => ({
      code: pos.code,
      basePositionCode: pos.code,
      defaultName: pos.name,
      name: pos.name,
      isEnabled: true,
      isCustom: false,
    })),
  }));
}

export interface CustomizationSummary {
  renamedAgencies: number;
  disabledAgencies: number;
  renamedPositions: number;
  disabledPositions: number;
  customPositions: number;
  totalChanges: number;
}

export function summarizeAgencyCustomizations(agencies: Part1AgencyOption[]): CustomizationSummary {
  let renamedAgencies = 0;
  let disabledAgencies = 0;
  let renamedPositions = 0;
  let disabledPositions = 0;
  let customPositions = 0;

  for (const ag of agencies || []) {
    if (!ag.isEnabled) disabledAgencies++;
    if (ag.name.trim() !== (ag.defaultName || "").trim()) renamedAgencies++;
    for (const pos of ag.positions || []) {
      if (pos.isCustom) {
        if (pos.isEnabled) customPositions++;
      } else {
        if (!pos.isEnabled) disabledPositions++;
        if (pos.name.trim() !== (pos.defaultName || "").trim()) renamedPositions++;
      }
    }
  }

  return {
    renamedAgencies,
    disabledAgencies,
    renamedPositions,
    disabledPositions,
    customPositions,
    totalChanges:
      renamedAgencies + disabledAgencies + renamedPositions + disabledPositions + customPositions,
  };
}

export function filterActiveSurveyAgencies(agencies?: Part1AgencyOption[] | null): Part1AgencyOption[] {
  const source = agencies && agencies.length > 0 ? agencies : buildDefaultProvinceAgencies();
  return source
    .filter((a) => a.isEnabled)
    .map((a) => ({
      ...a,
      positions: (a.positions || []).filter((p) => p.isEnabled),
    }))
    .filter((a) => a.positions.length > 0);
}
