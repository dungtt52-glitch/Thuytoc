import { useEffect } from 'react';
import { Keyboard, LogOut, Sliders, Volume2, VolumeX, X } from 'lucide-react';
import type { GraphicsQuality, PlayerMeDto } from '@thuytoc/shared-types';
import type { UiPreferences } from '../types/ui';

interface SettingsModalProps {
  open: boolean;
  player: PlayerMeDto;
  prefs: UiPreferences;
  onUpdatePrefs: (next: UiPreferences) => void;
  onRequestLogout: () => void;
  onClose: () => void;
}

export function SettingsModal({
  open,
  player,
  prefs,
  onUpdatePrefs,
  onRequestLogout,
  onClose,
}: SettingsModalProps) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const qualities: Array<{ id: GraphicsQuality; label: string }> = [
    { id: 'LOW', label: 'Tiết kiệm pin' },
    { id: 'MEDIUM', label: 'Cân bằng' },
    { id: 'HIGH', label: 'Cao (2.5D Đầy đủ)' },
  ];

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="Cài đặt game THỦY TỘC"
      data-testid="settings-modal"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="dark-modal hud-glass-elevated">
        <div className="drawer-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <Sliders size={18} color="#73cec0" />
            <h2 className="drawer-title" style={{ fontSize: 19 }}>
              Cài Đặt Hệ Thống
            </h2>
          </div>
          <button
            type="button"
            className="btn btn-ghost-dark btn-icon btn-sm"
            onClick={onClose}
            aria-label="Đóng cài đặt"
          >
            <X size={16} />
          </button>
        </div>

        <div className="drawer-body">
          {/* Graphics Quality */}
          <div className="field-group">
            <span className="field-label">Chất lượng đồ họa Phaser 2.5D</span>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 6 }}>
              {qualities.map((q) => (
                <button
                  key={q.id}
                  type="button"
                  className={`btn btn-sm ${prefs.graphicsQuality === q.id ? 'btn-primary' : 'btn-ghost-dark'}`}
                  onClick={() => onUpdatePrefs({ ...prefs, graphicsQuality: q.id })}
                >
                  {q.label}
                </button>
              ))}
            </div>
          </div>

          {/* Accessibility toggles */}
          <div
            style={{
              padding: 12,
              borderRadius: 'var(--r-md)',
              background: 'rgba(7, 23, 30, 0.72)',
              border: '1px solid var(--border-jade-subtle)',
              display: 'flex',
              flexDirection: 'column',
              gap: 10,
            }}
          >
            <label
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 10,
                fontSize: 13.5,
                cursor: 'pointer',
              }}
            >
              <div>
                <div style={{ fontWeight: 600 }}>Giảm chuyển động (Reduced Motion)</div>
                <div style={{ fontSize: 11.5, color: 'var(--text-on-dark-muted)' }}>
                  Làm dịu tốc độ bơi và tắt hiệu ứng chuyển cảnh mạnh
                </div>
              </div>
              <input
                type="checkbox"
                checked={prefs.reducedMotion}
                onChange={(e) => onUpdatePrefs({ ...prefs, reducedMotion: e.target.checked })}
                data-testid="toggle-reduced-motion"
              />
            </label>

            <label
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 10,
                fontSize: 13.5,
                cursor: 'pointer',
              }}
            >
              <div>
                <div style={{ fontWeight: 600 }}>Tắt hiệu ứng nặng (Low VFX)</div>
                <div style={{ fontSize: 11.5, color: 'var(--text-on-dark-muted)' }}>
                  Tắt tia nắng, bọt khí dày và độ mờ kính HUD để giữ 60 FPS ổn định
                </div>
              </div>
              <input
                type="checkbox"
                checked={prefs.lowVfx}
                onChange={(e) => onUpdatePrefs({ ...prefs, lowVfx: e.target.checked })}
                data-testid="toggle-low-vfx"
              />
            </label>
          </div>

          {/* Audio Preferences */}
          <div
            style={{
              padding: 12,
              borderRadius: 'var(--r-md)',
              background: 'rgba(7, 23, 30, 0.72)',
              border: '1px solid var(--border-jade-subtle)',
              display: 'flex',
              flexDirection: 'column',
              gap: 8,
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 13.5, fontWeight: 600 }}>
                {prefs.audioEnabled ? <Volume2 size={16} color="#73cec0" /> : <VolumeX size={16} color="#7f9fa6" />}
                Âm thanh môi trường nước
              </span>
              <button
                type="button"
                className="btn btn-ghost-dark btn-sm"
                onClick={() => onUpdatePrefs({ ...prefs, audioEnabled: !prefs.audioEnabled })}
              >
                {prefs.audioEnabled ? 'Đang bật' : 'Đã tắt'}
              </button>
            </div>
            <input
              type="range"
              min={0}
              max={100}
              value={prefs.audioVolume}
              disabled={!prefs.audioEnabled}
              onChange={(e) => onUpdatePrefs({ ...prefs, audioVolume: Number(e.target.value) })}
              aria-label="Âm lượng tổng"
            />
          </div>

          {/* Desktop Keyboard Shortcuts */}
          <div
            style={{
              padding: 12,
              borderRadius: 'var(--r-md)',
              background: 'rgba(7, 23, 30, 0.55)',
              border: '1px solid var(--border-jade-subtle)',
              fontSize: 12,
              color: 'var(--text-on-dark-secondary)',
              lineHeight: 1.6,
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontWeight: 700, marginBottom: 4, color: 'var(--text-on-dark-primary)' }}>
              <Keyboard size={14} color="#73cec0" />
              Phím tắt PC
            </div>
            <code>B</code> Kho cá • <code>G</code> Gacha • <code>L</code> Lai tạo • <code>A</code> Đấu trường •{' '}
            <code>M</code> Chợ cá • <code>Q</code> Nhiệm vụ • <code>F</code> Cho ăn • <code>C</code> Nước •{' '}
            <code>Z</code> Zen • <code>S</code> Cài đặt • <code>Esc</code> Đóng
          </div>

          {/* Account Info */}
          <div
            style={{
              padding: 12,
              borderRadius: 'var(--r-md)',
              background: 'rgba(255, 255, 255, 0.04)',
              border: '1px solid var(--border-jade-subtle)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 10,
            }}
          >
            <div>
              <div style={{ fontWeight: 700, fontSize: 14 }}>{player.displayName}</div>
              <div style={{ fontSize: 12, color: 'var(--text-on-dark-muted)' }}>
                @{player.username} • {player.title} (Cấp {player.level})
              </div>
            </div>
            <button
              type="button"
              className="btn btn-danger btn-sm"
              onClick={onRequestLogout}
              data-testid="settings-logout-btn"
            >
              <LogOut size={15} />
              <span>Đăng xuất</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
