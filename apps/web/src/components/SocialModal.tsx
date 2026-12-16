import { useEffect, useState } from 'react';
import {
  Award,
  Check,
  Crown,
  Eye,
  Gift,
  LogOut,
  Search,
  Shield,
  Sparkles,
  Swords,
  Trophy,
  User,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import type {
  AquariumDetailDto,
  ExhibitionResultDto,
  FishDto,
  FriendItemDto,
  GuildDetailDto,
  GuildSummaryDto,
  LeaderboardEntryDto,
  PlayerMeDto,
  PublicPlayerSummaryDto,
  WalletDto,
} from '@thuytoc/shared-types';
import { api, ApiClientError } from '../services/api';
import { soundEngine } from '../services/audio';
import { FishPortrait } from './FishPortrait';
import { RarityBadge } from './RarityBadge';
import { StatusBadge } from './StatusBadge';

interface SocialModalProps {
  open: boolean;
  player: PlayerMeDto;
  onClose: () => void;
  onWalletUpdated: (wallet: WalletDto) => void;
  onProfileUpdated: (displayName: string, bio: string) => void;
  onChallengePlayer: (userId: string) => void;
  onVisitFriend25D: (visit: {
    owner: {
      userId: string;
      username: string;
      displayName: string;
      title: string;
      pvpElo: number;
      level: number;
    };
    aquarium: AquariumDetailDto;
  }) => void;
  onToast: (tone: 'ok' | 'warn' | 'error' | 'info', title: string, message?: string) => void;
}

interface VisitedTankState {
  owner: {
    userId: string;
    username: string;
    displayName: string;
    title: string;
    pvpElo: number;
    level: number;
  };
  aquarium: {
    id: string;
    name: string;
    capacityLiters: number;
    temperatureC: number;
    waterQuality: number;
    ecologyScore: number;
    fish: FishDto[];
  };
}

export function SocialModal({
  open,
  player,
  onClose,
  onWalletUpdated,
  onProfileUpdated,
  onChallengePlayer,
  onVisitFriend25D,
  onToast,
}: SocialModalProps) {
  const [tab, setTab] = useState<'friends' | 'exhibition' | 'guilds' | 'ranking' | 'profile'>('friends');
  const [searchText, setSearchText] = useState('');
  const [players, setPlayers] = useState<PublicPlayerSummaryDto[]>([]);
  const [friends, setFriends] = useState<FriendItemDto[]>([]);
  const [visited, setVisited] = useState<VisitedTankState | null>(null);
  const [lbCategory, setLbCategory] = useState<'elo' | 'ecology' | 'collection' | 'exhibition'>('elo');
  const [leaderboard, setLeaderboard] = useState<LeaderboardEntryDto[]>([]);

  // Phase 4: Fish Exhibition state
  const [myFish, setMyFish] = useState<FishDto[]>([]);
  const [exhResult, setExhResult] = useState<ExhibitionResultDto | null>(null);
  const [busyExhId, setBusyExhId] = useState<string | null>(null);

  // Phase 4: Guilds state
  const [guilds, setGuilds] = useState<GuildSummaryDto[]>([]);
  const [myGuild, setMyGuild] = useState<GuildDetailDto | null>(null);
  const [guildName, setGuildName] = useState('');
  const [guildTag, setGuildTag] = useState('');
  const [busyGuild, setBusyGuild] = useState(false);

  const [draftDisplayName, setDraftDisplayName] = useState(player.displayName);
  const [draftBio, setDraftBio] = useState(player.bio ?? '');
  const [savingProfile, setSavingProfile] = useState(false);

  const loadSocial = async () => {
    try {
      const [pl, fr] = await Promise.all([api.searchPlayers(searchText), api.listFriends()]);
      setPlayers(pl);
      setFriends(fr);
    } catch (err: unknown) {
      onToast('error', 'Không thể tải danh sách cộng đồng', err instanceof ApiClientError ? err.message : undefined);
    }
  };

  const loadGuilds = async () => {
    try {
      const [all, mine] = await Promise.all([api.listGuilds(), api.getMyGuild()]);
      setGuilds(all);
      setMyGuild(mine);
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    if (!open) return;
    setVisited(null);
    setExhResult(null);
    setDraftDisplayName(player.displayName);
    setDraftBio(player.bio ?? '');
    void loadSocial();
    api.listMyFish().then(setMyFish).catch(() => undefined);
    void loadGuilds();
  }, [open]);

  useEffect(() => {
    if (!open || tab !== 'ranking') return;
    api
      .getLeaderboard(lbCategory)
      .then(setLeaderboard)
      .catch(() => undefined);
  }, [lbCategory, open, tab]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose, open]);

  if (!open) return null;

  const handleAddFriend = async (userId: string) => {
    try {
      const res = await api.sendFriendRequest(userId);
      onToast(
        'ok',
        res.status === 'ACCEPTED' ? 'Đã trở thành bạn bè!' : 'Đã gửi lời mời kết bạn!',
      );
      await loadSocial();
    } catch (err: unknown) {
      onToast('error', 'Không thể gửi lời mời', err instanceof ApiClientError ? err.message : undefined);
    }
  };

  const handleRespond = async (friendshipId: string, accept: boolean) => {
    try {
      await api.respondFriendRequest(friendshipId, accept);
      onToast('ok', accept ? 'Đã chấp nhận kết bạn!' : 'Đã từ chối lời mời.');
      await loadSocial();
    } catch (err: unknown) {
      onToast('error', 'Thao tác thất bại', err instanceof ApiClientError ? err.message : undefined);
    }
  };

  const handleVisitTank = async (userId: string) => {
    try {
      const data = await api.visitPlayerAquarium(userId);
      if (data.aquariumDetail) {
        onClose();
        onVisitFriend25D({ owner: data.owner, aquarium: data.aquariumDetail });
      } else {
        setVisited(data);
      }
    } catch (err: unknown) {
      onToast('error', 'Không thể thăm hồ', err instanceof ApiClientError ? err.message : undefined);
    }
  };

  const handleEnterExhibition = async (fishId: string) => {
    setBusyExhId(fishId);
    try {
      const res = await api.enterExhibition(fishId);
      setExhResult(res);
      onWalletUpdated(res.wallet);
      soundEngine.playGachaChime(res.breakdown.grade === 'S+' || res.breakdown.grade === 'S');
      onToast(
        'ok',
        `Hạng ${res.breakdown.grade} (${res.breakdown.totalScore} điểm Triển lãm)!`,
        `Nhận +${res.rewards.gold} Vàng & +${res.rewards.prestigePoints} Danh vọng.`,
      );
    } catch (err: unknown) {
      onToast('error', 'Không thể dự thi Triển lãm', err instanceof ApiClientError ? err.message : undefined);
    } finally {
      setBusyExhId(null);
    }
  };

  const handleCreateGuild = async () => {
    if (!guildName.trim() || !guildTag.trim()) return;
    setBusyGuild(true);
    try {
      const res = await api.createGuild(guildName, guildTag);
      onWalletUpdated(res.wallet);
      setMyGuild(res.guild);
      setGuildName('');
      setGuildTag('');
      onToast('ok', `Đã thành lập Bang hội [${res.guild?.tag}] ${res.guild?.name}!`);
      await loadGuilds();
    } catch (err: unknown) {
      onToast('error', 'Không thể lập Bang hội', err instanceof ApiClientError ? err.message : undefined);
    } finally {
      setBusyGuild(false);
    }
  };

  const handleJoinGuild = async (guildId: string) => {
    setBusyGuild(true);
    try {
      const joined = await api.joinGuild(guildId);
      setMyGuild(joined);
      onToast('ok', `Đã gia nhập Bang hội ${joined?.name}!`);
      await loadGuilds();
    } catch (err: unknown) {
      onToast('error', 'Không thể gia nhập Bang hội', err instanceof ApiClientError ? err.message : undefined);
    } finally {
      setBusyGuild(false);
    }
  };

  const handleLeaveGuild = async () => {
    setBusyGuild(true);
    try {
      await api.leaveGuild();
      setMyGuild(null);
      onToast('info', 'Bạn đã rời khỏi Bang hội.');
      await loadGuilds();
    } catch (err: unknown) {
      onToast('error', 'Rời bang thất bại', err instanceof ApiClientError ? err.message : undefined);
    } finally {
      setBusyGuild(false);
    }
  };

  const handleGiftFood = async (userId: string) => {
    try {
      const res = await api.giftFoodToFriendTank(userId);
      onWalletUpdated(res.wallet);
      onToast(
        'ok',
        'Đã tặng thức ăn cho hồ bạn!',
        `Nhận +${res.rewardEcology} Sinh thái & +${res.rewardPrestige} Danh vọng.`,
      );
      await loadSocial();
    } catch (err: unknown) {
      onToast('error', 'Không thể tặng thức ăn', err instanceof ApiClientError ? err.message : undefined);
    }
  };

  const handleSaveProfile = async () => {
    setSavingProfile(true);
    try {
      const res = await api.updateMyProfile({ displayName: draftDisplayName, bio: draftBio });
      onProfileUpdated(res.displayName, res.bio);
      onToast('ok', 'Đã cập nhật Hồ sơ Nghệ nhân!');
    } catch (err: unknown) {
      onToast('error', 'Cập nhật thất bại', err instanceof ApiClientError ? err.message : undefined);
    } finally {
      setSavingProfile(false);
    }
  };

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="Cộng đồng, Bảng xếp hạng và Hồ sơ Nghệ nhân"
      data-testid="social-modal"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="ceramic-modal" style={{ maxWidth: 960 }}>
        <div className="ceramic-header">
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <Users size={22} color="#2b9b8a" />
              <h2 style={{ margin: 0, fontFamily: 'var(--font-display)', fontSize: 23 }}>
                Cộng Đồng Thủy Tộc, Xếp Hạng & Hồ Sơ
              </h2>
            </div>
            <div style={{ fontSize: 12.5, color: 'var(--text-on-light-secondary)', marginTop: 4 }}>
              Kết bạn thật, thăm hồ cá công khai, tặng thức ăn, thách đấu PvP & tranh tài Bảng xếp hạng
            </div>
          </div>
          <button
            type="button"
            className="btn btn-ghost-light btn-icon btn-sm"
            onClick={onClose}
            aria-label="Đóng Cộng đồng"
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
            className={`btn btn-sm ${tab === 'friends' ? 'btn-primary' : 'btn-ghost-light'}`}
            onClick={() => setTab('friends')}
          >
            <Users size={14} />
            <span>Bạn bè & Thăm bể 2.5D ({friends.length})</span>
          </button>
          <button
            type="button"
            className={`btn btn-sm ${tab === 'exhibition' ? 'btn-primary' : 'btn-ghost-light'}`}
            onClick={() => setTab('exhibition')}
            data-testid="social-tab-exhibition"
          >
            <Award size={14} />
            <span>Triển Lãm Cá Đẹp</span>
          </button>
          <button
            type="button"
            className={`btn btn-sm ${tab === 'guilds' ? 'btn-primary' : 'btn-ghost-light'}`}
            onClick={() => setTab('guilds')}
            data-testid="social-tab-guilds"
          >
            <Shield size={14} />
            <span>Bang Hội ({guilds.length})</span>
          </button>
          <button
            type="button"
            className={`btn btn-sm ${tab === 'ranking' ? 'btn-primary' : 'btn-ghost-light'}`}
            onClick={() => setTab('ranking')}
            data-testid="social-tab-ranking"
          >
            <Trophy size={14} />
            <span>Xếp Hạng</span>
          </button>
          <button
            type="button"
            className={`btn btn-sm ${tab === 'profile' ? 'btn-primary' : 'btn-ghost-light'}`}
            onClick={() => setTab('profile')}
            data-testid="social-tab-profile"
          >
            <User size={14} />
            <span>Hồ sơ</span>
          </button>
        </div>

        <div style={{ padding: '18px 24px', overflowY: 'auto', flex: 1 }}>
          {tab === 'friends' && visited ? (
            /* VISITED PUBLIC AQUARIUM VIEW */
            <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }} data-testid="visited-aquarium-view">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
                <div>
                  <h3 style={{ margin: 0, fontFamily: 'var(--font-display)', fontSize: 21 }}>
                    {visited.aquarium.name} — {visited.owner.displayName}
                  </h3>
                  <div style={{ fontSize: 12.5, color: 'var(--text-on-light-secondary)' }}>
                    @{visited.owner.username} • ELO {visited.owner.pvpElo} • Nước {visited.aquarium.waterQuality}% •
                    Sinh thái {visited.aquarium.ecologyScore}
                  </div>
                </div>
                <div style={{ display: 'flex', gap: 8 }}>
                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    onClick={() => void handleGiftFood(visited.owner.userId)}
                    data-testid="visit-gift-food-btn"
                  >
                    <Gift size={14} />
                    <span>Tặng thức ăn (+10 Sinh thái)</span>
                  </button>
                  <button
                    type="button"
                    className="btn btn-coral btn-sm"
                    onClick={() => {
                      onClose();
                      onChallengePlayer(visited.owner.userId);
                    }}
                  >
                    <Swords size={14} />
                    <span>Thách đấu PvP</span>
                  </button>
                  <button
                    type="button"
                    className="btn btn-ghost-light btn-sm"
                    onClick={() => setVisited(null)}
                  >
                    Quay lại
                  </button>
                </div>
              </div>

              <div className="collection-grid">
                {visited.aquarium.fish.map((f) => (
                  <div key={f.fishId} className="ceramic-card" style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                      <strong>{f.nickname}</strong>
                      <RarityBadge rarity={f.rarity} />
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'center', padding: 6, borderRadius: 10, background: '#0e3440' }}>
                      <FishPortrait
                        speciesId={f.speciesId}
                        variantCode={f.genetics.variantCode}
                        alt={f.nickname}
                        width={132}
                        height={84}
                      />
                    </div>
                    <div style={{ fontSize: 12, color: 'var(--text-on-light-secondary)' }}>
                      {f.speciesVnName} • {f.personality.primaryVnName} • F{f.generation}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ) : tab === 'friends' ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
              {/* Search bar */}
              <div style={{ display: 'flex', gap: 8 }}>
                <input
                  type="text"
                  className="input-light"
                  placeholder="Tìm kiếm nghệ nhân theo tên tài khoản..."
                  value={searchText}
                  onChange={(e) => setSearchText(e.target.value)}
                />
                <button type="button" className="btn btn-primary btn-sm" onClick={() => void loadSocial()}>
                  <Search size={14} />
                  <span>Tìm</span>
                </button>
              </div>

              {/* Existing friends / incoming requests */}
              {friends.length > 0 && (
                <section className="ceramic-card">
                  <h3 className="ceramic-section-title">Danh sách Bạn bè & Lời mời</h3>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                    {friends.map((fr) => (
                      <div
                        key={fr.friendshipId}
                        style={{
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'center',
                          gap: 8,
                          padding: '8px 10px',
                          borderRadius: 8,
                          background: '#f5f0e6',
                          flexWrap: 'wrap',
                        }}
                      >
                        <div>
                          <strong>{fr.displayName}</strong>{' '}
                          <span style={{ fontSize: 12, color: 'var(--text-on-light-muted)' }}>
                            @{fr.username} • ELO {fr.pvpElo}
                          </span>
                        </div>
                        <div style={{ display: 'flex', gap: 6 }}>
                          {fr.isIncoming ? (
                            <>
                              <button
                                type="button"
                                className="btn btn-primary btn-sm"
                                onClick={() => void handleRespond(fr.friendshipId, true)}
                              >
                                <Check size={13} /> Chấp nhận
                              </button>
                              <button
                                type="button"
                                className="btn btn-ghost-light btn-sm"
                                onClick={() => void handleRespond(fr.friendshipId, false)}
                              >
                                Từ chối
                              </button>
                            </>
                          ) : fr.status === 'PENDING' ? (
                            <StatusBadge surface="light" tone="warn" label="Đang chờ duyệt" />
                          ) : (
                            <>
                              <button
                                type="button"
                                className="btn btn-ghost-light btn-sm"
                                onClick={() => void handleVisitTank(fr.userId)}
                              >
                                <Eye size={13} /> Thăm hồ
                              </button>
                              <button
                                type="button"
                                className="btn btn-coral btn-sm"
                                onClick={() => {
                                  onClose();
                                  onChallengePlayer(fr.userId);
                                }}
                              >
                                <Swords size={13} /> Thách đấu
                              </button>
                            </>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </section>
              )}

              {/* Discovered real players */}
              <section className="ceramic-card">
                <h3 className="ceramic-section-title">Cộng đồng Nghệ nhân Thủy Tộc ({players.length})</h3>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                  {players.map((p) => (
                    <div
                      key={p.userId}
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        gap: 8,
                        padding: '8px 10px',
                        borderRadius: 8,
                        background: '#f5f0e6',
                        flexWrap: 'wrap',
                      }}
                    >
                      <div>
                        <strong>{p.displayName}</strong>{' '}
                        <span style={{ fontSize: 12, color: 'var(--text-on-light-muted)' }}>
                          @{p.username} • {p.fishCount} cá • ELO {p.pvpElo} • Sinh thái {p.aquariumEcologyScore}
                        </span>
                      </div>
                      <div style={{ display: 'flex', gap: 6 }}>
                        <button
                          type="button"
                          className="btn btn-ghost-light btn-sm"
                          onClick={() => void handleVisitTank(p.userId)}
                          data-testid={`visit-player-${p.username}`}
                        >
                          <Eye size={13} /> Thăm hồ
                        </button>
                        {p.friendStatus === 'NONE' && (
                          <button
                            type="button"
                            className="btn btn-primary btn-sm"
                            onClick={() => void handleAddFriend(p.userId)}
                          >
                            <UserPlus size={13} /> Kết bạn
                          </button>
                        )}
                        <button
                          type="button"
                          className="btn btn-coral btn-sm"
                          onClick={() => {
                            onClose();
                            onChallengePlayer(p.userId);
                          }}
                        >
                          <Swords size={13} /> Đấu
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </section>
            </div>
          ) : tab === 'exhibition' ? (
            /* FISH BEAUTY EXHIBITION CONTEST (PHẦN 4A) */
            <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }} data-testid="exhibition-panel">
              {exhResult && (
                <div
                  className="ceramic-card"
                  style={{ borderColor: '#2b9b8a', background: '#f1f8f5' }}
                  data-testid="exhibition-result-card"
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
                    <div>
                      <div style={{ fontFamily: 'var(--font-display)', fontSize: 20, fontWeight: 700, color: '#14584b' }}>
                        🏅 Hạng {exhResult.breakdown.grade} — {exhResult.breakdown.totalScore} Điểm Triển Lãm!
                      </div>
                      <div style={{ fontSize: 12.5, color: 'var(--text-on-light-secondary)', marginTop: 3 }}>
                        {exhResult.fishNickname} ({exhResult.speciesVnName}) • {exhResult.breakdown.personalityNote}
                      </div>
                    </div>
                    <StatusBadge
                      surface="light"
                      tone={exhResult.rewardCapped ? 'warn' : 'ok'}
                      label={
                        exhResult.rewardCapped
                          ? `Hết lượt thưởng hôm nay (${exhResult.dailyRewardedCount ?? 3}/${exhResult.dailyRewardLimit ?? 3}) • Đã lưu điểm BXH`
                          : `+${exhResult.rewards.gold} Vàng • +${exhResult.rewards.prestigePoints} Danh vọng (${exhResult.dailyRewardedCount ?? 1}/${exhResult.dailyRewardLimit ?? 3} lượt/ngày)`
                      }
                    />
                  </div>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(120px, 1fr))', gap: 8, marginTop: 10, fontSize: 12 }}>
                    <div>Ngoại hình & Biến thể: <strong>{exhResult.breakdown.rarityBeautyPts}</strong></div>
                    <div>Sắc tố & Thể trạng: <strong>{exhResult.breakdown.vibrancyConditionPts}</strong></div>
                    <div>Gắn kết & Sinh thái: <strong>{exhResult.breakdown.bondHarmonyPts}</strong></div>
                    <div>Huyết thống & Gen: <strong>{exhResult.breakdown.geneticsLineagePts}</strong></div>
                    <div>Hiệu ứng Tính cách: <strong>{exhResult.breakdown.personalityBonusPts >= 0 ? '+' : ''}{exhResult.breakdown.personalityBonusPts}</strong></div>
                  </div>
                </div>
              )}

              <div className="collection-grid">
                {myFish.slice(0, 12).map((f) => (
                  <div key={f.fishId} className="ceramic-card" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <strong>{f.nickname}</strong>
                      <RarityBadge rarity={f.rarity} />
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'center', padding: 6, borderRadius: 10, background: '#0e3440' }}>
                      <FishPortrait speciesId={f.speciesId} variantCode={f.genetics.variantCode} alt={f.nickname} width={128} height={80} />
                    </div>
                    <div style={{ fontSize: 12, color: 'var(--text-on-light-secondary)' }}>
                      {f.speciesVnName} • <strong>{f.personality.primaryVnName}</strong> • Sắc tố {Math.round(f.colorVibrancy)}
                    </div>
                    <button
                      type="button"
                      className="btn btn-primary btn-sm"
                      disabled={busyExhId !== null}
                      onClick={() => void handleEnterExhibition(f.fishId)}
                      data-testid={`exhibition-enter-${f.fishId}`}
                    >
                      <Sparkles size={14} />
                      <span>{busyExhId === f.fishId ? 'Đang chấm điểm...' : 'Dự thi Triển lãm'}</span>
                    </button>
                  </div>
                ))}
              </div>
            </div>
          ) : tab === 'guilds' ? (
            /* VIETNAMESE AQUARIST GUILDS */
            <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }} data-testid="guilds-panel">
              {myGuild ? (
                <div className="ceramic-card" style={{ borderColor: '#2b9b8a' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
                    <div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        <Crown size={18} color="#c28e26" />
                        <strong style={{ fontSize: 18, fontFamily: 'var(--font-display)' }}>
                          [{myGuild.tag}] {myGuild.name}
                        </strong>
                        <StatusBadge surface="light" tone="ok" label={`Bang Cấp ${myGuild.level}`} />
                      </div>
                      <div style={{ fontSize: 12.5, color: 'var(--text-on-light-secondary)', marginTop: 4 }}>
                        Bang chủ: {myGuild.leaderName} • {myGuild.memberCount}/30 thành viên • Tổng Danh vọng: {myGuild.totalPrestige}
                      </div>
                    </div>
                    <button
                      type="button"
                      className="btn btn-ghost-light btn-sm"
                      disabled={busyGuild}
                      onClick={() => void handleLeaveGuild()}
                    >
                      <LogOut size={14} /> Rời bang
                    </button>
                  </div>

                  <div style={{ display: 'flex', flexDirection: 'column', gap: 6, marginTop: 12 }}>
                    {myGuild.members.map((m) => (
                      <div key={m.userId} style={{ display: 'flex', justifyContent: 'space-between', padding: '7px 10px', borderRadius: 8, background: '#f5f0e6', fontSize: 13 }}>
                        <span>
                          <strong>{m.displayName}</strong> {m.isLeader ? '👑 Bang chủ' : ''} (@{m.username})
                        </span>
                        <span className="tabular">ELO {m.pvpElo} • Danh vọng {m.prestigeScore}</span>
                      </div>
                    ))}
                  </div>
                </div>
              ) : (
                <div className="ceramic-card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                  <h3 className="ceramic-section-title" style={{ margin: 0 }}>
                    Thành Lập Hội Quán / Bang Hội Thủy Tộc (300 Vàng)
                  </h3>
                  <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr auto', gap: 8 }}>
                    <input
                      type="text"
                      className="input-light"
                      placeholder="Tên Bang hội (vd: Hội Cá Cảnh Sông Hồng)"
                      value={guildName}
                      onChange={(e) => setGuildName(e.target.value)}
                      data-testid="guild-name-input"
                    />
                    <input
                      type="text"
                      className="input-light"
                      placeholder="Tag (vd: SHVN)"
                      maxLength={6}
                      value={guildTag}
                      onChange={(e) => setGuildTag(e.target.value.toUpperCase())}
                      data-testid="guild-tag-input"
                    />
                    <button
                      type="button"
                      className="btn btn-primary btn-sm"
                      disabled={busyGuild || guildName.trim().length < 3 || guildTag.trim().length < 2}
                      onClick={() => void handleCreateGuild()}
                      data-testid="create-guild-btn"
                    >
                      Lập Bang (300g)
                    </button>
                  </div>
                </div>
              )}

              <section className="ceramic-card">
                <h3 className="ceramic-section-title">Bảng Bang Hội Thủy Tộc ({guilds.length})</h3>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                  {guilds.length === 0 ? (
                    <div style={{ fontSize: 13, color: 'var(--text-on-light-muted)' }}>
                      Chưa có Bang hội nào. Hãy là người đầu tiên thành lập Hội quán Thủy Tộc!
                    </div>
                  ) : (
                    guilds.map((g) => (
                      <div key={g.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '8px 10px', borderRadius: 8, background: '#f5f0e6', flexWrap: 'wrap', gap: 8 }}>
                        <div>
                          <strong>[{g.tag}] {g.name}</strong> • Cấp {g.level}
                          <div style={{ fontSize: 12, color: 'var(--text-on-light-secondary)' }}>
                            Bang chủ: {g.leaderName} • {g.memberCount} thành viên • Danh vọng: {g.totalPrestige}
                          </div>
                        </div>
                        {!myGuild && (
                          <button
                            type="button"
                            className="btn btn-primary btn-sm"
                            disabled={busyGuild}
                            onClick={() => void handleJoinGuild(g.id)}
                          >
                            Gia nhập
                          </button>
                        )}
                      </div>
                    ))
                  )}
                </div>
              </section>
            </div>
          ) : tab === 'ranking' ? (
            /* LEADERBOARD */
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }} data-testid="leaderboard-panel">
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                <button
                  type="button"
                  className={`btn btn-sm ${lbCategory === 'elo' ? 'btn-primary' : 'btn-ghost-light'}`}
                  onClick={() => setLbCategory('elo')}
                >
                  Top Xếp Hạng ELO
                </button>
                <button
                  type="button"
                  className={`btn btn-sm ${lbCategory === 'ecology' ? 'btn-primary' : 'btn-ghost-light'}`}
                  onClick={() => setLbCategory('ecology')}
                >
                  Top Sinh Thái Hồ
                </button>
                <button
                  type="button"
                  className={`btn btn-sm ${lbCategory === 'collection' ? 'btn-primary' : 'btn-ghost-light'}`}
                  onClick={() => setLbCategory('collection')}
                >
                  Top Sưu Tầm Cá Việt
                </button>
                <button
                  type="button"
                  className={`btn btn-sm ${lbCategory === 'exhibition' ? 'btn-primary' : 'btn-ghost-light'}`}
                  onClick={() => setLbCategory('exhibition')}
                >
                  Top Triển Lãm Cá Đẹp
                </button>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                {leaderboard.map((row) => (
                  <div
                    key={row.userId}
                    className="ceramic-card"
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      borderColor: row.userId === player.id ? '#2b9b8a' : undefined,
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                      <strong
                        className="tabular"
                        style={{
                          width: 30,
                          height: 30,
                          borderRadius: '50%',
                          background: row.rank <= 3 ? '#d5a13e' : '#e5dccb',
                          color: row.rank <= 3 ? '#fff' : '#162830',
                          display: 'inline-flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          fontSize: 13,
                        }}
                      >
                        #{row.rank}
                      </strong>
                      <div>
                        <strong>{row.displayName}</strong>{' '}
                        <span style={{ fontSize: 12, color: 'var(--text-on-light-muted)' }}>
                          @{row.username} • {row.title}
                        </span>
                        <div style={{ fontSize: 12, color: 'var(--text-on-light-secondary)' }}>
                          {row.secondaryLabel}
                        </div>
                      </div>
                    </div>
                    <strong className="tabular" style={{ fontSize: 18, color: '#1b6f5c' }}>
                      {row.score.toLocaleString('vi-VN')}
                    </strong>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            /* PROFILE */
            <div className="ceramic-card" style={{ maxWidth: 520, display: 'flex', flexDirection: 'column', gap: 12 }}>
              <h3 className="ceramic-section-title" style={{ margin: 0 }}>
                Hồ sơ Nghệ nhân Thủy Tộc
              </h3>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8 }}>
                <div style={{ padding: 10, borderRadius: 8, background: '#f5f0e6' }}>
                  <div style={{ fontSize: 11, color: 'var(--text-on-light-muted)' }}>Xếp hạng ELO</div>
                  <strong className="tabular" style={{ fontSize: 18 }}>{player.pvpElo ?? 1000}</strong>
                </div>
                <div style={{ padding: 10, borderRadius: 8, background: '#f5f0e6' }}>
                  <div style={{ fontSize: 11, color: 'var(--text-on-light-muted)' }}>Điểm Danh vọng</div>
                  <strong className="tabular" style={{ fontSize: 18 }}>{player.prestigeScore ?? 0}</strong>
                </div>
                <div style={{ padding: 10, borderRadius: 8, background: '#f5f0e6' }}>
                  <div style={{ fontSize: 11, color: 'var(--text-on-light-muted)' }}>Cấp Nghệ nhân</div>
                  <strong className="tabular" style={{ fontSize: 18 }}>Lv.{player.level}</strong>
                </div>
              </div>

              <div className="field-group">
                <label className="field-label field-label-light">Tên hiển thị</label>
                <input
                  type="text"
                  className="input-light"
                  value={draftDisplayName}
                  maxLength={40}
                  onChange={(e) => setDraftDisplayName(e.target.value)}
                />
              </div>

              <div className="field-group">
                <label className="field-label field-label-light">Giới thiệu hồ cá (Bio)</label>
                <input
                  type="text"
                  className="input-light"
                  value={draftBio}
                  maxLength={200}
                  placeholder="Đam mê Cá Lia Thia & Chép Sông Hồng..."
                  onChange={(e) => setDraftBio(e.target.value)}
                />
              </div>

              <button
                type="button"
                className="btn btn-primary"
                disabled={savingProfile}
                onClick={() => void handleSaveProfile()}
              >
                {savingProfile ? 'Đang lưu...' : 'Lưu Hồ sơ'}
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
