import { useEffect, useMemo, useRef, useState } from 'react';
import { FastForward, Sparkles } from 'lucide-react';
import { Rarity, type GachaPullItemDto } from '@thuytoc/shared-types';
import { getSpeciesById, SPECIES_LIST } from '@thuytoc/game-data';
import { soundEngine } from '../services/audio';
import { FishPortrait } from './FishPortrait';
import { RarityBadge } from './RarityBadge';

interface GachaRouletteReelProps {
  items: GachaPullItemDto[];
  featuredSpeciesIds: string[];
  onComplete: () => void;
}

interface ReelSlot {
  key: string;
  speciesId: string;
  speciesVnName: string;
  variantCode: string;
  nickname: string;
  rarity: Rarity;
  isHuyenQuang: boolean;
  isWinner?: boolean;
}

const CARD_WIDTH = 138;
const CARD_GAP = 10;
const SLOT_STEP = CARD_WIDTH + CARD_GAP;
const TOTAL_SLOTS = 54;
const WIN_INDEX = 43;
const SPIN_DURATION_MS = 4400;

const RARITY_ORDER: Record<Rarity, number> = {
  N: 1,
  R: 2,
  SR: 3,
  SSR: 4,
  UR: 5,
};

const RARITY_STYLE: Record<
  Rarity,
  { bar: string; border: string; bg: string; glow: string; label: string }
> = {
  N: {
    bar: '#7d98a1',
    border: 'rgba(130, 158, 168, 0.42)',
    bg: 'linear-gradient(180deg, rgba(24, 42, 49, 0.96) 0%, rgba(14, 27, 33, 0.98) 100%)',
    glow: 'rgba(125, 152, 161, 0.25)',
    label: 'Thường',
  },
  R: {
    bar: '#38b580',
    border: 'rgba(64, 194, 138, 0.58)',
    bg: 'linear-gradient(180deg, rgba(16, 56, 48, 0.96) 0%, rgba(10, 32, 30, 0.98) 100%)',
    glow: 'rgba(56, 181, 128, 0.35)',
    label: 'Hiếm',
  },
  SR: {
    bar: '#4c94f0',
    border: 'rgba(84, 156, 248, 0.68)',
    bg: 'linear-gradient(180deg, rgba(18, 46, 78, 0.96) 0%, rgba(11, 26, 46, 0.98) 100%)',
    glow: 'rgba(76, 148, 240, 0.42)',
    label: 'Siêu Hiếm',
  },
  SSR: {
    bar: '#b96ff2',
    border: 'rgba(192, 118, 247, 0.85)',
    bg: 'linear-gradient(180deg, rgba(55, 24, 78, 0.97) 0%, rgba(26, 12, 40, 0.99) 100%)',
    glow: 'rgba(185, 111, 242, 0.55)',
    label: 'Cực Phẩm',
  },
  UR: {
    bar: '#f5b83d',
    border: 'rgba(248, 198, 76, 0.95)',
    bg: 'linear-gradient(180deg, rgba(84, 52, 12, 0.98) 0%, rgba(42, 22, 6, 0.99) 100%)',
    glow: 'rgba(245, 184, 61, 0.72)',
    label: 'Huyền Thoại',
  },
};

function pickSpotlightItem(items: GachaPullItemDto[]): GachaPullItemDto {
  return [...items].sort((a, b) => {
    const rDiff = RARITY_ORDER[b.rarity] - RARITY_ORDER[a.rarity];
    if (rDiff !== 0) return rDiff;
    const shinyDiff = Number(Boolean(b.fish.isHuyenQuang)) - Number(Boolean(a.fish.isHuyenQuang));
    if (shinyDiff !== 0) return shinyDiff;
    return b.fish.combatStats.atk - a.fish.combatStats.atk;
  })[0];
}

function rollVisualRarity(nearMiss = false): Rarity {
  const r = Math.random();
  if (nearMiss) {
    if (r < 0.28) return Rarity.UR;
    if (r < 0.7) return Rarity.SSR;
    return Rarity.SR;
  }
  if (r < 0.04) return Rarity.UR;
  if (r < 0.14) return Rarity.SSR;
  if (r < 0.34) return Rarity.SR;
  if (r < 0.68) return Rarity.R;
  return Rarity.N;
}

