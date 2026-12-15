import { Rarity } from '@thuytoc/shared-types';

const RARITY_META: Record<Rarity, { color: string; bg: string; dots: number }> = {
  [Rarity.N]: { color: '#8ea4ac', bg: 'rgba(142,164,172,0.16)', dots: 1 },
  [Rarity.R]: { color: '#48a878', bg: 'rgba(72,168,120,0.16)', dots: 2 },
  [Rarity.SR]: { color: '#4b93dc', bg: 'rgba(75,147,220,0.18)', dots: 3 },
  [Rarity.SSR]: { color: '#a770e0', bg: 'rgba(167,112,224,0.18)', dots: 4 },
  [Rarity.UR]: { color: '#dfa236', bg: 'rgba(223,162,54,0.2)', dots: 5 },
};

interface RarityBadgeProps {
  rarity: Rarity;
}

export function RarityBadge({ rarity }: RarityBadgeProps) {
  const cfg = RARITY_META[rarity] ?? RARITY_META[Rarity.N];
  return (
    <span
      className="rarity-badge"
      style={{ color: cfg.color, background: cfg.bg, borderColor: cfg.color }}
      title={`Độ hiếm ${rarity}`}
    >
      <span>{rarity}</span>
      <span aria-hidden="true" style={{ fontSize: '9px', letterSpacing: '1px' }}>
        {'•'.repeat(cfg.dots)}
      </span>
    </span>
  );
}
