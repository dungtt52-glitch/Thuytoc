import { useEffect, useState } from 'react';
import { CalendarHeart, CheckCircle2, Gift, ScrollText, X } from 'lucide-react';
import type { GameEventDto, QuestItemDto, WalletDto } from '@thuytoc/shared-types';
import { api, ApiClientError } from '../services/api';
import { soundEngine } from '../services/audio';
import { StatusBadge } from './StatusBadge';

interface QuestsModalProps {
  open: boolean;
  onClose: () => void;
  onWalletUpdated: (wallet: WalletDto) => void;
  onToast: (tone: 'ok' | 'warn' | 'error' | 'info', title: string, message?: string) => void;
}

export function QuestsModal({
  open,
  onClose,
  onWalletUpdated,
  onToast,
}: QuestsModalProps) {
  const [tab, setTab] = useState<'quests' | 'events'>('quests');
  const [quests, setQuests] = useState<QuestItemDto[]>([]);
  const [events, setEvents] = useState<GameEventDto[]>([]);
  const [claimingId, setClaimingId] = useState<string | null>(null);

  const loadQuests = async () => {
    try {
      const [qData, evData] = await Promise.all([api.listQuests(), api.listEvents()]);
      setQuests(qData);
      setEvents(evData);
    } catch (err: unknown) {
      onToast('error', 'Không thể tải Nhiệm vụ & Sự kiện', err instanceof ApiClientError ? err.message : undefined);
    }
  };

  useEffect(() => {
    if (!open) return;
    void loadQuests();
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

  const handleClaim = async (questId: string) => {
    setClaimingId(questId);
    try {
      const res = await api.claimQuest(questId);
      onWalletUpdated(res.wallet);
      soundEngine.playBubbleShimmer();
      onToast('ok', 'Đã nhận thưởng Nhiệm vụ!', 'Tài nguyên đã được cộng nguyên tử vào ví.');
      await loadQuests();
    } catch (err: unknown) {
      onToast('error', 'Chưa thể nhận thưởng', err instanceof ApiClientError ? err.message : undefined);
    } finally {
      setClaimingId(null);
    }
  };

  const handleClaimEvent = async (code: string) => {
    setClaimingId(code);
    try {
      const res = await api.claimEvent(code);
      onWalletUpdated(res.wallet);
      soundEngine.playGachaChime(true);
      onToast(
        'ok',
        'Đã nhận Quà Lễ Hội Thủy Tộc!',
        `+${res.rewards.gold} Vàng • +${res.rewards.jade} Ngọc • +${res.rewards.gachaTickets} Vé Gacha`,
      );
      await loadQuests();
    } catch (err: unknown) {
      onToast('error', 'Không thể nhận quà sự kiện', err instanceof ApiClientError ? err.message : undefined);
    } finally {
      setClaimingId(null);
    }
  };

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="Nhiệm vụ Nghệ nhân"
      data-testid="quests-modal"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="ceramic-modal" style={{ maxWidth: 740 }}>
        <div className="ceramic-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <ScrollText size={22} color="#2b9b8a" />
            <div>
              <h2 style={{ margin: 0, fontFamily: 'var(--font-display)', fontSize: 22 }}>
                Nhiệm Vụ Hàng Ngày & Cột Mốc
              </h2>
              <div style={{ fontSize: 12.5, color: 'var(--text-on-light-secondary)' }}>
                Nguồn thu Vàng, Ngọc & Vé Gacha minh bạch cho mọi nghệ nhân (không Pay-to-Win)
              </div>
            </div>
          </div>
          <button
            type="button"
            className="btn btn-ghost-light btn-icon btn-sm"
            onClick={onClose}
            aria-label="Đóng Nhiệm vụ"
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
          }}
        >
          <button
            type="button"
            className={`btn btn-sm ${tab === 'quests' ? 'btn-primary' : 'btn-ghost-light'}`}
            onClick={() => setTab('quests')}
          >
            <ScrollText size={14} />
            <span>Nhiệm vụ ({quests.length})</span>
          </button>
          <button
            type="button"
            className={`btn btn-sm ${tab === 'events' ? 'btn-primary' : 'btn-ghost-light'}`}
            onClick={() => setTab('events')}
            data-testid="quests-tab-events"
          >
            <CalendarHeart size={14} />
            <span>Sự kiện mùa ({events.length})</span>
          </button>
        </div>

        <div style={{ padding: '16px 24px', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 10 }}>
          {tab === 'events' ? (
            events.map((ev) => (
              <div
                key={ev.code}
                className="ceramic-card"
                style={{ borderLeft: `4px solid ${ev.themeColor}`, display: 'flex', flexDirection: 'column', gap: 8 }}
                data-testid={`event-card-${ev.code}`}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
                  <strong style={{ fontSize: 16, fontFamily: 'var(--font-display)' }}>{ev.title}</strong>
                  <StatusBadge surface="light" tone={ev.claimed ? 'ok' : 'warn'} label={ev.claimed ? 'Đã nhận quà' : 'Đang diễn ra'} />
                </div>
                <div style={{ fontSize: 13, color: 'var(--text-on-light-secondary)', lineHeight: 1.45 }}>
                  {ev.subtitle}
                </div>
                <div style={{ fontSize: 12.5, color: '#1b6f5c', fontWeight: 600 }}>
                  🎁 {ev.bonusSummary}
                </div>
                <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                  {!ev.claimed && (
                    <button
                      type="button"
                      className="btn btn-primary btn-sm"
                      disabled={claimingId === ev.code}
                      onClick={() => void handleClaimEvent(ev.code)}
                      data-testid={`claim-event-${ev.code}`}
                    >
                      <Gift size={14} />
                      <span>{claimingId === ev.code ? 'Đang nhận...' : 'Nhận Quà Lễ Hội'}</span>
                    </button>
                  )}
                </div>
              </div>
            ))
          ) : (
            quests.map((q) => {
            const rewardParts: string[] = [];
            if (q.rewards.gold) rewardParts.push(`+${q.rewards.gold} Vàng`);
            if (q.rewards.jade) rewardParts.push(`+${q.rewards.jade} Ngọc`);
            if (q.rewards.gachaTickets) rewardParts.push(`+${q.rewards.gachaTickets} Vé Gacha`);
            if (q.rewards.ecologyPoints) rewardParts.push(`+${q.rewards.ecologyPoints} Sinh thái`);
            if (q.rewards.prestigePoints) rewardParts.push(`+${q.rewards.prestigePoints} Danh vọng`);

            return (
              <div
                key={q.questId}
                className="ceramic-card"
                style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}
                data-testid={`quest-item-${q.questId}`}
              >
                <div style={{ flex: 1, minWidth: 240 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <StatusBadge
                      surface="light"
                      tone={q.questType === 'DAILY' ? 'info' : 'warn'}
                      label={q.questType === 'DAILY' ? 'Hàng ngày' : 'Cột mốc'}
                    />
                    <strong style={{ fontSize: 14.5 }}>{q.title}</strong>
                  </div>
                  <div style={{ fontSize: 12.5, color: 'var(--text-on-light-secondary)', marginTop: 4 }}>
                    {q.description}
                  </div>
                  <div style={{ fontSize: 12, color: '#1b6f5c', fontWeight: 600, marginTop: 4 }}>
                    Thưởng: {rewardParts.join(' • ')}
                  </div>
                  <div className="stat-track stat-track-light" style={{ marginTop: 6, maxWidth: 260 }}>
                    <div
                      className="stat-fill"
                      style={{
                        width: `${Math.min(100, (q.progress / q.targetCount) * 100)}%`,
                        background: q.status === 'CLAIMED' ? '#7f9fa6' : '#2b9b8a',
                      }}
                    />
                  </div>
                </div>

                <div>
                  {q.status === 'CLAIMED' ? (
                    <StatusBadge surface="light" tone="ok" label="Đã nhận" />
                  ) : q.status === 'COMPLETED' ? (
                    <button
                      type="button"
                      className="btn btn-primary btn-sm"
                      disabled={claimingId === q.questId}
                      onClick={() => void handleClaim(q.questId)}
                      data-testid={`claim-quest-${q.questId}`}
                    >
                      <Gift size={14} />
                      <span>{claimingId === q.questId ? 'Đang nhận...' : 'Nhận thưởng'}</span>
                    </button>
                  ) : (
                    <span className="tabular" style={{ fontSize: 13, fontWeight: 700, color: 'var(--text-on-light-muted)', display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                      <CheckCircle2 size={14} />
                      {q.progress}/{q.targetCount}
                    </span>
                  )}
                </div>
              </div>
            );
          })
          )}
        </div>
      </div>
    </div>
  );
}
