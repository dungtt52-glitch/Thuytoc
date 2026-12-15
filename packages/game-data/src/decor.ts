import { AquariumTemplateConfig, DecorCatalogItemConfig } from '@thuytoc/shared-types';

/**
 * Data-Driven Vietnamese Aquascaping Decor & Filter Catalog.
 * Mọi vật phẩm đều tác động thực lên ecologyScore, hidingSpots & chất lượng nước.
 */
export const DECOR_CATALOG: DecorCatalogItemConfig[] = [
  {
    code: 'decor_lua_tram',
    vnName: 'Lũa Tràm Cổ Thụ',
    category: 'WOOD',
    description: 'Gốc lũa tràm miền Tây tạo hang trú tự nhiên cho cá nhút nhát và giảm xung đột lãnh thổ.',
    priceGold: 180,
    ecologyBonus: 8,
    hidingSpotsBonus: 2,
    biofilterBonus: 2,
    defaultX: 0.23,
    defaultY: 0.84,
  },
  {
    code: 'decor_chum_chu_dau',
    vnName: 'Chum Gốm Chu Đậu',
    category: 'CERAMIC',
    description: 'Chum gốm men lam cổ truyền Việt Nam — nơi trú ẩn yêu thích của Cá Bống & Cá Trê.',
    priceGold: 240,
    ecologyBonus: 10,
    hidingSpotsBonus: 3,
    biofilterBonus: 1,
    defaultX: 0.65,
    defaultY: 0.84,
  },
  {
    code: 'decor_non_bo_ninh_binh',
    vnName: 'Đá Non Bộ Ninh Bình',
    category: 'ROCK',
    description: 'Cụm đá tai mèo xếp tầng sơn thủy hữu tình, tăng vẻ uy nghi cho hồ Cá Rồng & Cá Chép.',
    priceGold: 320,
    ecologyBonus: 12,
    hidingSpotsBonus: 2,
    biofilterBonus: 4,
    defaultX: 0.45,
    defaultY: 0.83,
  },
  {
    code: 'decor_sen_hong_mini',
    vnName: 'Bụi Sen Hồng Đầm Làng',
    category: 'PLANT',
    description: 'Lá sen nổi và nụ sen hồng thanh tao, lọc nitrat tự nhiên và làm dịu khí chất cá hung hăng.',
    priceGold: 210,
    ecologyBonus: 11,
    hidingSpotsBonus: 1,
    biofilterBonus: 6,
    defaultX: 0.34,
    defaultY: 0.14,
  },
  {
    code: 'decor_rong_duoi_cho',
    vnName: 'Rừng Rong Đuôi Chó',
    category: 'PLANT',
    description: 'Cụm thủy sinh bản địa giàu oxy, lọc nước mạnh và tạo không gian sinh sản lý tưởng.',
    priceGold: 150,
    ecologyBonus: 9,
    hidingSpotsBonus: 2,
    biofilterBonus: 7,
    defaultX: 0.78,
    defaultY: 0.84,
  },
  {
    code: 'decor_den_thuy_mac',
    vnName: 'Đèn Thủy Mặc Nắng Sớm',
    category: 'LIGHTING',
    description: 'Ánh sáng quang phổ tự nhiên giúp tôn sắc vảy ánh kim và tăng điểm thẩm mỹ hồ.',
    priceGold: 360,
    ecologyBonus: 14,
    hidingSpotsBonus: 0,
    biofilterBonus: 2,
    defaultX: 0.5,
    defaultY: 0.08,
  },
  {
    code: 'decor_tuong_chep_bat_trang',
    vnName: 'Tượng Cá Chép Bát Tràng',
    category: 'CERAMIC',
    description: 'Tiểu cảnh gốm men ngọc Bát Tràng mang phong thủy vượng khí và điểm Triển lãm.',
    priceGold: 420,
    ecologyBonus: 15,
    hidingSpotsBonus: 1,
    biofilterBonus: 2,
    defaultX: 0.82,
    defaultY: 0.84,
  },
  {
    code: 'decor_loc_sinh_hoc_pro',
    vnName: 'Tháp Lọc Vi Sinh Cấp Cao',
    category: 'FILTER',
    description: 'Nâng cấp tầng lọc sinh học (+1 Cấp Lọc), giảm tốc độ đục nước xuống một nửa.',
    priceGold: 500,
    ecologyBonus: 16,
    hidingSpotsBonus: 0,
    biofilterBonus: 14,
    defaultX: 0.11,
    defaultY: 0.52,
  },
];

export const DECOR_CATALOG_MAP: Record<string, DecorCatalogItemConfig> = Object.fromEntries(
  DECOR_CATALOG.map((d) => [d.code, d]),
);

/**
 * Multi-Aquarium Unlock Templates (Mở khóa Hồ 2, Hồ 3 với bản sắc thủy sinh Việt Nam)
 */
export const AQUARIUM_TEMPLATES: AquariumTemplateConfig[] = [
  {
    themeCode: 'GOM_CHU_DAU',
    vnName: 'Hồ Gốm Chu Đậu',
    description: 'Bể kính thủy mặc truyền thống với nước xanh ngọc sâu và nền cát sông Hồng.',
    capacityLiters: 40,
    priceGold: 0,
    minEcologyPoints: 0,
    waterTopHex: '#134e5c',
    waterBottomHex: '#05141c',
    sandHex: '#3a2e22',
  },
  {
    themeCode: 'NON_BO_SON_THUY',
    vnName: 'Hồ Non Bộ Sơn Thủy',
    description: 'Bể rộng 100L sắc lam vịnh Hạ Long, thích hợp nuôi đàn lớn 8–10 cá thể bản địa.',
    capacityLiters: 100,
    priceGold: 850,
    minEcologyPoints: 40,
    waterTopHex: '#155c68',
    waterBottomHex: '#07202b',
    sandHex: '#3e3930',
  },
  {
    themeCode: 'LONG_MON_CAM_THACH',
    vnName: 'Hồ Long Môn Cẩm Thạch',
    description: 'Bể đại cảnh 180L ánh lục bảo hoàng gia — không gian đỉnh cao cho Cá Rồng & Cá Chép.',
    capacityLiters: 180,
    priceGold: 1800,
    minEcologyPoints: 100,
    waterTopHex: '#125a4e',
    waterBottomHex: '#061a19',
    sandHex: '#4a3d2b',
  },
];

export const AQUARIUM_TEMPLATE_MAP: Record<string, AquariumTemplateConfig> = Object.fromEntries(
  AQUARIUM_TEMPLATES.map((t) => [t.themeCode, t]),
);
