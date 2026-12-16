import { useMemo, useState } from 'react';
import {
  GripVertical,
  LayoutGrid,
  Play,
  Plus,
  RotateCcw,
  Save,
  Shield,
  Sparkles,
  Swords,
  X,
  Zap,
} from 'lucide-react';
import type {
  BattleFormat,
  FishDto,
  FormationConfigDto,
  FormationLane,
  PlayerFormationsDto,
  SavedFormationDto,
} from '@thuytoc/shared-types';
import { evaluateTeamSynergies } from '@thuytoc/game-core';
import {
  computeFishCombatPower,
  getFormationConfig,
  getFormationsForFormat,
  getSpeciesById,
  RELIC_MAP,
} from '@thuytoc/game-data';
import { FishPortrait } from './FishPortrait';
import { RarityBadge } from './RarityBadge';

export type FormationRoleTab = 'ATTACK' | 'DEFENSE';

interface TacticalFormationBoardProps {
  role: FormationRoleTab;
  format: BattleFormat;
  formations: PlayerFormationsDto;
  tankFish: FishDto[];
  totalOwnedFishCount: number;
  saving: boolean;
  starting: boolean;
  activeArenaMode: string;
  onRoleChange: (role: FormationRoleTab) => void;
  onFormatChange: (format: BattleFormat) => void;
  onUpdateActiveFormation: (role: FormationRoleTab, format: BattleFormat, next: SavedFormationDto) => void;
  onSaveFormation: (role: FormationRoleTab, format: BattleFormat, next: SavedFormationDto) => Promise<void>;
  onOpenCollection?: () => void;
  onConfirmToArena: () => void;
  onStartBattle: () => void;
  onToast: (tone: 'ok' | 'warn' | 'error' | 'info', title: string, message?: string) => void;
}

const LANE_ACCENT: Record<FormationLane, string> = {
  FRONT: '#e0765f',
  MID: '#4bc6b1',
  BACK: '#e5b857',
};

const LANE_LABEL: Record<FormationLane, string> = {
  FRONT: 'Tiên Phong',
  MID: 'Trung Quân',
  BACK: 'Hậu Vệ',
};

function classifyRoleBucket(combatRole: string): 'TANK' | 'SUPPORT' | 'STRIKER' {
  const lower = combatRole.toLowerCase();
  if (lower.includes('tank') || lower.includes('vanguard') || lower.includes('guardian') || lower.includes('hộ vệ')) {
    return 'TANK';
  }
  if (lower.includes('support') || lower.includes('healer') || lower.includes('controller') || lower.includes('hỗ trợ')) {
    return 'SUPPORT';
  }
  return 'STRIKER';
}

export function buildAutoSmartSlots(
  tankFish: FishDto[],
  formationCfg: FormationConfigDto,
): Array<string | null> {
  const count = formationCfg.slots.length;
  if (tankFish.length === 0) return Array.from({ length: count }, () => null);

  const ranked = [...tankFish].sort((a, b) => computeFishCombatPower(b) - computeFishCombatPower(a));
  const picked = ranked.slice(0, count);
  const result: Array<string | null> = Array.from({ length: count }, () => null);
  const remaining = [...picked];

  const takeBest = (scoreFn: (f: FishDto) => number): FishDto | null => {
    if (remaining.length === 0) return null;
    remaining.sort((a, b) => scoreFn(b) - scoreFn(a));
    return remaining.shift() ?? null;
  };

  // Fill FRONT slots with highest DEF + HP durability fish first
  formationCfg.slots.forEach((sl, idx) => {
    if (sl.lane === 'FRONT') {
      const f = takeBest((x) => x.combatStats.def * 2.1 + x.combatStats.hp * 0.35 + computeFishCombatPower(x) * 0.12);
      if (f) result[idx] = f.fishId;
    }
  });
  // Fill BACK slots with highest ATK + CRIT carries
  formationCfg.slots.forEach((sl, idx) => {
    if (sl.lane === 'BACK') {
      const f = takeBest((x) => x.combatStats.atk * 2.8 + x.combatStats.crit * 4 + computeFishCombatPower(x) * 0.15);
      if (f) result[idx] = f.fishId;
    }
  });
  // Fill MID & any leftover slots with strongest remaining
  formationCfg.slots.forEach((_sl, idx) => {
    if (!result[idx]) {
      const f = takeBest((x) => computeFishCombatPower(x));
      if (f) result[idx] = f.fishId;
    }
  });

  return result;
}

