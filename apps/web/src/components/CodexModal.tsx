import { useEffect, useState } from 'react';
import { BookOpen, Fish, Gift, Lock, Sparkles, X } from 'lucide-react';
import type { FishCodexResponseDto, WalletDto } from '@thuytoc/shared-types';
import { HIDDEN_TRAITS_LIST, PERSONALITIES_LIST } from '@thuytoc/game-data';
import { api, ApiClientError } from '../services/api';
import { soundEngine } from '../services/audio';
import { getPersonalityGuideEntry } from '../utils/fishSkillDetails';
import { FishPortrait } from './FishPortrait';
import { StatusBadge } from './StatusBadge';

export type CodexTab = 'species' | 'personalities';

interface CodexModalProps {
  open: boolean;
  initialTab?: CodexTab;
  onClose: () => void;
  onWalletUpdated: (wallet: WalletDto) => void;
  onToast: (tone: 'ok' | 'warn' | 'error' | 'info', title: string, message?: string) => void;
}

export function CodexModal({
  open,
  initialTab = 'species',
  onClose,
  onWalletUpdated,
  onToast,
}: CodexModalProps) {
  const [tab, setTab] = useState<CodexTab>(initialTab);
  const [codex, setCodex] = useState<FishCodexResponseDto | null>(null);
  const [claiming, setClaiming] = useState<string | null>(null);

  useEffect(() => {
    if (open) setTab(initialTab);
  }, [initialTab, open]);

  const loadCodex = async () => {
    try {
      const data = await api.getFishCodex();
      setCodex(data);
    } catch (err: unknown) {
      onToast('error', 'Không thể tải Bách Khoa Thủy Tộc', err instanceof ApiClientError ? err.message : undefined);
    }
  };

  useEffect(() => {
    if (!open) return;
    void loadCodex();
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose, open]);

  if (!open) return null;

  const handleClaim = async (code: string) => {
    setClaiming(code);
    try {
      const res = await api.claimCodexMilestone(code);
      onWalletUpdated(res.wallet);
      soundEngine.playGachaChime(true);
      onToast(
        'ok',
        'Đã nhận thưởng Bách Khoa Thủy Tộc!',
        `+${res.rewards.gold} Vàng • +${res.rewards.jade} Ngọc • +${res.rewards.gachaTickets} Vé Gacha`,
      );
      await loadCodex();
    } catch (err: unknown) {
      onToast('error', 'Không thể nhận thưởng', err instanceof ApiClientError ? err.message : undefined);
    } finally {
      setClaiming(null);
    }
  };

  return (
    <div
      className="modal-backdrop"
      style={{ zIndex: 82 }}
      role="dialog"
      aria-modal="true"
      aria-label="Bách Khoa Thủy Tộc 15 Loài Cá & 12 Tính Cách"
      data-testid="codex-modal"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="ceramic-modal" style={{ maxWidth: 1080 }}>
        <div className="ceramic-header">
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
              <BookOpen size={22} color="#2b9b8a" />
              <h2 style={{ margin: 0, fontFamily: 'var(--font-display)', fontSize: 23 }}>
                Bách Khoa Thủy Tộc Việt Nam
              </h2>
              {codex && (
                <StatusBadge
                  surface="light"
                  tone="ok"
                  label={`${codex.discoveredSpeciesCount}/${codex.totalSpeciesCount} loài • ${codex.discoveredVariantsCount}/${codex.totalVariantsCount} biến thể (${codex.completionPct}%)`}
                />
              )}
            </div>
            <div style={{ fontSize: 12.5, color: 'var(--text-on-light-secondary)', marginTop: 4 }}>
              Từ điển sinh học 15 loài cá bản địa Việt Nam (45 biến thể) & Cẩm nang chi tiết 12 Tính Cách + 8 Tính Cách Ẩn
            </div>
          </div>
          <button
            type="button"
            className="btn btn-ghost-light btn-icon btn-sm"
            onClick={onClose}
            aria-label="Đóng Bách Khoa"
          >
            <X size={18} />
          </button>
        </div>

        {/* Ceramic Sub-Navigation Tabs */}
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
            className={`btn btn-sm ${tab === 'species' ? 'btn-primary' : 'btn-ghost-light'}`}
            onClick={() => setTab('species')}
            data-testid="codex-tab-species"
          >
            <Fish size={15} />
            <span>15 Loài Cá Việt (45 biến thể)</span>
          </button>
          <button
            type="button"
            className={`btn btn-sm ${tab === 'personalities' ? 'btn-primary' : 'btn-ghost-light'}`}
            onClick={() => setTab('personalities')}
            data-testid="codex-tab-personalities"
          >
            <Sparkles size={15} />
            <span>12 Tính Cách & 8 Tính Cách Ẩn</span>
          </button>
        </div>

        <div style={{ padding: '16px 24px', overflowY: 'auto', flex: 1, display: 'flex', flexDirection: 'column', gap: 16 }}>
          {tab === 'species' && (
            <>
              {/* Codex Milestone Rewards */}
              {codex && (
                <section style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: 10 }}>
                  {codex.milestones.map((m) => (
                    <div
                      key={m.code}
                      className="ceramic-card"
                      style={{
                        borderColor: m.unlocked && !m.claimed ? '#2b9b8a' : undefined,
                        display: 'flex',
                        flexDirection: 'column',
                        gap: 6,
                      }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6 }}>
                        <strong style={{ fontSize: 13 }}>{m.title}</strong>
                        <StatusBadge
                          surface="light"
                          tone={m.claimed ? 'ok' : m.unlocked ? 'warn' : 'info'}
                          label={m.claimed ? 'Đã nhận' : m.unlocked ? 'Đủ điều kiện' : `${codex.discoveredSpeciesCount}/${m.requiredSpecies}`}
                        />
                      </div>
                      <div style={{ fontSize: 11.5, color: '#1b6f5c', fontWeight: 600 }}>
                        +{m.rewards.gold} Vàng • +{m.rewards.jade} Ngọc • +{m.rewards.gachaTickets} Vé
                      </div>
                      {m.unlocked && !m.claimed && (
                        <button
                          type="button"
                          className="btn btn-primary btn-sm"
                          disabled={claiming === m.code}
                          onClick={() => void handleClaim(m.code)}
                          data-testid={`claim-codex-${m.code}`}
                        >
                          <Gift size={13} />
                          <span>{claiming === m.code ? 'Đang nhận...' : 'Nhận thưởng mốc'}</span>
                        </button>
                      )}
                    </div>
                  ))}
                </section>
              )}

              {/* 15 Species Encyclopedia Grid */}
              {!codex ? (
                <div style={{ padding: 28, textAlign: 'center', color: 'var(--text-on-light-muted)' }}>
                  Đang mở sổ Bách Khoa Thủy Tộc...
                </div>
              ) : (
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(230px, 1fr))', gap: 12 }}>
                  {codex.species.map((sp) => (
                    <article
                      key={sp.speciesId}
                      className="ceramic-card"
                      style={{
                        opacity: sp.discovered ? 1 : 0.72,
                        borderColor: sp.discovered ? '#2b9b8a' : 'var(--border-ceramic)',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: 8,
                      }}
                      data-testid={`codex-species-${sp.speciesId}`}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6 }}>
                        <strong style={{ fontSize: 14.5 }}>{sp.vnName}</strong>
                        {sp.discovered ? (
                          <StatusBadge surface="light" tone="ok" label={`Đã có (${sp.ownedCount})`} />
                        ) : (
                          <span style={{ fontSize: 11, color: 'var(--text-on-light-muted)', display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                            <Lock size={12} /> Chưa gặp
                          </span>
                        )}
                      </div>

                      <div
                        style={{
                          display: 'flex',
                          justifyContent: 'center',
                          padding: '6px 0',
                          borderRadius: 10,
                          background: sp.discovered
                            ? 'linear-gradient(180deg, #134a57 0%, #0a242e 100%)'
                            : 'linear-gradient(180deg, #27373c 0%, #172226 100%)',
                          filter: sp.discovered ? 'none' : 'brightness(0.18) saturate(0) opacity(0.55)',
                        }}
                      >
                        <FishPortrait
                          speciesId={sp.speciesId}
                          variantCode={sp.variants.find((v) => v.discovered)?.code ?? sp.variants[0]?.code}
                          alt={sp.vnName}
                          width={150}
                          height={96}
                        />
                      </div>

                      <div style={{ fontSize: 11.5, color: 'var(--text-on-light-muted)', fontStyle: 'italic' }}>
                        {sp.scientificName} • {sp.combatRole}
                      </div>

                      <div style={{ fontSize: 12, color: 'var(--text-on-light-secondary)', lineHeight: 1.45 }}>
                        {sp.bioInspiration}
                      </div>

                      <div style={{ fontSize: 11.5, color: '#1b6f5c' }}>
                        <Sparkles size={12} style={{ verticalAlign: 'middle', marginRight: 4 }} />
                        <strong>{sp.activeSkillName}</strong>
                      </div>

                      {/* 3 Color Variants Tracker */}
                      <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap', marginTop: 'auto', paddingTop: 4 }}>
                        {sp.variants.map((v) => (
                          <span
                            key={v.code}
                            style={{
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: 4,
                              fontSize: 10.5,
                              padding: '2px 7px',
                              borderRadius: 99,
                              background: v.discovered ? 'rgba(43, 155, 138, 0.14)' : 'rgba(0,0,0,0.06)',
                              border: v.discovered ? '1px solid #2b9b8a' : '1px solid transparent',
                              color: v.discovered ? '#13574c' : 'var(--text-on-light-muted)',
                              fontWeight: v.discovered ? 600 : 400,
                            }}
                          >
                            <span
                              style={{
                                width: 8,
                                height: 8,
                                borderRadius: '50%',
                                background: v.discovered ? v.primaryHex : '#9ca5a6',
                              }}
                            />
                            {v.vnName}
                          </span>
                        ))}
                      </div>
                    </article>
                  ))}
                </div>
              )}
            </>
          )}

          {tab === 'personalities' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }} data-testid="codex-personalities-panel">
              {/* System Overview */}
              <section
                className="ceramic-card"
                style={{ background: '#eef6f3', borderColor: '#8ecbc0' }}
              >
                <strong style={{ fontSize: 14, color: '#13574c' }}>
                  Cơ chế Hệ thống Tính Cách trong THỦY TỘC (Không chỉ là nhãn hiển thị!)
                </strong>
                <div style={{ fontSize: 12.5, color: 'var(--text-on-light-secondary)', lineHeight: 1.55, marginTop: 6 }}>
                  Mỗi cá thể mang <strong>1 Tính cách Chính bẩm sinh</strong> (tác động mạnh trực tiếp đến Đấu trường, Triển lãm, Chăm sóc & hành vi bơi 2.5D),{' '}
                  <strong>1 Tính cách Phụ</strong> (hỗ trợ hòa hợp đàn và có thể di truyền lặn sang thế hệ F(n+1)),{' '}
                  <strong>Khí chất 2 trục</strong> (biến đổi dần trong phạm vi ±45 theo cách chăm sóc), và cơ hội mang{' '}
                  <strong>Tính cách Ẩn</strong> ở mọi độ hiếm <code>N → UR</code>!
                </div>
              </section>

              {/* 12 Base Personalities Detailed Grid */}
              <div>
                <h3 className="ceramic-section-title" style={{ fontSize: 15, marginBottom: 10 }}>
                  12 Tính Cách Cơ Bản & Tác Động Chi Tiết
                </h3>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(300px, 1fr))', gap: 12 }}>
                  {PERSONALITIES_LIST.map((p) => {
                    const g = getPersonalityGuideEntry(p.personalityId);
                    return (
                      <article
                        key={p.personalityId}
                        className="ceramic-card"
                        style={{ display: 'flex', flexDirection: 'column', gap: 7 }}
                        data-testid={`codex-personality-${p.personalityId}`}
                      >
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6 }}>
                          <strong style={{ fontSize: 15, color: '#13574c' }}>{g.vnName}</strong>
                          <span style={{ fontSize: 11.5, color: 'var(--text-on-light-muted)', fontWeight: 600 }}>
                            {g.enName}
                          </span>
                        </div>
                        <p style={{ margin: 0, fontSize: 12, color: 'var(--text-on-light-secondary)', lineHeight: 1.45 }}>
                          {g.shortDesc}
                        </p>
                        <div
                          style={{
                            padding: '8px 10px',
                            borderRadius: 9,
                            background: '#f6f1e7',
                            border: '1px solid #e2d7c3',
                            fontSize: 11.5,
                            lineHeight: 1.5,
                            display: 'flex',
                            flexDirection: 'column',
                            gap: 4,
                          }}
                        >
                          <div>⚔ <strong>Đấu trường:</strong> {g.battleImpact}</div>
                          <div>🏆 <strong>Triển lãm:</strong> {g.exhibitionImpact}</div>
                          <div>🍽 <strong>Chăm sóc:</strong> {g.careImpact}</div>
                          <div>🌊 <strong>Bể 2.5D:</strong> {g.tankBehavior}</div>
                        </div>
                      </article>
                    );
                  })}
                </div>
              </div>

              {/* 8 Hidden Traits Section */}
              <div>
                <h3 className="ceramic-section-title" style={{ fontSize: 15, marginBottom: 10, display: 'flex', alignItems: 'center', gap: 6 }}>
                  <Sparkles size={15} color="#b7801f" />
                  <span>8 Tính Cách Ẩn Tiềm Tàng (Xuất hiện ở cả cá N / R / SR / SSR / UR)</span>
                </h3>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(240px, 1fr))', gap: 10 }}>
                  {HIDDEN_TRAITS_LIST.map((ht) => (
                    <article
                      key={ht.traitId}
                      className="ceramic-card"
                      style={{ background: '#fcf8ee', borderColor: '#e2cca0', display: 'flex', flexDirection: 'column', gap: 5 }}
                    >
                      <strong style={{ fontSize: 13.5, color: '#8a5b0c' }}>✦ {ht.vnName}</strong>
                      <div style={{ fontSize: 12, color: 'var(--text-on-light-primary)', fontWeight: 600 }}>
                        {ht.description}
                      </div>
                      <div style={{ fontSize: 11.5, color: 'var(--text-on-light-muted)', lineHeight: 1.4 }}>
                        Cách khai mở: {ht.unlockHint}
                      </div>
                    </article>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
