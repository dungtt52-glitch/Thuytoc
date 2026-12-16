import { useEffect, useState } from 'react';
import {
  Clock,
  Droplets,
  Eraser,
  Layers,
  Lightbulb,
  Minus,
  Move,
  Pipette,
  Plus,
  Save,
  Scissors,
  ShoppingBag,
  Sparkles,
  Thermometer,
  Trash2,
  Utensils,
  Waves,
  Wind,
  X,
} from 'lucide-react';
import type {
  AquariumDetailDto,
  AquariumLedMode,
  AquariumMaintenanceTool,
  InventoryItemDto,
} from '@thuytoc/shared-types';
import {
  AQUARIUM_TEMPLATES,
  DECOR_CATALOG,
  FOODS_LIST,
  TANK_EQUIPMENT_UPGRADE_COSTS,
} from '@thuytoc/game-data';
import type { CareTab } from '../types/ui';
import { StatusBadge } from './StatusBadge';

interface FeedingCareDrawerProps {
  aquarium: AquariumDetailDto;
  allAquariums: AquariumDetailDto[];
  inventory: InventoryItemDto[];
  goldBalance: number;
  ecologyPoints: number;
  activeTab: CareTab;
  feedModeFoodId: string | null;
  decorEditMode: boolean;
  activeTool: AquariumMaintenanceTool;
  wasteCount: number;
  algaeCount: number;
  overgrowthCount: number;
  busyAction: string | null;
  onTabChange: (tab: CareTab) => void;
  onToggleDecorEditMode: () => void;
  onSelectTool: (tool: AquariumMaintenanceTool) => void;
  onUpdateEquipment: (payload: {
    action: 'UPGRADE_AIRSTONE' | 'UPGRADE_WATERFALL' | 'SET_LED';
    ledMode?: AquariumLedMode;
  }) => void;
  onSelectAquarium: (aquariumId: string) => void;
  onUnlockAquarium: (themeCode: string) => void;
  onBuyPlaceDecor: (code: string) => void;
  onUpdateDecorLayout: (decor: Array<{ code: string; x: number; y: number }>) => void;
  onClose: () => void;
  onFeedDirect: (foodId: string) => void;
  onToggleFeedMode: (foodId: string) => void;
  onBuyFood: (foodId: string, qty: number) => void;
  onCleanWater: () => void;
  onChangeTemperature: (newTemp: number) => void;
  onSaveSchedules: (
    schedules: Array<{
      foodId: string;
      hourLocal: number;
      minuteLocal: number;
      quantity: number;
      isEnabled: boolean;
    }>,
  ) => void;
}

interface DraftSchedule {
  foodId: string;
  hourLocal: number;
  minuteLocal: number;
  quantity: number;
  isEnabled: boolean;
}

