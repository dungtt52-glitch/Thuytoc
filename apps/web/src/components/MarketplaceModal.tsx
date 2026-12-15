import { useEffect, useState } from 'react';
import {
  ArrowLeftRight,
  Check,
  Coins,
  Gavel,
  History,
  ListPlus,
  Plus,
  ShoppingBag,
  Store,
  Trash2,
  X,
} from 'lucide-react';
import type {
  DirectTradeSessionDto,
  FishDto,
  MarketplaceBuyOrderDto,
  MarketplaceListingDto,
  PublicPlayerSummaryDto,
  Rarity,
  TradeTransactionDto,
  WalletDto,
} from '@thuytoc/shared-types';
import { LockState, Rarity as RarityEnum } from '@thuytoc/shared-types';
import { SPECIES_LIST } from '@thuytoc/game-data';
import { api, ApiClientError } from '../services/api';
import { FishPortrait } from './FishPortrait';
import { RarityBadge } from './RarityBadge';
import { StatusBadge } from './StatusBadge';

interface MarketplaceModalProps {
  open: boolean;
  currentUserId: string;
  wallet: WalletDto;
  onClose: () => void;
  onWalletUpdated: (wallet: WalletDto) => void;
  onAquariumRefresh: () => void;
  onToast: (tone: 'ok' | 'warn' | 'error' | 'info', title: string, message?: string) => void;
}

