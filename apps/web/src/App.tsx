import { useCallback, useEffect, useState } from 'react';
import { tryRefreshSession } from './services/api';
import { AuthScreen } from './screens/AuthScreen';
import { AquariumHomeScreen } from './screens/AquariumHomeScreen';
import { DEFAULT_UI_PREFS, UiPreferences } from './types/ui';

const UI_PREFS_STORAGE_KEY = 'thuytoc_ui_prefs_v1';

function loadUiPreferences(): UiPreferences {
  try {
    const raw = window.localStorage.getItem(UI_PREFS_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_UI_PREFS };
    const parsed = JSON.parse(raw) as Partial<UiPreferences>;
    return {
      graphicsQuality:
        parsed.graphicsQuality === 'LOW' ||
        parsed.graphicsQuality === 'MEDIUM' ||
        parsed.graphicsQuality === 'HIGH'
          ? parsed.graphicsQuality
          : DEFAULT_UI_PREFS.graphicsQuality,
      reducedMotion: Boolean(parsed.reducedMotion),
      lowVfx: Boolean(parsed.lowVfx),
      audioEnabled: parsed.audioEnabled ?? DEFAULT_UI_PREFS.audioEnabled,
      audioVolume:
        typeof parsed.audioVolume === 'number'
          ? Math.max(0, Math.min(100, parsed.audioVolume))
          : DEFAULT_UI_PREFS.audioVolume,
    };
  } catch {
    return { ...DEFAULT_UI_PREFS };
  }
}

export function App() {
  const [authState, setAuthState] = useState<'checking' | 'guest' | 'authenticated'>('checking');
  const [prefs, setPrefs] = useState<UiPreferences>(loadUiPreferences);

  useEffect(() => {
    let cancelled = false;
    tryRefreshSession()
      .then((token) => {
        if (!cancelled) {
          setAuthState(token ? 'authenticated' : 'guest');
        }
      })
      .catch(() => {
        if (!cancelled) setAuthState('guest');
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    const root = document.documentElement;
    root.classList.toggle('reduced-motion', prefs.reducedMotion);
    root.classList.toggle('low-vfx', prefs.lowVfx);
    try {
      window.localStorage.setItem(UI_PREFS_STORAGE_KEY, JSON.stringify(prefs));
    } catch {
      // Ignore storage quota errors for non-essential UI prefs
    }
  }, [prefs]);

  const handleUpdatePrefs = useCallback((next: UiPreferences) => {
    setPrefs(next);
  }, []);

  if (authState === 'checking') {
    return (
      <div className="auth-page">
        <div className="hud-glass-elevated" style={{ padding: '22px 28px', borderRadius: 'var(--r-lg)' }}>
          <div style={{ fontFamily: 'var(--font-display)', fontSize: 20 }}>THỦY TỘC</div>
          <div style={{ fontSize: 13, color: 'var(--text-on-dark-secondary)', marginTop: 6 }}>
            Đang khôi phục phiên nghệ nhân...
          </div>
        </div>
      </div>
    );
  }

  if (authState === 'guest') {
    return <AuthScreen onAuthenticated={() => setAuthState('authenticated')} />;
  }

  return (
    <AquariumHomeScreen
      prefs={prefs}
      onUpdatePrefs={handleUpdatePrefs}
      onLoggedOut={() => setAuthState('guest')}
    />
  );
}