export function FeedingCareDrawer({
  aquarium,
  allAquariums,
  inventory,
  goldBalance,
  ecologyPoints,
  activeTab,
  feedModeFoodId,
  decorEditMode,
  activeTool,
  wasteCount,
  algaeCount,
  overgrowthCount,
  busyAction,
  onTabChange,
  onToggleDecorEditMode,
  onSelectTool,
  onUpdateEquipment,
  onSelectAquarium,
  onUnlockAquarium,
  onBuyPlaceDecor,
  onUpdateDecorLayout,
  onClose,
  onFeedDirect,
  onToggleFeedMode,
  onBuyFood,
  onCleanWater,
  onChangeTemperature,
  onSaveSchedules,
}: FeedingCareDrawerProps) {
  const [schedules, setSchedules] = useState<DraftSchedule[]>([]);

  useEffect(() => {
    if (aquarium.feedingSchedules.length > 0) {
      setSchedules(
        aquarium.feedingSchedules.map((s) => ({
          foodId: s.foodId,
          hourLocal: s.hourLocal,
          minuteLocal: s.minuteLocal,
          quantity: s.quantity,
          isEnabled: s.isEnabled,
        })),
      );
    } else {
      setSchedules([
        { foodId: 'food_basic_pellet', hourLocal: 8, minuteLocal: 0, quantity: 1, isEnabled: true },
        { foodId: 'food_high_protein', hourLocal: 19, minuteLocal: 30, quantity: 1, isEnabled: false },
      ]);
    }
  }, [aquarium.feedingSchedules]);

  const getFoodQty = (foodId: string) =>
    inventory.find((i) => i.itemType === 'FOOD' && i.itemCode === foodId)?.quantity ?? 0;

  const env = aquarium.environment;
  const wqTone = env.waterQuality >= 75 ? 'ok' : env.waterQuality >= 50 ? 'warn' : 'danger';
  const wqLabel = env.waterQuality >= 75 ? 'Trong sạch' : env.waterQuality >= 50 ? 'Cần lưu ý' : 'Nước đục';

  const densityPct = Math.round(env.densityRatio * 100);

  return (
    <aside
      className="context-drawer hud-glass-elevated"
      aria-label="Chăm sóc và dinh dưỡng hồ cá"
      data-testid="feeding-care-drawer"
    >
      <div className="drawer-header">
        <div>
          <h2 className="drawer-title">Chăm Sóc & Dinh Dưỡng</h2>
          <p className="drawer-subtitle">
            {aquarium.name} ({aquarium.capacityLiters}L) • Không có thức ăn tốt nhất cho mọi loài
          </p>
        </div>
        <button
          type="button"
          className="btn btn-ghost-dark btn-icon btn-sm"
          onClick={onClose}
          aria-label="Đóng bảng chăm sóc"
        >
          <X size={16} />
        </button>
      </div>

      <div className="seg-tabs" role="tablist" style={{ gridTemplateColumns: 'repeat(4, 1fr)' }}>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'food'}
          className={`seg-tab ${activeTab === 'food' ? 'active' : ''}`}
          onClick={() => onTabChange('food')}
          data-testid="care-tab-food"
        >
          Thức ăn
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'environment'}
          className={`seg-tab ${activeTab === 'environment' ? 'active' : ''}`}
          onClick={() => onTabChange('environment')}
          data-testid="care-tab-env"
        >
          Nước
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'decor'}
          className={`seg-tab ${activeTab === 'decor' ? 'active' : ''}`}
          onClick={() => onTabChange('decor')}
          data-testid="care-tab-decor"
        >
          Bố trí
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'schedule'}
          className={`seg-tab ${activeTab === 'schedule' ? 'active' : ''}`}
          onClick={() => onTabChange('schedule')}
          data-testid="care-tab-schedule"
        >
          Lịch
        </button>
      </div>

      <div className="drawer-body">
        {activeTab === 'food' && (
          <>
            {FOODS_LIST.map((food) => {
              const qty = getFoodQty(food.foodId);
              const isDropMode = feedModeFoodId === food.foodId;
              const buy5Cost = food.priceGold * 5;
              const canAfford5 = goldBalance >= buy5Cost;

              return (
                <div
                  key={food.foodId}
                  className={`food-card ${isDropMode ? 'selected-food' : ''}`}
                  data-testid={`food-card-${food.foodId}`}
                >
                  <div className="food-card-head">
                    <span className="food-name">
                      <span
                        className="food-swatch"
                        style={{ background: food.particleHex }}
                        aria-hidden="true"
                      />
                      {food.vnName}
                      {food.isLivePrey && (
                        <span
                          style={{
                            marginLeft: 6,
                            fontSize: 10,
                            fontWeight: 800,
                            padding: '1px 6px',
                            borderRadius: 99,
                            background: 'rgba(245, 165, 92, 0.22)',
                            border: '1px solid #f09e65',
                            color: '#ffd2ad',
                          }}
                        >
                          🦐 Mồi sống 2.5D
                        </span>
                      )}
                    </span>
                    <span className="food-qty">Kho: {qty}</span>
                  </div>

                  <div className="food-benefit">✓ {food.benefitText}</div>
                  <div className="food-tradeoff">⚖ {food.tradeOffText}</div>

                  <div className="food-actions">
                    <button
                      type="button"
                      className="btn btn-primary btn-sm"
                      style={{ flex: 1 }}
                      disabled={qty < 1 || busyAction !== null}
                      onClick={() => onFeedDirect(food.foodId)}
                      data-testid={`feed-btn-${food.foodId}`}
                    >
                      <Utensils size={14} />
                      <span>{busyAction === `feed:${food.foodId}` ? 'Đang thả...' : 'Thả ngay'}</span>
                    </button>

                    <button
                      type="button"
                      className={`btn btn-sm ${isDropMode ? 'btn-coral' : 'btn-ghost-dark'}`}
                      disabled={qty < 1}
                      onClick={() => onToggleFeedMode(food.foodId)}
                      title="Chạm trực tiếp vào mặt nước hồ để thả tại vị trí mong muốn"
                    >
                      {isDropMode ? 'Đang chọn' : 'Chạm hồ'}
                    </button>

                    <button
                      type="button"
                      className="btn btn-ghost-dark btn-sm"
                      disabled={!canAfford5 || busyAction !== null}
                      onClick={() => onBuyFood(food.foodId, 5)}
                      title={`Mua 5 gói với giá ${buy5Cost} Vàng`}
                      data-testid={`buy-food-btn-${food.foodId}`}
                    >
                      <ShoppingBag size={13} />
                      <span>+5 ({buy5Cost}g)</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </>
        )}

        {activeTab === 'environment' && (
          <>
            <div
              style={{
                padding: 14,
                borderRadius: 'var(--r-md)',
                background: 'rgba(7, 23, 30, 0.72)',
                border: '1px solid var(--border-jade-subtle)',
                display: 'flex',
                flexDirection: 'column',
                gap: 12,
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontWeight: 700, fontSize: 14 }}>Chỉ số Sinh thái Hồ</span>
                <StatusBadge tone={wqTone} label={wqLabel} />
              </div>

              {[
                { label: 'Chất lượng nước', val: env.waterQuality, color: '#3eb47f' },
                { label: 'Độ sạch đáy hồ', val: env.cleanliness, color: '#4d98d8' },
                { label: `Độ bền bộ lọc (Cấp ${env.filterTier})`, val: env.filterDurability, color: '#d5a13e' },
                { label: 'Điểm Sinh thái tổng', val: env.ecologyScore, color: '#2b9b8a' },
              ].map((m) => (
                <div key={m.label} className="stat-row">
                  <div className="stat-header">
                    <span style={{ color: 'var(--text-on-dark-secondary)' }}>{m.label}</span>
                    <strong className="tabular">{m.val}/100</strong>
                  </div>
                  <div className="stat-track">
                    <div className="stat-fill" style={{ width: `${m.val}%`, background: m.color }} />
                  </div>
                </div>
              ))}

              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  fontSize: 12.5,
                  color: 'var(--text-on-dark-secondary)',
                  paddingTop: 6,
                  borderTop: '1px solid var(--border-jade-subtle)',
                }}
              >
                <span>Mật độ tải sinh học (Bioload)</span>
                <strong className="tabular" style={{ color: densityPct > 85 ? '#f58d93' : '#9ee7d8' }}>
                  {densityPct}% dung tích
                </strong>
              </div>
            </div>

            {/* Temperature Control */}
            <div
              style={{
                padding: 14,
                borderRadius: 'var(--r-md)',
                background: 'rgba(7, 23, 30, 0.72)',
                border: '1px solid var(--border-jade-subtle)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 10,
              }}
            >
              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontWeight: 600, fontSize: 14 }}>
                  <Thermometer size={16} color="#e2a23b" />
                  <span>Nhiệt độ sưởi hồ</span>
                </div>
                <div style={{ fontSize: 12, color: 'var(--text-on-dark-muted)', marginTop: 2 }}>
                  Khuyến nghị 25–27°C cho bộ 3 cá Việt khởi đầu
                </div>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <button
                  type="button"
                  className="btn btn-ghost-dark btn-icon btn-sm"
                  disabled={env.temperatureC <= 18 || busyAction !== null}
                  onClick={() => onChangeTemperature(Number((env.temperatureC - 0.5).toFixed(1)))}
                  aria-label="Giảm nhiệt độ hồ 0.5 độ C"
                >
                  <Minus size={15} />
                </button>
                <strong className="tabular" style={{ minWidth: 52, textAlign: 'center', fontSize: 15 }}>
                  {env.temperatureC.toFixed(1)}°C
                </strong>
                <button
                  type="button"
                  className="btn btn-ghost-dark btn-icon btn-sm"
                  disabled={env.temperatureC >= 32 || busyAction !== null}
                  onClick={() => onChangeTemperature(Number((env.temperatureC + 0.5).toFixed(1)))}
                  aria-label="Tăng nhiệt độ hồ 0.5 độ C"
                >
                  <Plus size={15} />
                </button>
              </div>
            </div>

            {/* Phase 6 & 7: Interactive 2.5D Siphon Tube, Glass Algae Scraper & Pruning Shears */}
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
              <div style={{ fontWeight: 700, fontSize: 13, color: '#9ee7d8' }}>
                Dụng cụ vệ sinh & tỉa cây trực tiếp trên bể 2.5D
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 6 }}>
                <button
                  type="button"
                  className={`btn btn-sm ${activeTool === 'SIPHON' ? 'btn-coral' : 'btn-ghost-dark'}`}
                  style={{ padding: '0 6px', fontSize: 11.5 }}
                  onClick={() => onSelectTool(activeTool === 'SIPHON' ? 'NONE' : 'SIPHON')}
                  data-testid="drawer-tool-siphon-btn"
                >
                  <Pipette size={13} />
                  <span>Hút ({wasteCount})</span>
                </button>
                <button
                  type="button"
                  className={`btn btn-sm ${activeTool === 'SCRAPER' ? 'btn-coral' : 'btn-ghost-dark'}`}
                  style={{ padding: '0 6px', fontSize: 11.5 }}
                  onClick={() => onSelectTool(activeTool === 'SCRAPER' ? 'NONE' : 'SCRAPER')}
                  data-testid="drawer-tool-scraper-btn"
                >
                  <Eraser size={13} />
                  <span>Rêu ({algaeCount})</span>
                </button>
                <button
                  type="button"
                  className={`btn btn-sm ${activeTool === 'SHEARS' ? 'btn-coral' : 'btn-ghost-dark'}`}
                  style={{ padding: '0 6px', fontSize: 11.5 }}
                  onClick={() => onSelectTool(activeTool === 'SHEARS' ? 'NONE' : 'SHEARS')}
                  data-testid="drawer-tool-shears-btn"
                >
                  <Scissors size={13} />
                  <span>Tỉa ({overgrowthCount})</span>
                </button>
              </div>
              <div style={{ fontSize: 11.5, color: 'var(--text-on-dark-muted)', lineHeight: 1.4 }}>
                Hút phân cá, lau rêu kính và tỉa ngọn thủy sinh mọc dài giúp nước trong vắt, nhận ngay <strong>Vàng & Sinh thái</strong>!
              </div>
            </div>

            {/* Phase 7: Visible 2.5D Tank Hardware Devices (Air Stone, Chu Đậu Waterfall, LED Light Bar) */}
            {(() => {
              const eq = env.equipment ?? {
                airStoneLevel: 0,
                ledMode: 'OFF' as AquariumLedMode,
                waterfallLevel: 0,
              };
              const nextAirCost =
                eq.airStoneLevel < 3 ? TANK_EQUIPMENT_UPGRADE_COSTS.airStone[eq.airStoneLevel + 1] : 0;
              const nextWaterfallCost =
                eq.waterfallLevel < 3 ? TANK_EQUIPMENT_UPGRADE_COSTS.waterfall[eq.waterfallLevel + 1] : 0;
              return (
                <div
                  style={{
                    padding: 12,
                    borderRadius: 'var(--r-md)',
                    background: 'rgba(7, 23, 30, 0.78)',
                    border: '1px solid rgba(115, 206, 192, 0.32)',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 10,
                  }}
                  data-testid="tank-equipment-panel"
                >
                  <div style={{ fontWeight: 700, fontSize: 13, color: '#f5cb6c' }}>
                    ⚙️ Thiết bị bể cá 2.5D (Hiển thị trực tiếp trên bể)
                  </div>

                  {/* Air Stone Oxygen Bubble Column */}
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                    <div style={{ fontSize: 12 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 5, fontWeight: 600 }}>
                        <Wind size={13} color="#73cec0" />
                        <span>Máy sục khí Oxy (Lv.{eq.airStoneLevel}/3)</span>
                      </div>
                      <div style={{ fontSize: 11, color: 'var(--text-on-dark-muted)' }}>
                        Cột bọt khí mịn giúp cá khỏe & nước lâu đục
                      </div>
                    </div>
                    <button
                      type="button"
                      className="btn btn-primary btn-sm"
                      style={{ minHeight: 30, fontSize: 11.5 }}
                      disabled={eq.airStoneLevel >= 3 || goldBalance < nextAirCost || busyAction !== null}
                      onClick={() => onUpdateEquipment({ action: 'UPGRADE_AIRSTONE' })}
                      data-testid="equip-upgrade-airstone-btn"
                    >
                      {eq.airStoneLevel >= 3 ? 'Tối đa' : `Nâng (${nextAirCost}g)`}
                    </button>
                  </div>

                  {/* Chu Đậu Ceramic Waterfall */}
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                    <div style={{ fontSize: 12 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 5, fontWeight: 600 }}>
                        <Waves size={13} color="#7dc1f5" />
                        <span>Lọc thác gốm Chu Đậu (Lv.{eq.waterfallLevel}/3)</span>
                      </div>
                      <div style={{ fontSize: 11, color: 'var(--text-on-dark-muted)' }}>
                        Dòng thác chảy tự nhiên tăng lọc sinh học + Sinh thái
                      </div>
                    </div>
                    <button
                      type="button"
                      className="btn btn-primary btn-sm"
                      style={{ minHeight: 30, fontSize: 11.5 }}
                      disabled={eq.waterfallLevel >= 3 || goldBalance < nextWaterfallCost || busyAction !== null}
                      onClick={() => onUpdateEquipment({ action: 'UPGRADE_WATERFALL' })}
                      data-testid="equip-upgrade-waterfall-btn"
                    >
                      {eq.waterfallLevel >= 3 ? 'Tối đa' : `Nâng (${nextWaterfallCost}g)`}
                    </button>
                  </div>

                  {/* Top Aquarium LED Light Bar */}
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 12 }}>
                      <span style={{ display: 'flex', alignItems: 'center', gap: 5, fontWeight: 600 }}>
                        <Lightbulb size={13} color="#f5cb6c" />
                        <span>Đèn LED Thủy Sinh 2.5D</span>
                      </span>
                      <span style={{ fontSize: 11, color: '#8ef0c0' }}>
                        Đổi quang phổ chiếu sáng bể
                      </span>
                    </div>
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 4 }}>
                      {(
                        [
                          { id: 'OFF', label: 'Tắt' },
                          { id: 'NATURAL', label: 'Tự nhiên' },
                          { id: 'LOTUS_PINK', label: 'Hồng Sen' },
                          { id: 'MOON_CYAN', label: 'Lam Trăng' },
                        ] as Array<{ id: AquariumLedMode; label: string }>
                      ).map((m) => (
                        <button
                          key={m.id}
                          type="button"
                          className={`btn btn-sm ${eq.ledMode === m.id ? 'btn-coral' : 'btn-ghost-dark'}`}
                          style={{ minHeight: 28, padding: '0 4px', fontSize: 11 }}
                          disabled={busyAction !== null}
                          onClick={() => onUpdateEquipment({ action: 'SET_LED', ledMode: m.id })}
                          data-testid={`equip-led-${m.id}`}
                        >
                          {m.label}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              );
            })()}

            {/* Clean & Water Change */}
            <button
              type="button"
              className="btn btn-primary"
              disabled={busyAction !== null}
              onClick={onCleanWater}
              data-testid="clean-water-btn"
            >
              <Droplets size={17} />
              <span>{busyAction === 'clean' ? 'Đang thay nước & vệ sinh...' : 'Vệ sinh đáy & Thay 30% nước'}</span>
            </button>

            <div style={{ fontSize: 12, color: 'var(--text-on-dark-muted)', lineHeight: 1.5 }}>
              <Sparkles size={13} style={{ verticalAlign: 'middle', marginRight: 5 }} />
              Giữ nước sạch trên 80% giúp tự động tích lũy <strong>Điểm Sinh Thái</strong> ngay cả khi bạn ngoại tuyến.
            </div>
          </>
        )}

        {activeTab === 'decor' && (
          <>
            {/* Multi-Aquarium Switcher & Unlock */}
            <div className="food-card" data-testid="multi-aquarium-section">
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontWeight: 700, fontSize: 13.5 }}>
                <Layers size={15} color="#73cec0" />
                <span>Danh sách Hồ cá ({allAquariums.length}/5)</span>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                {allAquariums.map((aq) => (
                  <button
                    key={aq.id}
                    type="button"
                    className={`btn btn-sm ${aq.id === aquarium.id ? 'btn-primary' : 'btn-ghost-dark'}`}
                    style={{ justifyContent: 'space-between' }}
                    onClick={() => onSelectAquarium(aq.id)}
                  >
                    <span>
                      {aq.name} ({aq.capacityLiters}L)
                    </span>
                    <span style={{ fontSize: 11 }}>{aq.fish.length} cá</span>
                  </button>
                ))}
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6, marginTop: 6 }}>
                {AQUARIUM_TEMPLATES.filter((t) => t.priceGold > 0).map((tpl) => {
                  const canUnlock =
                    goldBalance >= tpl.priceGold && ecologyPoints >= tpl.minEcologyPoints && busyAction === null;
                  return (
                    <div
                      key={tpl.themeCode}
                      style={{
                        padding: 8,
                        borderRadius: 8,
                        background: 'rgba(5, 17, 23, 0.72)',
                        border: '1px solid var(--border-jade-subtle)',
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        gap: 8,
                      }}
                    >
                      <div style={{ fontSize: 12 }}>
                        <strong>{tpl.vnName}</strong> ({tpl.capacityLiters}L)
                        <div style={{ color: 'var(--text-on-dark-muted)', fontSize: 11 }}>
                          {tpl.priceGold} Vàng • {tpl.minEcologyPoints} Sinh Thái
                        </div>
                      </div>
                      <button
                        type="button"
                        className="btn btn-coral btn-sm"
                        disabled={!canUnlock}
                        onClick={() => onUnlockAquarium(tpl.themeCode)}
                        data-testid={`unlock-tank-${tpl.themeCode}`}
                      >
                        Mở hồ
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Phase 5: Direct 2.5D Canvas Drag-and-Drop Decor Toggle */}
            <button
              type="button"
              className={`btn ${decorEditMode ? 'btn-coral' : 'btn-primary'}`}
              onClick={onToggleDecorEditMode}
              data-testid="toggle-drag-decor-btn"
            >
              <Move size={16} />
              <span>
                {decorEditMode
                  ? '✓ Xong Kéo-Thả trên bể 2.5D'
                  : '↔ Kéo-Thả tiểu cảnh trực tiếp trên bể 2.5D'}
              </span>
            </button>

            {/* Active Placed Decor Position Sliders */}
            {env.decor.length > 0 && (
              <div className="food-card">
                <strong style={{ fontSize: 13 }}>Đang đặt trong hồ ({env.decor.length}) — kéo vị trí trái/phải</strong>
                {env.decor.map((item) => (
                  <div key={item.code} style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 12 }}>
                      <span>{item.vnName}</span>
                      <button
                        type="button"
                        className="btn btn-ghost-dark btn-sm"
                        style={{ minHeight: 24, padding: '0 6px' }}
                        onClick={() =>
                          onUpdateDecorLayout(env.decor.filter((d) => d.code !== item.code))
                        }
                        aria-label={`Gỡ ${item.vnName}`}
                      >
                        <Trash2 size={12} />
                      </button>
                    </div>
                    <input
                      type="range"
                      min={10}
                      max={90}
                      value={Math.round(item.x * 100)}
                      onChange={(e) => {
                        const nx = Number(e.target.value) / 100;
                        onUpdateDecorLayout(
                          env.decor.map((d) => (d.code === item.code ? { ...d, x: nx } : d)),
                        );
                      }}
                    />
                  </div>
                ))}
              </div>
            )}

            {/* Vietnamese Aquascaping Decor Shop */}
            {DECOR_CATALOG.map((item) => {
              const placed = env.decor.some((d) => d.code === item.code);
              return (
                <div key={item.code} className="food-card" data-testid={`decor-item-${item.code}`}>
                  <div className="food-card-head">
                    <span className="food-name">{item.vnName}</span>
                    <StatusBadge tone={placed ? 'ok' : 'info'} label={placed ? 'Đang bày' : `${item.priceGold}g`} />
                  </div>
                  <div style={{ fontSize: 11.5, color: 'var(--text-on-dark-secondary)', lineHeight: 1.4 }}>
                    {item.description}
                  </div>
                  <div className="food-benefit">
                    +{item.ecologyBonus} Sinh thái
                    {item.hidingSpotsBonus > 0 ? ` • +${item.hidingSpotsBonus} Hang trú` : ''}
                    {item.biofilterBonus > 0 ? ` • +${item.biofilterBonus} Lọc nước` : ''}
                  </div>
                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    disabled={goldBalance < item.priceGold || busyAction !== null}
                    onClick={() => onBuyPlaceDecor(item.code)}
                    data-testid={`buy-decor-${item.code}`}
                  >
                    <ShoppingBag size={13} />
                    <span>{placed ? `Mua & Đặt lại (${item.priceGold}g)` : `Mua & Bày vào bể (${item.priceGold}g)`}</span>
                  </button>
                </div>
              );
            })}
          </>
        )}

        {activeTab === 'schedule' && (
          <>
            <p style={{ margin: 0, fontSize: 12.5, color: 'var(--text-on-dark-secondary)', lineHeight: 1.5 }}>
              Lịch chăm sóc tự động sẽ tự khấu trừ thức ăn trong kho và cho cá ăn khi bạn offline, bảo vệ sức khỏe
              đàn cá mà không ép online liên tục.
            </p>

            {schedules.map((sc, idx) => (
              <div
                key={idx}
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
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 13, fontWeight: 600 }}>
                    <Clock size={14} color="#73cec0" />
                    Khung giờ #{idx + 1}
                  </span>
                  <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 12, cursor: 'pointer' }}>
                    <input
                      type="checkbox"
                      checked={sc.isEnabled}
                      onChange={(e) => {
                        const next = [...schedules];
                        next[idx] = { ...sc, isEnabled: e.target.checked };
                        setSchedules(next);
                      }}
                    />
                    <span>{sc.isEnabled ? 'Đang bật' : 'Tắt'}</span>
                  </label>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1.6fr', gap: 8 }}>
                  <select
                    className="input-dark"
                    style={{ minHeight: 36, padding: '0 8px', fontSize: 13 }}
                    value={sc.hourLocal}
                    aria-label={`Chọn giờ cho khung ${idx + 1}`}
                    onChange={(e) => {
                      const next = [...schedules];
                      next[idx] = { ...sc, hourLocal: Number(e.target.value) };
                      setSchedules(next);
                    }}
                  >
                    {Array.from({ length: 24 }, (_, h) => (
                      <option key={h} value={h}>
                        {String(h).padStart(2, '0')}:00
                      </option>
                    ))}
                  </select>

                  <select
                    className="input-dark"
                    style={{ minHeight: 36, padding: '0 8px', fontSize: 13 }}
                    value={sc.foodId}
                    aria-label={`Chọn loại thức ăn cho khung ${idx + 1}`}
                    onChange={(e) => {
                      const next = [...schedules];
                      next[idx] = { ...sc, foodId: e.target.value };
                      setSchedules(next);
                    }}
                  >
                    {FOODS_LIST.map((f) => (
                      <option key={f.foodId} value={f.foodId}>
                        {f.vnName}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            ))}

            <button
              type="button"
              className="btn btn-primary"
              disabled={busyAction !== null}
              onClick={() => onSaveSchedules(schedules)}
              data-testid="save-schedules-btn"
            >
              <Save size={16} />
              <span>{busyAction === 'schedule' ? 'Đang lưu lịch...' : 'Lưu lịch chăm sóc tự động'}</span>
            </button>
          </>
        )}
      </div>
    </aside>
  );
}
