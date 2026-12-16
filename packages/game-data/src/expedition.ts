export interface ExpeditionRegionConfig {
  code: string;
  vnName: string;
  subtitle: string;
  accentHex: string;
  unlockRequirementText: string;
  minClearedStages: number;
  speciesPool: string[];
  shinyChancePct: number;
  hiddenTraitChancePct: number;
  rarityWeights: { N: number; R: number; SR: number; SSR: number; UR: number };
}

export const EXPEDITION_DAILY_LIMIT = 5;

export const EXPEDITION_REGIONS: ExpeditionRegionConfig[] = [
  {
    code: 'EXP_SONG_HONG',
    vnName: 'Sông Hồng Phù Sa',
    subtitle: 'Vùng đồng bằng Bắc Bộ trù phú — dễ vớt Cá Chép, Cá Bống, Cá Rô Đồng và Cá Vàng hoang dã.',
    accentHex: '#d97654',
    unlockRequirementText: 'Mở sẵn cho mọi Nghệ nhân',
    minClearedStages: 0,
    speciesPool: ['vn_ca_chep', 'vn_ca_bong', 'vn_ro_dong', 'vn_ca_vang', 'vn_lia_thia'],
    shinyChancePct: 7,
    hiddenTraitChancePct: 18,
    rarityWeights: { N: 44, R: 34, SR: 16, SSR: 5, UR: 1 },
  },
  {
    code: 'EXP_TAM_GIANG',
    vnName: 'Phá Tam Giang – Huế',
    subtitle: 'Đầm phá nước lợ thơ mộng — hội tụ Cá Thiên Đường, Cá Sặc Bướm, Điêu Hồng & Cá Bảy Màu rực rỡ.',
    accentHex: '#4bc6b1',
    unlockRequirementText: 'Mở sẵn cho mọi Nghệ nhân',
    minClearedStages: 0,
    speciesPool: ['vn_thien_duong', 'vn_ca_sac', 'vn_ca_dieu_hong', 'vn_bay_mau', 'vn_lia_thia'],
    shinyChancePct: 9,
    hiddenTraitChancePct: 22,
    rarityWeights: { N: 36, R: 36, SR: 20, SSR: 6.5, UR: 1.5 },
  },
  {
    code: 'EXP_U_MINH',
    vnName: 'Rừng Tràm U Minh',
    subtitle: 'Vùng nước đen huyền bí Tây Nam Bộ — sào huyệt Cá Lóc, Cá Trê, Chạch Lấu & Thát Lát Cườm (tỷ lệ Tính Cách Ẩn 32%!).',
    accentHex: '#a974e6',
    unlockRequirementText: 'Vượt 5 ải Chiến Dịch (hoặc từ Ải C1-5)',
    minClearedStages: 5,
    speciesPool: ['vn_ca_loc', 'vn_ca_tre', 'vn_chach_lau', 'vn_ca_that_lat', 'vn_tai_tuong'],
    shinyChancePct: 10,
    hiddenTraitChancePct: 32,
    rarityWeights: { N: 26, R: 34, SR: 27, SSR: 10.5, UR: 2.5 },
  },
  {
    code: 'EXP_CUU_LONG',
    vnName: 'Hợp Lưu Cửu Long Cổ',
    subtitle: 'Long mạch chín nhánh sông — nơi ẩn mình của Cá Rồng Kim Long, Cá Tai Tượng & cơ hội ✦ Huyền Quang tới 14%!',
    accentHex: '#f0b842',
    unlockRequirementText: 'Vượt 15 ải Chiến Dịch (từ Ải C2-5)',
    minClearedStages: 15,
    speciesPool: ['vn_ca_rong', 'vn_tai_tuong', 'vn_ca_chep', 'vn_ca_that_lat', 'vn_ca_loc'],
    shinyChancePct: 14,
    hiddenTraitChancePct: 36,
    rarityWeights: { N: 18, R: 30, SR: 32, SSR: 15.5, UR: 4.5 },
  },
];

export const EXPEDITION_REGION_MAP: Record<string, ExpeditionRegionConfig> = Object.fromEntries(
  EXPEDITION_REGIONS.map((r) => [r.code, r]),
);
