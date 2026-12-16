import {
  ArrowDownToLine,
  ArrowUpFromLine,
  BookOpen,
  Heart,
  Shield,
  Sparkles,
  Swords,
  Utensils,
  Waves,
  X,
} from 'lucide-react';
import type { FishDto, FishRelationshipDto } from '@thuytoc/shared-types';
import { LifeStage, RelationshipStatus } from '@thuytoc/shared-types';
import { computeFishCombatPower, getSpeciesById, RELIC_MAP } from '@thuytoc/game-data';
import {
  computeEffectiveFishStats,
  getDetailedFishSkills,
  getPersonalityGuideEntry,
} from '../utils/fishSkillDetails';
import { FishPortrait } from './FishPortrait';
import { RarityBadge } from './RarityBadge';
import { StatusBadge } from './StatusBadge';

const STAGE_LABEL: Record<LifeStage, string> = {
  [LifeStage.FRY]: 'Cá bột',
  [LifeStage.JUVENILE]: 'Đang lớn',
  [LifeStage.ADULT]: 'Trưởng thành',
  [LifeStage.ELDER]: 'Lão ngư',
};

interface QuickFishDrawerProps {
  fish: FishDto;
  allFish: FishDto[];
  relationships: FishRelationshipDto[];
  interacting: boolean;
  inTank?: boolean;
  canPlaceInTank?: boolean;
  busyTankToggle?: boolean;
  elevatedOverModal?: boolean;
  readOnlyVisitor?: boolean;
  ownerDisplayName?: string;
  onClose: () => void;
  onPet?: (fishId: string) => void;
  onQuickFeed?: () => void;
  onToggleTank?: (fish: FishDto) => void;
  onRequestRelease?: (fish: FishDto) => void;
  onOpenFullDetail: (fishId: string) => void;
  onOpenPersonalityCodex?: () => void;
}

