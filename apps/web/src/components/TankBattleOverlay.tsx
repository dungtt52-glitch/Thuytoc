import { useEffect, useState } from 'react';
import {
  ArrowLeft,
  FastForward,
  RotateCcw,
  Sparkles,
  Swords,
} from 'lucide-react';
import type { BattleMatchResultDto } from '@thuytoc/shared-types';
import { aquariumBus } from '../game/EventBus';
import { soundEngine } from '../services/audio';
import { StatusBadge } from './StatusBadge';

interface TankBattleOverlayProps {
  match: BattleMatchResultDto;
  onExitToTank: () => void;
  onOpenBattleSetup: () => void;
}

export function TankBattleOverlay({
  match,
  onExitToTank,
  onOpenBattleSetup,
}: TankBattleOverlayProps) {
  const [eventIdx, setEventIdx] = useState(-1);
  const [speed, setSpeed] = useState<1 | 2 | 4>(2);
  const [playing, setPlaying] = useState(true);

  // Boot battle combatants inside live Phaser 3 aquarium on mount / match change
  useEffect(() => {
    setEventIdx(-1);
    setPlaying(true);
    aquariumBus.emit('START_TANK_BATTLE', { match });

    return () => {
      aquariumBus.emit('END_TANK_BATTLE', { restore: true });
    };
  }, [match]);

  // Step through server-authoritative events and trigger real Phaser 3 swim/attack/skill choreography
  useEffect(() => {
    if (!playing) return;
    if (eventIdx >= match.events.length - 1) {
      setPlaying(false);
      return;
    }

    const delayMs = eventIdx < 0 ? 550 : speed === 4 ? 260 : speed === 2 ? 520 : 920;
    const timer = window.setTimeout(() => {
      const nextIdx = eventIdx + 1;
      setEventIdx(nextIdx);
      const ev = match.events[nextIdx];
      if (ev) {
        aquariumBus.emit('PLAY_BATTLE_EVENT', { event: ev, speed });
        if (ev.actionType === 'ATTACK') soundEngine.playBattleHit(Boolean(ev.isCrit));
        else if (ev.actionType === 'SKILL') soundEngine.playBattleSkill();
        else if (ev.actionType === 'HEAL' || ev.actionType === 'SHIELD') soundEngine.playBattleHeal();
        else if (ev.actionType === 'END' && match.playerWon) soundEngine.playVictoryFanfare();
      }
    }, delayMs);

    return () => window.clearTimeout(timer);
  }, [eventIdx, match.events, playing, speed]);

  // Esc exits back to peaceful tank
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onExitToTank();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onExitToTank]);

  const currentEvent = eventIdx >= 0 ? (match.events[eventIdx] ?? null) : null;
  const isFinished = eventIdx >= match.events.length - 1;

  const aliveA = match.teamA.filter((u) => {
    const hp = currentEvent ? (currentEvent.hpAfter[u.unitId] ?? u.maxHp) : u.maxHp;
    return hp > 0;
  }).length;
  const aliveB = match.teamB.filter((u) => {
    const hp = currentEvent ? (currentEvent.hpAfter[u.unitId] ?? u.maxHp) : u.maxHp;
    return hp > 0;
  }).length;

  const handleReplay = () => {
    aquariumBus.emit('START_TANK_BATTLE', { match });
    setEventIdx(-1);
    setPlaying(true);
  };

  const handleSkipToResult = () => {
    const lastIdx = match.events.length - 1;
    setPlaying(false);
    setEventIdx(lastIdx);
    const lastEv = match.events[lastIdx];
    if (lastEv) {
      aquariumBus.emit('PLAY_BATTLE_EVENT', { event: lastEv, speed: 4 });
    }
  };

  return (
    <div className="tank-battle-overlay" data-testid="tank-battle-overlay">
      {/* Top Floating Arena Scoreboard Pill */}
      <div className="tank-battle-top">
        <div className="hud-glass-elevated tank-battle-header-pill">
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <span style={{ color: '#8be8d7', fontWeight: 700, fontSize: 13 }}>
              Đội bạn ({aliveA}/{match.teamA.length})
            </span>
            <Swords size={16} color="#e2b453" />
            <span style={{ color: '#f3a18d', fontWeight: 700, fontSize: 13 }}>
              {match.opponentName} ({aliveB}/{match.teamB.length})
            </span>
          </div>

          <span
            className="tank-battle-divider"
            style={{ width: 1, height: 16, background: 'var(--border-jade-subtle)' }}
            aria-hidden="true"
          />

          <StatusBadge
            tone="info"
            label={`${match.mode}${match.format ? ` ${match.format}` : ''} • ${currentEvent?.timeSec ?? 0}s / ${match.durationSec}s`}
          />
        </div>

        {/* Active Vietnamese Team Synergies (Both Team A & Team B!) & Boss Leader Alert */}
        {((match.activeSynergiesA && match.activeSynergiesA.length > 0) ||
          (match.activeSynergiesB && match.activeSynergiesB.length > 0) ||
          match.teamB.some((u) => u.isBossLeader)) && (
          <div
            style={{
              display: 'flex',
              gap: 6,
              flexWrap: 'wrap',
              justifyContent: 'center',
              marginTop: 6,
            }}
            data-testid="tank-battle-synergy-strip"
          >
            {match.teamB
              .filter((u) => u.isBossLeader)
              .map((boss) => (
                <span
                  key={boss.unitId}
                  style={{
                    fontSize: 11,
                    fontWeight: 800,
                    padding: '3px 10px',
                    borderRadius: 99,
                    background:
                      boss.bossTier === 'CHAPTER_BOSS'
                        ? 'rgba(182, 42, 34, 0.88)'
                        : 'rgba(196, 118, 28, 0.88)',
                    border: '1px solid #ffd56b',
                    color: '#fff4cf',
                    boxShadow: '0 2px 10px rgba(0,0,0,0.35)',
                  }}
                  data-testid="tank-battle-boss-badge"
                >
                  👑 {boss.bossTier === 'CHAPTER_BOSS' ? 'ĐẠI THỦ LĨNH' : 'TIỂU THỦ LĨNH'}:{' '}
                  {boss.nickname.replace(/^👑\s*/, '')} (Cỡ {(boss.visualScale ?? 1.4).toFixed(2)}× · {boss.maxHp} HP)
                </span>
              ))}
            {(match.activeSynergiesA ?? []).map((syn) => (
              <span
                key={`A-${syn.code}`}
                title={`Đội bạn: ${syn.description}`}
                style={{
                  fontSize: 11,
                  fontWeight: 700,
                  padding: '3px 9px',
                  borderRadius: 99,
                  background: 'rgba(15, 58, 63, 0.9)',
                  border: `1px solid ${syn.badgeColor}`,
                  color: '#eef9f7',
                }}
              >
                ✦ Ta: {syn.vnName}
              </span>
            ))}
            {(match.activeSynergiesB ?? []).map((syn) => (
              <span
                key={`B-${syn.code}`}
                title={`Đối thủ: ${syn.description}`}
                style={{
                  fontSize: 11,
                  fontWeight: 700,
                  padding: '3px 9px',
                  borderRadius: 99,
                  background: 'rgba(66, 26, 26, 0.88)',
                  border: `1px solid ${syn.badgeColor}`,
                  color: '#ffded8',
                }}
              >
                🛡 Địch: {syn.vnName}
              </span>
            ))}
          </div>
        )}

        {/* Dramatic Skill Callout Ribbon when a fish casts its signature Vietnamese skill */}
        {currentEvent?.skillName && !isFinished && (
          <div className="tank-skill-callout hud-glass-elevated" key={`${eventIdx}-${currentEvent.skillName}`}>
            <Sparkles size={15} color="#f5cb78" />
            <span>{currentEvent.skillName}</span>
          </div>
        )}
      </div>

      {/* Victory / Retreat Translucent Summary Banner (keeps swimming fish visible!) */}
      {isFinished && (
        <div
          className="tank-battle-result hud-glass-elevated"
          style={{
            borderColor: match.playerWon ? 'rgba(62, 180, 127, 0.8)' : 'rgba(212, 102, 78, 0.8)',
          }}
          data-testid="tank-battle-result-banner"
        >
          <div style={{ fontFamily: 'var(--font-display)', fontSize: 22, fontWeight: 700, color: match.playerWon ? '#9ff0c8' : '#f7baaa' }}>
            {match.playerWon ? '🏆 CHIẾN THẮNG TRONG BỂ THỦY TỘC!' : '🌊 ĐÀN CÁ RÚT QUÂN AN TOÀN'}
          </div>
          <div style={{ fontSize: 13, color: 'var(--text-on-dark-secondary)', marginTop: 4 }}>
            Thưởng: <strong style={{ color: '#f5cb78' }}>+{match.rewards.gold} Vàng</strong>
            {match.rewards.jade > 0 ? ` • +${match.rewards.jade} Ngọc` : ''}
            {match.rewards.gachaTickets > 0 ? ` • +${match.rewards.gachaTickets} Vé Gacha` : ''}
            {` • +${match.rewards.prestigePoints} Danh vọng`}
            {match.rewards.eloDelta !== 0
              ? ` • ELO ${match.rewards.eloDelta > 0 ? '+' : ''}${match.rewards.eloDelta}`
              : ''}
            {' · '}
            <code style={{ fontFamily: 'var(--font-mono)', fontSize: 11 }}>Seed #{match.battleSeed}</code>
          </div>
          {match.playerWon && match.firstClearBonus && (
            <div
              style={{
                marginTop: 8,
                padding: '6px 12px',
                borderRadius: 10,
                background: 'rgba(245, 203, 108, 0.16)',
                border: '1px solid rgba(245, 203, 108, 0.6)',
                color: '#ffe59c',
                fontSize: 12.5,
                fontWeight: 700,
              }}
              data-testid="tank-battle-first-clear-banner"
            >
              🌟 THƯỞNG VƯỢT ẢI LẦN ĐẦU: +{match.firstClearBonus.gold} Vàng • +{match.firstClearBonus.jade} Ngọc
              {match.firstClearBonus.gachaTickets > 0
                ? ` • +${match.firstClearBonus.gachaTickets} Vé Gacha`
                : ''}
            </div>
          )}
          {match.rewardLimitNote && (
            <div
              style={{
                marginTop: 8,
                padding: '6px 12px',
                borderRadius: 10,
                background: 'rgba(226, 162, 59, 0.16)',
                border: '1px solid rgba(226, 162, 59, 0.55)',
                color: '#ffe4a8',
                fontSize: 12,
                fontWeight: 600,
              }}
              data-testid="tank-battle-limit-note"
            >
              ⚖ {match.rewardLimitNote}
            </div>
          )}
          <div style={{ display: 'flex', gap: 8, marginTop: 12, justifyContent: 'center', flexWrap: 'wrap' }}>
            <button type="button" className="btn btn-ghost-dark btn-sm" onClick={handleReplay}>
              <RotateCcw size={14} />
              <span>Xem lại</span>
            </button>
            <button type="button" className="btn btn-coral btn-sm" onClick={onOpenBattleSetup}>
              <Swords size={14} />
              <span>Đấu trận khác</span>
            </button>
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={onExitToTank}
              data-testid="tank-battle-exit-btn"
            >
              <ArrowLeft size={14} />
              <span>Về Hồ Cá</span>
            </button>
          </div>
        </div>
      )}

      {/* Bottom Floating Ticker + Playback Controls */}
      <div className="tank-battle-bottom">
        {currentEvent && (
          <div className="tank-battle-ticker hud-glass" data-testid="tank-battle-ticker">
            <span style={{ color: '#73cec0', fontFamily: 'var(--font-mono)', fontSize: 11.5 }}>
              [{String(currentEvent.timeSec).padStart(2, '0')}s]
            </span>{' '}
            <span>{currentEvent.message}</span>
          </div>
        )}

        <div className="tank-battle-controls hud-glass-elevated">
          {([1, 2, 4] as const).map((s) => (
            <button
              key={s}
              type="button"
              className={`btn btn-sm ${speed === s ? 'btn-primary' : 'btn-ghost-dark'}`}
              onClick={() => setSpeed(s)}
            >
              {s}×
            </button>
          ))}
          <button type="button" className="btn btn-ghost-dark btn-sm" onClick={handleReplay}>
            <RotateCcw size={14} />
            <span>Phát lại</span>
          </button>
          {!isFinished && (
            <button
              type="button"
              className="btn btn-ghost-dark btn-sm"
              onClick={handleSkipToResult}
              data-testid="tank-battle-skip-btn"
            >
              <FastForward size={14} />
              <span>Kết quả</span>
            </button>
          )}
          <button
            type="button"
            className="btn btn-coral btn-sm"
            onClick={onExitToTank}
            data-testid="tank-battle-back-btn"
          >
            <ArrowLeft size={14} />
            <span>Về Hồ</span>
          </button>
        </div>
      </div>
    </div>
  );
}
