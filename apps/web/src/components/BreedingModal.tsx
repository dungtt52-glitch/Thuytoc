import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  BookOpen,
  Coins,
  Dna,
  GitBranch,
  Heart,
  Leaf,
  Plus,
  Sparkles,
  X,
} from 'lucide-react';
import type {
  BreedingPreviewDto,
  BreedingRecordDto,
  FishDto,
  WalletDto,
} from '@thuytoc/shared-types';
import { FishGender } from '@thuytoc/shared-types';
import { api, ApiClientError } from '../services/api';
import { FishPortrait } from './FishPortrait';
import { RarityBadge } from './RarityBadge';
import { StatusBadge } from './StatusBadge';

interface BreedingModalProps {
  open: boolean;
  wallet: WalletDto;
  onClose: () => void;
  onWalletUpdated: (wallet: WalletDto) => void;
  onPlaceFishIntoTank: (fishId: string) => Promise<void>;
  onEggNestCreated?: () => void;
  onOpenFullDetail: (fishId: string) => void;
  onToast: (tone: 'ok' | 'warn' | 'error' | 'info', title: string, message?: string) => void;
}

export function BreedingModal({
  open,
  wallet,
  onClose,
  onWalletUpdated,
  onPlaceFishIntoTank,
  onEggNestCreated,
  onOpenFullDetail,
  onToast,
}: BreedingModalProps) {
  const [tab, setTab] = useState<'lab' | 'history'>('lab');
  const [fishes, setFishes] = useState<FishDto[]>([]);
  const [records, setRecords] = useState<BreedingRecordDto[]>([]);
  const [fatherId, setFatherId] = useState<string>('');
  const [motherId, setMotherId] = useState<string>('');
  const [preview, setPreview] = useState<BreedingPreviewDto | null>(null);
  const [loadingPreview, setLoadingPreview] = useState(false);
  const [breeding, setBreeding] = useState(false);
  const [newborn, setNewborn] = useState<FishDto | null>(null);

  const loadData = async () => {
    try {
      const [fishList, breedRecs] = await Promise.all([
        api.listMyFish(),
        api.listBreedingRecords(),
      ]);
      setFishes(fishList);
      setRecords(breedRecs);

      // Auto-suggest first valid same-species MALE + FEMALE pair if nothing selected
      if (!fatherId && !motherId) {
        const males = fishList.filter((f) => f.gender === FishGender.MALE);
        const females = fishList.filter((f) => f.gender === FishGender.FEMALE);
        for (const m of males) {
          const match = females.find((fm) => fm.speciesId === m.speciesId);
          if (match) {
            setFatherId(m.fishId);
            setMotherId(match.fishId);
            break;
          }
        }
      }
    } catch (err: unknown) {
      onToast('error', 'Không thể tải dữ liệu Lai tạo', err instanceof ApiClientError ? err.message : undefined);
    }
  };

  useEffect(() => {
    if (!open) return;
    setNewborn(null);
    void loadData();
  }, [open]);

  useEffect(() => {
    if (!open || !fatherId || !motherId) {
      setPreview(null);
      return;
    }
    let cancelled = false;
    setLoadingPreview(true);
    api
      .previewBreeding(fatherId, motherId)
      .then((res) => {
        if (!cancelled) setPreview(res);
      })
      .catch(() => {
        if (!cancelled) setPreview(null);
      })
      .finally(() => {
        if (!cancelled) setLoadingPreview(false);
      });
    return () => {
      cancelled = true;
    };
  }, [fatherId, motherId, open]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !breeding) onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [breeding, onClose, open]);

  const males = useMemo(() => fishes.filter((f) => f.gender === FishGender.MALE), [fishes]);
  const selectedFather = useMemo(() => fishes.find((f) => f.fishId === fatherId) ?? null, [fatherId, fishes]);
  const compatibleFemales = useMemo(
    () =>
      fishes.filter(
        (f) =>
          f.gender === FishGender.FEMALE &&
          (!selectedFather || f.speciesId === selectedFather.speciesId),
      ),
    [fishes, selectedFather],
  );
  const selectedMother = useMemo(() => fishes.find((f) => f.fishId === motherId) ?? null, [fishes, motherId]);

  if (!open) return null;

  const handleStartBreeding = async (incubateInTank = false) => {
    if (!fatherId || !motherId || breeding || !preview?.compatible) return;
    setBreeding(true);
    try {
      const res = await api.startBreeding(fatherId, motherId, incubateInTank);
      onWalletUpdated(res.wallet);
      setRecords((prev) => [res.record, ...prev]);
      if (incubateInTank) {
        onEggNestCreated?.();
        onToast(
          'ok',
          `🥚 Đã thả Ổ Trứng ${res.record.speciesVnName} vào bể 2.5D!`,
          'Ổ trứng bong bóng đang nổi trên mặt nước và sẽ nở sau 20 giây — hãy chạm vào ổ trứng để đón cá con!',
        );
        onClose();
        return;
      }
      const child = res.record.offspring[0] ?? null;
      setNewborn(child);
      if (child) {
        setFishes((prev) => [child, ...prev]);
        onToast(
          'ok',
          `Cá con ${child.nickname} (F${child.generation}) đã chào đời!`,
          `Độ hiếm ${child.rarity} · Tính cách ${child.personality.primaryVnName}.`,
        );
      }
    } catch (err: unknown) {
      onToast(
        'error',
        'Không thể tiến hành lai tạo',
        err instanceof ApiClientError ? err.message : 'Vui lòng thử lại.',
      );
    } finally {
      setBreeding(false);
    }
  };

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="Phòng Lai tạo & Di truyền 8 Gen"
      data-testid="breeding-modal"
      onClick={(e) => {
        if (e.target === e.currentTarget && !breeding) onClose();
      }}
    >
      <div className="ceramic-modal" style={{ maxWidth: 980 }}>
        <div className="ceramic-header">
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
              <Dna size={22} color="#2b9b8a" />
              <h2 style={{ margin: 0, fontFamily: 'var(--font-display)', fontSize: 23 }}>
                Lai Tạo & Di Truyền Đa Thế Hệ
              </h2>
            </div>
            <div style={{ fontSize: 12.5, color: 'var(--text-on-light-secondary)', marginTop: 4 }}>
              Phối giống cùng loài (♂ + ♀), kế thừa 8 locus gen & tính cách, kiểm soát cận huyết đa thế hệ.
            </div>
          </div>

          <button
            type="button"
            className="btn btn-ghost-light btn-icon btn-sm"
            onClick={onClose}
            disabled={breeding}
            aria-label="Đóng Lai tạo"
          >
            <X size={18} />
          </button>
        </div>

        {/* Ceramic Tabs */}
        <div
          style={{
            display: 'flex',
            gap: 8,
            padding: '10px 24px',
            background: 'var(--surface-ceramic-muted)',
            borderBottom: '1px solid var(--border-ceramic)',
          }}
        >
          <button
            type="button"
            className={`btn btn-sm ${tab === 'lab' ? 'btn-primary' : 'btn-ghost-light'}`}
            onClick={() => setTab('lab')}
          >
            <Heart size={14} />
            <span>Ghép đôi lai tạo</span>
          </button>
          <button
            type="button"
            className={`btn btn-sm ${tab === 'history' ? 'btn-primary' : 'btn-ghost-light'}`}
            onClick={() => setTab('history')}
          >
            <GitBranch size={14} />
            <span>Lịch sử lai tạo ({records.length})</span>
          </button>
        </div>

        <div style={{ padding: '18px 24px', overflowY: 'auto', flex: 1 }}>
          {tab === 'lab' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
              {/* Newborn Celebration Card */}
              {newborn && (
                <section
                  className="ceramic-card"
                  style={{
                    border: '2px solid #2b9b8a',
                    background: 'linear-gradient(135deg, #fffdf9 0%, #eef7f4 100%)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 16,
                    flexWrap: 'wrap',
                  }}
                  data-testid="breeding-newborn-card"
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: 16, flexWrap: 'wrap' }}>
                    <div
                      style={{
                        padding: 8,
                        borderRadius: 12,
                        background: 'linear-gradient(180deg, #134a57 0%, #0a242e 100%)',
                      }}
                    >
                      <FishPortrait
                        speciesId={newborn.speciesId}
                        variantCode={newborn.genetics.variantCode}
                        alt={newborn.nickname}
                        width={142}
                        height={92}
                      />
                    </div>
                    <div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        <Sparkles size={16} color="#b7801f" />
                        <strong style={{ fontSize: 18, fontFamily: 'var(--font-display)' }}>
                          Chào đón {newborn.nickname} (Thế hệ F{newborn.generation})
                        </strong>
                        <RarityBadge rarity={newborn.rarity} />
                      </div>
                      <div style={{ fontSize: 13, color: 'var(--text-on-light-secondary)', marginTop: 4 }}>
                        {newborn.speciesVnName} ({newborn.gender === 'MALE' ? '♂ Đực' : '♀ Cái'}) • Tính cách:{' '}
                        <strong>{newborn.personality.primaryVnName}</strong> /{' '}
                        {newborn.personality.secondaryVnName}
                      </div>
                      <div style={{ fontSize: 12, color: '#1b6f5c', marginTop: 4 }}>
                        Gen màu: {newborn.genetics.colorGene.dominant} (Hạng {newborn.genetics.colorGene.grade}) •
                        Gen vây: {newborn.genetics.finGene.dominant} (Hạng {newborn.genetics.finGene.grade})
                      </div>
                    </div>
                  </div>

                  <div style={{ display: 'flex', gap: 8 }}>
                    <button
                      type="button"
                      className="btn btn-primary btn-sm"
                      onClick={() => void onPlaceFishIntoTank(newborn.fishId)}
                    >
                      <Plus size={14} />
                      <span>Thả vào hồ</span>
                    </button>
                    <button
                      type="button"
                      className="btn btn-ghost-light btn-sm"
                      onClick={() => onOpenFullDetail(newborn.fishId)}
                      data-testid="view-newborn-pedigree-btn"
                    >
                      <BookOpen size={14} />
                      <span>Xem Gen & Phả hệ</span>
                    </button>
                  </div>
                </section>
              )}

              {/* Parent Pickers */}
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: 16 }}>
                {/* Father Picker */}
                <div className="ceramic-card">
                  <h3 className="ceramic-section-title">1. Chọn Cá Bố (♂ Đực)</h3>
                  <select
                    className="input-light"
                    value={fatherId}
                    aria-label="Chọn cá bố"
                    data-testid="breed-father-select"
                    onChange={(e) => {
                      const nextFatherId = e.target.value;
                      setFatherId(nextFatherId);
                      const nf = fishes.find((x) => x.fishId === nextFatherId);
                      if (nf && selectedMother && selectedMother.speciesId !== nf.speciesId) {
                        const firstMatch = fishes.find(
                          (x) => x.gender === FishGender.FEMALE && x.speciesId === nf.speciesId,
                        );
                        setMotherId(firstMatch?.fishId ?? '');
                      }
                    }}
                  >
                    <option value="">-- Chọn cá bố (♂) --</option>
                    {males.map((f) => (
                      <option key={f.fishId} value={f.fishId}>
                        {f.nickname} ({f.speciesVnName} · {f.rarity} · F{f.generation})
                      </option>
                    ))}
                  </select>

                  {selectedFather && (
                    <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginTop: 12 }}>
                      <div style={{ padding: 6, borderRadius: 10, background: '#0e3440' }}>
                        <FishPortrait
                          speciesId={selectedFather.speciesId}
                          variantCode={selectedFather.genetics.variantCode}
                          alt={selectedFather.nickname}
                          width={106}
                          height={68}
                        />
                      </div>
                      <div style={{ fontSize: 12.5, lineHeight: 1.5 }}>
                        <div>
                          <strong>{selectedFather.nickname}</strong> <RarityBadge rarity={selectedFather.rarity} />
                        </div>
                        <div style={{ color: 'var(--text-on-light-secondary)' }}>
                          Tính cách: {selectedFather.personality.primaryVnName} /{' '}
                          {selectedFather.personality.secondaryVnName}
                        </div>
                        <div style={{ color: 'var(--text-on-light-muted)' }}>
                          Gen màu hạng {selectedFather.genetics.colorGene.grade} • Vây{' '}
                          {selectedFather.genetics.finGene.dominant}
                        </div>
                      </div>
                    </div>
                  )}
                </div>

                {/* Mother Picker */}
                <div className="ceramic-card">
                  <h3 className="ceramic-section-title">2. Chọn Cá Mẹ (♀ Cái cùng loài)</h3>
                  <select
                    className="input-light"
                    value={motherId}
                    aria-label="Chọn cá mẹ"
                    data-testid="breed-mother-select"
                    onChange={(e) => setMotherId(e.target.value)}
                  >
                    <option value="">-- Chọn cá mẹ (♀) --</option>
                    {compatibleFemales.map((f) => (
                      <option key={f.fishId} value={f.fishId}>
                        {f.nickname} ({f.speciesVnName} · {f.rarity} · F{f.generation})
                      </option>
                    ))}
                  </select>

                  {selectedFather && compatibleFemales.length === 0 && (
                    <p style={{ margin: '10px 0 0', fontSize: 12.5, color: '#9e272e' }}>
                      Bạn chưa có cá <strong>{selectedFather.speciesVnName} Cái (♀)</strong> trong kho. Hãy quay Gacha
                      để sở hữu thêm cá giống cùng loài!
                    </p>
                  )}

                  {selectedMother && (
                    <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginTop: 12 }}>
                      <div style={{ padding: 6, borderRadius: 10, background: '#0e3440' }}>
                        <FishPortrait
                          speciesId={selectedMother.speciesId}
                          variantCode={selectedMother.genetics.variantCode}
                          alt={selectedMother.nickname}
                          width={106}
                          height={68}
                        />
                      </div>
                      <div style={{ fontSize: 12.5, lineHeight: 1.5 }}>
                        <div>
                          <strong>{selectedMother.nickname}</strong> <RarityBadge rarity={selectedMother.rarity} />
                        </div>
                        <div style={{ color: 'var(--text-on-light-secondary)' }}>
                          Tính cách: {selectedMother.personality.primaryVnName} /{' '}
                          {selectedMother.personality.secondaryVnName}
                        </div>
                        <div style={{ color: 'var(--text-on-light-muted)' }}>
                          Gen màu hạng {selectedMother.genetics.colorGene.grade} • Vây{' '}
                          {selectedMother.genetics.finGene.dominant}
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              </div>

              {/* Compatibility & Genetics Prediction Card */}
              {loadingPreview && (
                <div className="ceramic-card" style={{ color: 'var(--text-on-light-secondary)' }}>
                  Đang phân tích 8 locus gen và kiểm tra huyết thống đa thế hệ...
                </div>
              )}

              {preview && !loadingPreview && (
                <section className="ceramic-card" data-testid="breeding-preview-card">
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
                    <h3 className="ceramic-section-title" style={{ margin: 0 }}>
                      3. Dự Báo Di Truyền — Thế Hệ F{preview.projectedGeneration} ({preview.speciesVnName})
                    </h3>
                    <StatusBadge
                      surface="light"
                      tone={
                        preview.inbreedingRisk === 'SAFE'
                          ? 'ok'
                          : preview.inbreedingRisk === 'CAUTION'
                            ? 'warn'
                            : 'danger'
                      }
                      label={
                        preview.inbreedingRisk === 'SAFE'
                          ? 'Huyết thống An toàn (0%)'
                          : preview.inbreedingRisk === 'CAUTION'
                            ? `Cẩn trọng cận huyết (${Math.round(preview.inbreedingCoeff * 100)}%)`
                            : 'Chặn cận huyết quá gần'
                      }
                    />
                  </div>

                  <p style={{ margin: '8px 0 12px', fontSize: 13, color: 'var(--text-on-light-secondary)' }}>
                    {preview.inbreedingNote}
                  </p>

                  {!preview.compatible && (
                    <div
                      style={{
                        padding: 10,
                        borderRadius: 8,
                        background: 'rgba(217, 79, 87, 0.12)',
                        color: '#9e272e',
                        fontSize: 13,
                        marginBottom: 12,
                        display: 'flex',
                        gap: 8,
                        alignItems: 'center',
                      }}
                    >
                      <AlertTriangle size={16} />
                      <span>{preview.reasons.join(' ')}</span>
                    </div>
                  )}

                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: 12 }}>
                    <div>
                      <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--text-on-light-muted)', marginBottom: 4 }}>
                        BIẾN THỂ MÀU CÓ THỂ THỪA HƯỞNG
                      </div>
                      {preview.possibleVariants.map((v) => (
                        <div key={v.code} style={{ fontSize: 12.5, display: 'flex', justifyContent: 'space-between' }}>
                          <span>{v.vnName}</span>
                          <strong>{v.chancePct}%</strong>
                        </div>
                      ))}
                    </div>

                    <div>
                      <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--text-on-light-muted)', marginBottom: 4 }}>
                        DI TRUYỀN TÍNH CÁCH
                      </div>
                      {preview.possiblePersonalities.map((p) => (
                        <div key={p.id} style={{ fontSize: 12.5, display: 'flex', justifyContent: 'space-between' }}>
                          <span>{p.vnName}</span>
                          <strong>{p.chancePct}%</strong>
                        </div>
                      ))}
                    </div>

                    <div>
                      <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--text-on-light-muted)', marginBottom: 4 }}>
                        ĐỘ HIẾM & ĐỘT BIẾN
                      </div>
                      {preview.rarityOdds.map((ro) => (
                        <div key={ro.rarity} style={{ fontSize: 12.5, display: 'flex', justifyContent: 'space-between' }}>
                          <span>Độ hiếm {ro.rarity}</span>
                          <strong>{ro.chancePct}%</strong>
                        </div>
                      ))}
                      <div style={{ fontSize: 12, color: '#1b6f5c', marginTop: 4 }}>
                        Cơ hội mang Tính cách ẩn: <strong>{preview.hiddenTraitChancePct}%</strong>
                      </div>
                    </div>
                  </div>

                  <div
                    style={{
                      marginTop: 14,
                      paddingTop: 12,
                      borderTop: '1px solid var(--border-ceramic)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      flexWrap: 'wrap',
                      gap: 10,
                    }}
                  >
                    <div style={{ display: 'flex', gap: 14, fontSize: 13 }}>
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                        <Coins size={15} color="#b7801f" />
                        Chi phí: <strong>{preview.costGold} Vàng</strong> (có {wallet.gold.toLocaleString('vi-VN')})
                      </span>
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                        <Leaf size={15} color="#2b9b8a" />
                        <strong>{preview.costEcology} Sinh thái</strong> (có {wallet.ecologyPoints})
                      </span>
                    </div>

                    <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                      <button
                        type="button"
                        className="btn btn-coral btn-sm"
                        disabled={
                          !preview.compatible ||
                          breeding ||
                          wallet.gold < preview.costGold ||
                          wallet.ecologyPoints < preview.costEcology
                        }
                        onClick={() => void handleStartBreeding(true)}
                        data-testid="start-breeding-egg-nest-btn"
                      >
                        <Sparkles size={15} />
                        <span>🥚 Thả Ổ Trứng Ấp Trong Bể (20s)</span>
                      </button>

                      <button
                        type="button"
                        className="btn btn-primary"
                        disabled={
                          !preview.compatible ||
                          breeding ||
                          wallet.gold < preview.costGold ||
                          wallet.ecologyPoints < preview.costEcology
                        }
                        onClick={() => void handleStartBreeding(false)}
                        data-testid="start-breeding-btn"
                      >
                        <Dna size={16} />
                        <span>{breeding ? 'Đang lai tạo & giải mã 8 gen...' : 'Nở Ngay (Phòng Lai)'}</span>
                      </button>
                    </div>
                  </div>
                </section>
              )}
            </div>
          )}

          {tab === 'history' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {records.length === 0 ? (
                <div style={{ padding: 28, textAlign: 'center', color: 'var(--text-on-light-muted)' }}>
                  Chưa có ca lai tạo nào. Hãy ghép đôi 1 cặp cá cùng loài để khởi tạo dòng giống riêng!
                </div>
              ) : (
                records.map((rec) => (
                  <div key={rec.id} className="ceramic-card" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
                    <div>
                      <div style={{ fontWeight: 700, fontSize: 14 }}>
                        {rec.fatherName} (♂) × {rec.motherName} (♀) — {rec.speciesVnName}
                      </div>
                      <div style={{ fontSize: 12, color: 'var(--text-on-light-secondary)', marginTop: 2 }}>
                        Hệ số cận huyết: {(rec.inbreedingCoeff * 100).toFixed(1)}% •{' '}
                        {new Date(rec.createdAt).toLocaleString('vi-VN')}
                      </div>
                    </div>
                    <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                      {rec.offspring.map((child) => (
                        <button
                          key={child.fishId}
                          type="button"
                          className="btn btn-ghost-light btn-sm"
                          onClick={() => onOpenFullDetail(child.fishId)}
                        >
                          <GitBranch size={13} />
                          <span>
                            {child.nickname} (F{child.generation} · {child.rarity})
                          </span>
                        </button>
                      ))}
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