function MiniFormationSvg({ cfg, active }: { cfg: FormationConfigDto; active: boolean }) {
  return (
    <svg
      width="44"
      height="32"
      viewBox="0 0 44 32"
      style={{
        flexShrink: 0,
        borderRadius: 6,
        background: active ? 'rgba(43, 155, 138, 0.22)' : 'rgba(6, 20, 26, 0.72)',
        border: `1px solid ${active ? cfg.accentHex : 'rgba(115, 206, 192, 0.2)'}`,
      }}
      aria-hidden="true"
    >
      {/* Faint connecting web for 5v5 / 3v3 */}
      {cfg.slots.length > 1 &&
        cfg.slots.map((s, i) =>
          cfg.slots[i + 1] ? (
            <line
              key={`l-${i}`}
              x1={4 + s.xPct * 36}
              y1={4 + s.yPct * 24}
              x2={4 + cfg.slots[i + 1].xPct * 36}
              y2={4 + cfg.slots[i + 1].yPct * 24}
              stroke={active ? cfg.accentHex : '#578b84'}
              strokeOpacity="0.4"
              strokeWidth="1"
            />
          ) : null,
        )}
      {cfg.slots.map((s) => (
        <circle
          key={s.index}
          cx={4 + s.xPct * 36}
          cy={4 + s.yPct * 24}
          r={cfg.slots.length === 1 ? 4.5 : 3.2}
          fill={LANE_ACCENT[s.lane]}
          stroke="#ffffff"
          strokeOpacity="0.7"
          strokeWidth="0.7"
        />
      ))}
    </svg>
  );
}

