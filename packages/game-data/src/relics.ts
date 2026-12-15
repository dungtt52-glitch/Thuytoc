import { Rarity, RelicItemConfig } from '@thuytoc/shared-types';

/**
 * 6 Vietnamese Thủy Bảo (Relics) — Non-P2W tactical equipment bought with earned Gold.
 * Equippable on individual fish to customize Auto Battle & Exhibition builds.
 */
export const RELICS_CATALOG: RelicItemConfig[] = [
  {
    code: 'relic_sen_ngoc_an_hoa',
    vnName: 'Liên Hoa Ngọc Tịnh',
    rarity: Rarity.R,
    description: 'Bùa sen gốm ngọc giúp cá điềm tĩnh, bền sức và tỏa sáng rực rỡ trên sàn Triển lãm.',
    priceGold: 340,
    hpPct: 12,
    atkPct: 0,
    defPct: 6,
    spdPct: 0,
    critAdd: 0,
    resAdd: 12,
    exhibitionBonusPct: 15,
  },
  {
    code: 'relic_vu_gio_song_hau',
    vnName: 'Phù Gió Sông Hậu',
    rarity: Rarity.SR,
    description: 'Tăng tốc độ bơi và ra đòn chớp nhoáng — tối ưu cho Cá Bảy Màu, Cá Thiên Đường & Cá Chạch Lấu.',
    priceGold: 360,
    hpPct: 0,
    atkPct: 6,
    defPct: 0,
    spdPct: 14,
    critAdd: 6,
    resAdd: 0,
    exhibitionBonusPct: 5,
  },
  {
    code: 'relic_ngoc_luc_bao',
    vnName: 'Ngọc Lục Bảo Chu Đậu',
    rarity: Rarity.SR,
    description: 'Viên ngọc men lam bảo hộ thân thể — gia tăng HP và Phòng thủ mạnh cho tuyến đầu.',
    priceGold: 380,
    hpPct: 18,
    atkPct: 0,
    defPct: 12,
    spdPct: 0,
    critAdd: 0,
    resAdd: 6,
    exhibitionBonusPct: 6,
  },
  {
    code: 'relic_nanh_loc_dong',
    vnName: 'Nanh Lóc Đồng Cổ',
    rarity: Rarity.SR,
    description: 'Khai mở bản năng săn mồi quyết đoán, tăng mạnh Sát thương & Tỷ lệ Chí mạng.',
    priceGold: 400,
    hpPct: 0,
    atkPct: 12,
    defPct: 0,
    spdPct: 4,
    critAdd: 10,
    resAdd: 0,
    exhibitionBonusPct: 4,
  },
  {
    code: 'relic_vay_rong_co',
    vnName: 'Vảy Rồng Cổ Sông Hồng',
    rarity: Rarity.SSR,
    description: 'Huyền bảo truyền thuyết Cá Chép Hóa Rồng — cường hóa uy lực tấn công cực đại.',
    priceGold: 480,
    hpPct: 6,
    atkPct: 16,
    defPct: 4,
    spdPct: 4,
    critAdd: 6,
    resAdd: 0,
    exhibitionBonusPct: 10,
  },
  {
    code: 'relic_chau_ngoc_cuu_long',
    vnName: 'Châu Ngọc Cửu Long',
    rarity: Rarity.UR,
    description: 'Thủy bảo đỉnh cao hội tụ linh khí chín nhánh sông — nâng đều toàn bộ chỉ số chiến đấu & thẩm mỹ.',
    priceGold: 680,
    hpPct: 12,
    atkPct: 12,
    defPct: 10,
    spdPct: 10,
    critAdd: 6,
    resAdd: 8,
    exhibitionBonusPct: 14,
  },
];

export const RELIC_MAP: Record<string, RelicItemConfig> = Object.fromEntries(
  RELICS_CATALOG.map((r) => [r.code, r]),
);

export const CODEX_MILESTONES = [
  {
    code: 'codex_3_species',
    title: 'Khởi Hành Sông Nước (3 loài)',
    requiredSpecies: 3,
    rewards: { gold: 300, jade: 60, gachaTickets: 1 },
  },
  {
    code: 'codex_6_species',
    title: 'Nghệ Nhân Đồng Bằng (6 loài)',
    requiredSpecies: 6,
    rewards: { gold: 500, jade: 120, gachaTickets: 2 },
  },
  {
    code: 'codex_10_species',
    title: 'Bậc Thầy Thủy Tộc (10 loài)',
    requiredSpecies: 10,
    rewards: { gold: 900, jade: 240, gachaTickets: 3 },
  },
  {
    code: 'codex_15_species',
    title: 'Huyền Thoại Cửu Long (Đủ 15 loài)',
    requiredSpecies: 15,
    rewards: { gold: 1800, jade: 500, gachaTickets: 5 },
  },
] as const;

export function xpRequiredForNextLevel(level: number): number {
  return Math.max(100, level * 100);
}
