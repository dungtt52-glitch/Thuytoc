import { useEffect, useState } from 'react';
import {
  BookOpen,
  Check,
  Dna,
  Edit3,
  GitBranch,
  Hammer,
  History,
  Shield,
  Sparkles,
  Star,
  Swords,
  X,
  Zap,
} from 'lucide-react';
import type { PedigreeNodeDto, RelicItemConfig, WalletDto } from '@thuytoc/shared-types';
import {
  awakeningCost,
  computeFishCombatPower,
  getRelicEffectiveBonuses,
  getSpeciesById,
  MAX_AWAKENING_STARS,
  MAX_RELIC_LEVEL,
  PERSONALITY_MAP,
  relicUpgradeCost,
  xpRequiredForNextLevel,
} from '@thuytoc/game-data';
import { api, ApiClientError } from '../services/api';
import { soundEngine } from '../services/audio';
import { aquariumBus } from '../game/EventBus';
import type { FullFishDetailDto, ToastTone } from '../types/ui';
import {
  computeEffectiveFishStats,
  getDetailedFishSkills,
  getPersonalityGuideEntry,
} from '../utils/fishSkillDetails';
import { FishPortrait } from './FishPortrait';
import { RarityBadge } from './RarityBadge';
import { StatusBadge } from './StatusBadge';

interface FullFishDetailModalProps {
  fishId: string | null;
  onClose: () => void;
  onRenamed: (fishId: string, newNickname: string) => void;
  onWalletUpdated?: (wallet: WalletDto) => void;
  onFishUpdated?: (fish: FullFishDetailDto) => void;
  onOpenPersonalityCodex?: () => void;
  onToast?: (tone: ToastTone, title: string, message?: string) => void;
}

