import { FoodCategory, FoodItemConfig } from '@thuytoc/shared-types';

/**
 * 5 nhóm thức ăn dinh dưỡng thuần Việt — không có loại tốt nhất tuyệt đối cho mọi cá.
 */
export const FOODS_LIST: FoodItemConfig[] = [
  {
    foodId: 'food_basic_pellet',
    vnName: 'Cám viên nổi',
    category: FoodCategory.BASIC,
    benefitText: 'No đều, chi phí thấp, ít làm đục nước (-1%).',
    tradeOffText: 'Tăng trưởng & lên màu chậm; cá Kiêu sa không thích (-10%).',
    priceGold: 15,
    buoyancy: -0.04,
    hungerRestore: 16,
    healthRestore: 2,
    moodDelta: 3,
    bondDelta: 3,
    vibrancyDelta: 0.5,
    cleanlinessDelta: -1,
    vitalityDrift: 0,
    socialDrift: 1,
    particleHex: '#d8b46c',
  },
  {
    foodId: 'food_protein_bloodworm',
    vnName: 'Trùn chỉ tươi',
    category: FoodCategory.HIGH_PROTEIN,
    benefitText: '+30% tốc độ phát triển; cá Lia Thia & Cá Trê cực thích.',
    tradeOffText: 'Làm đục nước nhanh hơn 1.6x (-5% sạch); đẩy khí chất hưng phấn.',
    priceGold: 35,
    buoyancy: 0.3,
    hungerRestore: 24,
    healthRestore: 4,
    moodDelta: 7,
    bondDelta: 6,
    vibrancyDelta: 1,
    cleanlinessDelta: -5,
    vitalityDrift: 5,
    socialDrift: -2,
    particleHex: '#d96357',
  },
  {
    foodId: 'food_pigment_spirulina',
    vnName: 'Tảo xoắn & Gấc đỏ',
    category: FoodCategory.PIGMENT,
    benefitText: '+35% độ rực màu sắc tố & điểm Triển lãm; hợp cá Kiêu sa (+25%).',
    tradeOffText: 'Không tăng mạnh thể lực; giá cao hơn cám thường.',
    priceGold: 45,
    buoyancy: 0.14,
    hungerRestore: 18,
    healthRestore: 4,
    moodDelta: 8,
    bondDelta: 5,
    vibrancyDelta: 6,
    cleanlinessDelta: -2,
    vitalityDrift: 2,
    socialDrift: 2,
    particleHex: '#e5884a',
  },
  {
    foodId: 'food_recovery_catappa',
    vnName: 'Viên lá bàng khô',
    category: FoodCategory.RECOVERY,
    benefitText: '+28 Sức khỏe, làm dịu khí chất căng thẳng, rất hợp cá Nhút nhát.',
    tradeOffText: 'Không tăng tốc độ lớn hay sắc tố.',
    priceGold: 40,
    buoyancy: 0.42,
    hungerRestore: 12,
    healthRestore: 28,
    moodDelta: 9,
    bondDelta: 5,
    vibrancyDelta: 0.5,
    cleanlinessDelta: -1,
    vitalityDrift: -3,
    socialDrift: 5,
    particleHex: '#63b888',
  },
  {
    foodId: 'food_special_lotus',
    vnName: 'Mồi sen mùa lễ',
    category: FoodCategory.SPECIAL,
    benefitText: '+Bond cực mạnh (+16), đẩy nhanh khai mở Tính cách ẩn.',
    tradeOffText: 'Quý hiếm, giá cao; không dùng làm nguồn ăn đại trà hằng ngày.',
    priceGold: 120,
    buoyancy: 0.2,
    hungerRestore: 22,
    healthRestore: 12,
    moodDelta: 14,
    bondDelta: 16,
    vibrancyDelta: 4,
    cleanlinessDelta: -2,
    vitalityDrift: 3,
    socialDrift: 6,
    particleHex: '#f0cc69',
  },
];

export const FOOD_MAP: Record<string, FoodItemConfig> = Object.fromEntries(
  FOODS_LIST.map((f) => [f.foodId, f]),
);

export function getFoodById(foodId: string): FoodItemConfig {
  const found = FOOD_MAP[foodId];
  if (!found) {
    throw new Error(`Unknown foodId: ${foodId}`);
  }
  return found;
}
