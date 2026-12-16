import { useEffect, useState } from 'react';
import {
  Coins,
  Gem,
  History,
  Info,
  Plus,
  Sparkles,
  Ticket,
  X,
} from 'lucide-react';
import type {
  FishShardDto,
  GachaBannerDto,
  GachaHistoryItemDto,
  GachaPullItemDto,
  Rarity,
  WalletDto,
} from '@thuytoc/shared-types';
import { getSpeciesById } from '@thuytoc/game-data';
import { api, ApiClientError } from '../services/api';
import { soundEngine } from '../services/audio';
import { FishPortrait } from './FishPortrait';
import { GachaRouletteReel } from './GachaRouletteReel';
import { RarityBadge } from './RarityBadge';
import { StatusBadge } from './StatusBadge';

interface GachaModalProps {
  open: boolean;
  wallet: WalletDto;
  onClose: () => void;
  onWalletUpdated: (wallet: WalletDto) => void;
  onPlaceFishIntoTank: (fishId: string) => Promise<void>;
  onToast: (tone: 'ok' | 'warn' | 'error' | 'info', title: string, message?: string) => void;
}

type GachaTab = 'summon' | 'shards' | 'history';

export function GachaModal({
  open,
  wallet,
  onClose,
  onWalletUpdated,
  onPlaceFishIntoTank,
  onToast,
}: GachaModalProps) {
  const [tab, setTab] = useState<GachaTab>('summon');
  const [banners, setBanners] = useState<GachaBannerDto[]>([]);
  const [shards, setShards] = useState<FishShardDto[]>([]);
  const [history, setHistory] = useState<GachaHistoryItemDto[]>([]);
  const [selectedCode, setSelectedCode] = useState<string>('');
  const [currency, setCurrency] = useState<'TICKET' | 'JADE' | 'GOLD'>('TICKET');
  const [showRates, setShowRates] = useState(false);
  const [loading, setLoading] = useState(false);
  const [pulling, setPulling] = useState(false);
  const [fastMode, setFastMode] = useState(false);
  const [spinningItems, setSpinningItems] = useState<GachaPullItemDto[] | null>(null);
  const [revealItems, setRevealItems] = useState<GachaPullItemDto[] | null>(null);
  const [placingId, setPlacingId] = useState<string | null>(null);
  const [exchangingKey, setExchangingKey] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    setLoading(true);
    setSpinningItems(null);
    setRevealItems(null);

    api
      .getGachaBanners()
      .then((res) => {
        if (cancelled) return;
        setBanners(res.banners);
        setShards(res.shards);
        if (res.banners.length > 0 && !selectedCode) {
          setSelectedCode(res.banners[0].code);
        }
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          onToast('error', 'Không thể tải Banner Gacha', err instanceof ApiClientError ? err.message : undefined);
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [open, onToast, selectedCode]);

  useEffect(() => {
    if (!open || tab !== 'history') return;
    api
      .getGachaHistory()
      .then(setHistory)
      .catch(() => undefined);
  }, [open, tab]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !pulling && !spinningItems) onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, pulling, spinningItems, onClose]);

  if (!open) return null;

  const activeBanner = banners.find((b) => b.code === selectedCode) ?? banners[0] ?? null;
  const effectiveCurrency: 'TICKET' | 'JADE' | 'GOLD' =
    currency === 'GOLD' && activeBanner?.costGoldPerPull === null ? 'TICKET' : currency;

  const unitCost = activeBanner
    ? effectiveCurrency === 'TICKET'
      ? activeBanner.costTicketPerPull
      : effectiveCurrency === 'JADE'
        ? activeBanner.costJadePerPull
        : (activeBanner.costGoldPerPull ?? 0)
    : 0;

  const currentBalance =
    effectiveCurrency === 'TICKET'
      ? wallet.gachaTickets
      : effectiveCurrency === 'JADE'
        ? wallet.jade
        : wallet.gold;

  const currencyLabel =
    effectiveCurrency === 'TICKET' ? 'Vé' : effectiveCurrency === 'JADE' ? 'Ngọc' : 'Vàng';

  const finishReveal = (items: GachaPullItemDto[], playChime: boolean) => {
    setSpinningItems(null);
    setRevealItems(items);
    const topRarity = items.some((x) => x.rarity === 'UR')
      ? 'UR'
      : items.some((x) => x.rarity === 'SSR')
        ? 'SSR'
        : items.some((x) => x.rarity === 'SR')
          ? 'SR'
          : 'R/N';
    if (playChime) {
      soundEngine.playGachaChime(topRarity === 'UR' || topRarity === 'SSR');
    }
    const shinyCount = items.filter((x) => x.fish.isHuyenQuang).length;
    onToast(
      'ok',
      `Triệu hồi ${items.length} cá Việt thành công!`,
      `Cao nhất: ${topRarity}${shinyCount > 0 ? ` · ${shinyCount} ✦ Huyền Quang!` : ''} · Đã lưu toàn bộ cá & Mảnh cá vào Kho.`,
    );
  };

  const handlePull = async (count: 1 | 10) => {
    if (!activeBanner || pulling || spinningItems) return;
    setPulling(true);
    setRevealItems(null);
    try {
      const res = await api.pullGacha({
        bannerCode: activeBanner.code,
        count,
        currency: effectiveCurrency,
      });
      onWalletUpdated(res.wallet);
      setShards(res.shards);
      setBanners((prev) =>
        prev.map((b) =>
          b.bannerType === activeBanner.bannerType ? { ...b, pityState: res.pityState } : b,
        ),
      );
      if (fastMode) {
        finishReveal(res.items, true);
      } else {
        setSpinningItems(res.items);
      }
    } catch (err: unknown) {
      onToast(
        'error',
        'Không thể thực hiện lượt quay',
        err instanceof ApiClientError ? err.message : 'Vui lòng thử lại.',
      );
    } finally {
      setPulling(false);
    }
  };

  const handleExchange = async (speciesId: string, rarity: Rarity) => {
    const key = `${speciesId}:${rarity}`;
    setExchangingKey(key);
    try {
      const res = await api.exchangeShards({ speciesId, rarity });
      setShards(res.shards);
      soundEngine.playGachaChime(rarity === 'UR' || rarity === 'SSR');
      onToast(
        'ok',
        `Đã đổi ${res.fish.nickname} (${res.fish.rarity})!`,
        'Cá thể mới đã được đưa vào Kho cá của bạn.',
      );
    } catch (err: unknown) {
      onToast(
        'error',
        'Chưa thể đổi mảnh cá',
        err instanceof ApiClientError ? err.message : 'Vui lòng thử lại.',
      );
    } finally {
      setExchangingKey(null);
    }
  };

  const handlePlaceNow = async (fishId: string) => {
    setPlacingId(fishId);
    try {
      await onPlaceFishIntoTank(fishId);
    } finally {
      setPlacingId(null);
    }
  };

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="Triệu hồi Gacha Cá Việt"
      data-testid="gacha-modal"
      onClick={(e) => {
        if (e.target === e.currentTarget && !pulling && !spinningItems) onClose();
      }}
    >
      <div className="gacha-modal hud-glass-elevated">
        {/* Header */}
        <div className="drawer-header" style={{ padding: '14px 20px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <Sparkles size={20} color="#e2b453" />
              <h2 className="drawer-title" style={{ fontSize: 21 }}>
                Triệu Hồi Thủy Tộc (Gacha)
              </h2>
            </div>

            <div className="m2-wallet-strip">
              <span className="m2-res-chip" data-testid="gacha-wallet-tickets">
                <Ticket size={14} color="#73cec0" />
                <strong className="tabular">{wallet.gachaTickets}</strong> Vé
              </span>
              <span className="m2-res-chip" data-testid="gacha-wallet-jade">
                <Gem size={14} color="#7dc1f5" />
                <strong className="tabular">{wallet.jade.toLocaleString('vi-VN')}</strong> Ngọc
              </span>
              <span className="m2-res-chip">
                <Coins size={14} color="#d5a13e" />
                <strong className="tabular">{wallet.gold.toLocaleString('vi-VN')}</strong> Vàng
              </span>
            </div>
          </div>

          <button
            type="button"
            className="btn btn-ghost-dark btn-icon btn-sm"
            onClick={onClose}
            disabled={pulling || Boolean(spinningItems)}
            aria-label="Đóng Gacha"
          >
            <X size={18} />
          </button>
        </div>

        {/* Sub-navigation Tabs */}
        <div className="seg-tabs" style={{ margin: '10px 20px 0' }} role="tablist">
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'summon'}
            className={`seg-tab ${tab === 'summon' ? 'active' : ''}`}
            onClick={() => setTab('summon')}
            data-testid="gacha-tab-summon"
          >
            Triệu hồi (2 Banner)
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'shards'}
            className={`seg-tab ${tab === 'shards' ? 'active' : ''}`}
            onClick={() => setTab('shards')}
            data-testid="gacha-tab-shards"
          >
            Mảnh cá đổi thưởng ({shards.length})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'history'}
            className={`seg-tab ${tab === 'history' ? 'active' : ''}`}
            onClick={() => setTab('history')}
            data-testid="gacha-tab-history"
          >
            Lịch sử quay
          </button>
        </div>

        {/* Body */}
        <div className="drawer-body" style={{ padding: '14px 20px 20px' }}>
          {loading && (
            <div style={{ padding: 24 }}>
              <div className="skeleton-box" style={{ height: 220, width: '100%' }} />
            </div>
          )}

          {!loading && tab === 'summon' && activeBanner && (
            <>
              {/* Banner Selector Pills */}
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                {banners.map((b) => (
                  <button
                    key={b.code}
                    type="button"
                    className={`btn btn-sm ${b.code === activeBanner.code ? 'btn-primary' : 'btn-ghost-dark'}`}
                    disabled={Boolean(spinningItems)}
                    onClick={() => {
                      setSelectedCode(b.code);
                      setRevealItems(null);
                    }}
                    data-testid={`banner-select-${b.code}`}
                  >
                    {b.title}
                  </button>
                ))}
              </div>

              {/* CS:GO Roulette Reel OR Reveal Overlay OR Active Banner Artwork */}
              {spinningItems ? (
                <GachaRouletteReel
                  items={spinningItems}
                  featuredSpeciesIds={activeBanner.featuredSpeciesIds}
                  onComplete={() => finishReveal(spinningItems, false)}
                />
              ) : revealItems ? (
                <section
                  style={{
                    padding: 16,
                    borderRadius: 'var(--r-lg)',
                    background: 'rgba(6, 20, 26, 0.92)',
                    border: '1px solid rgba(213, 161, 62, 0.45)',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 14,
                  }}
                  data-testid="gacha-reveal-results"
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
                    <h3 style={{ margin: 0, fontFamily: 'var(--font-display)', fontSize: 20, color: '#f8e6bd' }}>
                      Kết quả Triệu hồi ({revealItems.length} Cá Việt mới)
                    </h3>
                    <button
                      type="button"
                      className="btn btn-ghost-dark btn-sm"
                      onClick={() => setRevealItems(null)}
                    >
                      Quay lại Banner
                    </button>
                  </div>

                  <div className="reveal-grid">
                    {revealItems.map((item) => {
                      const sp = getSpeciesById(item.fish.speciesId);
                      const isRare = item.rarity === 'SSR' || item.rarity === 'UR';
                      return (
                        <div
                          key={item.fish.fishId}
                          className={`reveal-card ${isRare ? 'reveal-card-rare' : ''}`}
                          data-testid={`reveal-fish-${item.fish.speciesId}`}
                        >
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 4 }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                              <RarityBadge rarity={item.rarity} />
                              {item.fish.isHuyenQuang && (
                                <span
                                  style={{ fontSize: 10.5, fontWeight: 800, color: '#ffe38c' }}
                                  title="✦ Huyền Quang: +12% Triển Lãm · 18% di truyền · +15 Sinh Thái khi phóng sinh"
                                >
                                  ✦ HQ
                                </span>
                              )}
                            </div>
                            <span style={{ fontSize: 11, color: 'var(--text-on-dark-muted)' }}>
                              {item.fish.gender === 'MALE' ? '♂ Đực' : '♀ Cái'}
                            </span>
                          </div>

                          <div style={{ display: 'flex', justifyContent: 'center', margin: '4px 0' }}>
                            <FishPortrait
                              speciesId={item.fish.speciesId}
                              variantCode={item.fish.genetics.variantCode}
                              alt={item.fish.nickname}
                              width={126}
                              height={82}
                            />
                          </div>

                          <div style={{ fontWeight: 700, fontSize: 13.5, color: 'var(--text-on-dark-primary)' }}>
                            {item.fish.nickname}
                          </div>
                          <div style={{ fontSize: 11.5, color: 'var(--text-on-dark-secondary)' }}>
                            {sp.vnName} • {item.fish.personality.primaryVnName}
                          </div>
                          <div style={{ fontSize: 11, color: '#8ae5d5' }}>
                            +{item.shardsAwarded.amount} mảnh {sp.vnName}
                          </div>

                          {item.wasPityTriggered && item.pityNote && (
                            <StatusBadge tone="warn" label={item.pityNote} />
                          )}

                          <button
                            type="button"
                            className="btn btn-primary btn-sm"
                            style={{ marginTop: 'auto', minHeight: 30, fontSize: 12 }}
                            disabled={placingId === item.fish.fishId}
                            onClick={() => void handlePlaceNow(item.fish.fishId)}
                            data-testid={`place-revealed-btn-${item.fish.fishId}`}
                          >
                            <Plus size={13} />
                            <span>{placingId === item.fish.fishId ? 'Đang thả...' : 'Thả vào hồ'}</span>
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </section>
              ) : (
                <div className="gacha-banner-hero">
                  <img
                    src={activeBanner.artAssetUrl}
                    alt={activeBanner.title}
                    className="gacha-banner-img"
                  />
                  <div className="gacha-banner-scrim">
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 10 }}>
                      <div>
                        <span className="status-badge status-info" style={{ marginBottom: 6 }}>
                          {activeBanner.bannerType === 'FEATURED_FISH' ? 'Tăng Tỷ Lệ Đặc Biệt' : 'Banner Chuẩn 15 Loài Việt'}
                        </span>
                        <h3 style={{ margin: '4px 0 4px', fontFamily: 'var(--font-display)', fontSize: 24, color: '#fffdf7' }}>
                          {activeBanner.title}
                        </h3>
                        <p style={{ margin: 0, fontSize: 13, color: '#d7e7ea', maxWidth: 580, lineHeight: 1.45 }}>
                          {activeBanner.subtitle}
                        </p>
                      </div>
                      <button
                        type="button"
                        className="btn btn-ghost-dark btn-sm"
                        onClick={() => setShowRates((s) => !s)}
                        data-testid="toggle-rates-btn"
                      >
                        <Info size={14} />
                        <span>Tỷ lệ công khai</span>
                      </button>
                    </div>

                    <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 10 }}>
                      {activeBanner.featuredSpeciesIds.map((spId) => (
                        <span
                          key={spId}
                          style={{
                            padding: '3px 9px',
                            borderRadius: 'var(--r-pill)',
                            background: 'rgba(8, 25, 33, 0.78)',
                            border: '1px solid rgba(115, 206, 192, 0.4)',
                            fontSize: 11.5,
                            color: '#b7f2e7',
                          }}
                        >
                          ★ {getSpeciesById(spId).vnName}
                        </span>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {/* Transparent Public Rates Box */}
              {showRates && (
                <div
                  style={{
                    padding: 12,
                    borderRadius: 'var(--r-md)',
                    background: 'rgba(7, 23, 30, 0.85)',
                    border: '1px solid var(--border-jade-strong)',
                    fontSize: 12.5,
                    color: 'var(--text-on-dark-secondary)',
                    display: 'grid',
                    gridTemplateColumns: 'repeat(auto-fit, minmax(120px, 1fr))',
                    gap: 8,
                  }}
                  data-testid="public-rates-panel"
                >
                  <div><strong style={{ color: '#dfa236' }}>UR:</strong> {(activeBanner.rates.UR * 100).toFixed(1)}%</div>
                  <div><strong style={{ color: '#a770e0' }}>SSR:</strong> {(activeBanner.rates.SSR * 100).toFixed(1)}%</div>
                  <div><strong style={{ color: '#4b93dc' }}>SR:</strong> {(activeBanner.rates.SR * 100).toFixed(1)}%</div>
                  <div><strong style={{ color: '#48a878' }}>R:</strong> {(activeBanner.rates.R * 100).toFixed(1)}%</div>
                  <div><strong style={{ color: '#8ea4ac' }}>N:</strong> {(activeBanner.rates.N * 100).toFixed(1)}%</div>
                  <div style={{ gridColumn: '1 / -1', color: '#9ee8da' }}>
                    Bảo hiểm Pity (tính phía server): Đảm bảo <strong>SR+</strong> tối đa mỗi{' '}
                    {activeBanner.pityConfig.srPity} lượt • Soft Pity SSR từ lượt{' '}
                    {activeBanner.pityConfig.softPityStart} • Hard Pity <strong>SSR/UR</strong> tối đa{' '}
                    {activeBanner.pityConfig.hardPitySsr} lượt • Hard Pity <strong>UR</strong> tối đa{' '}
                    {activeBanner.pityConfig.hardPityUr} lượt.
                  </div>
                </div>
              )}

              {/* Live Pity Progress & Pull Action Footer */}
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
                  gap: 12,
                  padding: 14,
                  borderRadius: 'var(--r-md)',
                  background: 'rgba(7, 23, 30, 0.78)',
                  border: '1px solid var(--border-jade-subtle)',
                }}
              >
                <div className="stat-row">
                  <div className="stat-header">
                    <span style={{ color: 'var(--text-on-dark-secondary)' }}>Bảo hiểm SR+ (mỗi 10 lượt)</span>
                    <strong className="tabular" data-testid="pity-sr-counter">
                      {activeBanner.pityState.pullsSinceSr}/{activeBanner.pityConfig.srPity}
                    </strong>
                  </div>
                  <div className="stat-track">
                    <div
                      className="stat-fill"
                      style={{
                        width: `${(activeBanner.pityState.pullsSinceSr / activeBanner.pityConfig.srPity) * 100}%`,
                        background: '#4b93dc',
                      }}
                    />
                  </div>
                </div>

                <div className="stat-row">
                  <div className="stat-header">
                    <span style={{ color: 'var(--text-on-dark-secondary)' }}>Bảo hiểm SSR/UR (tối đa 80)</span>
                    <strong className="tabular" data-testid="pity-ssr-counter">
                      {activeBanner.pityState.pullsSinceSsr}/{activeBanner.pityConfig.hardPitySsr}
                    </strong>
                  </div>
                  <div className="stat-track">
                    <div
                      className="stat-fill"
                      style={{
                        width: `${(activeBanner.pityState.pullsSinceSsr / activeBanner.pityConfig.hardPitySsr) * 100}%`,
                        background: '#a770e0',
                      }}
                    />
                  </div>
                </div>

                <div className="stat-row">
                  <div className="stat-header">
                    <span style={{ color: 'var(--text-on-dark-secondary)' }}>Bảo hiểm UR tối thượng</span>
                    <strong className="tabular">
                      {activeBanner.pityState.pullsSinceUrFeatured}/{activeBanner.pityConfig.hardPityUr}
                    </strong>
                  </div>
                  <div className="stat-track">
                    <div
                      className="stat-fill"
                      style={{
                        width: `${(activeBanner.pityState.pullsSinceUrFeatured / activeBanner.pityConfig.hardPityUr) * 100}%`,
                        background: '#dfa236',
                      }}
                    />
                  </div>
                </div>
              </div>

              {/* Currency choice + 1x / 10x Buttons */}
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                  <span style={{ fontSize: 12.5, color: 'var(--text-on-dark-secondary)' }}>Dùng tài nguyên:</span>
                  <button
                    type="button"
                    className={`btn btn-sm ${effectiveCurrency === 'TICKET' ? 'btn-primary' : 'btn-ghost-dark'}`}
                    onClick={() => setCurrency('TICKET')}
                  >
                    <Ticket size={14} />
                    <span>Vé Gacha ({activeBanner.costTicketPerPull}/lượt)</span>
                  </button>
                  <button
                    type="button"
                    className={`btn btn-sm ${effectiveCurrency === 'JADE' ? 'btn-primary' : 'btn-ghost-dark'}`}
                    onClick={() => setCurrency('JADE')}
                  >
                    <Gem size={14} />
                    <span>Ngọc ({activeBanner.costJadePerPull}/lượt)</span>
                  </button>
                  {activeBanner.costGoldPerPull !== null && (
                    <button
                      type="button"
                      className={`btn btn-sm ${effectiveCurrency === 'GOLD' ? 'btn-primary' : 'btn-ghost-dark'}`}
                      onClick={() => setCurrency('GOLD')}
                    >
                      <Coins size={14} />
                      <span>Vàng ({activeBanner.costGoldPerPull}/lượt)</span>
                    </button>
                  )}
                </div>

                <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
                  <label
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 6,
                      fontSize: 12.5,
                      color: 'var(--text-on-dark-secondary)',
                      cursor: 'pointer',
                      userSelect: 'none',
                    }}
                  >
                    <input
                      type="checkbox"
                      checked={fastMode}
                      onChange={(e) => setFastMode(e.target.checked)}
                      data-testid="gacha-fast-mode-checkbox"
                      style={{ accentColor: '#e2b453', cursor: 'pointer' }}
                    />
                    <span>Quay nhanh</span>
                  </label>
                  <button
                    type="button"
                    className="btn btn-ghost-dark"
                    disabled={pulling || Boolean(spinningItems) || currentBalance < unitCost}
                    onClick={() => void handlePull(1)}
                    data-testid="gacha-pull-1-btn"
                  >
                    {pulling ? 'Đang triệu hồi...' : spinningItems ? 'Đang quay...' : `Quay ×1 (${unitCost} ${currencyLabel})`}
                  </button>
                  <button
                    type="button"
                    className="btn btn-coral"
                    disabled={pulling || Boolean(spinningItems) || currentBalance < unitCost * 10}
                    onClick={() => void handlePull(10)}
                    data-testid="gacha-pull-10-btn"
                  >
                    <Sparkles size={16} />
                    <span>
                      {pulling ? 'Đang triệu hồi...' : spinningItems ? 'Đang quay...' : `Quay ×10 (${unitCost * 10} ${currencyLabel})`}
                    </span>
                  </button>
                </div>
              </div>
            </>
          )}

          {/* SHARDS EXCHANGE TAB */}
          {!loading && tab === 'shards' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <p style={{ margin: 0, fontSize: 13, color: 'var(--text-on-dark-secondary)' }}>
                Mỗi lượt triệu hồi đều tích lũy Mảnh Cá bản địa. Đủ mảnh có thể đổi trực tiếp cá thể bảo đảm độ hiếm tương ứng.
              </p>
              {shards.length === 0 ? (
                <div style={{ padding: 24, textAlign: 'center', color: 'var(--text-on-dark-muted)' }}>
                  Bạn chưa có mảnh cá nào. Hãy thực hiện lượt triệu hồi đầu tiên!
                </div>
              ) : (
                <div className="collection-grid">
                  {shards.map((sh) => {
                    const ready = sh.amount >= sh.requiredToExchange;
                    const key = `${sh.speciesId}:${sh.rarity}`;
                    return (
                      <div key={key} className="food-card">
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                          <strong style={{ fontSize: 14 }}>{sh.speciesVnName}</strong>
                          <RarityBadge rarity={sh.rarity} />
                        </div>
                        <div style={{ display: 'flex', justifyContent: 'center' }}>
                          <FishPortrait speciesId={sh.speciesId} alt={sh.speciesVnName} width={116} height={74} />
                        </div>
                        <div className="stat-row">
                          <div className="stat-header">
                            <span>Mảnh hiện có</span>
                            <strong className="tabular">
                              {sh.amount}/{sh.requiredToExchange}
                            </strong>
                          </div>
                          <div className="stat-track">
                            <div
                              className="stat-fill"
                              style={{
                                width: `${Math.min(100, (sh.amount / sh.requiredToExchange) * 100)}%`,
                                background: ready ? '#3eb47f' : '#2b9b8a',
                              }}
                            />
                          </div>
                        </div>
                        <button
                          type="button"
                          className="btn btn-primary btn-sm"
                          disabled={!ready || exchangingKey === key}
                          onClick={() => void handleExchange(sh.speciesId, sh.rarity)}
                        >
                          {exchangingKey === key
                            ? 'Đang đổi...'
                            : ready
                              ? 'Đổi cá thể ngay'
                              : `Còn thiếu ${sh.requiredToExchange - sh.amount} mảnh`}
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* HISTORY TAB */}
          {!loading && tab === 'history' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {history.length === 0 ? (
                <div style={{ padding: 24, textAlign: 'center', color: 'var(--text-on-dark-muted)' }}>
                  <History size={22} style={{ marginBottom: 6 }} />
                  <div>Chưa có lịch sử quay Gacha.</div>
                </div>
              ) : (
                history.map((h) => (
                  <div
                    key={h.id}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: 10,
                      padding: '10px 12px',
                      borderRadius: 'var(--r-sm)',
                      background: 'rgba(7, 23, 30, 0.72)',
                      border: '1px solid var(--border-jade-subtle)',
                      fontSize: 13,
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                      <RarityBadge rarity={h.rarity} />
                      <div>
                        <strong>{h.fish?.nickname ?? 'Vật phẩm'}</strong>{' '}
                        <span style={{ color: 'var(--text-on-dark-secondary)' }}>
                          ({h.fish?.speciesVnName ?? h.rewardType})
                        </span>
                        <div style={{ fontSize: 11.5, color: 'var(--text-on-dark-muted)' }}>
                          {h.bannerTitle} • Pity SSR lượt #{h.pityAtPull}
                        </div>
                      </div>
                    </div>
                    <span style={{ fontSize: 11.5, color: 'var(--text-on-dark-muted)' }}>
                      {new Date(h.createdAt).toLocaleTimeString('vi-VN')}
                    </span>
                  </div>
                ))
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
