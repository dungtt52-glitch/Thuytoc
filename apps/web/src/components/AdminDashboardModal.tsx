import { useEffect, useState } from 'react';
import { BarChart3, RefreshCw, ShieldAlert, X } from 'lucide-react';
import type { AdminEconomyDashboardDto } from '@thuytoc/shared-types';
import { api, ApiClientError } from '../services/api';
import { RarityBadge } from './RarityBadge';

interface AdminDashboardModalProps {
  open: boolean;
  onClose: () => void;
}

export function AdminDashboardModal({ open, onClose }: AdminDashboardModalProps) {
  const [data, setData] = useState<AdminEconomyDashboardDto | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadMetrics = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.getAdminEconomyMetrics();
      setData(res);
    } catch (err: unknown) {
      setError(err instanceof ApiClientError ? err.message : 'Không thể tải báo cáo kinh tế.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!open) return;
    void loadMetrics();
  }, [open]);

  if (!open) return null;

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="Dashboard Quản trị Kinh tế & Cân bằng Meta"
      data-testid="admin-dashboard-modal"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="ceramic-modal" style={{ maxWidth: 1040 }}>
        <div className="ceramic-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <BarChart3 size={22} color="#2b9b8a" />
            <div>
              <h2 style={{ margin: 0, fontFamily: 'var(--font-display)', fontSize: 22 }}>
                Dashboard Quản Trị Kinh Tế & Cân Bằng Game (ADMIN)
              </h2>
              <div style={{ fontSize: 12, color: 'var(--text-on-light-secondary)' }}>
                Giám sát trực tiếp 9 chỉ số kinh tế PHẦN 10 từ PostgreSQL thời gian thực
              </div>
            </div>
          </div>
          <div style={{ display: 'flex', gap: 8 }}>
            <button type="button" className="btn btn-ghost-light btn-sm" onClick={() => void loadMetrics()}>
              <RefreshCw size={14} /> Làm mới
            </button>
            <button type="button" className="btn btn-ghost-light btn-icon btn-sm" onClick={onClose} aria-label="Đóng">
              <X size={18} />
            </button>
          </div>
        </div>

        <div style={{ padding: '18px 24px', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 16 }}>
          {loading && <div>Đang tổng hợp dữ liệu PostgreSQL...</div>}
          {error && (
            <div style={{ color: '#9e272e', display: 'flex', alignItems: 'center', gap: 8 }}>
              <ShieldAlert size={18} />
              <span>{error}</span>
            </div>
          )}

          {data && !loading && (
            <>
              {/* Top KPI Grid (Macro Economy Faucets vs Sinks) */}
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(195px, 1fr))', gap: 10 }}>
                {[
                  { label: 'Tổng Vàng lưu thông', val: data.totalGoldInCirculation.toLocaleString('vi-VN') },
                  { label: 'Tổng Ngọc lưu thông', val: data.totalJadeInCirculation.toLocaleString('vi-VN') },
                  { label: 'Vàng phát sinh (Faucet)', val: `+${data.totalFaucetGold.toLocaleString('vi-VN')}` },
                  { label: 'Vàng tiêu hao (Sink)', val: `-${data.totalSinkGold.toLocaleString('vi-VN')}` },
                  { label: 'Giá cá TB trên Chợ', val: `${data.avgMarketFishPriceGold.toLocaleString('vi-VN')} Vàng` },
                  {
                    label: 'Tỷ lệ khớp giao dịch',
                    val: `${data.listingConversionRatePct}% (${data.completedTradesCount} gd)`,
                  },
                ].map((k) => (
                  <div key={k.label} className="ceramic-card">
                    <div style={{ fontSize: 11.5, color: 'var(--text-on-light-muted)' }}>{k.label}</div>
                    <strong className="tabular" style={{ fontSize: 18, color: '#162830', display: 'block', marginTop: 4 }}>
                      {k.val}
                    </strong>
                  </div>
                ))}
              </div>

              {/* 3 Analytics Columns: Rarity Supply, Species Win Rate, Personality Share */}
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: 14 }}>
                <section className="ceramic-card">
                  <h3 className="ceramic-section-title">Nguồn cung cá hiếm ({data.totalFishInstances} cá thể)</h3>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                    {data.raritySupply.map((r) => (
                      <div key={r.rarity} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 13 }}>
                        <RarityBadge rarity={r.rarity} />
                        <strong className="tabular">
                          {r.count} con ({r.pct}%)
                        </strong>
                      </div>
                    ))}
                  </div>
                </section>

                <section className="ceramic-card">
                  <h3 className="ceramic-section-title">Tỷ lệ thắng từng loài (Auto Battle)</h3>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 6, fontSize: 12.5 }}>
                    {data.speciesWinRates.slice(0, 8).map((s) => (
                      <div key={s.speciesId} style={{ display: 'flex', justifyContent: 'space-between' }}>
                        <span>{s.speciesVnName}</span>
                        <strong className="tabular">
                          {s.winRatePct}% ({s.wins}/{s.matches})
                        </strong>
                      </div>
                    ))}
                  </div>
                </section>

                <section className="ceramic-card">
                  <h3 className="ceramic-section-title">Tỷ lệ sử dụng Tính cách (12 loại)</h3>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 6, fontSize: 12.5 }}>
                    {data.personalityUsage.slice(0, 8).map((p) => (
                      <div key={p.personalityId} style={{ display: 'flex', justifyContent: 'space-between' }}>
                        <span>{p.vnName}</span>
                        <strong className="tabular">
                          {p.fishCount} ({p.sharePct}%)
                        </strong>
                      </div>
                    ))}
                  </div>
                </section>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