export function GachaRouletteReel({
  items,
  featuredSpeciesIds,
  onComplete,
}: GachaRouletteReelProps) {
  const viewportRef = useRef<HTMLDivElement | null>(null);
  const trackRef = useRef<HTMLDivElement | null>(null);
  const completedRef = useRef(false);
  const onCompleteRef = useRef(onComplete);
  onCompleteRef.current = onComplete;

  const spotlight = useMemo(() => pickSpotlightItem(items), [items]);
  const [activeRarity, setActiveRarity] = useState<Rarity>(Rarity.N);
  const [landed, setLanded] = useState(false);

  // Build 54-slot CS:GO case reel strip with real server-rolled spotlight fish fixed at WIN_INDEX
  const { slots, landingJitterPx } = useMemo(() => {
    const poolSpecies = SPECIES_LIST;
    const featSet = new Set(featuredSpeciesIds);
    const featuredPool = poolSpecies.filter((s) => featSet.has(s.speciesId));

    const arr: ReelSlot[] = [];
    for (let i = 0; i < TOTAL_SLOTS; i++) {
      if (i === WIN_INDEX) {
        const sp = getSpeciesById(spotlight.fish.speciesId);
        arr.push({
          key: `win-${spotlight.fish.fishId}`,
          speciesId: spotlight.fish.speciesId,
          speciesVnName: sp.vnName,
          variantCode: spotlight.fish.genetics.variantCode,
          nickname: spotlight.fish.nickname,
          rarity: spotlight.rarity,
          isHuyenQuang: Boolean(spotlight.fish.isHuyenQuang),
          isWinner: true,
        });
        continue;
      }

      // Create authentic CS:GO near-miss heart-pounding drama right beside WIN_INDEX!
      const isNearMissNeighbor = (i === WIN_INDEX - 1 || i === WIN_INDEX + 1) && Math.random() < 0.55;
      const rarity = rollVisualRarity(isNearMissNeighbor);
      const sourcePool =
        (rarity === 'UR' || rarity === 'SSR') && featuredPool.length > 0 && Math.random() < 0.7
          ? featuredPool
          : poolSpecies;
      const sp = sourcePool[Math.floor(Math.random() * sourcePool.length)];
      const variant = sp.variants[Math.floor(Math.random() * sp.variants.length)];
      arr.push({
        key: `decoy-${i}-${sp.speciesId}-${variant.code}`,
        speciesId: sp.speciesId,
        speciesVnName: sp.vnName,
        variantCode: variant.code,
        nickname: sp.vnName,
        rarity,
        isHuyenQuang: rarity === 'UR' ? Math.random() < 0.25 : Math.random() < 0.05,
      });
    }

    // Authentic CS:GO off-center landing jitter inside the winning card (±34% of card width)
    const jitter = Math.round((Math.random() * 2 - 1) * (CARD_WIDTH * 0.34));
    return { slots: arr, landingJitterPx: jitter };
  }, [featuredSpeciesIds, spotlight]);

  useEffect(() => {
    completedRef.current = false;
    setLanded(false);
    let rafId = 0;
    let finishTimer = 0;
    let startTime = 0;
    let lastPassedIndex = -1;

    const getCenterX = () => (viewportRef.current?.clientWidth || 720) / 2;
    const winCardCenterX = WIN_INDEX * SLOT_STEP + CARD_WIDTH / 2;
    const startOffset = 2 * SLOT_STEP; // start slightly inside track

    const animate = (now: number) => {
      if (completedRef.current) return;
      if (!startTime) startTime = now;
      const elapsed = now - startTime;
      const t = Math.min(1, elapsed / SPIN_DURATION_MS);

      // Quintic ease-out: fast CS:GO whip-start -> long suspenseful crawl at the needle!
      const eased = 1 - Math.pow(1 - t, 4.35);
      const centerX = getCenterX();
      const targetTranslate = -(winCardCenterX + landingJitterPx - centerX);
      const initialTranslate = -(startOffset - centerX);
      const currentX = initialTranslate + (targetTranslate - initialTranslate) * eased;

      if (trackRef.current) {
        trackRef.current.style.transform = `translate3d(${currentX.toFixed(2)}px, 0, 0)`;
      }

      // Compute exact slot currently crossing the center needle
      const centerTrackPos = centerX - currentX;
      const currentIndex = Math.max(0, Math.min(TOTAL_SLOTS - 1, Math.floor(centerTrackPos / SLOT_STEP)));
      if (currentIndex !== lastPassedIndex) {
        lastPassedIndex = currentIndex;
        const slot = slots[currentIndex];
        if (slot) {
          setActiveRarity(slot.rarity);
          soundEngine.playRouletteTick(slot.rarity === 'SSR' || slot.rarity === 'UR');
        }
      }

      if (t < 1) {
        rafId = window.requestAnimationFrame(animate);
      } else {
        setLanded(true);
        setActiveRarity(spotlight.rarity);
        const isRare = spotlight.rarity === 'UR' || spotlight.rarity === 'SSR';
        soundEngine.playGachaChime(isRare);
        finishTimer = window.setTimeout(() => {
          if (!completedRef.current) {
            completedRef.current = true;
            onCompleteRef.current();
          }
        }, 950);
      }
    };

    rafId = window.requestAnimationFrame(animate);
    return () => {
      window.cancelAnimationFrame(rafId);
      window.clearTimeout(finishTimer);
    };
  }, [landingJitterPx, slots, spotlight.rarity]);

  const handleSkip = () => {
    if (completedRef.current) return;
    completedRef.current = true;
    const isRare = spotlight.rarity === 'UR' || spotlight.rarity === 'SSR';
    soundEngine.playGachaChime(isRare);
    onCompleteRef.current();
  };

  const activeStyle = RARITY_STYLE[activeRarity];

  return (
    <section
      data-testid="gacha-csgo-roulette"
      style={{
        padding: '16px 16px 18px',
        borderRadius: 'var(--r-lg)',
        background: 'radial-gradient(ellipse at center, #0c2630 0%, #051217 100%)',
        border: `1.5px solid ${landed ? RARITY_STYLE[spotlight.rarity].bar : 'rgba(115, 206, 192, 0.35)'}`,
        boxShadow: landed
          ? `0 0 36px ${RARITY_STYLE[spotlight.rarity].glow}, inset 0 0 24px rgba(0, 0, 0, 0.55)`
          : 'inset 0 0 26px rgba(0, 0, 0, 0.65)',
        display: 'flex',
        flexDirection: 'column',
        gap: 14,
        transition: 'border-color 0.25s ease, box-shadow 0.3s ease',
      }}
    >
      {/* Top Status Strip */}
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: 10,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <Sparkles size={18} color={activeStyle.bar} />
          <span style={{ fontFamily: 'var(--font-display)', fontSize: 18, color: '#f7ead2' }}>
            {landed
              ? `Chốt trúng: ${spotlight.fish.nickname} (${spotlight.rarity})!`
              : items.length > 1
                ? `Đang mở hòm ×${items.length} Cá Việt (Tiêu điểm hiếm nhất)...`
                : 'Đang quay rương triệu hồi Cá Việt...'}
          </span>
        </div>

        <button
          type="button"
          className="btn btn-ghost-dark btn-sm"
          onClick={handleSkip}
          data-testid="gacha-skip-roulette-btn"
        >
          <FastForward size={14} />
          <span>{landed ? 'Xem kết quả ngay' : 'Bỏ qua quay nhanh'}</span>
        </button>
      </div>

      {/* CS:GO Horizontal Roulette Viewport */}
      <div
        ref={viewportRef}
        style={{
          position: 'relative',
          height: 174,
          overflow: 'hidden',
          borderRadius: 14,
          background: '#040e12',
          border: '1px solid rgba(255, 255, 255, 0.1)',
          boxShadow: 'inset 0 0 30px rgba(0, 0, 0, 0.85)',
        }}
      >
        {/* Left & Right Depth Vignette Masks */}
        <div
          aria-hidden="true"
          style={{
            position: 'absolute',
            inset: 0,
            pointerEvents: 'none',
            zIndex: 4,
            background:
              'linear-gradient(90deg, rgba(4,14,18,0.95) 0%, rgba(4,14,18,0.18) 16%, rgba(4,14,18,0) 35%, rgba(4,14,18,0) 65%, rgba(4,14,18,0.18) 84%, rgba(4,14,18,0.95) 100%)',
          }}
        />

        {/* Center Crimson-Gold Needle & Top/Bottom Triangles */}
        <div
          aria-hidden="true"
          style={{
            position: 'absolute',
            top: 0,
            bottom: 0,
            left: '50%',
            transform: 'translateX(-50%)',
            width: 3,
            background: `linear-gradient(180deg, #ffdf8e 0%, ${activeStyle.bar} 50%, #ffdf8e 100%)`,
            boxShadow: `0 0 14px ${activeStyle.bar}, 0 0 4px #fff`,
            zIndex: 6,
            pointerEvents: 'none',
          }}
        />
        <div
          aria-hidden="true"
          style={{
            position: 'absolute',
            top: 0,
            left: '50%',
            transform: 'translateX(-50%)',
            width: 0,
            height: 0,
            borderLeft: '9px solid transparent',
            borderRight: '9px solid transparent',
            borderTop: '12px solid #f7ca63',
            filter: 'drop-shadow(0 2px 4px rgba(0,0,0,0.7))',
            zIndex: 7,
            pointerEvents: 'none',
          }}
        />
        <div
          aria-hidden="true"
          style={{
            position: 'absolute',
            bottom: 0,
            left: '50%',
            transform: 'translateX(-50%)',
            width: 0,
            height: 0,
            borderLeft: '9px solid transparent',
            borderRight: '9px solid transparent',
            borderBottom: '12px solid #f7ca63',
            filter: 'drop-shadow(0 -2px 4px rgba(0,0,0,0.7))',
            zIndex: 7,
            pointerEvents: 'none',
          }}
        />

        {/* Moving 54-Card GPU Track */}
        <div
          ref={trackRef}
          style={{
            position: 'absolute',
            top: 15,
            left: 0,
            display: 'flex',
            gap: CARD_GAP,
            willChange: 'transform',
          }}
        >
          {slots.map((slot) => {
            const st = RARITY_STYLE[slot.rarity];
            const highlightWinner = landed && slot.isWinner;
            return (
              <div
                key={slot.key}
                style={{
                  width: CARD_WIDTH,
                  height: 144,
                  flexShrink: 0,
                  borderRadius: 11,
                  background: st.bg,
                  border: `1.5px solid ${highlightWinner ? '#ffe28a' : st.border}`,
                  boxShadow: highlightWinner
                    ? `0 0 24px ${st.glow}, inset 0 0 16px rgba(255, 232, 160, 0.25)`
                    : slot.rarity === 'UR' || slot.rarity === 'SSR'
                      ? `0 0 12px ${st.glow}`
                      : 'none',
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  padding: '7px 8px 0',
                  overflow: 'hidden',
                  transform: highlightWinner ? 'scale(1.05)' : 'scale(1)',
                  transition: 'transform 0.25s ease, box-shadow 0.25s ease',
                }}
              >
                <div
                  style={{
                    width: '100%',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                  }}
                >
                  <RarityBadge rarity={slot.rarity} />
                  {slot.isHuyenQuang && (
                    <span
                      style={{
                        fontSize: 10.5,
                        fontWeight: 800,
                        color: '#ffe594',
                        textShadow: '0 0 8px rgba(255, 224, 120, 0.8)',
                      }}
                    >
                      ✦ HQ
                    </span>
                  )}
                </div>

                <FishPortrait
                  speciesId={slot.speciesId}
                  variantCode={slot.variantCode}
                  alt={slot.speciesVnName}
                  width={106}
                  height={68}
                />

                <div
                  style={{
                    width: '100%',
                    textAlign: 'center',
                    fontSize: 11.5,
                    fontWeight: 700,
                    color: '#edf6f4',
                    whiteSpace: 'nowrap',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                    paddingBottom: 5,
                  }}
                >
                  {slot.speciesVnName}
                </div>

                {/* Signature CS:GO Bottom Rarity Stripe */}
                <div
                  style={{
                    width: 'calc(100% + 16px)',
                    height: 6,
                    background: st.bar,
                    boxShadow: `0 -2px 10px ${st.glow}`,
                  }}
                />
              </div>
            );
          })}
        </div>
      </div>

      {/* Bottom Rarity Legend Strip */}
      <div
        style={{
          display: 'flex',
          justifyContent: 'center',
          gap: 14,
          flexWrap: 'wrap',
          fontSize: 11.5,
          color: 'var(--text-on-dark-muted)',
        }}
      >
        {(['N', 'R', 'SR', 'SSR', 'UR'] as Rarity[]).map((r) => (
          <span key={r} style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
            <span
              style={{
                width: 10,
                height: 10,
                borderRadius: 3,
                background: RARITY_STYLE[r].bar,
                boxShadow: `0 0 6px ${RARITY_STYLE[r].glow}`,
              }}
            />
            <strong style={{ color: r === activeRarity ? '#fff' : undefined }}>{r}</strong>
            <span>{RARITY_STYLE[r].label}</span>
          </span>
        ))}
      </div>
    </section>
  );
}
