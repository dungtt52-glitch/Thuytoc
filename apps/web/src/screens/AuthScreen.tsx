import { FormEvent, useState } from 'react';
import { Fish, ShieldCheck } from 'lucide-react';
import { api, ApiClientError } from '../services/api';

interface AuthScreenProps {
  onAuthenticated: () => void;
}

export function AuthScreen({ onAuthenticated }: AuthScreenProps) {
  const [mode, setMode] = useState<'login' | 'register'>('register');
  const [email, setEmail] = useState('');
  const [username, setUsername] = useState('');
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);

    try {
      if (mode === 'register') {
        await api.register({
          email: email.trim(),
          username: username.trim(),
          password,
        });
      } else {
        await api.login({
          identifier: identifier.trim(),
          password,
        });
      }
      onAuthenticated();
    } catch (err: unknown) {
      if (err instanceof ApiClientError) {
        setError(err.message);
      } else {
        setError('Đã xảy ra sự cố khi kết nối máy chủ.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className="auth-page">
      <section className="auth-card hud-glass-elevated" aria-label="Cổng đăng nhập THỦY TỘC">
        <div className="auth-brand">
          <div className="auth-crest">
            <Fish size={28} strokeWidth={1.75} />
          </div>
          <h1 className="auth-title">THỦY TỘC</h1>
          <p className="auth-subtitle">Huyền Thoại Cá Việt — Phiên bản Nguyên mẫu Hồ Cá M1</p>
        </div>

        <div className="auth-tabs" role="tablist">
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'login'}
            className={`auth-tab ${mode === 'login' ? 'active' : ''}`}
            onClick={() => {
              setMode('login');
              setError(null);
            }}
            data-testid="auth-tab-login"
          >
            Đăng nhập
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'register'}
            className={`auth-tab ${mode === 'register' ? 'active' : ''}`}
            onClick={() => {
              setMode('register');
              setError(null);
            }}
            data-testid="auth-tab-register"
          >
            Tạo hồ mới
          </button>
        </div>

        <form className="auth-form" onSubmit={handleSubmit}>
          {error && (
            <div className="auth-error" role="alert" data-testid="auth-error">
              {error}
            </div>
          )}

          {mode === 'register' ? (
            <>
              <div className="field-group">
                <label className="field-label" htmlFor="reg-email">
                  Email nghệ nhân
                </label>
                <input
                  id="reg-email"
                  type="email"
                  required
                  autoComplete="email"
                  className="input-dark"
                  placeholder="nghenhan@thuytoc.vn"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  data-testid="reg-email-input"
                />
              </div>

              <div className="field-group">
                <label className="field-label" htmlFor="reg-username">
                  Tên tài khoản (chữ, số, gạch dưới)
                </label>
                <input
                  id="reg-username"
                  type="text"
                  required
                  minLength={3}
                  maxLength={32}
                  pattern="[a-zA-Z0-9_]+"
                  autoComplete="username"
                  className="input-dark"
                  placeholder="vd: nghenhan_viet"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  data-testid="reg-username-input"
                />
              </div>
            </>
          ) : (
            <div className="field-group">
              <label className="field-label" htmlFor="login-id">
                Email hoặc Tên tài khoản
              </label>
              <input
                id="login-id"
                type="text"
                required
                autoComplete="username"
                className="input-dark"
                placeholder="nghenhan@thuytoc.vn hoặc nghenhan_viet"
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                data-testid="login-id-input"
              />
            </div>
          )}

          <div className="field-group">
            <label className="field-label" htmlFor="auth-password">
              Mật khẩu (tối thiểu 6 ký tự)
            </label>
            <input
              id="auth-password"
              type="password"
              required
              minLength={6}
              autoComplete={mode === 'register' ? 'new-password' : 'current-password'}
              className="input-dark"
              placeholder="••••••••"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              data-testid="auth-password-input"
            />
          </div>

          <button
            type="submit"
            className="btn btn-primary"
            style={{ width: '100%', minHeight: 46, marginTop: 4 }}
            disabled={submitting}
            data-testid="auth-submit-btn"
          >
            {submitting
              ? 'Đang khởi tạo hồ cá từ máy chủ...'
              : mode === 'register'
                ? 'Khởi tạo Hồ Gốm Chu Đậu & 3 Cá Việt'
                : 'Vào Hồ Cá Của Tôi'}
          </button>
        </form>

        <div className="auth-note">
          <ShieldCheck size={14} style={{ verticalAlign: 'middle', marginRight: 5 }} />
          Toàn bộ cá thể, phả hệ, tính cách và kho vật phẩm được lưu trữ và mô phỏng thực trên máy chủ PostgreSQL.
          Tạo tài khoản mới nhận ngay <strong>Cá Lia Thia</strong>, <strong>Cá Vàng</strong> và{' '}
          <strong>Cá Trê Vàng</strong>.
        </div>
      </section>
    </main>
  );
}