export function QuickFishDrawer({
  fish,
  allFish,
  relationships,
  interacting,
  inTank = true,
  canPlaceInTank = true,
  busyTankToggle = false,
  elevatedOverModal = false,
  readOnlyVisitor = false,
  ownerDisplayName,
  onClose,
  onPet,
  onQuickFeed,
  onToggleTank,
  onRequestRelease,
  onOpenFullDetail,
  onOpenPersonalityCodex,
}: QuickFishDrawerProps) {
  const species = getSpeciesById(fish.speciesId);
  const effStats = computeEffectiveFishStats(fish);
  const fishCombatPower = computeFishCombatPower(fish);
  const skills = getDetailedFishSkills(fish);
  const pGuide = getPersonalityGuideEntry(fish.personality.primaryPersonalityId);
  const equippedRelic = fish.equippedRelicCode ? RELIC_MAP[fish.equippedRelicCode] : null;

  const myRelationships = inTank
    ? relationships
        .filter((r) => r.fishAId === fish.fishId || r.fishBId === fish.fishId)
        .map((r) => {
          const otherId = r.fishAId === fish.fishId ? r.fishBId : r.fishAId;
          const other = allFish.find((f) => f.fishId === otherId);
          return { ...r, otherName: other?.nickname ?? 'Cá khác' };
        })
    : [];

  const barTone = (val: number) =>
    val >= 70 ? '#3eb47f' : val >= 40 ? '#e2a23b' : '#d94f57';

  return (
    <aside
      className="context-drawer hud-glass-elevated"
      style={elevatedOverModal ? { zIndex: 72 } : undefined}
      aria-label={`Thông tin cá thể ${fish.nickname}`}
      data-testid="quick-fish-drawer"
    >
      <div className="drawer-header">
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
            <h2 className="drawer-title">{fish.nickname}</h2>
            <RarityBadge rarity={fish.rarity} />
            <span
              style={{
                fontSize: 11,
                fontWeight: 700,
                padding: '2px 7px',
                borderRadius: 99,
                background: 'rgba(115, 206, 192, 0.16)',
                border: '1px solid rgba(115, 206, 192, 0.45)',
                color: '#9ef2e4',
              }}
            >
              Lv.{fish.level}
            </span>
            {(fish.awakeningStars ?? 0) > 0 && (
              <span
                style={{
                  fontSize: 11,
                  fontWeight: 800,
                  padding: '2px 7px',
                  borderRadius: 99,
                  background: 'rgba(245, 197, 84, 0.24)',
                  border: '1px solid #f5cb6c',
                  color: '#ffe599',
                }}
              >
                ★{fish.awakeningStars}
              </span>
            )}
            {fish.isFavorite && (
              <span
                title="Đã khóa Yêu thích — bảo vệ khỏi Phóng sinh & Chợ cá"
                style={{
                  fontSize: 11,
                  fontWeight: 700,
                  padding: '2px 7px',
                  borderRadius: 99,
                  background: 'rgba(245, 203, 108, 0.18)',
                  border: '1px solid #e6b84c',
                  color: '#ffe49e',
                }}
              >
                ⭐
              </span>
            )}
            {fish.isHuyenQuang && (
              <span
                title="Biến thể quý ✦ Huyền Quang: +12% tổng điểm Triển Lãm · 18% tỷ lệ di truyền Huyền Quang cho đời con · +15 Điểm Sinh Thái khi phóng sinh (không cộng chỉ số PvP)."
                style={{
                  fontSize: 11,
                  fontWeight: 700,
                  padding: '2px 8px',
                  borderRadius: 99,
                  background: 'rgba(248, 217, 124, 0.2)',
                  border: '1px solid #f5cb6c',
                  color: '#ffe8a1',
                  cursor: 'help',
                }}
                data-testid="huyen-quang-badge"
              >
                ✦ Huyền Quang
              </span>
            )}
          </div>
          <p className="drawer-subtitle">
            {species.vnName} ({fish.gender === 'MALE' ? '♂ Đực' : '♀ Cái'}) • {STAGE_LABEL[fish.lifeStage]} • F
            {fish.generation}
            {readOnlyVisitor && ownerDisplayName ? ` • Hồ của ${ownerDisplayName}` : ''}
          </p>
          {fish.isHuyenQuang && (
            <div style={{ fontSize: 11, color: '#f9df97', marginTop: 4 }}>
              ✦ Huyền Quang: <strong>+12%</strong> Triển Lãm · <strong>18%</strong> di truyền đời con ·{' '}
              <strong>+15</strong> Sinh Thái khi phóng sinh
            </div>
          )}
        </div>
        <button
          type="button"
          className="btn btn-ghost-dark btn-icon btn-sm"
          onClick={onClose}
          aria-label="Đóng bảng thông tin cá"
        >
          <X size={16} />
        </button>
      </div>

      <div className="drawer-body">
        {/* 1. BIG HERO FISH PREVIEW */}
        <button
          type="button"
          onClick={() => {
            if (!readOnlyVisitor) onOpenFullDetail(fish.fishId);
          }}
          title={
            readOnlyVisitor
              ? `Đang ngắm cá của ${ownerDisplayName ?? 'bạn bè'}`
              : 'Nhấn để phóng to hồ sơ đầy đủ, huấn luyện & trang bị Thủy Bảo'
          }
          style={{
            width: '100%',
            padding: '10px 8px 6px',
            borderRadius: 'var(--r-md)',
            background:
              'radial-gradient(ellipse at 50% 25%, rgba(43, 155, 138, 0.34), rgba(7, 25, 34, 0.94) 78%)',
            border: '1px solid var(--border-jade-strong)',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            gap: 4,
            cursor: readOnlyVisitor ? 'default' : 'pointer',
          }}
          data-testid="quick-fish-hero-preview"
        >
          <FishPortrait
            speciesId={fish.speciesId}
            variantCode={fish.genetics.variantCode}
            alt={fish.nickname}
            width={248}
            height={152}
          />
          <span style={{ fontSize: 11, color: '#9ee7d8', fontWeight: 600 }}>
            {readOnlyVisitor
              ? `${species.combatRole} • Chế độ tham quan hồ của ${ownerDisplayName ?? 'bạn bè'}`
              : `${species.combatRole} • Nhấn vào cá để xem hồ sơ lớn & gắn Thủy Bảo`}
          </span>
        </button>

        {/* 2. COMBAT STATS FIRST (ATK, DEF, HP, SPD, CRIT, RES + Relic bonus!) */}
        <div
          style={{
            padding: 11,
            borderRadius: 'var(--r-md)',
            background: 'rgba(7, 23, 30, 0.78)',
            border: '1px solid var(--border-jade-subtle)',
            display: 'flex',
            flexDirection: 'column',
            gap: 8,
          }}
          data-testid="quick-fish-stats-card"
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
            <span style={{ fontSize: 11.5, fontWeight: 700, color: '#9ee7d8', display: 'flex', alignItems: 'center', gap: 5 }}>
              <Swords size={13} />
              <span>CHỈ SỐ CHIẾN ĐẤU (LV.{fish.level})</span>
            </span>
            <span
              style={{
                fontSize: 11.5,
                fontWeight: 800,
                padding: '1px 8px',
                borderRadius: 99,
                background: 'rgba(245, 203, 108, 0.2)',
                border: '1px solid rgba(245, 203, 108, 0.5)',
                color: '#ffe28e',
              }}
              data-testid="quick-fish-cp-badge"
            >
              ⚡ Chiến Lực {fishCombatPower.toLocaleString('vi-VN')}
            </span>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 6 }}>
            {[
              { k: 'HP', v: effStats.hp, bonus: effStats.relicBonusMap.hpPct ? `+${effStats.relicBonusMap.hpPct}%` : null },
              { k: 'ATK', v: effStats.atk, bonus: effStats.relicBonusMap.atkPct ? `+${effStats.relicBonusMap.atkPct}%` : null },
              { k: 'DEF', v: effStats.def, bonus: effStats.relicBonusMap.defPct ? `+${effStats.relicBonusMap.defPct}%` : null },
              { k: 'SPD', v: effStats.spd, bonus: effStats.relicBonusMap.spdPct ? `+${effStats.relicBonusMap.spdPct}%` : null },
              { k: 'CRIT', v: `${effStats.crit}%`, bonus: effStats.relicBonusMap.critAdd ? `+${effStats.relicBonusMap.critAdd}%` : null },
              { k: 'RES', v: `${effStats.res}%`, bonus: effStats.relicBonusMap.resAdd ? `+${effStats.relicBonusMap.resAdd}%` : null },
            ].map((s) => (
              <div
                key={s.k}
                style={{
                  padding: '5px 7px',
                  borderRadius: 8,
                  background: 'rgba(255,255,255,0.05)',
                  border: '1px solid rgba(115, 206, 192, 0.18)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 1,
                }}
              >
                <span style={{ fontSize: 10, color: 'var(--text-on-dark-muted)', fontWeight: 700 }}>{s.k}</span>
                <div style={{ display: 'flex', alignItems: 'baseline', gap: 4 }}>
                  <strong className="tabular" style={{ fontSize: 13.5, color: '#f3f7f6' }}>{s.v}</strong>
                  {s.bonus && <span style={{ fontSize: 10, color: '#f5cb6c', fontWeight: 700 }}>{s.bonus}</span>}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* 3. EXACT SKILL BREAKDOWN (Ghi rõ gây sát thương / hồi / giáp bao nhiêu!) */}
        <div
          style={{
            padding: 11,
            borderRadius: 'var(--r-md)',
            background: 'rgba(7, 23, 30, 0.78)',
            border: '1px solid var(--border-jade-subtle)',
            display: 'flex',
            flexDirection: 'column',
            gap: 8,
          }}
          data-testid="quick-fish-skills-card"
        >
          <div style={{ fontSize: 11.5, fontWeight: 700, color: '#f5cb6c' }}>
            KỸ NĂNG CHIẾN ĐẤU (THÔNG SỐ THỰC)
          </div>
          <div style={{ fontSize: 12, lineHeight: 1.45, color: 'var(--text-on-dark-primary)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
              <strong style={{ color: '#9df0e3' }}>⚡ Chủ động: {skills.activeName}</strong>
              <span
                style={{
                  fontSize: 10.5,
                  fontWeight: 700,
                  padding: '1px 7px',
                  borderRadius: 99,
                  background: 'rgba(245, 203, 108, 0.18)',
                  color: '#ffe08c',
                }}
              >
                {skills.activeEstimatedValue}
              </span>
            </div>
            <div style={{ color: 'var(--text-on-dark-secondary)', marginTop: 2 }}>
              • <strong>{skills.activeTargetLabel}:</strong> {skills.activeEffectFormula}.
            </div>
            {skills.activeStatusNote && (
              <div style={{ color: '#98e2d5', fontSize: 11.5, marginTop: 2 }}>
                • <strong>Hiệu ứng:</strong> {skills.activeStatusNote}.
              </div>
            )}
          </div>
          <div
            style={{
              paddingTop: 6,
              borderTop: '1px solid rgba(115, 206, 192, 0.14)',
              fontSize: 11.5,
              lineHeight: 1.45,
              color: 'var(--text-on-dark-secondary)',
            }}
          >
            <strong style={{ color: '#e6c278' }}>✦ Bị động — {skills.passiveName}:</strong> {skills.passiveEffectExact}
          </div>
        </div>

        {/* 4. PERSONALITY & GAMEPLAY IMPACT */}
        <div
          style={{
            padding: 11,
            borderRadius: 'var(--r-md)',
            background: 'rgba(7, 23, 30, 0.78)',
            border: '1px solid var(--border-jade-subtle)',
            display: 'flex',
            flexDirection: 'column',
            gap: 7,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
            <span style={{ fontSize: 11.5, color: 'var(--text-on-dark-muted)', fontWeight: 700 }}>
              TÍNH CÁCH & ẢNH HƯỞNG
            </span>
            <StatusBadge tone="info" label={fish.personality.temperamentLabel} />
          </div>
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
            <span
              style={{
                padding: '3px 9px',
                borderRadius: 'var(--r-pill)',
                background: 'var(--brand-jade-soft)',
                border: '1px solid var(--border-jade-strong)',
                fontSize: 12,
                fontWeight: 600,
                color: '#93e7d8',
              }}
            >
              Chính: {fish.personality.primaryVnName}
            </span>
            <span
              style={{
                padding: '3px 9px',
                borderRadius: 'var(--r-pill)',
                background: 'rgba(255,255,255,0.07)',
                border: '1px solid var(--border-jade-subtle)',
                fontSize: 12,
                color: 'var(--text-on-dark-secondary)',
              }}
            >
              Phụ: {fish.personality.secondaryVnName}
            </span>
          </div>
          <div style={{ fontSize: 11.5, color: 'var(--text-on-dark-secondary)', lineHeight: 1.45 }}>
            <div>⚔ <strong>Trận đấu:</strong> {pGuide.battleImpact}</div>
            <div>🏆 <strong>Triển lãm:</strong> {pGuide.exhibitionImpact}</div>
            <div>🍽 <strong>Chăm sóc:</strong> {pGuide.careImpact}</div>
          </div>
          {fish.personality.hiddenTraitId && (
            <div style={{ fontSize: 11.5, color: '#e6c278', display: 'flex', alignItems: 'center', gap: 6 }}>
              <Sparkles size={13} />
              {fish.personality.hiddenTraitUnlocked ? (
                <span>Tính cách ẩn: <strong>{fish.personality.hiddenTraitVnName}</strong></span>
              ) : (
                <span>Tiến độ khai mở tính cách ẩn: <strong>{fish.personality.hiddenTraitProgress}%</strong></span>
              )}
            </div>
          )}
          {onOpenPersonalityCodex && (
            <button
              type="button"
              className="btn btn-ghost-dark btn-sm"
              style={{ minHeight: 28, fontSize: 11.5, alignSelf: 'flex-start' }}
              onClick={onOpenPersonalityCodex}
              data-testid="quick-open-personality-codex-btn"
            >
              <BookOpen size={13} />
              <span>Tra cứu Bách Khoa 12 Tính Cách →</span>
            </button>
          )}
        </div>

        {/* 5. EQUIPPED RELIC / GEAR */}
        <div
          style={{
            padding: 11,
            borderRadius: 'var(--r-md)',
            background: 'rgba(7, 23, 30, 0.78)',
            border: equippedRelic ? '1px solid rgba(245, 203, 108, 0.45)' : '1px solid var(--border-jade-subtle)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 8,
          }}
          data-testid="quick-fish-relic-card"
        >
          <div style={{ fontSize: 12 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 5, fontWeight: 700, color: '#f5cb6c' }}>
              <Shield size={13} />
              <span>Thủy Bảo đang mang</span>
            </div>
            <div style={{ color: 'var(--text-on-dark-secondary)', marginTop: 2, fontSize: 11.5 }}>
              {equippedRelic
                ? `${equippedRelic.vnName}${(fish.relicLevel ?? 0) > 0 ? ` +${fish.relicLevel}` : ''} (${equippedRelic.rarity})`
                : 'Chưa trang bị bảo vật'}
            </div>
          </div>
          <button
            type="button"
            className="btn btn-primary btn-sm"
            style={{ minHeight: 30, fontSize: 11.5 }}
            onClick={() => onOpenFullDetail(fish.fishId)}
          >
            {equippedRelic ? 'Đổi đồ' : 'Gắn đồ'}
          </button>
        </div>

        {/* 6. COMPACT CARE STATUS & RELATIONSHIPS */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 7 }}>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
            {[
              { label: 'Sức khỏe', val: fish.health },
              { label: 'Độ no', val: fish.hunger },
              { label: 'Tâm trạng', val: fish.mood },
              { label: 'Thể trạng', val: fish.condition },
            ].map((stat) => (
              <div key={stat.label} className="stat-row">
                <div className="stat-header" style={{ fontSize: 11 }}>
                  <span style={{ color: 'var(--text-on-dark-secondary)' }}>{stat.label}</span>
                  <strong className="tabular">{stat.val}%</strong>
                </div>
                <div className="stat-track">
                  <div
                    className="stat-fill"
                    style={{ width: `${Math.min(100, Math.max(0, stat.val))}%`, background: barTone(stat.val) }}
                  />
                </div>
              </div>
            ))}
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
            <div
              style={{
                padding: '6px 9px',
                borderRadius: 'var(--r-sm)',
                background: 'rgba(255,255,255,0.05)',
                border: '1px solid var(--border-jade-subtle)',
                display: 'flex',
                justifyContent: 'space-between',
                fontSize: 11.5,
              }}
            >
              <span style={{ color: 'var(--text-on-dark-muted)' }}>Gắn kết</span>
              <strong className="tabular" style={{ color: '#f39887' }}>{fish.bond}/1000</strong>
            </div>
            <div
              style={{
                padding: '6px 9px',
                borderRadius: 'var(--r-sm)',
                background: 'rgba(255,255,255,0.05)',
                border: '1px solid var(--border-jade-subtle)',
                display: 'flex',
                justifyContent: 'space-between',
                fontSize: 11.5,
              }}
            >
              <span style={{ color: 'var(--text-on-dark-muted)' }}>Sắc tố</span>
              <strong className="tabular" style={{ color: '#8ee6d6' }}>{fish.colorVibrancy}/100</strong>
            </div>
          </div>
        </div>

        {myRelationships.length > 0 && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
            <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--text-on-dark-muted)' }}>
              QUAN HỆ TRONG HỒ
            </div>
            {myRelationships.map((rel) => {
              const tone =
                rel.status === RelationshipStatus.FRIENDLY
                  ? 'ok'
                  : rel.status === RelationshipStatus.NEUTRAL
                    ? 'info'
                    : rel.status === RelationshipStatus.RIVAL
                      ? 'warn'
                      : 'danger';
              const label =
                rel.status === RelationshipStatus.FRIENDLY
                  ? 'Thân thiện'
                  : rel.status === RelationshipStatus.NEUTRAL
                    ? 'Hòa bình'
                    : rel.status === RelationshipStatus.RIVAL
                      ? 'Cạnh tranh'
                      : 'Không hòa hợp';
              return (
                <div
                  key={`${rel.fishAId}-${rel.fishBId}`}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    fontSize: 12,
                    padding: '5px 9px',
                    borderRadius: 'var(--r-sm)',
                    background: 'rgba(7, 23, 30, 0.55)',
                  }}
                >
                  <span>Với <strong>{rel.otherName}</strong></span>
                  <StatusBadge tone={tone} label={`${label} (${rel.affinityScore})`} />
                </div>
              );
            })}
          </div>
        )}
      </div>

      <div className="drawer-footer" style={{ flexWrap: 'wrap' }}>
        {readOnlyVisitor ? (
          <button
            type="button"
            className="btn btn-primary btn-sm"
            style={{ width: '100%' }}
            onClick={onClose}
            data-testid="close-visitor-fish-drawer-btn"
          >
            <span>Đóng xem cá của {ownerDisplayName ?? 'bạn bè'}</span>
          </button>
        ) : (
          <>
            {inTank && onPet && (
              <button
                type="button"
                className="btn btn-coral btn-sm"
                style={{ flex: 1 }}
                disabled={interacting}
                onClick={() => onPet(fish.fishId)}
                data-testid="pet-fish-btn"
              >
                <Heart size={15} />
                <span>{interacting ? 'Đang vuốt ve...' : 'Tương tác'}</span>
              </button>
            )}
            {inTank && onQuickFeed && (
              <button
                type="button"
                className="btn btn-primary btn-sm"
                style={{ flex: 1 }}
                onClick={onQuickFeed}
              >
                <Utensils size={15} />
                <span>Cho ăn</span>
              </button>
            )}
            {onToggleTank && (
              <button
                type="button"
                className={`btn btn-sm ${inTank ? 'btn-ghost-dark' : 'btn-primary'}`}
                style={{ flex: 1 }}
                disabled={busyTankToggle || (!inTank && !canPlaceInTank)}
                onClick={() => onToggleTank(fish)}
                data-testid="quick-drawer-toggle-tank-btn"
              >
                {inTank ? <ArrowDownToLine size={14} /> : <ArrowUpFromLine size={14} />}
                <span>{inTank ? 'Cất kho' : 'Thả vào hồ'}</span>
              </button>
            )}
            {!inTank && onRequestRelease && !fish.isFavorite && (
              <button
                type="button"
                className="btn btn-ghost-dark btn-sm"
                style={{ color: '#f3b2a5', borderColor: 'rgba(224, 118, 95, 0.45)' }}
                disabled={busyTankToggle}
                onClick={() => onRequestRelease(fish)}
                title="Phóng sinh cá về sông quê nhận Vàng, Điểm Sinh Thái & Mảnh cá"
                data-testid="quick-release-fish-btn"
              >
                <Waves size={14} />
                <span>Phóng sinh</span>
              </button>
            )}
            <button
              type="button"
              className="btn btn-ghost-dark btn-sm"
              style={{ width: '100%' }}
              onClick={() => onOpenFullDetail(fish.fishId)}
              data-testid="open-full-fish-detail-btn"
            >
              <BookOpen size={15} />
              <span>Mở Hồ Sơ Lớn, Huấn Luyện & Thủy Bảo</span>
            </button>
          </>
        )}
      </div>
    </aside>
  );
}