export function FullFishDetailModal({
  fishId,
  onClose,
  onRenamed,
  onWalletUpdated,
  onFishUpdated,
  onOpenPersonalityCodex,
  onToast,
}: FullFishDetailModalProps) {
  const [detail, setDetail] = useState<FullFishDetailDto | null>(null);
  const [pedigree, setPedigree] = useState<PedigreeNodeDto | null>(null);
  const [relicCatalog, setRelicCatalog] = useState<RelicItemConfig[]>([]);
  const [ownedRelics, setOwnedRelics] = useState<Record<string, number>>({});
  const [relicLevels, setRelicLevels] = useState<Record<string, number>>({});
  const [speciesShardCount, setSpeciesShardCount] = useState<number>(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [editingName, setEditingName] = useState(false);
  const [draftName, setDraftName] = useState('');
  const [savingName, setSavingName] = useState(false);
  const [renameErr, setRenameErr] = useState<string | null>(null);
  const [busyTrain, setBusyTrain] = useState(false);
  const [busyAwaken, setBusyAwaken] = useState(false);
  const [busyFavorite, setBusyFavorite] = useState(false);
  const [busyRelic, setBusyRelic] = useState<string | null>(null);
  const [busyUpgradeRelic, setBusyUpgradeRelic] = useState<string | null>(null);

  useEffect(() => {
    if (!fishId) {
      setDetail(null);
      return;
    }
    let cancelled = false;
    setLoading(true);
    setError(null);
    setEditingName(false);
    setRenameErr(null);

    Promise.all([
      api.getFishDetail(fishId),
      api.getFishPedigree(fishId).catch(() => null),
      api.listRelics().catch(() => null),
      api.getGachaBanners().catch(() => null),
    ])
      .then(([data, ped, relicData, gachaData]) => {
        if (cancelled) return;
        setDetail(data);
        setPedigree(ped);
        if (relicData) {
          setRelicCatalog(relicData.catalog);
          setOwnedRelics(relicData.ownedCounts);
          setRelicLevels(relicData.relicLevels ?? {});
        }
        if (gachaData?.shards) {
          const total = gachaData.shards
            .filter((s) => s.speciesId === data.speciesId)
            .reduce((sum, s) => sum + s.amount, 0);
          setSpeciesShardCount(total);
        }
        setDraftName(data.nickname);
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        setError(err instanceof ApiClientError ? err.message : 'Không thể tải hồ sơ cá.');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [fishId]);

  useEffect(() => {
    if (!fishId) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [fishId, onClose]);

  if (!fishId) return null;

  const handleSaveNickname = async () => {
    if (!detail) return;
    const trimmed = draftName.trim();
    if (trimmed.length < 1 || trimmed.length > 20) {
      setRenameErr('Biệt danh phải từ 1 đến 20 ký tự.');
      return;
    }
    setSavingName(true);
    setRenameErr(null);
    try {
      const updated = await api.renameFish(detail.fishId, trimmed);
      setDetail({ ...detail, nickname: updated.nickname });
      setEditingName(false);
      onRenamed(updated.fishId, updated.nickname);
    } catch (err: unknown) {
      setRenameErr(err instanceof ApiClientError ? err.message : 'Không thể đổi biệt danh.');
    } finally {
      setSavingName(false);
    }
  };

  const handleTrainFish = async () => {
    if (!detail || busyTrain) return;
    setBusyTrain(true);
    try {
      const res = await api.trainFish(detail.fishId);
      setDetail(res.fish);
      onWalletUpdated?.(res.wallet);
      onFishUpdated?.(res.fish);
      if (res.leveledUp) {
        soundEngine.playGachaChime(true);
        aquariumBus.emit('TRIGGER_FISH_LEVEL_UP', {
          fishId: res.fish.fishId,
          newLevel: res.newLevel,
        });
        onToast?.(
          'ok',
          `⬆ ${res.fish.nickname} thăng Cấp ${res.newLevel}!`,
          `+${res.xpGained} XP • Toàn bộ chỉ số HP/ATK/DEF/SPD đã tăng trưởng.`,
        );
      } else {
        soundEngine.playBubbleShimmer();
        onToast?.('ok', `Huấn luyện +${res.xpGained} XP`, `${res.fish.nickname} đang tiến bộ rất nhanh!`);
      }
    } catch (err: unknown) {
      onToast?.(
        'error',
        'Không thể huấn luyện cá',
        err instanceof ApiClientError ? err.message : 'Kiểm tra lại số dư Vàng.',
      );
    } finally {
      setBusyTrain(false);
    }
  };

  const handleEquipRelic = async (code: string | null) => {
    if (!detail || busyRelic !== null) return;
    setBusyRelic(code ?? 'unequip');
    try {
      const res = await api.buyAndEquipRelic(detail.fishId, code);
      setDetail(res.fish);
      onWalletUpdated?.(res.wallet);
      onFishUpdated?.(res.fish);
      if (code) {
        setOwnedRelics((prev) => ({ ...prev, [code]: Math.max(1, prev[code] ?? 0) }));
      }
      soundEngine.playBubbleShimmer();
      const relicName = code ? relicCatalog.find((r) => r.code === code)?.vnName ?? code : null;
      onToast?.(
        'ok',
        relicName ? `Đã trang bị Thủy Bảo: ${relicName}` : 'Đã tháo Thủy Bảo khỏi cá',
        relicName ? 'Chỉ số cộng thêm sẽ tự động kích hoạt trong Đấu Trường & Triển Lãm!' : undefined,
      );
    } catch (err: unknown) {
      onToast?.(
        'error',
        'Không thể trang bị Thủy Bảo',
        err instanceof ApiClientError ? err.message : 'Vui lòng thử lại.',
      );
    } finally {
      setBusyRelic(null);
    }
  };

  const handleUpgradeRelic = async (code: string) => {
    if (!detail || busyUpgradeRelic !== null) return;
    setBusyUpgradeRelic(code);
    try {
      const res = await api.upgradeRelic(code);
      setRelicLevels((prev) => ({ ...prev, [code]: res.newLevel }));
      onWalletUpdated?.(res.wallet);
      if (detail.equippedRelicCode === code) {
        const refreshed = { ...detail, relicLevel: res.newLevel };
        setDetail(refreshed);
        onFishUpdated?.(refreshed);
      }
      soundEngine.playGachaChime(res.newLevel === 3 || res.newLevel === 6 || res.newLevel === 10);
      const affixUnlocked =
        res.newLevel === 3
          ? 'Mở khóa dòng phụ +3: Hút máu 8% sát thương!'
          : res.newLevel === 6
            ? 'Mở khóa dòng phụ +6: Khiên khởi trận 12% Max HP!'
            : res.newLevel === 10
              ? 'Đạt đỉnh +10: +14% ST Kỹ năng & +6% CRIT!'
              : 'Chỉ số Thủy Bảo tăng +15% trên mọi cá đang mang.';
      onToast?.('ok', `🔨 Cường hóa ${res.vnName} thành công lên +${res.newLevel}!`, affixUnlocked);
    } catch (err: unknown) {
      onToast?.(
        'error',
        'Không thể cường hóa Thủy Bảo',
        err instanceof ApiClientError ? err.message : 'Kiểm tra lại Vàng & Điểm Sinh Thái.',
      );
    } finally {
      setBusyUpgradeRelic(null);
    }
  };

  const handleAwakenFish = async () => {
    if (!detail || busyAwaken) return;
    setBusyAwaken(true);
    try {
      const res = await api.awakenFish(detail.fishId);
      setDetail(res.fish);
      setSpeciesShardCount(res.shardsRemaining);
      onWalletUpdated?.(res.wallet);
      onFishUpdated?.(res.fish);
      soundEngine.playGachaChime(true);
      aquariumBus.emit('TRIGGER_FISH_LEVEL_UP', {
        fishId: res.fish.fishId,
        newLevel: res.fish.level,
      });
      onToast?.(
        'ok',
        `★ ${res.fish.nickname} Thức Tỉnh thành công lên ★${res.newStars}!`,
        'Toàn bộ chỉ số tăng vĩnh viễn +8% & Sát thương Kỹ năng chủ động +12%!',
      );
    } catch (err: unknown) {
      onToast?.(
        'error',
        'Chưa thể Thức Tỉnh cá',
        err instanceof ApiClientError ? err.message : 'Kiểm tra Vàng và Mảnh cá cùng loài.',
      );
    } finally {
      setBusyAwaken(false);
    }
  };

  const handleToggleFavorite = async () => {
    if (!detail || busyFavorite) return;
    setBusyFavorite(true);
    try {
      const res = await api.toggleFavoriteFish(detail.fishId);
      const updated = { ...detail, isFavorite: res.isFavorite };
      setDetail(updated);
      onFishUpdated?.(updated);
      soundEngine.playBubbleShimmer();
      onToast?.(
        'info',
        res.isFavorite ? `⭐ Đã khóa Yêu thích ${detail.nickname}` : `Đã gỡ khóa Yêu thích ${detail.nickname}`,
        res.isFavorite
          ? 'Cá được bảo vệ tuyệt đối khỏi Phóng sinh & Đăng bán Chợ cá.'
          : 'Có thể phóng sinh hoặc giao dịch bình thường.',
      );
    } catch (err: unknown) {
      onToast?.(
        'error',
        'Không thể đổi trạng thái Yêu thích',
        err instanceof ApiClientError ? err.message : undefined,
      );
    } finally {
      setBusyFavorite(false);
    }
  };

  const species = detail ? getSpeciesById(detail.speciesId) : null;
  const primaryCfg = detail ? PERSONALITY_MAP[detail.personality.primaryPersonalityId] : null;
  const effStats = detail ? computeEffectiveFishStats(detail) : null;
  const fishCombatPower = detail ? computeFishCombatPower(detail) : 0;
  const skills = detail ? getDetailedFishSkills(detail) : null;
  const pGuide = detail ? getPersonalityGuideEntry(detail.personality.primaryPersonalityId) : null;
  const nextLevelXp = detail ? xpRequiredForNextLevel(detail.level) : 100;
  const xpPct = detail ? Math.min(100, Math.round((detail.xp / Math.max(1, nextLevelXp)) * 100)) : 0;

  const toSvgX = (social: number) => 90 + (social / 100) * 72;
  const toSvgY = (vitality: number) => 90 - (vitality / 100) * 72;

  const geneRows = detail
    ? [
        { label: 'Màu sắc (Color)', locus: detail.genetics.colorGene },
        { label: 'Hoa văn (Pattern)', locus: detail.genetics.patternGene },
        { label: 'Hình thái vây (Fin)', locus: detail.genetics.finGene },
        { label: 'Kích cỡ (Size)', locus: detail.genetics.sizeGene },
        { label: 'Sinh lực (Vital)', locus: detail.genetics.vitalGene },
        { label: 'Chiến đấu (Combat)', locus: detail.genetics.combatGene },
        { label: 'Kỹ năng (Skill)', locus: detail.genetics.skillGene },
        { label: 'Tính cách (Personality)', locus: detail.genetics.personalityGene },
      ]
    : [];

  return (
    <div
      className="modal-backdrop"
      style={{ zIndex: 80 }}
      role="dialog"
      aria-modal="true"
      aria-label="Hồ sơ cá thể đầy đủ"
      data-testid="full-fish-detail-modal"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="ceramic-modal" style={{ maxWidth: 1080 }}>
        <div className="ceramic-header">
          <div style={{ display: 'flex', flexDirection: 'column', gap: 4, flex: 1 }}>
            {detail && !editingName && (
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                <h2
                  style={{
                    margin: 0,
                    fontFamily: 'var(--font-display)',
                    fontSize: 24,
                    color: 'var(--text-on-light-primary)',
                  }}
                >
                  {detail.nickname}
                </h2>
                <RarityBadge rarity={detail.rarity} />
                <span
                  style={{
                    fontSize: 12,
                    fontWeight: 700,
                    padding: '2px 9px',
                    borderRadius: 99,
                    background: '#dff3ee',
                    border: '1px solid #2b9b8a',
                    color: '#125a4e',
                  }}
                >
                  Lv.{detail.level}
                </span>
                <span
                  style={{
                    fontSize: 12,
                    fontWeight: 800,
                    padding: '2px 10px',
                    borderRadius: 99,
                    background: 'linear-gradient(135deg, #fff5d6, #f5d078)',
                    border: '1px solid #c78b18',
                    color: '#6b4200',
                  }}
                  title="Chiến Lực tổng hợp (gồm Chỉ số gốc, Cấp độ, Gắn kết, Thể trạng, Thức Tỉnh ★ & Thủy Bảo +10)"
                  data-testid="detail-fish-cp-badge"
                >
                  ⚡ Chiến Lực: {fishCombatPower.toLocaleString('vi-VN')}
                </span>
                {(detail.awakeningStars ?? 0) > 0 && (
                  <span
                    style={{
                      fontSize: 12,
                      fontWeight: 800,
                      padding: '2px 9px',
                      borderRadius: 99,
                      background: 'linear-gradient(135deg, #fff1c2, #f1c354)',
                      border: '1px solid #c98e16',
                      color: '#6b4200',
                    }}
                    data-testid="detail-awakening-badge"
                  >
                    {'★'.repeat(detail.awakeningStars ?? 0)} Thức Tỉnh ★{detail.awakeningStars}
                  </span>
                )}
                {detail.isHuyenQuang && (
                  <span
                    title="Biến thể quý ✦ Huyền Quang: +12% tổng điểm Triển Lãm · 18% di truyền Huyền Quang cho đời con · +15 Điểm Sinh Thái khi phóng sinh (không cộng chỉ số PvP)."
                    style={{
                      fontSize: 11.5,
                      fontWeight: 700,
                      padding: '2px 9px',
                      borderRadius: 99,
                      background: 'linear-gradient(135deg, #fff4d1, #f3d47d)',
                      border: '1px solid #c99220',
                      color: '#6b4704',
                      cursor: 'help',
                    }}
                    data-testid="detail-huyen-quang-badge"
                  >
                    ✦ Huyền Quang (+12% Triển Lãm · 18% Di truyền)
                  </span>
                )}
                <button
                  type="button"
                  className="btn btn-ghost-light btn-sm"
                  disabled={busyFavorite}
                  style={{
                    borderColor: detail.isFavorite ? '#d49a1a' : undefined,
                    background: detail.isFavorite ? '#fff3d4' : undefined,
                    color: detail.isFavorite ? '#8a5800' : undefined,
                  }}
                  onClick={() => void handleToggleFavorite()}
                  title="Khóa Yêu Thích giúp bảo vệ cá khỏi Phóng sinh đơn/hàng loạt & Đăng bán Chợ cá"
                  data-testid="toggle-favorite-btn"
                >
                  <Star size={14} fill={detail.isFavorite ? '#e0a21a' : 'none'} color={detail.isFavorite ? '#c9880c' : 'currentColor'} />
                  <span>{detail.isFavorite ? 'Đã Yêu thích' : 'Khóa Yêu thích'}</span>
                </button>
                <button
                  type="button"
                  className="btn btn-ghost-light btn-sm"
                  onClick={() => {
                    setDraftName(detail.nickname);
                    setEditingName(true);
                  }}
                  data-testid="edit-nickname-btn"
                >
                  <Edit3 size={14} />
                  <span>Đổi tên</span>
                </button>
              </div>
            )}

            {detail && editingName && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6, maxWidth: 420 }}>
                <div style={{ display: 'flex', gap: 8 }}>
                  <input
                    type="text"
                    className="input-light"
                    value={draftName}
                    maxLength={20}
                    onChange={(e) => setDraftName(e.target.value)}
                    aria-label="Nhập biệt danh mới cho cá"
                    data-testid="nickname-input"
                  />
                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    disabled={savingName}
                    onClick={handleSaveNickname}
                    data-testid="save-nickname-btn"
                  >
                    <Check size={15} />
                    <span>{savingName ? 'Lưu...' : 'Lưu'}</span>
                  </button>
                  <button
                    type="button"
                    className="btn btn-ghost-light btn-sm"
                    disabled={savingName}
                    onClick={() => setEditingName(false)}
                  >
                    Hủy
                  </button>
                </div>
                {renameErr && <span style={{ fontSize: 12, color: '#a82b32' }}>{renameErr}</span>}
              </div>
            )}

            {detail && species && (
              <div style={{ fontSize: 13, color: 'var(--text-on-light-secondary)' }}>
                <strong>{species.vnName}</strong> ({species.scientificName}) •{' '}
                {detail.gender === 'MALE' ? '♂ Đực' : '♀ Cái'} • Thế hệ F{detail.generation} • Tuổi{' '}
                {detail.ageHours.toFixed(1)}h • Mã{' '}
                <code style={{ fontFamily: 'var(--font-mono)', fontSize: 11.5 }}>{detail.fishId.slice(0, 8)}</code>
              </div>
            )}
          </div>

          <button
            type="button"
            className="btn btn-ghost-light btn-icon btn-sm"
            onClick={onClose}
            aria-label="Đóng hồ sơ cá"
          >
            <X size={18} />
          </button>
        </div>

        {loading && (
          <div style={{ padding: 32, display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div className="skeleton-box" style={{ height: 28, width: '45%', background: '#e5dccb' }} />
            <div className="skeleton-box" style={{ height: 180, width: '100%', background: '#e5dccb' }} />
          </div>
        )}

        {error && !loading && (
          <div style={{ padding: 28 }}>
            <StatusBadge tone="danger" surface="light" label={error} />
          </div>
        )}

        {detail && species && primaryCfg && effStats && skills && pGuide && !loading && (
          <div className="ceramic-body">
            {/* LEFT COLUMN (PRIORITY 1): BIG FISH SHOWCASE -> COMBAT STATS & TRAINING -> PERSONALITY IMPACT */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              {/* 1. BIG HERO FISH VIEWER */}
              <section
                className="ceramic-card"
                style={{ padding: 14 }}
                data-testid="fish-detail-big-showcase"
              >
                <div
                  style={{
                    borderRadius: 14,
                    padding: '16px 12px 10px',
                    background:
                      'radial-gradient(ellipse at 50% 25%, #1d6474 0%, #0d3644 58%, #071d26 100%)',
                    border: '1px solid rgba(43, 155, 138, 0.45)',
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    gap: 8,
                  }}
                >
                  <FishPortrait
                    speciesId={detail.speciesId}
                    variantCode={detail.genetics.variantCode}
                    alt={detail.nickname}
                    width={310}
                    height={196}
                  />
                  <div
                    style={{
                      display: 'flex',
                      gap: 8,
                      flexWrap: 'wrap',
                      justifyContent: 'center',
                      fontSize: 11.5,
                      color: '#bfece4',
                    }}
                  >
                    <span>Vai trò: <strong>{species.combatRole}</strong></span>
                    <span>•</span>
                    <span>Gắn kết: <strong>{detail.bond}/1000</strong></span>
                    <span>•</span>
                    <span>Sắc tố: <strong>{detail.colorVibrancy}/100</strong></span>
                  </div>
                </div>

                {/* Compact Live Care Strip right below the big fish */}
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 8, marginTop: 10 }}>
                  {[
                    { label: 'Sức khỏe', val: detail.health },
                    { label: 'Độ no', val: detail.hunger },
                    { label: 'Tâm trạng', val: detail.mood },
                    { label: 'Thể trạng', val: detail.condition },
                  ].map((c) => (
                    <div
                      key={c.label}
                      style={{
                        padding: '6px 8px',
                        borderRadius: 8,
                        background: '#f5f0e6',
                        border: '1px solid #e1d7c4',
                        textAlign: 'center',
                      }}
                    >
                      <div style={{ fontSize: 10.5, color: 'var(--text-on-light-muted)' }}>{c.label}</div>
                      <strong className="tabular" style={{ fontSize: 13.5, color: '#1b5f55' }}>{c.val}%</strong>
                    </div>
                  ))}
                </div>
              </section>

              {/* 2. COMBAT STATS & LEVEL-UP TRAINING */}
              <section className="ceramic-card" data-testid="fish-training-stats-card">
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    gap: 8,
                    marginBottom: 8,
                    flexWrap: 'wrap',
                  }}
                >
                  <h3 className="ceramic-section-title" style={{ margin: 0, display: 'flex', alignItems: 'center', gap: 6 }}>
                    <Swords size={15} color="#2b9b8a" />
                    <span>Chỉ số chiến đấu (Lv.{detail.level})</span>
                  </h3>
                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    disabled={busyTrain || detail.level >= 50}
                    onClick={() => void handleTrainFish()}
                    data-testid="train-fish-btn"
                  >
                    <Zap size={14} />
                    <span>
                      {busyTrain
                        ? 'Đang luyện...'
                        : detail.level >= 50
                          ? 'Đạt đỉnh Lv.50'
                          : 'Huấn luyện (+75 XP · 80g)'}
                    </span>
                  </button>
                </div>

                <div className="stat-row" style={{ marginBottom: 10 }}>
                  <div className="stat-header" style={{ color: 'var(--text-on-light-secondary)', fontSize: 12 }}>
                    <span>Kinh nghiệm (Cấp {detail.level} → {Math.min(50, detail.level + 1)})</span>
                    <strong className="tabular" data-testid="fish-level-xp-text">
                      Lv.{detail.level} • {detail.xp}/{nextLevelXp} XP
                    </strong>
                  </div>
                  <div className="stat-track stat-track-light">
                    <div className="stat-fill" style={{ width: `${xpPct}%`, background: '#2b9b8a' }} />
                  </div>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8 }}>
                  {[
                    { k: 'HP', base: detail.combatStats.hp, eff: effStats.hp, bonus: effStats.relicBonusMap.hpPct ? `+${effStats.relicBonusMap.hpPct}%` : null },
                    { k: 'ATK', base: detail.combatStats.atk, eff: effStats.atk, bonus: effStats.relicBonusMap.atkPct ? `+${effStats.relicBonusMap.atkPct}%` : null },
                    { k: 'DEF', base: detail.combatStats.def, eff: effStats.def, bonus: effStats.relicBonusMap.defPct ? `+${effStats.relicBonusMap.defPct}%` : null },
                    { k: 'SPD', base: detail.combatStats.spd, eff: effStats.spd, bonus: effStats.relicBonusMap.spdPct ? `+${effStats.relicBonusMap.spdPct}%` : null },
                    { k: 'CRIT', base: `${detail.combatStats.crit}%`, eff: `${effStats.crit}%`, bonus: effStats.relicBonusMap.critAdd ? `+${effStats.relicBonusMap.critAdd}%` : null },
                    { k: 'RES', base: `${detail.combatStats.res}%`, eff: `${effStats.res}%`, bonus: effStats.relicBonusMap.resAdd ? `+${effStats.relicBonusMap.resAdd}%` : null },
                  ].map((st) => (
                    <div
                      key={st.k}
                      style={{
                        padding: '7px 10px',
                        borderRadius: 8,
                        background: st.bonus ? '#e8f6f2' : '#f5f0e6',
                        border: st.bonus ? '1px solid #75c7b8' : '1px solid #e1d7c4',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: 2,
                      }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11 }}>
                        <span style={{ color: 'var(--text-on-light-muted)', fontWeight: 700 }}>{st.k}</span>
                        {st.bonus && <span style={{ color: '#1b6f5c', fontWeight: 700 }}>{st.bonus}</span>}
                      </div>
                      <strong className="tabular" style={{ fontSize: 15, color: 'var(--text-on-light-primary)' }}>
                        {st.eff}
                      </strong>
                    </div>
                  ))}
                </div>
                <div style={{ fontSize: 11.5, color: 'var(--text-on-light-muted)', marginTop: 8 }}>
                  HP thực chiến trong Đấu trường 3v3: <strong>~{effStats.battleMaxHp} HP</strong>
                  {effStats.relicName
                    ? ` (đã cộng Thủy Bảo ${effStats.relicName}${effStats.relicLevel > 0 ? ` +${effStats.relicLevel}` : ''})`
                    : ''}
                  .
                </div>

                {/* PHASE 7: FISH AWAKENING (★0 -> ★5) PANEL */}
                {(() => {
                  const stars = detail.awakeningStars ?? 0;
                  const nextCost = awakeningCost(stars);
                  const isMax = stars >= MAX_AWAKENING_STARS;
                  return (
                    <div
                      style={{
                        marginTop: 12,
                        padding: 10,
                        borderRadius: 10,
                        background: 'linear-gradient(135deg, #fbf4e2, #f5ead2)',
                        border: '1px solid #dec281',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: 6,
                      }}
                      data-testid="fish-awakening-panel"
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                        <div style={{ fontSize: 12.5, fontWeight: 800, color: '#754b04' }}>
                          ★ Thức Tỉnh Huyết Mạch ({stars}/{MAX_AWAKENING_STARS} sao)
                        </div>
                        <span style={{ fontSize: 11.5, color: '#6b532d', fontWeight: 600 }}>
                          Mảnh {species.vnName}: <strong>{speciesShardCount}</strong>
                        </span>
                      </div>
                      <div style={{ fontSize: 11.5, color: '#5b4b32', lineHeight: 1.4 }}>
                        Mỗi bậc sao tăng vĩnh viễn <strong>+8% HP/ATK/DEF</strong>, <strong>+4% SPD</strong> và{' '}
                        <strong>+12% Sát thương Kỹ năng</strong> (hiện tại: +{stars * 12}% ST Kỹ năng).
                      </div>
                      <button
                        type="button"
                        className="btn btn-coral btn-sm"
                        disabled={isMax || busyAwaken || speciesShardCount < nextCost.shards}
                        onClick={() => void handleAwakenFish()}
                        data-testid="awaken-fish-btn"
                      >
                        <Sparkles size={14} />
                        <span>
                          {isMax
                            ? '✓ Đã đạt Thức Tỉnh Đỉnh Cao (★5)'
                            : busyAwaken
                              ? 'Đang Thức Tỉnh...'
                              : `Thức Tỉnh lên ★${stars + 1} (${nextCost.shards} Mảnh + ${nextCost.gold}g)`}
                        </span>
                      </button>
                    </div>
                  );
                })()}
              </section>

              {/* 3. PERSONALITY & CLEAR GAMEPLAY IMPACT */}
              <section className="ceramic-card" data-testid="fish-detail-personality-card">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, marginBottom: 8, flexWrap: 'wrap' }}>
                  <h3 className="ceramic-section-title" style={{ margin: 0 }}>
                    Tính cách & Khí chất ({detail.personality.primaryVnName})
                  </h3>
                  {onOpenPersonalityCodex && (
                    <button
                      type="button"
                      className="btn btn-ghost-light btn-sm"
                      onClick={onOpenPersonalityCodex}
                      data-testid="detail-open-personality-codex-btn"
                    >
                      <BookOpen size={13} />
                      <span>Bách Khoa Tính Cách</span>
                    </button>
                  )}
                </div>

                <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 10 }}>
                  <StatusBadge tone="ok" surface="light" label={`Chính: ${detail.personality.primaryVnName}`} />
                  <StatusBadge tone="info" surface="light" label={`Phụ: ${detail.personality.secondaryVnName}`} />
                  <StatusBadge tone="warn" surface="light" label={detail.personality.temperamentLabel} />
                </div>

                <div
                  style={{
                    padding: '9px 11px',
                    borderRadius: 10,
                    background: '#f5f0e6',
                    border: '1px solid #e1d7c4',
                    fontSize: 12.5,
                    lineHeight: 1.55,
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 4,
                    marginBottom: 12,
                  }}
                >
                  <div>⚔ <strong>Chiến đấu:</strong> {pGuide.battleImpact}</div>
                  <div>🏆 <strong>Triển lãm:</strong> {pGuide.exhibitionImpact}</div>
                  <div>🍽 <strong>Chăm sóc:</strong> {pGuide.careImpact}</div>
                  <div>🌊 <strong>Trong bể 2.5D:</strong> {pGuide.tankBehavior}</div>
                </div>

                {detail.personality.hiddenTraitId && (
                  <div
                    style={{
                      padding: '8px 10px',
                      borderRadius: 9,
                      background: '#fbf5e4',
                      border: '1px solid #e3cb8e',
                      marginBottom: 12,
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12.5, fontWeight: 700, color: '#8a5b0c' }}>
                      <Sparkles size={14} />
                      <span>
                        {detail.personality.hiddenTraitUnlocked
                          ? `Tính cách ẩn đã khai mở: ${detail.personality.hiddenTraitVnName}`
                          : `Tính cách ẩn tiềm tàng (${detail.personality.hiddenTraitProgress}%)`}
                      </span>
                    </div>
                    {!detail.personality.hiddenTraitUnlocked && (
                      <div className="stat-track stat-track-light" style={{ marginTop: 6 }}>
                        <div
                          className="stat-fill"
                          style={{ width: `${detail.personality.hiddenTraitProgress}%`, background: '#d5a13e' }}
                        />
                      </div>
                    )}
                  </div>
                )}

                <div style={{ display: 'flex', gap: 12, alignItems: 'center', flexWrap: 'wrap' }}>
                  <svg
                    width="156"
                    height="156"
                    viewBox="0 0 180 180"
                    aria-label="Biểu đồ 2 trục khí chất cá thể"
                    style={{ background: '#f5f0e6', borderRadius: 12, border: '1px solid #dcd1be', flexShrink: 0 }}
                  >
                    <line x1="90" y1="14" x2="90" y2="166" stroke="#c7baa3" strokeDasharray="3 3" />
                    <line x1="14" y1="90" x2="166" y2="90" stroke="#c7baa3" strokeDasharray="3 3" />
                    <text x="90" y="12" textAnchor="middle" fontSize="9" fill="#546a72">Năng động</text>
                    <text x="90" y="176" textAnchor="middle" fontSize="9" fill="#546a72">Trầm lắng</text>
                    <text x="14" y="86" textAnchor="start" fontSize="9" fill="#546a72">Phòng thủ</text>
                    <text x="166" y="86" textAnchor="end" fontSize="9" fill="#546a72">Hòa hợp</text>
                    <circle
                      cx={toSvgX(primaryCfg.baseSocial)}
                      cy={toSvgY(primaryCfg.baseVitality)}
                      r={(primaryCfg.maxDrift / 100) * 72}
                      fill="rgba(43, 155, 138, 0.14)"
                      stroke="#2b9b8a"
                      strokeDasharray="4 3"
                    />
                    <circle cx={toSvgX(primaryCfg.baseSocial)} cy={toSvgY(primaryCfg.baseVitality)} r="4" fill="#8a7a63" />
                    <circle
                      cx={toSvgX(detail.personality.socialAxis)}
                      cy={toSvgY(detail.personality.vitalityAxis)}
                      r="6"
                      fill="#d4664e"
                      stroke="#fff"
                      strokeWidth="2"
                    />
                  </svg>
                  <div style={{ flex: 1, minWidth: 140, fontSize: 12, color: 'var(--text-on-light-secondary)', lineHeight: 1.5 }}>
                    <strong>La bàn Khí chất (±{primaryCfg.maxDrift}):</strong>
                    <div>Sinh khí: <strong>{detail.personality.vitalityAxis}</strong> • Xã hội: <strong>{detail.personality.socialAxis}</strong></div>
                    <div style={{ marginTop: 4, color: 'var(--text-on-light-muted)' }}>
                      Khí chất biến đổi dần theo cách cho ăn, chất lượng nước và quan hệ bạn bể.
                    </div>
                  </div>
                </div>
              </section>
            </div>

            {/* RIGHT COLUMN (PRIORITY 2): EXACT SKILLS -> RELICS GEAR -> DEEP GENETICS & PEDIGREE */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              {/* 1. EXACT SKILL FORMULAS & NUMBERS */}
              <section className="ceramic-card" data-testid="fish-detail-skills-card">
                <h3 className="ceramic-section-title" style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                  <Zap size={15} color="#b7801f" />
                  <span>Kỹ Năng Chiến Đấu (Chi Tiết Con Số Thực)</span>
                </h3>

                {/* Active Skill Box */}
                <div
                  style={{
                    padding: 11,
                    borderRadius: 10,
                    background: '#f5f0e6',
                    border: '1px solid #dfd2ba',
                    marginBottom: 10,
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                    <strong style={{ fontSize: 14, color: '#13574c' }}>
                      ⚡ Chủ động — {skills.activeName}
                    </strong>
                    <span
                      style={{
                        fontSize: 11.5,
                        fontWeight: 700,
                        padding: '2px 9px',
                        borderRadius: 99,
                        background: '#f7e5b8',
                        color: '#734b04',
                        border: '1px solid #dab45f',
                      }}
                    >
                      {skills.activeEstimatedValue}
                    </span>
                  </div>
                  <div style={{ fontSize: 12.5, color: 'var(--text-on-light-primary)', marginTop: 6, lineHeight: 1.5 }}>
                    <div>• <strong>Mục tiêu:</strong> {skills.activeTargetLabel} (Tiêu hao: <strong>100 Nộ</strong>)</div>
                    <div>• <strong>Tác dụng chính:</strong> {skills.activeEffectFormula}.</div>
                    {skills.activeStatusNote && (
                      <div>• <strong>Hiệu ứng kèm theo:</strong> {skills.activeStatusNote}.</div>
                    )}
                  </div>
                </div>

                {/* Passive Skill Box */}
                <div
                  style={{
                    padding: 11,
                    borderRadius: 10,
                    background: '#eef6f3',
                    border: '1px solid #b8dcd2',
                    marginBottom: 8,
                  }}
                >
                  <strong style={{ fontSize: 13.5, color: '#1b6355' }}>
                    ✦ Bị động — {skills.passiveName}
                  </strong>
                  <div style={{ fontSize: 12.5, color: 'var(--text-on-light-primary)', marginTop: 4, lineHeight: 1.5 }}>
                    {skills.passiveEffectExact}
                  </div>
                </div>

                <div style={{ fontSize: 11.5, color: 'var(--text-on-light-muted)', lineHeight: 1.45 }}>
                  ⚔ {skills.basicAttackNote}
                </div>
              </section>

              {/* 2. THỦY BẢO TRANG BỊ (ĐỒ ĐẠC — RIGHT UP FRONT!) */}
              {relicCatalog.length > 0 && (
                <section className="ceramic-card" data-testid="fish-relics-section">
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                    <h3 className="ceramic-section-title" style={{ margin: 0, display: 'flex', alignItems: 'center', gap: 6 }}>
                      <Shield size={15} color="#b7801f" />
                      <span>Thủy Bảo Trang Bị (Đồ Đạc · Mua Bằng Vàng)</span>
                    </h3>
                    {detail.equippedRelicCode && (
                      <button
                        type="button"
                        className="btn btn-ghost-light btn-sm"
                        disabled={busyRelic !== null}
                        onClick={() => void handleEquipRelic(null)}
                        data-testid="unequip-relic-btn"
                      >
                        Tháo bảo vật
                      </button>
                    )}
                  </div>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(210px, 1fr))', gap: 8 }}>
                    {relicCatalog.map((relic) => {
                      const isEquipped = detail.equippedRelicCode === relic.code;
                      const isOwned = (ownedRelics[relic.code] ?? 0) > 0;
                      const rLevel = relicLevels[relic.code] ?? 0;
                      const effRelic = getRelicEffectiveBonuses(relic.code, rLevel);
                      const upCost = relicUpgradeCost(rLevel);
                      const bonusParts = [
                        effRelic?.hpPct ? `+${effRelic.hpPct}% HP` : null,
                        effRelic?.atkPct ? `+${effRelic.atkPct}% ATK` : null,
                        effRelic?.defPct ? `+${effRelic.defPct}% DEF` : null,
                        effRelic?.spdPct ? `+${effRelic.spdPct}% SPD` : null,
                        effRelic?.critAdd ? `+${effRelic.critAdd}% CRIT` : null,
                        effRelic?.resAdd ? `+${effRelic.resAdd}% RES` : null,
                        effRelic?.exhibitionBonusPct ? `+${effRelic.exhibitionBonusPct}% Thi Đẹp` : null,
                      ]
                        .filter(Boolean)
                        .join(' · ');
                      return (
                        <div
                          key={relic.code}
                          style={{
                            padding: 9,
                            borderRadius: 10,
                            background: isEquipped ? '#e6f5f1' : '#f7f2e8',
                            border: isEquipped ? '1.5px solid #2b9b8a' : '1px solid #dfd4c0',
                            display: 'flex',
                            flexDirection: 'column',
                            justifyContent: 'space-between',
                            gap: 6,
                          }}
                        >
                          <div>
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 4 }}>
                              <strong style={{ fontSize: 12.5, color: 'var(--text-on-light-primary)' }}>
                                {relic.vnName}{' '}
                                {rLevel > 0 && (
                                  <span style={{ color: '#b85c0b', fontWeight: 800 }}>+{rLevel}</span>
                                )}
                              </strong>
                              <span
                                style={{
                                  fontSize: 10,
                                  fontWeight: 700,
                                  padding: '1px 5px',
                                  borderRadius: 6,
                                  background:
                                    relic.rarity === 'SSR' || relic.rarity === 'UR'
                                      ? '#f5e2b5'
                                      : relic.rarity === 'SR'
                                        ? '#dfe6f8'
                                        : '#e6e2d8',
                                  color: '#2c3d42',
                                }}
                              >
                                {relic.rarity}
                              </span>
                            </div>
                            <div style={{ fontSize: 11, color: '#1b6d5e', fontWeight: 600, marginTop: 2 }}>
                              {bonusParts}
                            </div>
                            {effRelic && effRelic.unlockedAffixes.length > 0 && (
                              <div style={{ display: 'flex', flexDirection: 'column', gap: 2, marginTop: 4 }}>
                                {effRelic.unlockedAffixes.map((aff) => (
                                  <span
                                    key={aff}
                                    style={{
                                      fontSize: 10,
                                      fontWeight: 700,
                                      color: '#7c4804',
                                      background: '#f9ebd0',
                                      padding: '2px 5px',
                                      borderRadius: 5,
                                    }}
                                  >
                                    ✦ {aff}
                                  </span>
                                ))}
                              </div>
                            )}
                            <div style={{ fontSize: 10.5, color: 'var(--text-on-light-muted)', marginTop: 3, lineHeight: 1.35 }}>
                              {rLevel < 3
                                ? 'Mốc +3 mở Hút máu 8% • +6 Khiên 12% • +10 +14% ST Kỹ năng'
                                : relic.description}
                            </div>
                          </div>
                          <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
                            <button
                              type="button"
                              className={`btn btn-sm ${isEquipped ? 'btn-ghost-light' : 'btn-primary'}`}
                              disabled={isEquipped || busyRelic !== null}
                              onClick={() => void handleEquipRelic(relic.code)}
                              data-testid={`equip-relic-${relic.code}`}
                            >
                              {isEquipped
                                ? '✓ Đang mang'
                                : busyRelic === relic.code
                                  ? 'Đang gắn...'
                                  : isOwned
                                    ? 'Trang bị ngay'
                                    : `Rèn & Gắn (${relic.priceGold}g)`}
                            </button>
                            {isOwned && (
                              <button
                                type="button"
                                className="btn btn-ghost-light btn-sm"
                                style={{
                                  minHeight: 28,
                                  fontSize: 11,
                                  borderColor: '#d9a441',
                                  color: '#7d4d06',
                                  background: '#fcf3e0',
                                }}
                                disabled={rLevel >= MAX_RELIC_LEVEL || busyUpgradeRelic !== null}
                                onClick={() => void handleUpgradeRelic(relic.code)}
                                data-testid={`upgrade-relic-${relic.code}`}
                              >
                                <Hammer size={12} />
                                <span>
                                  {rLevel >= MAX_RELIC_LEVEL
                                    ? `Đạt đỉnh +${MAX_RELIC_LEVEL}`
                                    : busyUpgradeRelic === relic.code
                                      ? 'Đang rèn...'
                                      : `Cường hóa +${rLevel + 1} (${upCost.gold}g · ${upCost.ecologyPoints} ST)`}
                                </span>
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </section>
              )}

              {/* 3. RESEARCH DETAILS BELOW: 8 GENES, PEDIGREE, BIO STORY & LOGS */}
              <section className="ceramic-card">
                <h3 className="ceramic-section-title" style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                  <Dna size={14} color="#2b9b8a" />
                  <span>Hệ Gen 8 Locus Di Truyền</span>
                </h3>
                <div className="gene-grid">
                  {geneRows.map((g) => (
                    <div key={g.label} className="gene-cell">
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <span style={{ fontWeight: 600, color: 'var(--text-on-light-primary)' }}>{g.label}</span>
                        <span
                          style={{
                            fontFamily: 'var(--font-mono)',
                            fontSize: 11,
                            fontWeight: 700,
                            padding: '1px 6px',
                            borderRadius: 6,
                            background: '#e7dfd0',
                            color: '#1b5f55',
                          }}
                        >
                          Hạng {g.locus.grade}
                        </span>
                      </div>
                      <div style={{ fontSize: 11.5, color: 'var(--text-on-light-secondary)', marginTop: 4 }}>
                        Trội: <code>{g.locus.dominant}</code> • Lặn: <code>{g.locus.recessive}</code>
                      </div>
                    </div>
                  ))}
                </div>
              </section>

              <section className="ceramic-card" data-testid="pedigree-tree-section">
                <h3 className="ceramic-section-title" style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                  <GitBranch size={14} color="#2b9b8a" />
                  <span>Phả hệ Đa Thế Hệ (F{detail.generation})</span>
                </h3>
                {!pedigree || (!pedigree.father && !pedigree.mother) ? (
                  <p style={{ margin: 0, fontSize: 12.5, color: 'var(--text-on-light-muted)' }}>
                    Cá thể thuần chủng Thế hệ F0 (chưa có đời cha mẹ ghi nhận). Lai tạo cá thể này để khởi sinh phả hệ
                    độc bản!
                  </p>
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                    <div
                      style={{
                        padding: '8px 10px',
                        borderRadius: 8,
                        background: '#e9f3f0',
                        border: '1px solid #2b9b8a',
                        fontSize: 12.5,
                        textAlign: 'center',
                      }}
                    >
                      <strong>{pedigree.nickname}</strong> (F{pedigree.generation} · {pedigree.rarity} ·{' '}
                      {pedigree.primaryPersonalityVn})
                    </div>
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                      {[
                        { label: 'Cá Bố (♂)', node: pedigree.father },
                        { label: 'Cá Mẹ (♀)', node: pedigree.mother },
                      ].map((p) => (
                        <div
                          key={p.label}
                          style={{
                            padding: '8px 10px',
                            borderRadius: 8,
                            background: 'var(--surface-ceramic)',
                            border: '1px solid var(--border-ceramic)',
                            fontSize: 12,
                          }}
                        >
                          <div style={{ color: 'var(--text-on-light-muted)', fontWeight: 700, fontSize: 11 }}>
                            {p.label}
                          </div>
                          {p.node ? (
                            <>
                              <div style={{ fontWeight: 700, marginTop: 2 }}>
                                {p.node.nickname} (F{p.node.generation} · {p.node.rarity})
                              </div>
                              <div style={{ color: 'var(--text-on-light-secondary)', fontSize: 11.5 }}>
                                Tính cách: {p.node.primaryPersonalityVn}
                              </div>
                              {(p.node.father || p.node.mother) && (
                                <div style={{ color: 'var(--text-on-light-muted)', fontSize: 11, marginTop: 4 }}>
                                  Ông/Bà: {p.node.father?.nickname ?? '?'} × {p.node.mother?.nickname ?? '?'}
                                </div>
                              )}
                            </>
                          ) : (
                            <div style={{ color: 'var(--text-on-light-muted)' }}>Thuần chủng F0</div>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </section>

              <section className="ceramic-card">
                <h3 className="ceramic-section-title">Nguồn cảm hứng sinh học Việt Nam</h3>
                <p style={{ margin: 0, fontSize: 12.5, lineHeight: 1.55, color: 'var(--text-on-light-secondary)' }}>
                  {species.bioInspiration}
                </p>
              </section>

              <section className="ceramic-card">
                <h3 className="ceramic-section-title" style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                  <History size={14} color="#546a72" />
                  <span>Nhật ký phát triển & Biến đổi khí chất</span>
                </h3>
                {detail.growthLogs.length === 0 && detail.personalityHistory.length === 0 ? (
                  <p style={{ margin: 0, fontSize: 12.5, color: 'var(--text-on-light-muted)' }}>
                    Chưa có cột mốc mới. Cá đang thích nghi trong hồ.
                  </p>
                ) : (
                  <ul
                    style={{
                      margin: 0,
                      paddingLeft: 18,
                      fontSize: 12.5,
                      color: 'var(--text-on-light-secondary)',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: 5,
                    }}
                  >
                    {detail.growthLogs.slice(0, 6).map((log) => (
                      <li key={log.id}>{log.message}</li>
                    ))}
                    {detail.personalityHistory.slice(0, 4).map((h) => (
                      <li key={h.id}>
                        Khí chất chuyển từ <em>{h.oldLabel}</em> sang <strong>{h.newLabel}</strong>
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