export function TacticalFormationBoard({
  role,
  format,
  formations,
  tankFish,
  totalOwnedFishCount,
  saving,
  starting,
  activeArenaMode,
  onRoleChange,
  onFormatChange,
  onUpdateActiveFormation,
  onSaveFormation,
  onOpenCollection,
  onConfirmToArena,
  onStartBattle,
  onToast,
}: TacticalFormationBoardProps) {
  const [dragPayload, setDragPayload] = useState<
    { kind: 'slot'; fromIndex: number } | { kind: 'roster'; fishId: string } | null
  >(null);
  const [dragOverIdx, setDragOverIdx] = useState<number | null>(null);
  const [pickerSlotIdx, setPickerSlotIdx] = useState<number | null>(null);
  const [pickerFilter, setPickerFilter] = useState<'ALL' | 'TANK' | 'SUPPORT' | 'STRIKER'>('ALL');

  const activeSaved = role === 'DEFENSE' ? formations.defense[format] : formations.attack[format];
  const presetList = useMemo(() => getFormationsForFormat(format), [format]);
  const formCfg = useMemo(
    () => getFormationConfig(format, activeSaved.formationCode),
    [activeSaved.formationCode, format],
  );

  const sortedTankFish = useMemo(
    () => [...tankFish].sort((a, b) => computeFishCombatPower(b) - computeFishCombatPower(a)),
    [tankFish],
  );
  const fishMap = useMemo(() => new Map(tankFish.map((f) => [f.fishId, f])), [tankFish]);

  const slots = useMemo(
    () =>
      Array.from({ length: formCfg.slots.length }, (_, i) => {
        const id = activeSaved.slots[i];
        return id && fishMap.has(id) ? id : null;
      }),
    [activeSaved.slots, fishMap, formCfg.slots.length],
  );

  const assignedFish = useMemo(
    () => slots.map((id) => (id ? fishMap.get(id) ?? null : null)).filter((f): f is FishDto => Boolean(f)),
    [fishMap, slots],
  );

  const liveSynergies = useMemo(
    () =>
      evaluateTeamSynergies(
        assignedFish.map((f) => ({
          speciesId: f.speciesId,
          primaryPersonalityId: f.personality.primaryPersonalityId,
        })),
      ),
    [assignedFish],
  );

  const totalTeamCP = useMemo(() => {
    const baseSum = assignedFish.reduce((sum, f) => sum + computeFishCombatPower(f), 0);
    // Reflect active Synergy & Formation tactical bonus subtly in Team CP preview
    const synBonusMult = 1 + liveSynergies.length * 0.06;
    return Math.round(baseSum * synBonusMult);
  }, [assignedFish, liveSynergies.length]);

  const commitSlots = (nextSlots: Array<string | null>, nextCode = formCfg.code) => {
    onUpdateActiveFormation(role, format, {
      format,
      formationCode: nextCode,
      slots: nextSlots,
    });
  };

  const assignFishToSlot = (fishId: string, targetIdx: number) => {
    const next = [...slots];
    const existingIdx = next.indexOf(fishId);
    if (existingIdx === targetIdx) {
      setPickerSlotIdx(null);
      return;
    }
    if (existingIdx >= 0) {
      const displaced = next[targetIdx];
      next[targetIdx] = fishId;
      next[existingIdx] = displaced;
    } else {
      next[targetIdx] = fishId;
    }
    commitSlots(next);
    setPickerSlotIdx(null);
  };

  const swapSlots = (fromIdx: number, toIdx: number) => {
    if (fromIdx === toIdx) return;
    const next = [...slots];
    const tmp = next[fromIdx];
    next[fromIdx] = next[toIdx];
    next[toIdx] = tmp;
    commitSlots(next);
  };

  const removeFromSlot = (idx: number) => {
    const next = [...slots];
    next[idx] = null;
    commitSlots(next);
  };

  const handleRosterClick = (fish: FishDto) => {
    if (pickerSlotIdx !== null) {
      assignFishToSlot(fish.fishId, pickerSlotIdx);
      return;
    }
    const existingIdx = slots.indexOf(fish.fishId);
    if (existingIdx >= 0) {
      removeFromSlot(existingIdx);
      return;
    }
    const firstEmpty = slots.findIndex((s) => s === null);
    if (firstEmpty >= 0) {
      assignFishToSlot(fish.fishId, firstEmpty);
      return;
    }
    onToast(
      'info',
      `Đội hình ${format} đã đủ ${slots.length}/${slots.length} cá`,
      'Hãy kéo thả cá này đè lên ô muốn đổi, hoặc bấm vào 1 ô trên trận đồ để chọn thay!',
    );
  };

  const handleNodeDrop = (targetIdx: number, e: React.DragEvent) => {
    e.preventDefault();
    setDragOverIdx(null);
    const rawSlot = e.dataTransfer.getData('application/x-thuytoc-slot');
    const rawFish = e.dataTransfer.getData('application/x-thuytoc-fish');
    if (rawSlot !== '' && Number.isInteger(Number(rawSlot))) {
      swapSlots(Number(rawSlot), targetIdx);
    } else if (rawFish) {
      assignFishToSlot(rawFish, targetIdx);
    } else if (dragPayload?.kind === 'slot') {
      swapSlots(dragPayload.fromIndex, targetIdx);
    } else if (dragPayload?.kind === 'roster') {
      assignFishToSlot(dragPayload.fishId, targetIdx);
    }
    setDragPayload(null);
  };

  const pickerFilteredFish = useMemo(() => {
    if (pickerFilter === 'ALL') return sortedTankFish;
    return sortedTankFish.filter((f) => {
      const sp = getSpeciesById(f.speciesId);
      return classifyRoleBucket(sp.combatRole) === pickerFilter;
    });
  }, [pickerFilter, sortedTankFish]);

  const isDefense = role === 'DEFENSE';

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }} data-testid="battle-formation-screen">
      {/* TOP BAR: Attack vs Defense Toggle + 1v1 / 3v3 / 5v5 Format Selector */}
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: 10,
          flexWrap: 'wrap',
          padding: '10px 14px',
          borderRadius: 'var(--r-md)',
          background: isDefense
            ? 'linear-gradient(135deg, rgba(84, 62, 20, 0.56), rgba(9, 28, 36, 0.92))'
            : 'rgba(7, 23, 30, 0.85)',
          border: `1.5px solid ${isDefense ? 'rgba(229, 184, 87, 0.65)' : 'var(--border-jade-subtle)'}`,
        }}
      >
        {/* Role Toggle: Attack vs Defense */}
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
          <button
            type="button"
            className={`btn btn-sm ${role === 'ATTACK' ? 'btn-primary' : 'btn-ghost-dark'}`}
            onClick={() => {
              onRoleChange('ATTACK');
              setPickerSlotIdx(null);
            }}
            data-testid="formation-role-attack"
          >
            <Swords size={14} />
            <span>Đội Hình Tấn Công</span>
          </button>
          <button
            type="button"
            className={`btn btn-sm ${role === 'DEFENSE' ? 'btn-coral' : 'btn-ghost-dark'}`}
            style={
              role === 'DEFENSE'
                ? {
                    background: 'linear-gradient(135deg, #c9922c, #996614)',
                    borderColor: '#ffe08a',
                    color: '#fff',
                  }
                : undefined
            }
            onClick={() => {
              onRoleChange('DEFENSE');
              setPickerSlotIdx(null);
            }}
            data-testid="formation-role-defense"
          >
            <Shield size={14} />
            <span>Đội Hình Phòng Thủ</span>
          </button>
        </div>

        {/* Battle Format Selector: 1v1 | 3v3 | 5v5 */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <span style={{ fontSize: 11.5, color: 'var(--text-on-dark-muted)', fontWeight: 700 }}>
            Thể thức:
          </span>
          {(['1v1', '3v3', '5v5'] as BattleFormat[]).map((fmt) => (
            <button
              key={fmt}
              type="button"
              className={`btn btn-sm ${format === fmt ? 'btn-primary' : 'btn-ghost-dark'}`}
              style={{
                minWidth: 54,
                minHeight: 30,
                borderColor: format === fmt ? '#f5cb6c' : undefined,
              }}
              onClick={() => {
                onFormatChange(fmt);
                setPickerSlotIdx(null);
              }}
              data-testid={`formation-format-${fmt}`}
            >
              {fmt}
            </button>
          ))}
        </div>
      </div>

      {isDefense && (
        <div
          style={{
            padding: '7px 12px',
            borderRadius: 9,
            background: 'rgba(229, 184, 87, 0.14)',
            border: '1px solid rgba(229, 184, 87, 0.48)',
            color: '#ffe5a3',
            fontSize: 12,
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: 8,
            flexWrap: 'wrap',
          }}
          data-testid="defense-squad-info-banner"
        >
          <span>
            🛡 <strong>Chế độ Phòng Thủ ({format}):</strong> Bảo vệ điểm ELO khi người khác thách đấu bạn — giữ nguyên
            thứ tự vị trí, trận pháp & <strong>đầy đủ Thủy Bảo +10</strong>! Không bị ghi đè khi bạn đi tấn công.
          </span>
        </div>
      )}

      {/* MAIN 2-COLUMN WORKSPACE: LEFT PRESETS SIDEBAR + RIGHT VISUAL 2.5D UNDERWATER BOARD */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'minmax(210px, 240px) minmax(0, 1fr)',
          gap: 12,
          alignItems: 'stretch',
        }}
      >
        {/* LEFT SIDEBAR: 4-5 TACTICAL FORMATION PRESETS */}
        <div
          style={{
            padding: 11,
            borderRadius: 'var(--r-md)',
            background: 'rgba(7, 23, 30, 0.88)',
            border: '1px solid var(--border-jade-subtle)',
            display: 'flex',
            flexDirection: 'column',
            gap: 7,
          }}
          data-testid="formation-presets-sidebar"
        >
          <div style={{ fontSize: 11.5, fontWeight: 800, color: '#9ee7d8', letterSpacing: 0.4 }}>
            SƠ ĐỒ TRẬN PHÁP ({presetList.length})
          </div>
          {presetList.map((preset) => {
            const active = preset.code === formCfg.code;
            return (
              <button
                key={preset.code}
                type="button"
                onClick={() => commitSlots(slots, preset.code)}
                data-testid={`formation-preset-${preset.code}`}
                style={{
                  textAlign: 'left',
                  padding: '8px 9px',
                  borderRadius: 10,
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  gap: 9,
                  background: active ? 'rgba(34, 114, 102, 0.36)' : 'rgba(11, 31, 40, 0.72)',
                  border: `1.5px solid ${active ? preset.accentHex : 'rgba(115, 206, 192, 0.18)'}`,
                  boxShadow: active ? `0 0 14px ${preset.accentHex}33` : undefined,
                  color: '#eef7f5',
                }}
              >
                <MiniFormationSvg cfg={preset} active={active} />
                <div style={{ minWidth: 0, flex: 1 }}>
                  <div style={{ fontSize: 12.5, fontWeight: 700, color: active ? '#fff4d4' : '#e6f2f0' }}>
                    {preset.vnName}
                  </div>
                  <div style={{ fontSize: 10.5, color: active ? '#9ef2e4' : 'var(--text-on-dark-muted)', lineHeight: 1.3 }}>
                    {preset.buffSummary}
                  </div>
                </div>
              </button>
            );
          })}

          <div style={{ display: 'flex', flexDirection: 'column', gap: 6, marginTop: 'auto', paddingTop: 6 }}>
            <button
              type="button"
              className="btn btn-primary btn-sm"
              disabled={tankFish.length === 0}
              onClick={() => {
                const auto = buildAutoSmartSlots(tankFish, formCfg);
                commitSlots(auto);
                setPickerSlotIdx(null);
                onToast('ok', `Đã tự xếp đội hình ${formCfg.vnName}`, 'Sắp theo Chiến Lực & vai trò từng tuyến.');
              }}
              data-testid="formation-auto-btn"
            >
              <Sparkles size={14} />
              <span>Tự xếp tối ưu</span>
            </button>
            <button
              type="button"
              className="btn btn-coral btn-sm"
              style={
                isDefense
                  ? { background: 'linear-gradient(135deg, #c9922c, #996614)', borderColor: '#ffe08a' }
                  : undefined
              }
              disabled={saving || assignedFish.length === 0}
              onClick={() => void onSaveFormation(role, format, { format, formationCode: formCfg.code, slots })}
              data-testid="formation-save-btn"
            >
              <Save size={14} />
              <span>
                {saving
                  ? 'Đang lưu...'
                  : isDefense
                    ? `Lưu Đội Thủ (${format})`
                    : `Lưu Đội Công (${format})`}
              </span>
            </button>
            <button
              type="button"
              className="btn btn-ghost-dark btn-sm"
              disabled={assignedFish.length === 0}
              onClick={() => {
                commitSlots(Array.from({ length: formCfg.slots.length }, () => null));
                setPickerSlotIdx(0);
              }}
              data-testid="formation-clear-btn"
            >
              <RotateCcw size={13} />
              <span>Xóa đội hình</span>
            </button>
          </div>
        </div>

        {/* RIGHT CENTERPIECE: 2.5D SUNLIT UNDERWATER TACTICAL ARENA GRID */}
        <div
          style={{
            position: 'relative',
            minHeight: format === '5v5' ? 375 : 330,
            borderRadius: 'var(--r-md)',
            overflow: 'hidden',
            background:
              'radial-gradient(ellipse at 55% 12%, rgba(43, 148, 152, 0.42), rgba(8, 34, 44, 0.94) 68%, rgba(5, 19, 26, 0.98) 100%)',
            border: `1.5px solid ${isDefense ? 'rgba(229, 184, 87, 0.52)' : 'rgba(115, 206, 192, 0.38)'}`,
            display: 'flex',
            flexDirection: 'column',
          }}
          data-testid="tactical-arena-board"
        >
          {/* 3 Tactical Lane Headers */}
          {format !== '1v1' ? (
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: '1fr 1fr 1fr',
                borderBottom: '1px solid rgba(115, 206, 192, 0.16)',
                background: 'rgba(5, 19, 25, 0.52)',
                zIndex: 2,
              }}
            >
              {[
                { title: 'HẬU VỆ', sub: 'Sát thương / Chủ lực', color: '#e5b857' },
                { title: 'TRUNG QUÂN', sub: 'Khống chế / Hỗ trợ', color: '#4bc6b1' },
                { title: 'TIÊN PHONG', sub: 'Chịu đòn tuyến đầu', color: '#e0765f' },
              ].map((lane) => (
                <div
                  key={lane.title}
                  style={{
                    textAlign: 'center',
                    padding: '6px 4px',
                    borderRight: '1px dashed rgba(115, 206, 192, 0.14)',
                  }}
                >
                  <div style={{ fontSize: 11.5, fontWeight: 800, color: lane.color }}>{lane.title}</div>
                  <div style={{ fontSize: 10, color: 'var(--text-on-dark-muted)' }}>{lane.sub}</div>
                </div>
              ))}
            </div>
          ) : (
            <div
              style={{
                textAlign: 'center',
                padding: '7px 10px',
                background: 'rgba(5, 19, 25, 0.55)',
                borderBottom: '1px solid rgba(229, 184, 87, 0.25)',
                fontSize: 12,
                fontWeight: 800,
                color: '#ffe08a',
              }}
            >
              ⚔ ĐƠN ĐẤU KỲ PHÙNG (1v1) — {formCfg.vnName}: {formCfg.buffSummary}
            </div>
          )}

          {/* Spatial Slot Coordinate Field */}
          <div style={{ position: 'relative', flex: 1, minHeight: 295 }}>
            {/* Faint vertical lane dividers */}
            {format !== '1v1' && (
              <>
                <div
                  style={{
                    position: 'absolute',
                    left: '33.3%',
                    top: 0,
                    bottom: 0,
                    borderLeft: '1px dashed rgba(115, 206, 192, 0.15)',
                    pointerEvents: 'none',
                  }}
                />
                <div
                  style={{
                    position: 'absolute',
                    left: '66.6%',
                    top: 0,
                    bottom: 0,
                    borderLeft: '1px dashed rgba(115, 206, 192, 0.15)',
                    pointerEvents: 'none',
                  }}
                />
              </>
            )}

            {/* Render Each Tactical Slot Node */}
            {formCfg.slots.map((slotMeta) => {
              const fishId = slots[slotMeta.index];
              const fish = fishId ? fishMap.get(fishId) ?? null : null;
              const cp = fish ? computeFishCombatPower(fish) : 0;
              const isOver = dragOverIdx === slotMeta.index;
              const isPicking = pickerSlotIdx === slotMeta.index;
              const laneColor = LANE_ACCENT[slotMeta.lane];
              const relic = fish?.equippedRelicCode ? RELIC_MAP[fish.equippedRelicCode] : null;
              const nodeW = format === '5v5' ? 132 : format === '1v1' ? 210 : 158;

              return (
                <div
                  key={slotMeta.index}
                  draggable={Boolean(fish)}
                  onDragStart={(e) => {
                    if (!fish) return;
                    e.dataTransfer.effectAllowed = 'move';
                    e.dataTransfer.setData('application/x-thuytoc-slot', String(slotMeta.index));
                    setDragPayload({ kind: 'slot', fromIndex: slotMeta.index });
                  }}
                  onDragEnd={() => {
                    setDragPayload(null);
                    setDragOverIdx(null);
                  }}
                  onDragOver={(e) => {
                    e.preventDefault();
                    e.dataTransfer.dropEffect = 'move';
                    if (dragOverIdx !== slotMeta.index) setDragOverIdx(slotMeta.index);
                  }}
                  onDragLeave={() => {
                    if (dragOverIdx === slotMeta.index) setDragOverIdx(null);
                  }}
                  onDrop={(e) => handleNodeDrop(slotMeta.index, e)}
                  onClick={() => setPickerSlotIdx((prev) => (prev === slotMeta.index ? null : slotMeta.index))}
                  data-testid={`formation-slot-${slotMeta.index}`}
                  style={{
                    position: 'absolute',
                    left: `${slotMeta.xPct * 100}%`,
                    top: `${slotMeta.yPct * 100}%`,
                    transform: 'translate(-50%, -50%)',
                    width: nodeW,
                    padding: fish ? '7px 8px' : '12px 8px',
                    borderRadius: fish ? 14 : 99,
                    background: isOver
                      ? 'rgba(43, 155, 138, 0.36)'
                      : isPicking
                        ? 'rgba(229, 184, 87, 0.22)'
                        : fish
                          ? 'rgba(7, 25, 33, 0.88)'
                          : 'rgba(8, 28, 36, 0.65)',
                    border: `2px ${fish ? 'solid' : 'dashed'} ${
                      isOver ? '#8ef5e4' : isPicking ? '#ffe082' : laneColor
                    }`,
                    boxShadow: isOver
                      ? '0 0 22px rgba(115, 206, 192, 0.5)'
                      : fish
                        ? `0 6px 18px rgba(0, 0, 0, 0.42), inset 0 0 16px ${laneColor}22`
                        : `0 0 16px ${laneColor}22`,
                    cursor: fish ? 'grab' : 'pointer',
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    gap: 3,
                    textAlign: 'center',
                    zIndex: isPicking ? 12 : 4,
                    transition: 'border-color 0.15s ease, box-shadow 0.15s ease, background 0.15s ease',
                  }}
                >
                  {fish ? (
                    <>
                      {/* Remove X micro button */}
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          removeFromSlot(slotMeta.index);
                        }}
                        title="Gỡ cá khỏi vị trí này"
                        data-testid={`remove-slot-${slotMeta.index}`}
                        style={{
                          position: 'absolute',
                          top: -8,
                          right: -8,
                          width: 22,
                          height: 22,
                          borderRadius: 99,
                          border: '1px solid rgba(255, 175, 160, 0.65)',
                          background: '#2b1517',
                          color: '#ffb4a6',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          cursor: 'pointer',
                          padding: 0,
                        }}
                      >
                        <X size={12} />
                      </button>

                      <span
                        style={{
                          fontSize: 9.5,
                          fontWeight: 800,
                          color: laneColor,
                          letterSpacing: 0.2,
                        }}
                      >
                        #{slotMeta.index + 1} · {LANE_LABEL[slotMeta.lane]}
                      </span>

                      <FishPortrait
                        speciesId={fish.speciesId}
                        variantCode={fish.genetics.variantCode}
                        alt={fish.nickname}
                        width={format === '5v5' ? 84 : format === '1v1' ? 148 : 104}
                        height={format === '5v5' ? 50 : format === '1v1' ? 92 : 62}
                      />

                      <div
                        style={{
                          fontSize: 11.5,
                          fontWeight: 700,
                          color: '#f4f8f7',
                          maxWidth: '100%',
                          whiteSpace: 'nowrap',
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                        }}
                      >
                        {fish.nickname}
                      </div>

                      <div style={{ display: 'flex', alignItems: 'center', gap: 4, flexWrap: 'wrap', justifyContent: 'center' }}>
                        <span style={{ fontSize: 10, color: '#9ee7d8', fontWeight: 700 }}>
                          Lv.{fish.level}
                          {(fish.awakeningStars ?? 0) > 0 ? ` ★${fish.awakeningStars}` : ''}
                        </span>
                        <span
                          style={{
                            fontSize: 10,
                            fontWeight: 800,
                            padding: '1px 5px',
                            borderRadius: 99,
                            background: 'rgba(245, 203, 108, 0.2)',
                            color: '#ffe08c',
                          }}
                          data-testid={`slot-cp-${slotMeta.index}`}
                        >
                          ⚡{cp.toLocaleString('vi-VN')}
                        </span>
                      </div>
                      {relic && (
                        <div style={{ fontSize: 9.5, color: '#e6c57a', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', maxWidth: '100%' }}>
                          🛡 {relic.vnName}{(fish.relicLevel ?? 0) > 0 ? ` +${fish.relicLevel}` : ''}
                        </div>
                      )}
                    </>
                  ) : (
                    <div
                      style={{
                        display: 'flex',
                        flexDirection: 'column',
                        alignItems: 'center',
                        gap: 3,
                        color: isPicking ? '#ffe082' : '#c6eae3',
                      }}
                      data-testid={`formation-plus-slot-${slotMeta.index}`}
                    >
                      <div
                        style={{
                          width: 34,
                          height: 34,
                          borderRadius: 99,
                          background: `${laneColor}28`,
                          border: `1.5px solid ${laneColor}`,
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          color: '#fff4d4',
                        }}
                      >
                        <Plus size={19} />
                      </div>
                      <span style={{ fontSize: 10.5, fontWeight: 800, color: laneColor }}>
                        #{slotMeta.index + 1} {LANE_LABEL[slotMeta.lane]}
                      </span>
                      <span style={{ fontSize: 9.5, color: 'var(--text-on-dark-muted)' }}>
                        Bấm + hoặc kéo vào
                      </span>
                    </div>
                  )}
                </div>
              );
            })}

            {/* INLINE QUICK-PICK POPOVER WHEN USER CLICKS `+` OR ANY SLOT NODE */}
            {pickerSlotIdx !== null && (
              <div
                style={{
                  position: 'absolute',
                  right: 10,
                  top: 10,
                  bottom: 10,
                  width: 256,
                  maxWidth: '92%',
                  borderRadius: 12,
                  background: 'rgba(6, 21, 28, 0.96)',
                  border: '1.5px solid #f5cb6c',
                  boxShadow: '0 10px 30px rgba(0,0,0,0.65)',
                  zIndex: 25,
                  display: 'flex',
                  flexDirection: 'column',
                  overflow: 'hidden',
                }}
                data-testid="formation-quick-picker-popover"
              >
                <div
                  style={{
                    padding: '8px 10px',
                    borderBottom: '1px solid var(--border-jade-subtle)',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                  }}
                >
                  <strong style={{ fontSize: 12, color: '#ffe08a' }}>
                    Chọn cá cho Ô #{pickerSlotIdx + 1} ({LANE_LABEL[formCfg.slots[pickerSlotIdx]?.lane ?? 'FRONT']})
                  </strong>
                  <button
                    type="button"
                    className="btn btn-ghost-dark btn-icon btn-sm"
                    style={{ width: 24, height: 24, minHeight: 24 }}
                    onClick={() => setPickerSlotIdx(null)}
                    aria-label="Đóng bảng chọn nhanh"
                  >
                    <X size={13} />
                  </button>
                </div>

                {/* Role filter mini tabs */}
                <div style={{ display: 'flex', gap: 4, padding: '6px 8px', borderBottom: '1px solid rgba(115,206,192,0.12)' }}>
                  {(
                    [
                      { id: 'ALL', label: 'Tất cả' },
                      { id: 'TANK', label: 'Tank' },
                      { id: 'SUPPORT', label: 'Hỗ trợ' },
                      { id: 'STRIKER', label: 'Sát thương' },
                    ] as const
                  ).map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      className={`btn btn-sm ${pickerFilter === f.id ? 'btn-primary' : 'btn-ghost-dark'}`}
                      style={{ flex: 1, minHeight: 24, padding: '0 4px', fontSize: 10.5 }}
                      onClick={() => setPickerFilter(f.id)}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>

                <div style={{ overflowY: 'auto', flex: 1, padding: 8, display: 'flex', flexDirection: 'column', gap: 6 }}>
                  {pickerFilteredFish.length === 0 ? (
                    <div style={{ fontSize: 11.5, color: 'var(--text-on-dark-muted)', textAlign: 'center', padding: 14 }}>
                      Không có cá vai trò này trong hồ.
                    </div>
                  ) : (
                    pickerFilteredFish.map((f) => {
                      const inIdx = slots.indexOf(f.fishId);
                      const cp = computeFishCombatPower(f);
                      return (
                        <button
                          key={f.fishId}
                          type="button"
                          onClick={() => assignFishToSlot(f.fishId, pickerSlotIdx)}
                          data-testid={`quick-pick-fish-${f.fishId}`}
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            gap: 8,
                            padding: '6px 8px',
                            borderRadius: 9,
                            background: inIdx >= 0 ? 'rgba(43, 155, 138, 0.22)' : 'rgba(13, 36, 46, 0.85)',
                            border: `1px solid ${inIdx >= 0 ? '#73cec0' : 'rgba(115, 206, 192, 0.2)'}`,
                            color: '#eef7f5',
                            textAlign: 'left',
                            cursor: 'pointer',
                          }}
                        >
                          <FishPortrait
                            speciesId={f.speciesId}
                            variantCode={f.genetics.variantCode}
                            alt={f.nickname}
                            width={48}
                            height={30}
                          />
                          <div style={{ minWidth: 0, flex: 1 }}>
                            <div style={{ fontSize: 12, fontWeight: 700, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                              {f.nickname}
                            </div>
                            <div style={{ fontSize: 10.5, color: '#ffe08c', fontWeight: 700 }}>
                              ⚡{cp.toLocaleString('vi-VN')} · Lv.{f.level} · {f.rarity}
                            </div>
                          </div>
                          <span style={{ fontSize: 10.5, fontWeight: 700, color: inIdx >= 0 ? '#9ef2e4' : '#f5cb6c' }}>
                            {inIdx >= 0 ? `Ô #${inIdx + 1}` : '+ Thêm'}
                          </span>
                        </button>
                      );
                    })
                  )}
                </div>
              </div>
            )}
          </div>

          {/* BOTTOM SYNERGY & TOTAL COMBAT POWER STRIP INSIDE BOARD */}
          <div
            style={{
              padding: '8px 12px',
              background: 'rgba(5, 19, 25, 0.76)',
              borderTop: '1px solid rgba(115, 206, 192, 0.2)',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              gap: 8,
              flexWrap: 'wrap',
            }}
            data-testid="formation-synergy-strip"
          >
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
              <span
                style={{
                  fontSize: 11,
                  fontWeight: 700,
                  padding: '2px 8px',
                  borderRadius: 99,
                  background: `${formCfg.accentHex}24`,
                  border: `1px solid ${formCfg.accentHex}`,
                  color: '#fff4d4',
                }}
              >
                ❖ {formCfg.vnName}: {formCfg.buffSummary}
              </span>
              {liveSynergies.map((syn) => (
                <span
                  key={syn.code}
                  title={syn.description}
                  style={{
                    fontSize: 11,
                    fontWeight: 700,
                    padding: '2px 8px',
                    borderRadius: 99,
                    background: 'rgba(8, 28, 36, 0.9)',
                    border: `1px solid ${syn.badgeColor}`,
                    color: '#eef9f7',
                  }}
                >
                  ✦ {syn.vnName}
                </span>
              ))}
            </div>
            <div
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 5,
                fontSize: 13.5,
                fontWeight: 800,
                color: '#ffe08c',
              }}
              data-testid="formation-total-cp"
            >
              <Zap size={15} color="#f5cb6c" />
              <span>Tổng Chiến Lực: {totalTeamCP.toLocaleString('vi-VN')}</span>
            </div>
          </div>
        </div>
      </div>

      {/* BOTTOM HORIZONTAL TANK FISH ROSTER DOCK (DRAGGABLE + CLICKABLE) */}
      <div>
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: 8,
            marginBottom: 8,
          }}
        >
          <strong style={{ fontSize: 13, display: 'inline-flex', alignItems: 'center', gap: 6, color: '#eef7f5' }}>
            <GripVertical size={14} color="#73cec0" />
            Cá đang bơi trong Hồ ({tankFish.length} con) — Kéo thả vào trận đồ hoặc bấm dấu +
          </strong>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            {totalOwnedFishCount > tankFish.length && (
              <span style={{ fontSize: 11.5, color: 'var(--text-on-dark-muted)' }}>
                ({totalOwnedFishCount - tankFish.length} cá trong Kho chưa thả vào hồ)
              </span>
            )}
            {onOpenCollection && (
              <button
                type="button"
                className="btn btn-ghost-dark btn-sm"
                style={{ minHeight: 28, fontSize: 11.5 }}
                onClick={onOpenCollection}
                data-testid="formation-open-collection-btn"
              >
                <LayoutGrid size={13} />
                <span>Đổi cá trong Hồ (Kho cá)</span>
              </button>
            )}
          </div>
        </div>

        {tankFish.length === 0 ? (
          <div
            style={{
              padding: 20,
              borderRadius: 'var(--r-md)',
              background: 'rgba(7, 23, 30, 0.72)',
              border: '1px dashed rgba(224, 118, 95, 0.5)',
              textAlign: 'center',
              color: '#f3b2a5',
              fontSize: 13,
            }}
          >
            Chưa có cá nào đang bơi trong Hồ. Hãy mở Kho Cá để thả cá vào hồ trước!
          </div>
        ) : (
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fill, minmax(175px, 1fr))',
              gap: 8,
            }}
            data-testid="formation-tank-roster"
          >
            {sortedTankFish.map((fish) => {
              const pickedIdx = slots.indexOf(fish.fishId);
              const picked = pickedIdx >= 0;
              const cp = computeFishCombatPower(fish);
              const laneAccent = picked
                ? LANE_ACCENT[formCfg.slots[pickedIdx]?.lane ?? 'FRONT']
                : undefined;

              return (
                <button
                  key={fish.fishId}
                  type="button"
                  draggable
                  onDragStart={(e) => {
                    e.dataTransfer.effectAllowed = 'move';
                    e.dataTransfer.setData('application/x-thuytoc-fish', fish.fishId);
                    setDragPayload({ kind: 'roster', fishId: fish.fishId });
                  }}
                  onDragEnd={() => {
                    setDragPayload(null);
                    setDragOverIdx(null);
                  }}
                  onClick={() => handleRosterClick(fish)}
                  className={`reveal-card ${picked ? 'reveal-card-rare' : ''}`}
                  style={{
                    textAlign: 'left',
                    cursor: 'grab',
                    padding: '8px 10px',
                    gap: 4,
                    borderColor: laneAccent,
                  }}
                  data-testid={`squad-pick-${fish.fishId}`}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 4 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                      <RarityBadge rarity={fish.rarity} />
                      <span style={{ fontSize: 10.5, color: '#9ee7d8', fontWeight: 700 }}>
                        Lv.{fish.level}
                        {(fish.awakeningStars ?? 0) > 0 ? ` ★${fish.awakeningStars}` : ''}
                      </span>
                    </div>
                    <span
                      style={{
                        fontSize: 10.5,
                        fontWeight: 800,
                        color: '#ffe08c',
                      }}
                    >
                      ⚡{cp.toLocaleString('vi-VN')}
                    </span>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'center' }}>
                    <FishPortrait
                      speciesId={fish.speciesId}
                      variantCode={fish.genetics.variantCode}
                      alt={fish.nickname}
                      width={92}
                      height={54}
                    />
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 4 }}>
                    <span
                      style={{
                        fontWeight: 700,
                        fontSize: 12.5,
                        color: 'var(--text-on-dark-primary)',
                        whiteSpace: 'nowrap',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                      }}
                    >
                      {fish.nickname}
                    </span>
                    <span
                      style={{
                        fontSize: 10,
                        fontWeight: 800,
                        color: picked ? laneAccent : 'var(--text-on-dark-muted)',
                        flexShrink: 0,
                      }}
                    >
                      {picked ? `#${pickedIdx + 1}` : '+ Đưa vào'}
                    </span>
                  </div>
                  <div style={{ fontSize: 10.5, color: 'var(--text-on-dark-secondary)' }}>
                    {fish.personality.primaryVnName} • ATK {fish.combatStats.atk} / DEF {fish.combatStats.def}
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* FOOTER ACTIONS */}
      <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, flexWrap: 'wrap' }}>
        <button
          type="button"
          className="btn btn-primary"
          onClick={onConfirmToArena}
          data-testid="formation-confirm-to-arena-btn"
        >
          <span>Xác nhận đội hình → Chọn Ải đấu</span>
        </button>
        {!isDefense && (
          <button
            type="button"
            className="btn btn-coral"
            disabled={assignedFish.length === 0 || starting}
            onClick={onStartBattle}
            data-testid="formation-start-battle-btn"
          >
            <Play size={16} />
            <span>{starting ? 'Đang khởi trận...' : `Xuất quân ngay (${activeArenaMode} · ${format})`}</span>
          </button>
        )}
      </div>
    </div>
  );
}