export function MarketplaceModal({
  open,
  currentUserId,
  wallet,
  onClose,
  onWalletUpdated,
  onAquariumRefresh,
  onToast,
}: MarketplaceModalProps) {
  const [tab, setTab] = useState<'browse' | 'sell' | 'buyorders' | 'direct' | 'trades'>('browse');
  const [listings, setListings] = useState<MarketplaceListingDto[]>([]);
  const [myFish, setMyFish] = useState<FishDto[]>([]);
  const [trades, setTrades] = useState<TradeTransactionDto[]>([]);
  const [buyOrders, setBuyOrders] = useState<MarketplaceBuyOrderDto[]>([]);
  const [directTrades, setDirectTrades] = useState<DirectTradeSessionDto[]>([]);
  const [communityPlayers, setCommunityPlayers] = useState<PublicPlayerSummaryDto[]>([]);
  const [speciesFilter, setSpeciesFilter] = useState('ALL');
  const [sortBy, setSortBy] = useState('newest');

  // Sell form state
  const [sellFishId, setSellFishId] = useState('');
  const [sellType, setSellType] = useState<'FIXED' | 'AUCTION'>('FIXED');
  const [sellPrice, setSellPrice] = useState('450');
  const [bidDrafts, setBidDrafts] = useState<Record<string, string>>({});

  // Buy Order form state
  const [boSpeciesId, setBoSpeciesId] = useState(SPECIES_LIST[0].speciesId);
  const [boMinRarity, setBoMinRarity] = useState<Rarity>(RarityEnum.N);
  const [boOfferGold, setBoOfferGold] = useState('350');

  // Direct 1-1 Trade form state
  const [dtPartnerId, setDtPartnerId] = useState('');
  const [dtFishId, setDtFishId] = useState('');
  const [dtGold, setDtGold] = useState('0');

  const [busyId, setBusyId] = useState<string | null>(null);

  const loadAll = async () => {
    try {
      const [ls, fish, tr, bo, dt, pls] = await Promise.all([
        api.getMarketplaceListings({ speciesId: speciesFilter, sort: sortBy }),
        api.listMyFish(),
        api.getMyTrades(),
        api.listBuyOrders(),
        api.listDirectTrades(),
        api.searchPlayers(''),
      ]);
      setListings(ls);
      const freeFish = fish.filter((f) => f.lockState === LockState.FREE);
      setMyFish(freeFish);
      setTrades(tr);
      setBuyOrders(bo);
      setDirectTrades(dt);
      setCommunityPlayers(pls);
      if (!sellFishId && freeFish.length > 0) {
        setSellFishId(freeFish[0].fishId);
      }
      if (!dtPartnerId && pls.length > 0) {
        setDtPartnerId(pls[0].userId);
      }
    } catch (err: unknown) {
      onToast('error', 'Không thể tải Chợ Thủy Tộc', err instanceof ApiClientError ? err.message : undefined);
    }
  };

  useEffect(() => {
    if (!open) return;
    void loadAll();
  }, [open, speciesFilter, sortBy]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose, open]);

  if (!open) return null;

  const handleCreateListing = async () => {
    const price = Number(sellPrice);
    if (!sellFishId || !Number.isInteger(price) || price < 100) {
      onToast('warn', 'Giá không hợp lệ', 'Vui lòng nhập giá số nguyên từ 100 Vàng trở lên.');
      return;
    }
    setBusyId('create');
    try {
      await api.createMarketplaceListing({
        fishId: sellFishId,
        listingType: sellType,
        priceGold: price,
        durationHours: 24,
      });
      onToast(
        'ok',
        sellType === 'AUCTION' ? 'Đã mở phiên Đấu giá!' : 'Đã đăng bán cá lên Chợ!',
        'Cá đã được khóa an toàn và niêm yết trên Chợ Thủy Tộc (thuế sàn 5%).',
      );
      setTab('browse');
      onAquariumRefresh();
      await loadAll();
    } catch (err: unknown) {
      onToast('error', 'Không thể đăng bán', err instanceof ApiClientError ? err.message : undefined);
    } finally {
      setBusyId(null);
    }
  };

  const handleBuyNow = async (listingId: string) => {
    setBusyId(listingId);
    try {
      const res = await api.buyMarketplaceListing(listingId);
      onWalletUpdated(res.wallet);
      onToast(
        'ok',
        'Giao dịch hoàn tất nguyên tử!',
        `Đã mua cá thành công (${res.grossGold.toLocaleString('vi-VN')} Vàng · thuế sàn ${res.taxGold}). Cá đã vào Kho của bạn.`,
      );
      await loadAll();
    } catch (err: unknown) {
      onToast('error', 'Mua không thành công', err instanceof ApiClientError ? err.message : undefined);
    } finally {
      setBusyId(null);
    }
  };

  const handleBid = async (listing: MarketplaceListingDto) => {
    const minBid = listing.highestBidGold !== null ? listing.highestBidGold + 50 : listing.priceGold;
    const amount = Number(bidDrafts[listing.id] || minBid);
    setBusyId(listing.id);
    try {
      const res = await api.bidMarketplaceListing(listing.id, amount);
      onWalletUpdated(res.wallet);
      onToast(
        'ok',
        `Đã đặt giá ${res.highestBidGold.toLocaleString('vi-VN')} Vàng!`,
        'Vàng ký quỹ được khóa an toàn và hoàn tự động nếu có người trả cao hơn.',
      );
      await loadAll();
    } catch (err: unknown) {
      onToast('error', 'Đặt giá thất bại', err instanceof ApiClientError ? err.message : undefined);
    } finally {
      setBusyId(null);
    }
  };

  const handleSettle = async (listingId: string) => {
    setBusyId(listingId);
    try {
      const res = await api.settleAuction(listingId);
      onToast('ok', 'Đã chốt phiên đấu giá!', `Tổng giá trị ${res.grossGold.toLocaleString('vi-VN')} Vàng (thuế 5%).`);
      await loadAll();
    } catch (err: unknown) {
      onToast('error', 'Không thể chốt đấu giá', err instanceof ApiClientError ? err.message : undefined);
    } finally {
      setBusyId(null);
    }
  };

  const handleCancel = async (listingId: string) => {
    setBusyId(listingId);
    try {
      await api.cancelMarketplaceListing(listingId);
      onToast('info', 'Đã hủy tin đăng', 'Cá thể đã được mở khóa về Kho của bạn.');
      await loadAll();
    } catch (err: unknown) {
      onToast('error', 'Không thể hủy tin đăng', err instanceof ApiClientError ? err.message : undefined);
    } finally {
      setBusyId(null);
    }
  };

  const handleCreateBuyOrder = async () => {
    const gold = Number(boOfferGold);
    if (!Number.isInteger(gold) || gold < 100) {
      onToast('warn', 'Giá không hợp lệ', 'Đặt mua tối thiểu 100 Vàng.');
      return;
    }
    setBusyId('bo-create');
    try {
      const res = await api.createBuyOrder({ speciesId: boSpeciesId, minRarity: boMinRarity, offerGold: gold });
      onWalletUpdated(res.wallet);
      onToast('ok', `Đã đăng lệnh Đặt mua ${res.speciesVnName}!`, `Đã ký quỹ ${res.offerGold.toLocaleString('vi-VN')} Vàng an toàn.`);
      await loadAll();
    } catch (err: unknown) {
      onToast('error', 'Không thể tạo lệnh đặt mua', err instanceof ApiClientError ? err.message : undefined);
    } finally {
      setBusyId(null);
    }
  };

  const handleFulfillBuyOrder = async (order: MarketplaceBuyOrderDto) => {
    const rarityRank: Record<string, number> = { N: 1, R: 2, SR: 3, SSR: 4, UR: 5 };
    const match = myFish.find(
      (f) => f.speciesId === order.speciesId && (rarityRank[f.rarity] ?? 1) >= (rarityRank[order.minRarity] ?? 1),
    );
    if (!match) {
      onToast('warn', 'Chưa có cá phù hợp', `Cần cá tự do loài ${order.speciesVnName} từ ${order.minRarity} trở lên.`);
      return;
    }
    setBusyId(order.id);
    try {
      const res = await api.fulfillBuyOrder(order.id, match.fishId);
      onWalletUpdated(res.wallet);
      onAquariumRefresh();
      onToast('ok', 'Đã khớp lệnh Đặt mua!', `Nhận +${res.sellerNetGold.toLocaleString('vi-VN')} Vàng (thuế ${res.taxGold}g).`);
      await loadAll();
    } catch (err: unknown) {
      onToast('error', 'Không thể khớp lệnh', err instanceof ApiClientError ? err.message : undefined);
    } finally {
      setBusyId(null);
    }
  };

  const handleCancelBuyOrder = async (orderId: string) => {
    setBusyId(orderId);
    try {
      const res = await api.cancelBuyOrder(orderId);
      onWalletUpdated(res.wallet);
      onToast('info', 'Đã hủy lệnh Đặt mua & hoàn Vàng ký quỹ.');
      await loadAll();
    } catch (err: unknown) {
      onToast('error', 'Hủy lệnh thất bại', err instanceof ApiClientError ? err.message : undefined);
    } finally {
      setBusyId(null);
    }
  };

  const handleCreateDirectTrade = async () => {
    if (!dtPartnerId) return;
    setBusyId('dt-create');
    try {
      await api.createDirectTrade({
        partnerUserId: dtPartnerId,
        fishId: dtFishId || undefined,
        gold: Number(dtGold || 0),
      });
      onToast('ok', 'Đã mở phiên Trao đổi 1-1!', 'Đối tác đã nhận thông báo thời gian thực qua WebSocket.');
      onAquariumRefresh();
      await loadAll();
    } catch (err: unknown) {
      onToast('error', 'Không thể mở trao đổi', err instanceof ApiClientError ? err.message : undefined);
    } finally {
      setBusyId(null);
    }
  };

  const handleConfirmDirectTrade = async (sessionId: string) => {
    setBusyId(sessionId);
    try {
      const res = await api.confirmDirectTrade(sessionId);
      if (res.wallet) onWalletUpdated(res.wallet);
      onAquariumRefresh();
      onToast(
        'ok',
        res.completed ? 'Trao đổi 1-1 hoàn tất!' : 'Đã xác nhận phía bạn',
        res.completed ? 'Cá thể và Vàng đã đổi chủ nguyên tử.' : 'Đang chờ đối tác xác nhận.',
      );
      await loadAll();
    } catch (err: unknown) {
      onToast('error', 'Xác nhận thất bại', err instanceof ApiClientError ? err.message : undefined);
    } finally {
      setBusyId(null);
    }
  };

  const handleCancelDirectTrade = async (sessionId: string) => {
    setBusyId(sessionId);
    try {
      await api.cancelDirectTrade(sessionId);
      onToast('info', 'Đã hủy phiên trao đổi và mở khóa cá.');
      await loadAll();
    } catch (err: unknown) {
      onToast('error', 'Hủy phiên thất bại', err instanceof ApiClientError ? err.message : undefined);
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="Chợ Cá Thủy Tộc"
      data-testid="marketplace-modal"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="ceramic-modal" style={{ maxWidth: 1020 }}>
        <div className="ceramic-header">
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
              <Store size={22} color="#2b9b8a" />
              <h2 style={{ margin: 0, fontFamily: 'var(--font-display)', fontSize: 23 }}>
                Chợ Cá Thủy Tộc (Giao Dịch Nguyên Tử)
              </h2>
              <span
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 5,
                  padding: '3px 10px',
                  borderRadius: 999,
                  background: '#efe7d7',
                  fontSize: 13,
                  fontWeight: 700,
                }}
              >
                <Coins size={14} color="#b7801f" />
                {wallet.gold.toLocaleString('vi-VN')} Vàng
              </span>
            </div>
            <div style={{ fontSize: 12.5, color: 'var(--text-on-light-secondary)', marginTop: 4 }}>
              Mua bán cố định & Đấu giá ký quỹ chống nhân bản tài sản • Thuế cân bằng kinh tế 5%
            </div>
          </div>

          <button
            type="button"
            className="btn btn-ghost-light btn-icon btn-sm"
            onClick={onClose}
            aria-label="Đóng Chợ cá"
          >
            <X size={18} />
          </button>
        </div>

        <div
          style={{
            display: 'flex',
            gap: 8,
            padding: '10px 24px',
            background: 'var(--surface-ceramic-muted)',
            borderBottom: '1px solid var(--border-ceramic)',
            flexWrap: 'wrap',
          }}
        >
          <button
            type="button"
            className={`btn btn-sm ${tab === 'browse' ? 'btn-primary' : 'btn-ghost-light'}`}
            onClick={() => setTab('browse')}
          >
            <ShoppingBag size={14} />
            <span>Sàn đang bán ({listings.length})</span>
          </button>
          <button
            type="button"
            className={`btn btn-sm ${tab === 'sell' ? 'btn-primary' : 'btn-ghost-light'}`}
            onClick={() => setTab('sell')}
            data-testid="market-tab-sell"
          >
            <Plus size={14} />
            <span>Đăng bán</span>
          </button>
          <button
            type="button"
            className={`btn btn-sm ${tab === 'buyorders' ? 'btn-primary' : 'btn-ghost-light'}`}
            onClick={() => setTab('buyorders')}
            data-testid="market-tab-buyorders"
          >
            <ListPlus size={14} />
            <span>Đặt mua ({buyOrders.length})</span>
          </button>
          <button
            type="button"
            className={`btn btn-sm ${tab === 'direct' ? 'btn-primary' : 'btn-ghost-light'}`}
            onClick={() => setTab('direct')}
            data-testid="market-tab-direct"
          >
            <ArrowLeftRight size={14} />
            <span>Trao đổi 1-1 ({directTrades.filter((d) => d.status === 'OPEN').length})</span>
          </button>
          <button
            type="button"
            className={`btn btn-sm ${tab === 'trades' ? 'btn-primary' : 'btn-ghost-light'}`}
            onClick={() => setTab('trades')}
          >
            <History size={14} />
            <span>Kiểm toán ({trades.length})</span>
          </button>
        </div>

        <div style={{ padding: '18px 24px', overflowY: 'auto', flex: 1 }}>
          {tab === 'browse' && (
            <>
              <div style={{ display: 'flex', gap: 10, marginBottom: 14, flexWrap: 'wrap' }}>
                <select
                  className="input-light"
                  style={{ width: 'auto', minHeight: 36, fontSize: 13 }}
                  value={speciesFilter}
                  onChange={(e) => setSpeciesFilter(e.target.value)}
                >
                  <option value="ALL">Tất cả {SPECIES_LIST.length} loài cá</option>
                  {SPECIES_LIST.map((sp) => (
                    <option key={sp.speciesId} value={sp.speciesId}>
                      {sp.vnName}
                    </option>
                  ))}
                </select>
                <select
                  className="input-light"
                  style={{ width: 'auto', minHeight: 36, fontSize: 13 }}
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value)}
                >
                  <option value="newest">Mới đăng nhất</option>
                  <option value="price_asc">Giá tăng dần</option>
                  <option value="price_desc">Giá giảm dần</option>
                </select>
              </div>

              {listings.length === 0 ? (
                <div style={{ padding: 36, textAlign: 'center', color: 'var(--text-on-light-muted)' }}>
                  Chưa có cá thể nào đang rao bán trên Chợ. Bạn có thể chuyển sang tab{' '}
                  <strong>Đăng bán / Đấu giá cá</strong> để mở hàng phiên đầu tiên!
                </div>
              ) : (
                <div className="collection-grid">
                  {listings.map((l) => {
                    const isMine = l.sellerId === currentUserId;
                    const minBid = l.highestBidGold !== null ? l.highestBidGold + 50 : l.priceGold;
                    return (
                      <article key={l.id} className="ceramic-card" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                          {l.fish && <RarityBadge rarity={l.fish.rarity} />}
                          <StatusBadge
                            surface="light"
                            tone={l.listingType === 'AUCTION' ? 'warn' : 'ok'}
                            label={l.listingType === 'AUCTION' ? 'Đấu giá' : 'Mua ngay'}
                          />
                        </div>

                        {l.fish && (
                          <div style={{ display: 'flex', justifyContent: 'center', padding: 6, borderRadius: 10, background: '#0e3440' }}>
                            <FishPortrait
                              speciesId={l.fish.speciesId}
                              variantCode={l.fish.genetics.variantCode}
                              alt={l.fish.nickname}
                              width={136}
                              height={86}
                            />
                          </div>
                        )}

                        {l.fish && (
                          <div>
                            <strong style={{ fontSize: 14.5 }}>
                              {l.fish.nickname} (F{l.fish.generation})
                            </strong>
                            <div style={{ fontSize: 12, color: 'var(--text-on-light-secondary)' }}>
                              {l.fish.speciesVnName} • {l.fish.personality.primaryVnName}
                            </div>
                            <div style={{ fontSize: 11.5, color: 'var(--text-on-light-muted)' }}>
                              Người bán: <strong>{l.sellerName}</strong>
                            </div>
                          </div>
                        )}

                        <div style={{ padding: '6px 8px', borderRadius: 8, background: '#f5f0e6', fontSize: 13 }}>
                          {l.listingType === 'FIXED' ? (
                            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                              <span>Giá niêm yết:</span>
                              <strong className="tabular">{l.priceGold.toLocaleString('vi-VN')} Vàng</strong>
                            </div>
                          ) : (
                            <>
                              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                                <span>{l.highestBidGold ? 'Giá cao nhất:' : 'Giá khởi điểm:'}</span>
                                <strong className="tabular">
                                  {(l.highestBidGold ?? l.priceGold).toLocaleString('vi-VN')} Vàng
                                </strong>
                              </div>
                              {l.highestBidderName && (
                                <div style={{ fontSize: 11, color: '#1b6f5c' }}>
                                  Dẫn đầu: {l.highestBidderName}
                                </div>
                              )}
                            </>
                          )}
                        </div>

                        <div style={{ marginTop: 'auto', display: 'flex', gap: 6, flexDirection: 'column' }}>
                          {isMine ? (
                            <div style={{ display: 'flex', gap: 6 }}>
                              {l.listingType === 'AUCTION' && l.highestBidderId && (
                                <button
                                  type="button"
                                  className="btn btn-primary btn-sm"
                                  style={{ flex: 1 }}
                                  disabled={busyId === l.id}
                                  onClick={() => void handleSettle(l.id)}
                                >
                                  Chốt bán ngay
                                </button>
                              )}
                              {!l.highestBidderId && (
                                <button
                                  type="button"
                                  className="btn btn-ghost-light btn-sm"
                                  style={{ flex: 1 }}
                                  disabled={busyId === l.id}
                                  onClick={() => void handleCancel(l.id)}
                                  data-testid={`cancel-listing-${l.id}`}
                                >
                                  <Trash2 size={13} />
                                  <span>Thu hồi</span>
                                </button>
                              )}
                            </div>
                          ) : l.listingType === 'FIXED' ? (
                            <button
                              type="button"
                              className="btn btn-primary btn-sm"
                              disabled={busyId === l.id || wallet.gold < l.priceGold}
                              onClick={() => void handleBuyNow(l.id)}
                              data-testid={`buy-listing-${l.id}`}
                            >
                              <ShoppingBag size={14} />
                              <span>{busyId === l.id ? 'Đang mua...' : 'Mua ngay'}</span>
                            </button>
                          ) : (
                            <div style={{ display: 'flex', gap: 6 }}>
                              <input
                                type="number"
                                className="input-light"
                                style={{ minHeight: 34, fontSize: 13 }}
                                min={minBid}
                                step={50}
                                value={bidDrafts[l.id] ?? String(minBid)}
                                onChange={(e) =>
                                  setBidDrafts((prev) => ({ ...prev, [l.id]: e.target.value }))
                                }
                              />
                              <button
                                type="button"
                                className="btn btn-coral btn-sm"
                                disabled={busyId === l.id}
                                onClick={() => void handleBid(l)}
                              >
                                <Gavel size={14} />
                                <span>Đặt</span>
                              </button>
                            </div>
                          )}
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}
            </>
          )}

          {tab === 'sell' && (
            <div className="ceramic-card" style={{ maxWidth: 520, display: 'flex', flexDirection: 'column', gap: 14 }}>
              <h3 className="ceramic-section-title" style={{ margin: 0 }}>
                Niêm yết cá thể lên Chợ Thủy Tộc
              </h3>
              <div className="field-group">
                <label className="field-label field-label-light">Chọn cá thể (trạng thái tự do)</label>
                <select
                  className="input-light"
                  value={sellFishId}
                  onChange={(e) => setSellFishId(e.target.value)}
                  data-testid="market-sell-fish-select"
                >
                  {myFish.map((f) => (
                    <option key={f.fishId} value={f.fishId}>
                      {f.nickname} ({f.speciesVnName} · {f.rarity} · F{f.generation})
                    </option>
                  ))}
                </select>
              </div>

              <div className="field-group">
                <label className="field-label field-label-light">Hình thức giao dịch</label>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                  <button
                    type="button"
                    className={`btn btn-sm ${sellType === 'FIXED' ? 'btn-primary' : 'btn-ghost-light'}`}
                    onClick={() => setSellType('FIXED')}
                  >
                    Bán giá cố định
                  </button>
                  <button
                    type="button"
                    className={`btn btn-sm ${sellType === 'AUCTION' ? 'btn-primary' : 'btn-ghost-light'}`}
                    onClick={() => setSellType('AUCTION')}
                  >
                    Đấu giá (24h)
                  </button>
                </div>
              </div>

              <div className="field-group">
                <label className="field-label field-label-light">
                  {sellType === 'AUCTION' ? 'Giá khởi điểm (Vàng)' : 'Giá bán cố định (Vàng)'}
                </label>
                <input
                  type="number"
                  className="input-light"
                  min={100}
                  max={5000000}
                  step={50}
                  value={sellPrice}
                  onChange={(e) => setSellPrice(e.target.value)}
                  data-testid="market-sell-price-input"
                />
                <span style={{ fontSize: 12, color: 'var(--text-on-light-muted)' }}>
                  Thuế sàn 5% sẽ khấu trừ khi giao dịch thành công (bạn thực nhận{' '}
                  <strong>{Math.floor(Number(sellPrice || 0) * 0.95).toLocaleString('vi-VN')} Vàng</strong>).
                </span>
              </div>

              <button
                type="button"
                className="btn btn-primary"
                disabled={busyId === 'create' || myFish.length <= 1}
                onClick={() => void handleCreateListing()}
                data-testid="market-create-listing-btn"
              >
                <Store size={16} />
                <span>{busyId === 'create' ? 'Đang khóa & niêm yết...' : 'Xác nhận đăng bán lên Chợ'}</span>
              </button>
            </div>
          )}

          {tab === 'buyorders' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
              <div className="ceramic-card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                <h3 className="ceramic-section-title" style={{ margin: 0 }}>
                  Tạo Lệnh Đặt Mua Trước (Ký quỹ Vàng nguyên tử)
                </h3>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: 8 }}>
                  <select className="input-light" value={boSpeciesId} onChange={(e) => setBoSpeciesId(e.target.value)}>
                    {SPECIES_LIST.map((sp) => (
                      <option key={sp.speciesId} value={sp.speciesId}>{sp.vnName}</option>
                    ))}
                  </select>
                  <select className="input-light" value={boMinRarity} onChange={(e) => setBoMinRarity(e.target.value as Rarity)}>
                    {(['N', 'R', 'SR', 'SSR', 'UR'] as Rarity[]).map((r) => (
                      <option key={r} value={r}>Tối thiểu {r}</option>
                    ))}
                  </select>
                  <input
                    type="number"
                    className="input-light"
                    min={100}
                    step={50}
                    value={boOfferGold}
                    onChange={(e) => setBoOfferGold(e.target.value)}
                    placeholder="Giá đặt mua (Vàng)"
                  />
                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    disabled={busyId === 'bo-create'}
                    onClick={() => void handleCreateBuyOrder()}
                    data-testid="create-buy-order-btn"
                  >
                    <ListPlus size={14} />
                    <span>Đăng lệnh mua</span>
                  </button>
                </div>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                {buyOrders.length === 0 ? (
                  <div style={{ padding: 24, textAlign: 'center', color: 'var(--text-on-light-muted)' }}>
                    Chưa có lệnh Đặt mua nào đang mở.
                  </div>
                ) : (
                  buyOrders.map((bo) => (
                    <div key={bo.id} className="ceramic-card" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                      <div>
                        <strong>Cần mua: {bo.speciesVnName}</strong> <RarityBadge rarity={bo.minRarity} />
                        <div style={{ fontSize: 12, color: 'var(--text-on-light-secondary)', marginTop: 3 }}>
                          Người đặt: <strong>{bo.buyerName}</strong> • Giá ký quỹ:{' '}
                          <strong style={{ color: '#1b6f5c' }}>{bo.offerGold.toLocaleString('vi-VN')} Vàng</strong>
                        </div>
                      </div>
                      {bo.buyerId === currentUserId ? (
                        <button
                          type="button"
                          className="btn btn-ghost-light btn-sm"
                          disabled={busyId === bo.id}
                          onClick={() => void handleCancelBuyOrder(bo.id)}
                        >
                          <Trash2 size={13} /> Hủy & Hoàn Vàng
                        </button>
                      ) : (
                        <button
                          type="button"
                          className="btn btn-primary btn-sm"
                          disabled={busyId === bo.id}
                          onClick={() => void handleFulfillBuyOrder(bo)}
                        >
                          <Check size={14} /> Bán khớp lệnh
                        </button>
                      )}
                    </div>
                  ))
                )}
              </div>
            </div>
          )}

          {tab === 'direct' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
              <div className="ceramic-card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                <h3 className="ceramic-section-title" style={{ margin: 0 }}>
                  Mở Phiên Trao Đổi Trực Tiếp 1-1 (Khóa 2 Chiều Chống Gian Lận)
                </h3>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: 8 }}>
                  <select className="input-light" value={dtPartnerId} onChange={(e) => setDtPartnerId(e.target.value)}>
                    {communityPlayers.map((p) => (
                      <option key={p.userId} value={p.userId}>{p.displayName} (@{p.username})</option>
                    ))}
                  </select>
                  <select className="input-light" value={dtFishId} onChange={(e) => setDtFishId(e.target.value)}>
                    <option value="">Chỉ trao đổi Vàng (không kèm cá)</option>
                    {myFish.map((f) => (
                      <option key={f.fishId} value={f.fishId}>{f.nickname} ({f.speciesVnName})</option>
                    ))}
                  </select>
                  <input
                    type="number"
                    className="input-light"
                    min={0}
                    step={50}
                    value={dtGold}
                    onChange={(e) => setDtGold(e.target.value)}
                    placeholder="Kèm Vàng"
                  />
                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    disabled={busyId === 'dt-create' || !dtPartnerId}
                    onClick={() => void handleCreateDirectTrade()}
                    data-testid="create-direct-trade-btn"
                  >
                    <ArrowLeftRight size={14} />
                    <span>Gửi lời mời 1-1</span>
                  </button>
                </div>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                {directTrades.length === 0 ? (
                  <div style={{ padding: 24, textAlign: 'center', color: 'var(--text-on-light-muted)' }}>
                    Chưa có phiên Trao đổi 1-1 nào.
                  </div>
                ) : (
                  directTrades.map((dt) => {
                    const iAmInit = dt.initiatorId === currentUserId;
                    const myConfirmed = iAmInit ? dt.initiatorConfirmed : dt.partnerConfirmed;
                    return (
                      <div key={dt.id} className="ceramic-card" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                          <strong>{dt.initiatorName} ⇄ {dt.partnerName}</strong>
                          <StatusBadge surface="light" tone={dt.status === 'COMPLETED' ? 'ok' : 'info'} label={dt.status === 'COMPLETED' ? 'Hoàn tất' : 'Đang mở'} />
                        </div>
                        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, fontSize: 12.5 }}>
                          <div style={{ padding: 8, borderRadius: 8, background: '#f5f0e6' }}>
                            <div><strong>{dt.initiatorName}</strong> {dt.initiatorConfirmed ? '✅' : '⏳'}</div>
                            <div>Cá: {dt.initiatorOffer.fishSummary?.nickname ?? 'Không'}</div>
                            <div>Vàng: {dt.initiatorOffer.gold.toLocaleString('vi-VN')}g</div>
                          </div>
                          <div style={{ padding: 8, borderRadius: 8, background: '#f5f0e6' }}>
                            <div><strong>{dt.partnerName}</strong> {dt.partnerConfirmed ? '✅' : '⏳'}</div>
                            <div>Cá: {dt.partnerOffer.fishSummary?.nickname ?? 'Không'}</div>
                            <div>Vàng: {dt.partnerOffer.gold.toLocaleString('vi-VN')}g</div>
                          </div>
                        </div>
                        {dt.status === 'OPEN' && (
                          <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
                            {!myConfirmed && (
                              <button
                                type="button"
                                className="btn btn-primary btn-sm"
                                disabled={busyId === dt.id}
                                onClick={() => void handleConfirmDirectTrade(dt.id)}
                              >
                                <Check size={14} /> Xác nhận trao đổi
                              </button>
                            )}
                            <button
                              type="button"
                              className="btn btn-ghost-light btn-sm"
                              disabled={busyId === dt.id}
                              onClick={() => void handleCancelDirectTrade(dt.id)}
                            >
                              Hủy phiên
                            </button>
                          </div>
                        )}
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          )}

          {tab === 'trades' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {trades.length === 0 ? (
                <div style={{ padding: 28, textAlign: 'center', color: 'var(--text-on-light-muted)' }}>
                  Chưa có giao dịch Chợ nào được ghi nhận trong sổ kiểm toán.
                </div>
              ) : (
                trades.map((tr) => (
                  <div key={tr.id} className="ceramic-card" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                    <div>
                      <strong>
                        {tr.fishNickname ?? 'Vật phẩm'} ({tr.speciesVnName ?? tr.tradeType})
                      </strong>
                      <div style={{ fontSize: 12, color: 'var(--text-on-light-secondary)' }}>
                        Người bán: <strong>{tr.sellerName}</strong> → Người mua: <strong>{tr.buyerName}</strong>
                      </div>
                    </div>
                    <div style={{ textAlign: 'right', fontSize: 12.5 }}>
                      <strong className="tabular">{tr.grossGold.toLocaleString('vi-VN')} Vàng</strong>
                      <div style={{ fontSize: 11.5, color: 'var(--text-on-light-muted)' }}>
                        Thuế sàn: {tr.taxGold}g • {new Date(tr.createdAt).toLocaleString('vi-VN')}
                      </div>
                    </div>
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
