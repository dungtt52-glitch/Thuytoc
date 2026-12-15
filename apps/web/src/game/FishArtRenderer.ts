import Phaser from 'phaser';
import { getSpeciesById } from '@thuytoc/game-data';

interface RgbColor {
  r: number;
  g: number;
  b: number;
}

function parseHex(hex: string): RgbColor {
  const clean = hex.replace('#', '');
  const full = clean.length === 3
    ? clean.split('').map((c) => c + c).join('')
    : clean;
  const n = Number.parseInt(full, 16);
  if (Number.isNaN(n)) return { r: 46, g: 178, b: 162 };
  return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 };
}

function rgba(c: RgbColor, a: number): string {
  return `rgba(${c.r}, ${c.g}, ${c.b}, ${a})`;
}

function shiftColor(c: RgbColor, delta: number): RgbColor {
  const clamp = (v: number) => Math.max(0, Math.min(255, Math.round(v)));
  return { r: clamp(c.r + delta), g: clamp(c.g + delta), b: clamp(c.b + delta) };
}

function resolvePalette(speciesId: string, variantCode?: string) {
  const sp = getSpeciesById(speciesId);
  const v = sp.variants.find((x) => x.code === variantCode) ?? sp.variants[0];
  return {
    primary: parseHex(v.primaryHex),
    secondary: parseHex(v.secondaryHex),
    accent: parseHex(v.accentHex),
    finMorph: v.finMorph,
    variantCode: v.code,
  };
}

export interface TailPivotInfo {
  jointX: number; // In 260x180 design space relative to (130, 90)
  halfHeight: number;
}

/**
 * Tọa độ khớp gốc đuôi giải phẫu (caudal peduncle) chính xác cho từng loài cá trong hệ tọa độ 260×180.
 */
export function getSpeciesTailPivot(speciesId: string): TailPivotInfo {
  switch (speciesId) {
    case 'vn_bay_mau':
      return { jointX: -12, halfHeight: 5.5 };
    case 'vn_thien_duong':
      return { jointX: -22, halfHeight: 8.5 };
    case 'vn_lia_thia':
      return { jointX: -24, halfHeight: 8 };
    case 'vn_ca_vang':
      return { jointX: -24, halfHeight: 8.5 };
    case 'vn_ca_sac':
      return { jointX: -24, halfHeight: 8 };
    case 'vn_ro_dong':
      return { jointX: -28, halfHeight: 10.5 };
    case 'vn_ca_bong':
      return { jointX: -30, halfHeight: 8.5 };
    case 'vn_ca_tre':
      return { jointX: -36, halfHeight: 9.5 };
    case 'vn_ca_chep':
      return { jointX: -35, halfHeight: 8.5 };
    case 'vn_ca_dieu_hong':
      return { jointX: -35, halfHeight: 11 };
    case 'vn_ca_loc':
      return { jointX: -37, halfHeight: 9.5 };
    case 'vn_tai_tuong':
      return { jointX: -36, halfHeight: 13 };
    case 'vn_ca_that_lat':
      return { jointX: -36, halfHeight: 8.5 };
    case 'vn_chach_lau':
      return { jointX: -42, halfHeight: 11.5 };
    case 'vn_ca_rong':
      return { jointX: -49, halfHeight: 11.5 };
    default:
      return { jointX: -26, halfHeight: 9 };
  }
}

/**
 * Vẽ vây lụa Thủy Mặc sắc nét (không shadowBlur mờ, gân tia chẻ nhánh rõ, gốc vây hòa tan mượt vào thân)
 */
function paintSilkFin(
  ctx: CanvasRenderingContext2D,
  buildPath: () => void,
  grad: CanvasGradient,
  rays: Array<[number, number, number, number]>,
  rayColor: string,
  outlineColor: string,
): void {
  let rx1 = 0;
  let ry1 = 0;
  let rx2 = -40;
  let ry2 = 0;
  if (rays.length > 0) {
    rx1 = rays.reduce((a, r) => a + r[0], 0) / rays.length;
    ry1 = rays.reduce((a, r) => a + r[1], 0) / rays.length;
    rx2 = rays.reduce((a, r) => a + r[2], 0) / rays.length;
    ry2 = rays.reduce((a, r) => a + r[3], 0) / rays.length;
  }

  // 1. Crisp saturated silk fill (ZERO shadowBlur so edges stay razor-sharp!)
  ctx.save();
  buildPath();
  ctx.fillStyle = grad;
  ctx.fill();
  ctx.restore();

  // 2. Clipped sculpted pleats + razor-sharp branching fin rays
  ctx.save();
  buildPath();
  ctx.clip();

  for (let i = 0; i < rays.length - 1; i++) {
    const [ax1, ay1, ax2, ay2] = rays[i];
    const [bx1, by1, bx2, by2] = rays[i + 1];
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255, 255, 255, 0.065)' : 'rgba(4, 18, 26, 0.095)';
    ctx.beginPath();
    ctx.moveTo(ax1, ay1);
    ctx.lineTo(ax2, ay2);
    ctx.lineTo(bx2, by2);
    ctx.lineTo(bx1, by1);
    ctx.closePath();
    ctx.fill();
  }

  ctx.lineCap = 'round';
  for (const [x1, y1, x2, y2] of rays) {
    const mx = (x1 + x2) * 0.52;
    const my = (y1 + y2) * 0.52 - 2.2;

    // Crisp dark rib shadow for tactile depth
    ctx.strokeStyle = 'rgba(6, 20, 28, 0.28)';
    ctx.lineWidth = 1.25;
    ctx.beginPath();
    ctx.moveTo(x1, y1 + 0.7);
    ctx.quadraticCurveTo(mx, my + 0.7, x2, y2 + 0.7);
    ctx.stroke();

    // Sharp luminous silk ray core
    ctx.strokeStyle = rayColor;
    ctx.lineWidth = 1.05;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.quadraticCurveTo(mx, my, x2, y2);
    ctx.stroke();

    // Fine branching Y-tips near outer silk hem
    const fx = x1 + (x2 - x1) * 0.68;
    const fy = y1 + (y2 - y1) * 0.68 - 1.2;
    const dx = x2 - x1;
    const dy = y2 - y1;
    const perpX = -dy * 0.08;
    const perpY = dx * 0.08;
    ctx.lineWidth = 0.72;
    ctx.beginPath();
    ctx.moveTo(fx, fy);
    ctx.lineTo(x2 + perpX, y2 + perpY);
    ctx.moveTo(fx, fy);
    ctx.lineTo(x2 - perpX, y2 - perpY);
    ctx.stroke();
  }

  // Thin crisp outer hem highlight only along the outer edge (0% at body root!)
  const rimFade = ctx.createLinearGradient(rx1, ry1, rx2, ry2);
  rimFade.addColorStop(0, 'rgba(255, 253, 240, 0)');
  rimFade.addColorStop(0.55, 'rgba(255, 253, 240, 0)');
  rimFade.addColorStop(1, 'rgba(255, 253, 240, 0.36)');
  ctx.strokeStyle = rimFade;
  ctx.lineWidth = 1.4;
  buildPath();
  ctx.stroke();
  ctx.restore();

  // 3. Crisp dark contour along outer fin silhouette (still fades cleanly to 0 at body root!)
  ctx.save();
  const outFade = ctx.createLinearGradient(rx1, ry1, rx2, ry2);
  outFade.addColorStop(0, 'rgba(0, 0, 0, 0)');
  outFade.addColorStop(0.24, 'rgba(0, 0, 0, 0)');
  outFade.addColorStop(0.6, outlineColor);
  outFade.addColorStop(1, outlineColor);
  buildPath();
  ctx.strokeStyle = outFade;
  ctx.lineWidth = 1.15;
  ctx.stroke();
  ctx.restore();
}

/**
 * Vẽ phần cuống cơ đuôi nối sâu vào trong thân trên layer 'tail' để không bao giờ hở khe hay lệch màu khi quẫy đuôi!
 */
function paintTailRootBridge(
  ctx: CanvasRenderingContext2D,
  speciesId: string,
  pal: { primary: RgbColor; secondary: RgbColor; accent: RgbColor },
): void {
  const { jointX, halfHeight } = getSpeciesTailPivot(speciesId);
  const pLight = shiftColor(pal.primary, 24);
  const pDark = shiftColor(pal.primary, -28);

  ctx.save();
  const bridgeG = ctx.createLinearGradient(jointX + 14, -halfHeight, jointX - 18, halfHeight);
  bridgeG.addColorStop(0, rgba(pLight, 0.98));
  bridgeG.addColorStop(0.42, rgba(pal.primary, 0.96));
  bridgeG.addColorStop(0.76, rgba(pal.secondary, 0.58));
  bridgeG.addColorStop(1, rgba(pal.secondary, 0));

  ctx.fillStyle = bridgeG;
  ctx.beginPath();
  ctx.moveTo(jointX + 13, -halfHeight * 1.05);
  ctx.quadraticCurveTo(jointX - 4, -halfHeight * 0.92, jointX - 16, -halfHeight * 1.15);
  ctx.quadraticCurveTo(jointX - 20, 0, jointX - 16, halfHeight * 1.15);
  ctx.quadraticCurveTo(jointX - 4, halfHeight * 0.92, jointX + 13, halfHeight * 1.05);
  ctx.closePath();
  ctx.fill();

  // Subtle upper/lower peduncle contour shadow fading smoothly out
  const sh = ctx.createLinearGradient(jointX + 10, 0, jointX - 14, 0);
  sh.addColorStop(0, rgba(pDark, 0.25));
  sh.addColorStop(1, rgba(pDark, 0));
  ctx.fillStyle = sh;
  ctx.fillRect(jointX - 14, halfHeight * 0.25, 24, halfHeight * 0.72);
  ctx.restore();
}

/**
 * Che phủ nét cắt dọc ở cuống đuôi trên layer 'body' bằng cuống thịt bo cong & 3 vảy chuyển tiếp
 * hòa tan mượt từ thân sang tia đuôi!
 */
function paintBodyPeduncleTransition(
  ctx: CanvasRenderingContext2D,
  speciesId: string,
  pal: { primary: RgbColor; secondary: RgbColor; accent: RgbColor },
): void {
  const { jointX, halfHeight } = getSpeciesTailPivot(speciesId);
  const pLight = shiftColor(pal.primary, 32);
  const pDark = shiftColor(pal.primary, -34);

  ctx.save();
  // Smooth organic fleshy taper cap softly erasing the straight vertical rear body line!
  const capG = ctx.createLinearGradient(jointX + 10, 0, jointX - 10, 0);
  capG.addColorStop(0, rgba(pal.primary, 0.98));
  capG.addColorStop(0.55, rgba(pal.primary, 0.85));
  capG.addColorStop(1, rgba(pal.secondary, 0));

  ctx.fillStyle = capG;
  ctx.beginPath();
  ctx.moveTo(jointX + 9, -halfHeight * 0.96);
  ctx.quadraticCurveTo(jointX - 8, -halfHeight * 0.84, jointX - 11, 0);
  ctx.quadraticCurveTo(jointX - 8, halfHeight * 0.84, jointX + 9, halfHeight * 0.96);
  ctx.closePath();
  ctx.fill();

  // 3 tiny overlapping pearlescent transition scales straddling the caudal joint
  const scaleOffsets = [
    [jointX + 1, -halfHeight * 0.42],
    [jointX - 2, 0],
    [jointX + 1, halfHeight * 0.42],
  ];
  for (const [sx, sy] of scaleOffsets) {
    ctx.beginPath();
    ctx.arc(sx, sy, Math.max(2.6, halfHeight * 0.32), -Math.PI * 0.42, Math.PI * 0.42);
    ctx.strokeStyle = rgba(pDark, 0.34);
    ctx.lineWidth = 0.85;
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(sx - 0.6, sy - 0.5, Math.max(2.2, halfHeight * 0.27), -Math.PI * 0.36, Math.PI * 0.2);
    ctx.strokeStyle = rgba(pLight, 0.52);
    ctx.lineWidth = 0.75;
    ctx.stroke();
  }
  ctx.restore();
}

/**
 * Vẽ lưới vảy 3D chạm nổi sắc nét bên trong vùng thân đã clip (giữ độ tương phản rực rỡ, không phủ mờ!)
 */
function paintScales(
  ctx: CanvasRenderingContext2D,
  minX: number,
  maxX: number,
  minY: number,
  maxY: number,
  step: number,
  highlight: string,
  shadow: string,
): void {
  ctx.save();
  for (let row = 0, y = minY; y <= maxY; y += step * 0.68, row++) {
    const xOff = (row % 2) * (step * 0.5);
    let col = 0;
    for (let x = minX + xOff; x <= maxX; x += step, col++) {
      const r = step * 0.53;
      const shimmerHash = Math.abs(Math.sin(row * 12.9898 + col * 78.233) * 43758.5453) % 1;
      if (shimmerHash > 0.72) {
        ctx.fillStyle = shimmerHash > 0.9 ? 'rgba(255, 252, 224, 0.2)' : 'rgba(255, 255, 255, 0.08)';
        ctx.beginPath();
        ctx.arc(x - 0.6, y - 0.4, r * 0.78, -Math.PI * 0.42, Math.PI * 0.42);
        ctx.fill();
      }

      // Crisp dark scale edge shadow
      ctx.beginPath();
      ctx.arc(x + 0.4, y + 0.4, r, -Math.PI * 0.42, Math.PI * 0.42);
      ctx.strokeStyle = shadow;
      ctx.lineWidth = 1.15;
      ctx.stroke();

      // Sharp metallic specular crest
      ctx.beginPath();
      ctx.arc(x - 0.7, y - 0.7, r * 0.84, -Math.PI * 0.36, Math.PI * 0.22);
      ctx.strokeStyle = highlight;
      ctx.lineWidth = 0.95;
      ctx.stroke();
    }
  }
  ctx.restore();
}

/**
 * Vẽ mắt ngọc thủy tinh 3D sống động có tia mống mắt & ánh nước phản chiếu
 */
function paintGlassEye(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  radius: number,
  irisHex: string,
): void {
  ctx.save();
  // Soft recessed orbital socket + golden rim bevel
  ctx.fillStyle = 'rgba(6, 18, 24, 0.38)';
  ctx.beginPath();
  ctx.arc(cx, cy, radius * 1.28, 0, Math.PI * 2);
  ctx.fill();

  // Iridescent metallic iris dome
  const irisGrad = ctx.createRadialGradient(
    cx - radius * 0.28,
    cy - radius * 0.28,
    radius * 0.08,
    cx,
    cy,
    radius,
  );
  irisGrad.addColorStop(0, '#ffffff');
  irisGrad.addColorStop(0.28, '#fff7dc');
  irisGrad.addColorStop(0.62, irisHex);
  irisGrad.addColorStop(1, '#122229');
  ctx.fillStyle = irisGrad;
  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, Math.PI * 2);
  ctx.fill();

  // 12 delicate radial iris sunburst fibers
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, radius * 0.94, 0, Math.PI * 2);
  ctx.clip();
  ctx.strokeStyle = 'rgba(255, 252, 232, 0.35)';
  ctx.lineWidth = 0.65;
  for (let k = 0; k < 12; k++) {
    const ang = (k / 12) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(ang) * radius * 0.45, cy + Math.sin(ang) * radius * 0.45);
    ctx.lineTo(cx + Math.cos(ang) * radius * 0.95, cy + Math.sin(ang) * radius * 0.95);
    ctx.stroke();
  }
  ctx.restore();

  // Deep obsidian pupil with subtle jade inner ring
  ctx.fillStyle = '#040c11';
  ctx.beginPath();
  ctx.arc(cx + radius * 0.1, cy, radius * 0.52, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 245, 200, 0.42)';
  ctx.lineWidth = 0.7;
  ctx.stroke();

  // Lower underwater bounce-light crescent inside eye
  ctx.strokeStyle = 'rgba(182, 248, 240, 0.58)';
  ctx.lineWidth = Math.max(0.9, radius * 0.16);
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(cx, cy, radius * 0.72, Math.PI * 0.18, Math.PI * 0.78);
  ctx.stroke();

  // Crisp curved wet-cornea dome reflection + secondary sparkle
  ctx.fillStyle = 'rgba(255, 255, 255, 0.97)';
  ctx.beginPath();
  ctx.ellipse(cx - radius * 0.26, cy - radius * 0.3, radius * 0.28, radius * 0.2, -0.45, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = 'rgba(255, 255, 255, 0.65)';
  ctx.beginPath();
  ctx.arc(cx + radius * 0.3, cy + radius * 0.28, radius * 0.13, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/**
 * Phủ tương phản 3D tinh tế (chỉ tăng chiều sâu sống lưng & bụng dưới, tuyệt đối KHÔNG phủ sương trắng mờ lên màu vảy & mắt!)
 */
function applyVolumetricBodyShading(
  ctx: CanvasRenderingContext2D,
  _pal: { primary: RgbColor; secondary: RgbColor; accent: RgbColor },
): void {
  ctx.save();
  ctx.globalCompositeOperation = 'source-atop';

  // Crisp subtle 3D shading ONLY at top rim & bottom belly — leaves mid-body & eyes 100% vivid and crisp!
  const cyl = ctx.createLinearGradient(0, 56, 0, 128);
  cyl.addColorStop(0, 'rgba(255, 252, 232, 0.22)');
  cyl.addColorStop(0.16, 'rgba(255, 255, 255, 0)');
  cyl.addColorStop(0.76, 'rgba(0, 0, 0, 0)');
  cyl.addColorStop(0.92, 'rgba(4, 18, 26, 0.28)');
  cyl.addColorStop(1, 'rgba(115, 224, 210, 0.16)');
  ctx.fillStyle = cyl;
  ctx.fillRect(0, 0, 260, 180);

  ctx.restore();
}

/**
 * Vẽ 1 trong 3 bộ phận tách rời ('tail' | 'dorsal' | 'body') hoặc 'full' (cho thumbnail thẻ)
 * Tọa độ chuẩn trên canvas 260×180 (center = 130, 90; đầu quay phải +X, đuôi -X).
 */
export function drawSpeciesLayer(
  ctx: CanvasRenderingContext2D,
  speciesId: string,
  variantCode: string | undefined,
  part: 'tail' | 'dorsal' | 'body' | 'full',
  drawStaticWhiskers = false,
): void {
  const pal = resolvePalette(speciesId, variantCode);
  const pLight = shiftColor(pal.primary, 48);
  const pDark = shiftColor(pal.primary, -52);
  const sLight = shiftColor(pal.secondary, 36);
  const sDark = shiftColor(pal.secondary, -40);
  const aLight = shiftColor(pal.accent, 42);

  const ink = 'rgba(6, 20, 28, 0.74)';
  const rayLight = rgba(aLight, 0.62);
  const scaleHi = rgba(pLight, 0.56);
  const scaleLo = rgba(pDark, 0.42);

  const drawTail = part === 'tail' || part === 'full';
  const drawDorsal = part === 'dorsal' || part === 'full';
  const drawBody = part === 'body' || part === 'full';

  ctx.save();
  ctx.translate(130, 90);

  switch (speciesId) {
    // =========================================================================
    // 1. CÁ LIA THIA — Halfmoon Silk Veil Betta
    // =========================================================================
    case 'vn_lia_thia': {
      if (drawTail) {
        const g = ctx.createRadialGradient(-26, 0, 8, -56, 0, 66);
        g.addColorStop(0, rgba(pal.primary, 1));
        g.addColorStop(0.5, rgba(pal.secondary, 0.92));
        g.addColorStop(0.84, rgba(pal.accent, 0.92));
        g.addColorStop(1, rgba(aLight, 0.68));

        const rays: Array<[number, number, number, number]> = [];
        for (let a = -1.16; a <= 1.17; a += 0.165) {
          rays.push([-24, 0, -24 - Math.cos(a) * 68, Math.sin(a) * 63]);
        }

        paintSilkFin(
          ctx,
          () => {
            ctx.beginPath();
            ctx.moveTo(-24, -7);
            ctx.bezierCurveTo(-50, -60, -90, -50, -92, -17);
            ctx.quadraticCurveTo(-97, 0, -92, 17);
            ctx.bezierCurveTo(-90, 50, -50, 60, -24, 7);
            ctx.closePath();
          },
          g,
          rays,
          rayLight,
          rgba(sDark, 0.58),
        );
      }

      if (drawDorsal) {
        // Grand sweeping Halfmoon Dorsal Veil
        const dg = ctx.createLinearGradient(-12, -10, -40, -64);
        dg.addColorStop(0, rgba(pal.primary, 0.92));
        dg.addColorStop(0.65, rgba(pal.secondary, 0.82));
        dg.addColorStop(1, rgba(pal.accent, 0.66));
        paintSilkFin(
          ctx,
          () => {
            ctx.beginPath();
            ctx.moveTo(14, -13);
            ctx.bezierCurveTo(2, -46, -30, -64, -54, -46);
            ctx.bezierCurveTo(-46, -30, -34, -18, -24, -9);
            ctx.closePath();
          },
          dg,
          [
            [8, -14, -8, -48],
            [0, -14, -22, -52],
            [-10, -13, -36, -50],
            [-18, -11, -48, -44],
          ],
          rayLight,
          rgba(sDark, 0.4),
        );

        // Flowing Curtain Anal Fin
        const ag = ctx.createLinearGradient(6, 12, -32, 58);
        ag.addColorStop(0, rgba(pal.secondary, 0.9));
        ag.addColorStop(0.7, rgba(pal.accent, 0.85));
        ag.addColorStop(1, rgba(aLight, 0.5));
        paintSilkFin(
          ctx,
          () => {
            ctx.beginPath();
            ctx.moveTo(18, 12);
            ctx.bezierCurveTo(10, 44, -22, 58, -52, 46);
            ctx.bezierCurveTo(-42, 28, -32, 16, -24, 9);
            ctx.closePath();
          },
          ag,
          [
            [12, 14, -4, 46],
            [2, 14, -18, 50],
            [-8, 13, -34, 49],
            [-18, 11, -46, 44],
          ],
          rayLight,
          rgba(sDark, 0.42),
        );

        // Trailing Ventral Silk Filaments
        ctx.strokeStyle = rgba(pal.accent, 0.92);
        ctx.lineWidth = 3.2;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(22, 13);
        ctx.quadraticCurveTo(14, 34, 2, 46);
        ctx.stroke();
      }

      if (drawBody) {
        const bodyPath = () => {
          ctx.beginPath();
          ctx.moveTo(56, -1);
          ctx.bezierCurveTo(44, -17, 10, -21, -26, -8);
          ctx.lineTo(-26, 8);
          ctx.bezierCurveTo(10, 21, 44, 17, 56, 2);
          ctx.closePath();
        };

        const bg = ctx.createLinearGradient(0, -20, 0, 20);
        bg.addColorStop(0, rgba(pLight, 1));
        bg.addColorStop(0.45, rgba(pal.primary, 1));
        bg.addColorStop(0.85, rgba(pal.secondary, 1));
        bg.addColorStop(1, rgba(pDark, 1));

        ctx.save();
        bodyPath();
        ctx.fillStyle = bg;
        ctx.fill();
        ctx.clip();

        // Pearlescent cyan/jade scales
        paintScales(ctx, -24, 34, -16, 16, 9, scaleHi, scaleLo);

        // Top sunlit rim sheen
        const rim = ctx.createLinearGradient(0, -20, 0, -4);
        rim.addColorStop(0, 'rgba(235, 255, 250, 0.52)');
        rim.addColorStop(1, 'rgba(235, 255, 250, 0)');
        ctx.fillStyle = rim;
        ctx.fillRect(-26, -20, 84, 16);

        // Metallic gill plate
        ctx.strokeStyle = rgba(sDark, 0.65);
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(32, 1, 13, Math.PI * 0.65, Math.PI * 1.38);
        ctx.stroke();
        ctx.restore();

        bodyPath();
        ctx.strokeStyle = ink;
        ctx.lineWidth = 1.6;
        ctx.stroke();

        // Translucent pectoral fin
        ctx.fillStyle = rgba(aLight, 0.55);
        ctx.beginPath();
        ctx.moveTo(26, 6);
        ctx.quadraticCurveTo(12, 22, 2, 14);
        ctx.quadraticCurveTo(14, 7, 26, 6);
        ctx.fill();

        paintGlassEye(ctx, 41, -3, 5.2, '#86e2d5');
      }
      break;
    }

    // =========================================================================
    // 2. CÁ VÀNG — Plump Calico Butterfly Goldfish
    // =========================================================================
    case 'vn_ca_vang': {
      if (drawTail) {
        const tg = ctx.createLinearGradient(-22, 0, -90, 0);
        tg.addColorStop(0, rgba(pal.primary, 1));
        tg.addColorStop(0.55, rgba(pal.secondary, 0.9));
        tg.addColorStop(1, rgba(pal.accent, 0.72));

        paintSilkFin(
          ctx,
          () => {
            ctx.beginPath();
            ctx.moveTo(-24, -4);
            ctx.bezierCurveTo(-50, -45, -82, -52, -90, -25);
            ctx.bezierCurveTo(-76, -8, -54, -4, -44, 0);
            ctx.bezierCurveTo(-54, 4, -76, 10, -90, 29);
            ctx.bezierCurveTo(-82, 54, -50, 46, -24, 6);
            ctx.closePath();
          },
          tg,
          [
            [-26, -3, -84, -34],
            [-26, -2, -80, -22],
            [-26, -1, -72, -12],
            [-26, 1, -72, 12],
            [-26, 2, -80, 22],
            [-26, 3, -84, 34],
          ],
          'rgba(255, 250, 232, 0.72)',
          rgba(pDark, 0.52),
        );
      }

      if (drawDorsal) {
        const dg = ctx.createLinearGradient(0, -22, -12, -56);
        dg.addColorStop(0, rgba(pal.primary, 0.9));
        dg.addColorStop(0.65, rgba(pal.secondary, 0.82));
        dg.addColorStop(1, rgba(pal.accent, 0.55));
        paintSilkFin(
          ctx,
          () => {
            ctx.beginPath();
            ctx.moveTo(16, -24);
            ctx.bezierCurveTo(6, -54, -18, -56, -26, -34);
            ctx.quadraticCurveTo(-18, -24, -16, -18);
            ctx.closePath();
          },
          dg,
          [
            [8, -24, -2, -48],
            [0, -23, -12, -49],
            [-10, -21, -20, -41],
          ],
          'rgba(255, 248, 230, 0.55)',
          rgba(pDark, 0.38),
        );

        // Twin ventral silk fins
        ctx.fillStyle = rgba(pal.accent, 0.72);
        ctx.beginPath();
        ctx.moveTo(6, 24);
        ctx.quadraticCurveTo(-14, 44, -24, 30);
        ctx.quadraticCurveTo(-12, 22, 6, 24);
        ctx.fill();
      }

      if (drawBody) {
        const bodyPath = () => {
          ctx.beginPath();
          ctx.moveTo(52, 0);
          ctx.bezierCurveTo(44, -26, 8, -32, -26, -10);
          ctx.lineTo(-26, 10);
          ctx.bezierCurveTo(8, 34, 44, 28, 52, 3);
          ctx.closePath();
        };

        const bg = ctx.createRadialGradient(14, -8, 6, 10, 4, 48);
        bg.addColorStop(0, rgba(pLight, 1));
        bg.addColorStop(0.45, rgba(pal.primary, 1));
        bg.addColorStop(0.82, rgba(pal.secondary, 1));
        bg.addColorStop(1, rgba(pal.accent, 1));

        ctx.save();
        bodyPath();
        ctx.fillStyle = bg;
        ctx.fill();
        ctx.clip();

        // Warm pearl cream lower belly
        const belly = ctx.createRadialGradient(12, 22, 4, 12, 20, 34);
        belly.addColorStop(0, rgba(pal.accent, 0.95));
        belly.addColorStop(1, rgba(pal.accent, 0));
        ctx.fillStyle = belly;
        ctx.fillRect(-30, 0, 90, 38);

        // Calico dorsal mottling
        ctx.fillStyle = rgba(pal.secondary, 0.65);
        ctx.beginPath();
        ctx.ellipse(-2, -12, 18, 10, -0.2, 0, Math.PI * 2);
        ctx.fill();

        paintScales(ctx, -22, 28, -22, 22, 10, 'rgba(255,248,225,0.45)', rgba(pDark, 0.25));

        // Gill operculum glow
        ctx.strokeStyle = rgba(pDark, 0.55);
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(28, 2, 16, Math.PI * 0.65, Math.PI * 1.32);
        ctx.stroke();
        ctx.restore();

        bodyPath();
        ctx.strokeStyle = ink;
        ctx.lineWidth = 1.6;
        ctx.stroke();

        // Delicate fluttering pectoral fin
        ctx.fillStyle = rgba(pal.accent, 0.72);
        ctx.beginPath();
        ctx.moveTo(22, 10);
        ctx.bezierCurveTo(10, 30, -8, 26, -2, 12);
        ctx.closePath();
        ctx.fill();

        paintGlassEye(ctx, 37, -4, 6.2, '#f5c768');
      }
      break;
    }

    // =========================================================================
    // 3. CÁ TRÊ VÀNG — Glossy Scaleless Indigenous Catfish (4 whisker pairs animated in scene)
    // =========================================================================
    case 'vn_ca_tre': {
      if (drawTail) {
        const tg = ctx.createLinearGradient(-34, 0, -82, 0);
        tg.addColorStop(0, rgba(pal.primary, 0.94));
        tg.addColorStop(0.6, rgba(pal.secondary, 0.88));
        tg.addColorStop(1, rgba(pal.accent, 0.62));
        paintSilkFin(
          ctx,
          () => {
            ctx.beginPath();
            ctx.moveTo(-34, -10);
            ctx.bezierCurveTo(-60, -18, -82, -12, -84, 0);
            ctx.bezierCurveTo(-82, 12, -60, 18, -34, 10);
            ctx.closePath();
          },
          tg,
          [
            [-36, -6, -78, -6],
            [-36, 0, -80, 0],
            [-36, 6, -78, 6],
          ],
          rgba(pal.accent, 0.35),
          ink,
        );
      }

      if (drawDorsal) {
        // Continuous ribbon dorsal & anal fins iconic to Clarias macrocephalus
        const rg = ctx.createLinearGradient(0, -18, 0, 18);
        rg.addColorStop(0, rgba(pal.secondary, 0.88));
        rg.addColorStop(0.5, rgba(sDark, 0.72));
        rg.addColorStop(1, rgba(pal.secondary, 0.88));

        ctx.fillStyle = rg;
        ctx.beginPath();
        ctx.moveTo(22, -13);
        ctx.quadraticCurveTo(-10, -24, -46, -13);
        ctx.lineTo(-46, -6);
        ctx.lineTo(22, -7);
        ctx.closePath();
        ctx.fill();

        ctx.beginPath();
        ctx.moveTo(14, 12);
        ctx.quadraticCurveTo(-14, 23, -46, 12);
        ctx.lineTo(-46, 6);
        ctx.lineTo(14, 7);
        ctx.closePath();
        ctx.fill();
      }

      if (drawBody) {
        const bodyPath = () => {
          ctx.beginPath();
          ctx.moveTo(64, 1);
          ctx.bezierCurveTo(58, -14, 34, -16, 10, -14);
          ctx.bezierCurveTo(-18, -12, -34, -9, -46, -6);
          ctx.lineTo(-46, 6);
          ctx.bezierCurveTo(-34, 10, -14, 14, 14, 15);
          ctx.bezierCurveTo(38, 16, 60, 14, 64, 5);
          ctx.closePath();
        };

        const bg = ctx.createLinearGradient(0, -16, 0, 16);
        bg.addColorStop(0, rgba(sDark, 1));
        bg.addColorStop(0.32, rgba(pal.primary, 1));
        bg.addColorStop(0.75, rgba(pLight, 0.96));
        bg.addColorStop(1, rgba(pal.accent, 0.95));

        ctx.save();
        bodyPath();
        ctx.fillStyle = bg;
        ctx.fill();
        ctx.clip();

        // Smooth wet-skin specular ribbon (scaleless sheen!)
        const gloss = ctx.createLinearGradient(0, -14, 0, -2);
        gloss.addColorStop(0, 'rgba(255, 250, 224, 0.45)');
        gloss.addColorStop(1, 'rgba(255, 250, 224, 0)');
        ctx.fillStyle = gloss;
        ctx.fillRect(-46, -14, 112, 12);

        // Subtle indigenous olive mottling
        ctx.fillStyle = rgba(sDark, 0.25);
        for (let i = -30; i <= 36; i += 16) {
          ctx.beginPath();
          ctx.ellipse(i, -6, 7, 4, 0.2, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();

        bodyPath();
        ctx.strokeStyle = ink;
        ctx.lineWidth = 1.6;
        ctx.stroke();

        // Static whiskers only when rendering standalone portrait thumbnail
        if (part === 'full' || drawStaticWhiskers) {
          ctx.strokeStyle = rgba(pal.accent, 0.95);
          ctx.lineCap = 'round';
          const wh = [
            [62, -2, 86, -18, 2.2],
            [63, 2, 92, 0, 2.4],
            [61, 6, 84, 18, 2.0],
            [56, 9, 76, 26, 1.7],
          ];
          for (const [x1, y1, x2, y2, lw] of wh) {
            ctx.lineWidth = lw;
            ctx.beginPath();
            ctx.moveTo(x1, y1);
            ctx.quadraticCurveTo((x1 + x2) * 0.55, (y1 + y2) * 0.5 - 3, x2, y2);
            ctx.stroke();
          }
        }

        paintGlassEye(ctx, 48, -5, 4.1, '#f0d284');
      }
      break;
    }

    // =========================================================================
    // 4. CÁ LÓC ĐỒNG — Noble Ocellated River Snakehead Predator
    // =========================================================================
    case 'vn_ca_loc': {
      if (drawTail) {
        const tg = ctx.createRadialGradient(-34, 0, 6, -58, 0, 44);
        tg.addColorStop(0, rgba(pal.primary, 0.95));
        tg.addColorStop(0.7, rgba(pal.secondary, 0.9));
        tg.addColorStop(1, rgba(pal.accent, 0.65));
        paintSilkFin(
          ctx,
          () => {
            ctx.beginPath();
            ctx.moveTo(-36, -10);
            ctx.bezierCurveTo(-56, -28, -82, -24, -84, 0);
            ctx.bezierCurveTo(-82, 24, -56, 28, -36, 10);
            ctx.closePath();
          },
          tg,
          [
            [-36, -6, -78, -16],
            [-36, 0, -80, 0],
            [-36, 6, -78, 16],
          ],
          rgba(pal.accent, 0.45),
          ink,
        );
      }

      if (drawDorsal) {
        // Long sweeping snakehead dorsal & anal crest
        const dg = ctx.createLinearGradient(0, -16, 0, -34);
        dg.addColorStop(0, rgba(pal.secondary, 0.94));
        dg.addColorStop(0.7, rgba(pal.primary, 0.85));
        dg.addColorStop(1, rgba(pal.accent, 0.72));
        paintSilkFin(
          ctx,
          () => {
            ctx.beginPath();
            ctx.moveTo(22, -16);
            ctx.bezierCurveTo(6, -32, -26, -34, -44, -18);
            ctx.lineTo(-36, -10);
            ctx.lineTo(22, -11);
            ctx.closePath();
          },
          dg,
          [
            [12, -15, 6, -29],
            [-4, -14, -10, -31],
            [-20, -13, -26, -30],
            [-32, -12, -38, -24],
          ],
          rgba(pal.accent, 0.45),
          ink,
        );

        paintSilkFin(
          ctx,
          () => {
            ctx.beginPath();
            ctx.moveTo(8, 15);
            ctx.bezierCurveTo(-6, 30, -28, 30, -42, 16);
            ctx.lineTo(-36, 10);
            ctx.lineTo(8, 11);
            ctx.closePath();
          },
          dg,
          [
            [0, 14, -4, 27],
            [-16, 13, -22, 27],
            [-30, 12, -35, 22],
          ],
          rgba(pal.accent, 0.4),
          ink,
        );
      }

      if (drawBody) {
        const bodyPath = () => {
          ctx.beginPath();
          ctx.moveTo(68, 2);
          ctx.bezierCurveTo(56, -14, 30, -18, 4, -17);
          ctx.bezierCurveTo(-20, -16, -32, -12, -42, -9);
          ctx.lineTo(-42, 9);
          ctx.bezierCurveTo(-28, 15, 4, 19, 32, 16);
          ctx.bezierCurveTo(52, 14, 64, 10, 68, 5);
          ctx.closePath();
        };

        const bg = ctx.createLinearGradient(0, -18, 0, 18);
        bg.addColorStop(0, rgba(sDark, 1));
        bg.addColorStop(0.4, rgba(pal.primary, 1));
        bg.addColorStop(0.82, rgba(pal.accent, 0.92));
        bg.addColorStop(1, '#ebe4d2');

        ctx.save();
        bodyPath();
        ctx.fillStyle = bg;
        ctx.fill();
        ctx.clip();

        paintScales(ctx, -40, 42, -16, 15, 9.5, scaleHi, scaleLo);

        // Distinctive ocellated/chevron snakehead river markings
        for (let x = -28; x <= 26; x += 14) {
          ctx.fillStyle = rgba(sDark, 0.72);
          ctx.beginPath();
          ctx.ellipse(x, -4, 5.5, 8, 0.25, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = rgba(pal.accent, 0.85);
          ctx.lineWidth = 1.4;
          ctx.stroke();
        }
        ctx.restore();

        bodyPath();
        ctx.strokeStyle = ink;
        ctx.lineWidth = 1.7;
        ctx.stroke();

        // Muscular rounded pectoral fin
        ctx.fillStyle = rgba(pal.primary, 0.8);
        ctx.beginPath();
        ctx.ellipse(26, 12, 13, 7, 0.45, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = ink;
        ctx.lineWidth = 1.1;
        ctx.stroke();

        paintGlassEye(ctx, 51, -4, 4.8, '#e8a838');
      }
      break;
    }

    // =========================================================================
    // 5. CÁ RÔ ĐỒNG — Resilient Armored Spiny Climbing Perch
    // =========================================================================
    case 'vn_ro_dong': {
      if (drawTail) {
        const tg = ctx.createLinearGradient(-26, 0, -68, 0);
        tg.addColorStop(0, rgba(pal.primary, 0.94));
        tg.addColorStop(1, rgba(pal.accent, 0.62));
        paintSilkFin(
          ctx,
          () => {
            ctx.beginPath();
            ctx.moveTo(-28, -9);
            ctx.bezierCurveTo(-48, -28, -68, -22, -68, 0);
            ctx.bezierCurveTo(-68, 22, -48, 28, -28, 9);
            ctx.closePath();
          },
          tg,
          [
            [-30, -5, -64, -14],
            [-30, 0, -65, 0],
            [-30, 5, -64, 14],
          ],
          rgba(pal.accent, 0.42),
          ink,
        );
      }

      if (drawDorsal) {
        // Iconic serrated spiny dorsal crest of Anabas testudineus
        const dg = ctx.createLinearGradient(0, -18, 0, -40);
        dg.addColorStop(0, rgba(pal.secondary, 0.95));
        dg.addColorStop(1, rgba(pal.accent, 0.78));
        ctx.save();
        ctx.fillStyle = dg;
        ctx.beginPath();
        ctx.moveTo(22, -20);
        for (let sx = 18; sx >= -26; sx -= 7.5) {
          ctx.lineTo(sx - 2, -35 - (sx > -10 ? 4 : 0));
          ctx.lineTo(sx - 5, -24);
        }
        ctx.lineTo(-30, -14);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = ink;
        ctx.lineWidth = 1.3;
        ctx.stroke();
        ctx.restore();

        // Spiny anal fin
        ctx.fillStyle = rgba(pal.secondary, 0.85);
        ctx.beginPath();
        ctx.moveTo(12, 22);
        ctx.lineTo(-22, 30);
        ctx.lineTo(-28, 16);
        ctx.closePath();
        ctx.fill();
      }

      if (drawBody) {
        const bodyPath = () => {
          ctx.beginPath();
          ctx.moveTo(54, 1);
          ctx.bezierCurveTo(44, -24, 6, -29, -30, -11);
          ctx.lineTo(-30, 11);
          ctx.bezierCurveTo(6, 29, 44, 24, 54, 3);
          ctx.closePath();
        };

        const bg = ctx.createLinearGradient(0, -28, 0, 28);
        bg.addColorStop(0, rgba(sDark, 1));
        bg.addColorStop(0.45, rgba(pal.primary, 1));
        bg.addColorStop(0.85, rgba(pal.accent, 0.95));
        bg.addColorStop(1, '#ede3cc');

        ctx.save();
        bodyPath();
        ctx.fillStyle = bg;
        ctx.fill();
        ctx.clip();

        // Earthy crossbars & sturdy armored scales
        ctx.fillStyle = rgba(sDark, 0.24);
        for (let x = -18; x <= 20; x += 11) {
          ctx.fillRect(x, -28, 4.5, 56);
        }
        paintScales(ctx, -28, 34, -22, 22, 9.5, scaleHi, scaleLo);

        // Signature dark defensive spot at tail peduncle
        ctx.fillStyle = 'rgba(18, 28, 22, 0.72)';
        ctx.beginPath();
        ctx.arc(-24, 0, 5.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();

        bodyPath();
        ctx.strokeStyle = ink;
        ctx.lineWidth = 1.7;
        ctx.stroke();

        paintGlassEye(ctx, 38, -4, 5.5, '#d9a441');
      }
      break;
    }

    // =========================================================================
    // 6. CÁ SẶC BƯỚM — Diamond Silk Gourami with Thread Pelvic Feelers
    // =========================================================================
    case 'vn_ca_sac': {
      if (drawTail) {
        const tg = ctx.createLinearGradient(-22, 0, -70, 0);
        tg.addColorStop(0, rgba(pal.primary, 0.88));
        tg.addColorStop(1, rgba(pal.accent, 0.55));
        paintSilkFin(
          ctx,
          () => {
            ctx.beginPath();
            ctx.moveTo(-24, -7);
            ctx.bezierCurveTo(-48, -32, -68, -28, -72, -12);
            ctx.quadraticCurveTo(-58, 0, -72, 12);
            ctx.bezierCurveTo(-68, 28, -48, 32, -24, 7);
            ctx.closePath();
          },
          tg,
          [
            [-26, -4, -66, -16],
            [-26, 0, -58, 0],
            [-26, 4, -66, 16],
          ],
          'rgba(235, 252, 255, 0.55)',
          rgba(sDark, 0.42),
        );
      }

      if (drawDorsal) {
        const fg = ctx.createLinearGradient(0, -18, -24, -52);
        fg.addColorStop(0, rgba(pal.primary, 0.88));
        fg.addColorStop(1, rgba(pal.accent, 0.55));
        paintSilkFin(
          ctx,
          () => {
            ctx.beginPath();
            ctx.moveTo(10, -24);
            ctx.bezierCurveTo(-2, -52, -28, -50, -40, -28);
            ctx.lineTo(-24, -14);
            ctx.closePath();
          },
          fg,
          [
            [2, -24, -12, -45],
            [-10, -22, -26, -42],
          ],
          'rgba(240, 252, 255, 0.5)',
          rgba(sDark, 0.4),
        );

        // Long lacy anal veil
        paintSilkFin(
          ctx,
          () => {
            ctx.beginPath();
            ctx.moveTo(18, 24);
            ctx.bezierCurveTo(6, 44, -26, 44, -38, 24);
            ctx.lineTo(-24, 14);
            ctx.closePath();
          },
          fg,
          [
            [10, 22, 2, 38],
            [-6, 20, -14, 38],
            [-20, 17, -28, 32],
          ],
          'rgba(240, 252, 255, 0.5)',
          rgba(sDark, 0.4),
        );

        // Two long graceful thread-like pelvic feelers (iconic Gourami!)
        ctx.strokeStyle = rgba(pal.accent, 0.92);
        ctx.lineWidth = 2;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(22, 22);
        ctx.bezierCurveTo(10, 44, -16, 56, -42, 54);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(26, 20);
        ctx.bezierCurveTo(18, 38, -2, 48, -24, 48);
        ctx.stroke();
      }

      if (drawBody) {
        const bodyPath = () => {
          ctx.beginPath();
          ctx.moveTo(52, 0);
          ctx.bezierCurveTo(36, -26, 4, -34, -28, -10);
          ctx.lineTo(-28, 10);
          ctx.bezierCurveTo(4, 34, 36, 26, 52, 2);
          ctx.closePath();
        };

        const bg = ctx.createLinearGradient(0, -32, 0, 32);
        bg.addColorStop(0, rgba(pal.secondary, 1));
        bg.addColorStop(0.45, rgba(pal.primary, 1));
        bg.addColorStop(0.9, rgba(pal.accent, 0.96));
        bg.addColorStop(1, '#eef9fb');

        ctx.save();
        bodyPath();
        ctx.fillStyle = bg;
        ctx.fill();
        ctx.clip();

        // Shimmering diagonal pearl stripes + two classic Three-Spot Gourami pearls
        ctx.strokeStyle = rgba(sDark, 0.34);
        ctx.lineWidth = 4;
        for (let x = -18; x <= 24; x += 12) {
          ctx.beginPath();
          ctx.moveTo(x + 6, -32);
          ctx.lineTo(x - 6, 32);
          ctx.stroke();
        }
        ctx.fillStyle = rgba(sDark, 0.65);
        ctx.beginPath();
        ctx.arc(0, -2, 4.5, 0, Math.PI * 2);
        ctx.arc(-20, -1, 4, 0, Math.PI * 2);
        ctx.fill();
        paintScales(ctx, -26, 32, -24, 24, 9, scaleHi, scaleLo);
        ctx.restore();

        bodyPath();
        ctx.strokeStyle = ink;
        ctx.lineWidth = 1.55;
        ctx.stroke();

        paintGlassEye(ctx, 36, -4, 5.4, '#c7f1f7');
      }
      break;
    }

    // =========================================================================
    // 7. CÁ BỐNG TƯỢNG — Ceramic-Mottled Riverbed Goby
    // =========================================================================
    case 'vn_ca_bong': {
      if (drawTail) {
        const tg = ctx.createRadialGradient(-30, 0, 4, -52, 0, 34);
        tg.addColorStop(0, rgba(pal.primary, 0.92));
        tg.addColorStop(1, rgba(pal.accent, 0.6));
        paintSilkFin(
          ctx,
          () => {
            ctx.beginPath();
            ctx.moveTo(-30, -8);
            ctx.bezierCurveTo(-48, -22, -68, -18, -68, 0);
            ctx.bezierCurveTo(-68, 18, -48, 22, -30, 8);
            ctx.closePath();
          },
          tg,
          [
            [-32, -4, -63, -10],
            [-32, 0, -64, 0],
            [-32, 4, -63, 10],
          ],
          rgba(sDark, 0.45),
          ink,
        );
      }

      if (drawDorsal) {
        // Dual rounded goby dorsal fins
        const dg = ctx.createLinearGradient(0, -12, 0, -34);
        dg.addColorStop(0, rgba(pal.secondary, 0.92));
        dg.addColorStop(1, rgba(pal.accent, 0.72));
        paintSilkFin(
          ctx,
          () => {
            ctx.beginPath();
            ctx.moveTo(22, -14);
            ctx.bezierCurveTo(18, -32, 4, -32, 0, -15);
            ctx.closePath();
          },
          dg,
          [[14, -14, 12, -28], [8, -14, 6, -28]],
          rgba(sDark, 0.45),
          ink,
        );
        paintSilkFin(
          ctx,
          () => {
            ctx.beginPath();
            ctx.moveTo(-4, -14);
            ctx.bezierCurveTo(-8, -32, -26, -32, -30, -12);
            ctx.closePath();
          },
          dg,
          [[-12, -13, -14, -28], [-20, -12, -22, -27]],
          rgba(sDark, 0.45),
          ink,
        );
      }

      if (drawBody) {
        const bodyPath = () => {
          ctx.beginPath();
          ctx.moveTo(58, 3);
          ctx.bezierCurveTo(54, -14, 34, -18, 14, -16);
          ctx.bezierCurveTo(-8, -14, -22, -10, -34, -8);
          ctx.lineTo(-34, 8);
          ctx.bezierCurveTo(-18, 14, 14, 18, 42, 15);
          ctx.bezierCurveTo(54, 14, 60, 10, 58, 3);
          ctx.closePath();
        };

        const bg = ctx.createLinearGradient(0, -18, 0, 18);
        bg.addColorStop(0, rgba(pal.secondary, 1));
        bg.addColorStop(0.5, rgba(pal.primary, 1));
        bg.addColorStop(1, rgba(pal.accent, 0.96));

        ctx.save();
        bodyPath();
        ctx.fillStyle = bg;
        ctx.fill();
        ctx.clip();

        // Ceramic marbled camo patches
        ctx.fillStyle = rgba(sDark, 0.52);
        const blotches = [
          [20, -6, 11, 7],
          [0, 2, 12, 8],
          [-18, -4, 10, 7],
          [34, 4, 8, 5],
        ];
        for (const [bx, by, rx, ry] of blotches) {
          ctx.beginPath();
          ctx.ellipse(bx, by, rx, ry, 0.3, 0, Math.PI * 2);
          ctx.fill();
        }
        paintScales(ctx, -32, 36, -14, 14, 8.5, scaleHi, scaleLo);
        ctx.restore();

        bodyPath();
        ctx.strokeStyle = ink;
        ctx.lineWidth = 1.65;
        ctx.stroke();

        // Wide resting fan pectoral fin
        ctx.fillStyle = rgba(pal.accent, 0.78);
        ctx.beginPath();
        ctx.ellipse(22, 14, 15, 9, 0.35, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = ink;
        ctx.lineWidth = 1.2;
        ctx.stroke();

        // High-set perched goby eye
        paintGlassEye(ctx, 43, -8, 5.6, '#d9bf7a');
      }
      break;
    }

    // =========================================================================
    // 8. CÁ BẢY MÀU — Jewel Iridescent Mosaic Delta Guppy
    // =========================================================================
    case 'vn_bay_mau': {
      if (drawTail) {
        // Dramatic luminous iridescent mosaic delta tail
        const tg = ctx.createLinearGradient(-12, 0, -76, 0);
        tg.addColorStop(0, rgba(pal.primary, 0.96));
        tg.addColorStop(0.45, rgba(pal.secondary, 0.9));
        tg.addColorStop(0.85, rgba(pal.accent, 0.85));
        tg.addColorStop(1, 'rgba(255, 250, 220, 0.65)');

        paintSilkFin(
          ctx,
          () => {
            ctx.beginPath();
            ctx.moveTo(-12, -5);
            ctx.bezierCurveTo(-36, -34, -68, -42, -74, -22);
            ctx.quadraticCurveTo(-78, 0, -74, 22);
            ctx.bezierCurveTo(-68, 42, -36, 34, -12, 5);
            ctx.closePath();
          },
          tg,
          [
            [-14, -2, -70, -24],
            [-14, -1, -72, -10],
            [-14, 1, -72, 10],
            [-14, 2, -70, 24],
          ],
          'rgba(255, 250, 232, 0.62)',
          rgba(sDark, 0.38),
        );
      }

      if (drawDorsal) {
        const dg = ctx.createLinearGradient(8, -10, -24, -38);
        dg.addColorStop(0, rgba(pal.primary, 0.92));
        dg.addColorStop(1, rgba(pal.accent, 0.72));
        paintSilkFin(
          ctx,
          () => {
            ctx.beginPath();
            ctx.moveTo(10, -10);
            ctx.bezierCurveTo(0, -34, -24, -38, -32, -22);
            ctx.lineTo(-14, -7);
            ctx.closePath();
          },
          dg,
          [[4, -10, -12, -30], [-6, -9, -24, -26]],
          'rgba(255, 250, 230, 0.55)',
          rgba(sDark, 0.35),
        );
      }

      if (drawBody) {
        const bodyPath = () => {
          ctx.beginPath();
          ctx.moveTo(44, -1);
          ctx.bezierCurveTo(34, -13, 8, -14, -14, -6);
          ctx.lineTo(-14, 6);
          ctx.bezierCurveTo(8, 14, 34, 13, 44, 2);
          ctx.closePath();
        };

        const bg = ctx.createLinearGradient(-14, -12, 44, 12);
        bg.addColorStop(0, rgba(pal.primary, 1));
        bg.addColorStop(0.55, rgba(pal.accent, 0.95));
        bg.addColorStop(1, '#f4efe6');

        ctx.save();
        bodyPath();
        ctx.fillStyle = bg;
        ctx.fill();
        ctx.clip();

        // Shimmering jewel mosaic glint
        ctx.fillStyle = rgba(pal.secondary, 0.5);
        ctx.beginPath();
        ctx.ellipse(-2, 0, 14, 7, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();

        bodyPath();
        ctx.strokeStyle = ink;
        ctx.lineWidth = 1.4;
        ctx.stroke();

        paintGlassEye(ctx, 32, -2, 4.6, '#90e8f0');
      }
      break;
    }

    // =========================================================================
    // 9. CÁ CHÉP SÔNG HỒNG — Regal Metallic Vietnamese Carp (Cá Chép Hóa Rồng)
    // =========================================================================
    case 'vn_ca_chep': {
      if (drawTail) {
        const tg = ctx.createLinearGradient(-32, 0, -92, 0);
        tg.addColorStop(0, rgba(pal.primary, 1));
        tg.addColorStop(0.55, rgba(pal.accent, 0.92));
        tg.addColorStop(1, 'rgba(255, 250, 230, 0.74)');

        paintSilkFin(
          ctx,
          () => {
            ctx.beginPath();
            ctx.moveTo(-34, -8);
            ctx.bezierCurveTo(-56, -40, -84, -46, -92, -24);
            ctx.bezierCurveTo(-78, -10, -64, -4, -56, 0);
            ctx.bezierCurveTo(-64, 4, -78, 10, -92, 24);
            ctx.bezierCurveTo(-84, 46, -56, 40, -34, 8);
            ctx.closePath();
          },
          tg,
          [
            [-36, -5, -86, -28],
            [-36, -3, -80, -16],
            [-36, -1, -72, -8],
            [-36, 1, -72, 8],
            [-36, 3, -80, 16],
            [-36, 5, -86, 28],
          ],
          'rgba(255, 248, 226, 0.74)',
          rgba(sDark, 0.56),
        );
      }

      if (drawDorsal) {
        const dg = ctx.createLinearGradient(0, -20, -10, -52);
        dg.addColorStop(0, rgba(pal.primary, 0.94));
        dg.addColorStop(0.6, rgba(pal.secondary, 0.84));
        dg.addColorStop(1, rgba(pal.accent, 0.65));
        paintSilkFin(
          ctx,
          () => {
            ctx.beginPath();
            ctx.moveTo(22, -21);
            ctx.bezierCurveTo(10, -48, -18, -48, -30, -28);
            ctx.lineTo(-22, -16);
            ctx.closePath();
          },
          dg,
          [
            [14, -21, 6, -42],
            [2, -20, -6, -44],
            [-10, -18, -18, -39],
          ],
          'rgba(255, 248, 224, 0.55)',
          rgba(sDark, 0.42),
        );
      }

      if (drawBody) {
        const bodyPath = () => {
          ctx.beginPath();
          ctx.moveTo(64, 2);
          ctx.bezierCurveTo(54, -22, 20, -29, -12, -20);
          ctx.bezierCurveTo(-24, -16, -32, -11, -38, -8);
          ctx.lineTo(-38, 8);
          ctx.bezierCurveTo(-24, 16, 12, 26, 42, 21);
          ctx.bezierCurveTo(56, 18, 64, 10, 64, 2);
          ctx.closePath();
        };

        const bg = ctx.createLinearGradient(0, -26, 0, 26);
        bg.addColorStop(0, rgba(pal.secondary, 1));
        bg.addColorStop(0.4, rgba(pal.primary, 1));
        bg.addColorStop(0.85, rgba(pal.accent, 0.96));
        bg.addColorStop(1, '#fff9ec');

        ctx.save();
        bodyPath();
        ctx.fillStyle = bg;
        ctx.fill();
        ctx.clip();

        // Kohaku / royal crown markings + crisp geometric metallic koi scales
        ctx.fillStyle = rgba(pal.secondary, 0.72);
        ctx.beginPath();
        ctx.ellipse(26, -12, 16, 9, 0.15, 0, Math.PI * 2);
        ctx.ellipse(-6, -10, 15, 10, -0.15, 0, Math.PI * 2);
        ctx.fill();

        paintScales(ctx, -34, 38, -20, 20, 10.5, 'rgba(255,250,230,0.52)', rgba(sDark, 0.34));

        // Gill operculum gold rim
        ctx.strokeStyle = rgba(sDark, 0.6);
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.arc(38, 2, 16, Math.PI * 0.65, Math.PI * 1.35);
        ctx.stroke();
        ctx.restore();

        bodyPath();
        ctx.strokeStyle = ink;
        ctx.lineWidth = 1.75;
        ctx.stroke();

        // Sweeping regal butterfly pectoral fin
        ctx.fillStyle = rgba(pal.accent, 0.78);
        ctx.beginPath();
        ctx.moveTo(32, 12);
        ctx.bezierCurveTo(18, 36, -6, 32, 2, 14);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = rgba(sDark, 0.4);
        ctx.lineWidth = 1.2;
        ctx.stroke();

        // Delicate Carp mouth barbels
        ctx.strokeStyle = rgba(pal.accent, 0.92);
        ctx.lineWidth = 2;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(61, 8);
        ctx.quadraticCurveTo(64, 18, 56, 23);
        ctx.stroke();

        paintGlassEye(ctx, 48, -5, 5.4, '#f5c762');
      }
      break;
    }

    // =========================================================================
    // 10. CÁ THIÊN ĐƯỜNG (CÁ CỜ) — Iconic Striped Vietnamese Paradise Fish
    // =========================================================================
    case 'vn_thien_duong':
    default: {
      if (drawTail) {
        // Dramatic deeply forked lyre tail with twin trailing silk streamers!
        const tg = ctx.createLinearGradient(-22, 0, -90, 0);
        tg.addColorStop(0, rgba(pal.primary, 0.94));
        tg.addColorStop(0.55, rgba(pal.secondary, 0.86));
        tg.addColorStop(1, rgba(pal.accent, 0.62));
        paintSilkFin(
          ctx,
          () => {
            ctx.beginPath();
            ctx.moveTo(-22, -7);
            ctx.bezierCurveTo(-48, -32, -76, -42, -92, -32);
            ctx.bezierCurveTo(-76, -16, -60, -8, -52, 0);
            ctx.bezierCurveTo(-60, 8, -76, 16, -92, 32);
            ctx.bezierCurveTo(-76, 42, -48, 32, -22, 7);
            ctx.closePath();
          },
          tg,
          [
            [-24, -4, -84, -28],
            [-24, -2, -68, -14],
            [-24, 2, -68, 14],
            [-24, 4, -84, 28],
          ],
          rgba(aLight, 0.55),
          rgba(sDark, 0.45),
        );
      }

      if (drawDorsal) {
        // Long sweeping pointed banner dorsal & anal fins
        const fg = ctx.createLinearGradient(0, -14, -48, -44);
        fg.addColorStop(0, rgba(pal.secondary, 0.92));
        fg.addColorStop(0.65, rgba(pal.primary, 0.85));
        fg.addColorStop(1, rgba(pal.accent, 0.72));
        paintSilkFin(
          ctx,
          () => {
            ctx.beginPath();
            ctx.moveTo(14, -16);
            ctx.bezierCurveTo(-6, -42, -38, -46, -60, -34);
            ctx.bezierCurveTo(-42, -22, -30, -14, -22, -9);
            ctx.closePath();
          },
          fg,
          [
            [6, -15, -16, -36],
            [-6, -14, -36, -38],
            [-16, -12, -52, -34],
          ],
          rgba(aLight, 0.52),
          rgba(sDark, 0.42),
        );

        paintSilkFin(
          ctx,
          () => {
            ctx.beginPath();
            ctx.moveTo(16, 15);
            ctx.bezierCurveTo(-4, 42, -38, 46, -60, 34);
            ctx.bezierCurveTo(-42, 22, -30, 14, -22, 9);
            ctx.closePath();
          },
          fg,
          [
            [8, 14, -14, 36],
            [-4, 13, -34, 38],
            [-16, 11, -52, 34],
          ],
          rgba(aLight, 0.52),
          rgba(sDark, 0.42),
        );
      }

      if (drawBody) {
        const bodyPath = () => {
          ctx.beginPath();
          ctx.moveTo(54, 0);
          ctx.bezierCurveTo(42, -19, 10, -23, -24, -10);
          ctx.lineTo(-24, 10);
          ctx.bezierCurveTo(10, 23, 42, 19, 54, 2);
          ctx.closePath();
        };

        const bg = ctx.createLinearGradient(0, -22, 0, 22);
        bg.addColorStop(0, rgba(pal.secondary, 1));
        bg.addColorStop(0.5, rgba(pal.primary, 1));
        bg.addColorStop(1, rgba(pal.secondary, 0.96));

        ctx.save();
        bodyPath();
        ctx.fillStyle = bg;
        ctx.fill();
        ctx.clip();

        // Iconic alternating turquoise & coral vertical stripes of Macropodus opercularis!
        for (let i = 0, x = -22; x <= 32; x += 8.5, i++) {
          ctx.fillStyle = i % 2 === 0 ? rgba(pal.primary, 0.88) : rgba(pal.accent, 0.78);
          ctx.fillRect(x, -24, 4.4, 48);
        }
        paintScales(ctx, -22, 34, -18, 18, 8.5, 'rgba(240,255,255,0.34)', rgba(sDark, 0.28));

        // Signature blue-edged gill operculum spot
        ctx.fillStyle = rgba(sDark, 0.85);
        ctx.beginPath();
        ctx.arc(30, 1, 4.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = rgba(pal.accent, 0.95);
        ctx.lineWidth = 1.4;
        ctx.stroke();
        ctx.restore();

        bodyPath();
        ctx.strokeStyle = ink;
        ctx.lineWidth = 1.6;
        ctx.stroke();

        paintGlassEye(ctx, 40, -3, 5.1, '#f2876d');
      }
      break;
    }

    // =========================================================================
    // 11. CÁ TAI TƯỢNG — Deep Rounded Giant Gourami + Sweeping Ventral Threads
    // =========================================================================
    case 'vn_tai_tuong': {
      if (drawTail) {
        const g = ctx.createLinearGradient(-34, 0, -82, 0);
        g.addColorStop(0, rgba(pal.primary, 0.94));
        g.addColorStop(0.6, rgba(pal.secondary, 0.88));
        g.addColorStop(1, rgba(pal.accent, 0.72));
        paintSilkFin(
          ctx,
          () => {
            ctx.beginPath();
            ctx.moveTo(-36, -14);
            ctx.bezierCurveTo(-58, -32, -82, -26, -80, 0);
            ctx.bezierCurveTo(-82, 26, -58, 32, -36, 14);
            ctx.closePath();
          },
          g,
          [
            [-36, -10, -76, -18],
            [-36, -3, -78, -6],
            [-36, 3, -78, 6],
            [-36, 10, -76, 18],
          ],
          rayLight,
          rgba(sDark, 0.45),
        );
      }

      if (drawDorsal) {
        // Tall rounded sweeping dorsal + sweeping anal skirt + signature long thread feelers
        const dg = ctx.createLinearGradient(0, -24, -46, -58);
        dg.addColorStop(0, rgba(pal.secondary, 0.92));
        dg.addColorStop(0.6, rgba(pal.primary, 0.85));
        dg.addColorStop(1, rgba(pal.accent, 0.78));
        paintSilkFin(
          ctx,
          () => {
            ctx.beginPath();
            ctx.moveTo(14, -30);
            ctx.bezierCurveTo(-8, -56, -42, -56, -56, -30);
            ctx.bezierCurveTo(-48, -18, -38, -14, -34, -12);
            ctx.closePath();
          },
          dg,
          [
            [6, -28, -8, -48],
            [-6, -28, -26, -50],
            [-20, -26, -44, -44],
          ],
          rayLight,
          rgba(sDark, 0.4),
        );

        const ag = ctx.createLinearGradient(10, 26, -48, 58);
        ag.addColorStop(0, rgba(pal.secondary, 0.92));
        ag.addColorStop(0.7, rgba(pal.primary, 0.86));
        ag.addColorStop(1, rgba(pal.accent, 0.72));
        paintSilkFin(
          ctx,
          () => {
            ctx.beginPath();
            ctx.moveTo(24, 30);
            ctx.bezierCurveTo(6, 56, -38, 56, -54, 30);
            ctx.lineTo(-34, 14);
            ctx.closePath();
          },
          ag,
          [
            [14, 30, 0, 50],
            [0, 30, -18, 50],
            [-14, 26, -38, 44],
          ],
          rayLight,
          rgba(sDark, 0.4),
        );

        // Long trailing gourami ventral silk threads
        ctx.save();
        ctx.strokeStyle = rgba(aLight, 0.88);
        ctx.lineWidth = 2.0;
        ctx.beginPath();
        ctx.moveTo(28, 28);
        ctx.bezierCurveTo(8, 56, -30, 68, -68, 58);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(32, 26);
        ctx.bezierCurveTo(16, 48, -18, 60, -54, 54);
        ctx.stroke();
        ctx.restore();
      }

      if (drawBody) {
        const bodyPath = () => {
          ctx.beginPath();
          // Prominent gourami forehead nuchal hump & fleshy protruding lips
          ctx.moveTo(64, 4);
          ctx.bezierCurveTo(60, -12, 48, -32, 16, -38);
          ctx.bezierCurveTo(-12, -40, -32, -24, -40, -10);
          ctx.lineTo(-40, 12);
          ctx.bezierCurveTo(-28, 30, -4, 40, 24, 36);
          ctx.bezierCurveTo(48, 32, 60, 18, 64, 8);
          ctx.closePath();
        };

        const bg = ctx.createLinearGradient(0, -38, 0, 38);
        bg.addColorStop(0, rgba(pal.secondary, 1));
        bg.addColorStop(0.45, rgba(pal.primary, 1));
        bg.addColorStop(0.85, rgba(pLight, 0.96));
        bg.addColorStop(1, rgba(pal.accent, 0.9));

        ctx.save();
        bodyPath();
        ctx.fillStyle = bg;
        ctx.fill();
        ctx.clip();
        paintScales(ctx, -36, 40, -32, 32, 11.5, scaleHi, scaleLo);
        // Subtle pearl sheen band across flank
        ctx.fillStyle = rgba(aLight, 0.16);
        ctx.beginPath();
        ctx.ellipse(6, -6, 36, 16, -0.1, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();

        bodyPath();
        ctx.strokeStyle = ink;
        ctx.lineWidth = 1.8;
        ctx.stroke();

        // Rounded pectoral paddle fin
        ctx.fillStyle = rgba(pal.accent, 0.65);
        ctx.beginPath();
        ctx.ellipse(24, 14, 14, 8, 0.35, 0, Math.PI * 2);
        ctx.fill();

        paintGlassEye(ctx, 44, -6, 6.2, '#e2c376');
      }
      break;
    }

    // =========================================================================
    // 12. CÁ CHẠCH LẤU — Serpentine Mekong Leopard Spine-Eel
    // =========================================================================
    case 'vn_chach_lau': {
      if (drawTail) {
        const g = ctx.createLinearGradient(-46, 0, -96, 0);
        g.addColorStop(0, rgba(pal.primary, 0.95));
        g.addColorStop(0.6, rgba(pal.secondary, 0.9));
        g.addColorStop(1, rgba(pal.accent, 0.8));
        paintSilkFin(
          ctx,
          () => {
            ctx.beginPath();
            ctx.moveTo(-42, -13);
            ctx.bezierCurveTo(-68, -18, -94, -10, -96, 0);
            ctx.bezierCurveTo(-94, 12, -68, 18, -42, 13);
            ctx.closePath();
          },
          g,
          [
            [-46, -8, -88, -6],
            [-46, 0, -92, 0],
            [-46, 8, -88, 6],
          ],
          rayLight,
          rgba(sDark, 0.5),
        );
      }

      if (drawDorsal) {
        // Distinctive Mekong spiny-eel row of tiny independent dorsal finlets + trailing ribbon
        ctx.save();
        ctx.strokeStyle = rgba(pal.accent, 0.92);
        ctx.lineWidth = 2.0;
        for (let sx = 30; sx >= -34; sx -= 8) {
          ctx.beginPath();
          ctx.moveTo(sx, -14);
          ctx.lineTo(sx - 5, -22);
          ctx.stroke();
        }
        ctx.restore();

        const rg = ctx.createLinearGradient(-14, -14, -64, -24);
        rg.addColorStop(0, rgba(pal.secondary, 0.88));
        rg.addColorStop(1, rgba(pal.accent, 0.78));
        paintSilkFin(
          ctx,
          () => {
            ctx.beginPath();
            ctx.moveTo(-18, -14);
            ctx.quadraticCurveTo(-48, -26, -78, -12);
            ctx.lineTo(-42, -10);
            ctx.closePath();
          },
          rg,
          [
            [-28, -14, -44, -20],
            [-44, -14, -62, -17],
          ],
          rayLight,
          rgba(sDark, 0.45),
        );
      }

      if (drawBody) {
        const bodyPath = () => {
          ctx.beginPath();
          // Pointed probe-like rostrum snout & sleek serpentine eel torso
          ctx.moveTo(86, 2);
          ctx.quadraticCurveTo(68, -6, 48, -13);
          ctx.bezierCurveTo(18, -18, -22, -16, -54, -12);
          ctx.lineTo(-54, 12);
          ctx.bezierCurveTo(-22, 17, 20, 17, 50, 12);
          ctx.quadraticCurveTo(68, 8, 86, 5);
          ctx.closePath();
        };

        const bg = ctx.createLinearGradient(0, -16, 0, 16);
        bg.addColorStop(0, rgba(pal.secondary, 1));
        bg.addColorStop(0.5, rgba(pal.primary, 1));
        bg.addColorStop(1, rgba(pal.accent, 0.92));

        ctx.save();
        bodyPath();
        ctx.fillStyle = bg;
        ctx.fill();
        ctx.clip();

        // Iconic golden-rimmed leopard tire-track reticulations of Mastacembelus favus!
        for (let x = -46; x <= 44; x += 14) {
          ctx.strokeStyle = rgba(pal.secondary, 0.92);
          ctx.lineWidth = 3.2;
          ctx.beginPath();
          ctx.ellipse(x, -2, 6, 8, 0.25, 0, Math.PI * 2);
          ctx.stroke();

          ctx.fillStyle = rgba(pal.accent, 0.48);
          ctx.beginPath();
          ctx.arc(x, -2, 2.8, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();

        bodyPath();
        ctx.strokeStyle = ink;
        ctx.lineWidth = 1.65;
        ctx.stroke();

        // Small rounded pectoral fin behind gill
        ctx.fillStyle = rgba(pal.accent, 0.72);
        ctx.beginPath();
        ctx.ellipse(42, 8, 8, 5, 0.4, 0, Math.PI * 2);
        ctx.fill();

        paintGlassEye(ctx, 59, -4, 4.3, '#f4cc66');
      }
      break;
    }

    // =========================================================================
    // 13. CÁ THÁT LÁT CƯỜM — Arched Silver Knifefish + Ringed Pearl Ocelli
    // =========================================================================
    case 'vn_ca_that_lat': {
      if (drawTail) {
        // Tapered knife-tip continuous ribbon tail
        const g = ctx.createLinearGradient(-34, 8, -88, 0);
        g.addColorStop(0, rgba(pal.primary, 0.92));
        g.addColorStop(0.6, rgba(pal.secondary, 0.85));
        g.addColorStop(1, rgba(pal.accent, 0.72));
        paintSilkFin(
          ctx,
          () => {
            ctx.beginPath();
            ctx.moveTo(-36, -8);
            ctx.bezierCurveTo(-58, -8, -84, 2, -92, 10);
            ctx.bezierCurveTo(-76, 22, -52, 26, -34, 22);
            ctx.closePath();
          },
          g,
          [
            [-40, 2, -84, 10],
            [-40, 12, -74, 18],
          ],
          rayLight,
          rgba(sDark, 0.45),
        );
      }

      if (drawDorsal) {
        // Tiny feather-plume dorsal + long sweeping undulating knife-ribbon anal fin
        const dg = ctx.createLinearGradient(0, -28, -16, -48);
        dg.addColorStop(0, rgba(pal.secondary, 0.9));
        dg.addColorStop(1, rgba(pal.accent, 0.82));
        paintSilkFin(
          ctx,
          () => {
            ctx.beginPath();
            ctx.moveTo(4, -27);
            ctx.quadraticCurveTo(-4, -50, -16, -42);
            ctx.quadraticCurveTo(-12, -32, -8, -24);
            ctx.closePath();
          },
          dg,
          [[0, -28, -10, -42]],
          rayLight,
          rgba(sDark, 0.45),
        );

        const ag = ctx.createLinearGradient(34, 22, -56, 38);
        ag.addColorStop(0, rgba(pal.secondary, 0.84));
        ag.addColorStop(0.5, rgba(pal.primary, 0.88));
        ag.addColorStop(1, rgba(pal.accent, 0.78));
        paintSilkFin(
          ctx,
          () => {
            ctx.beginPath();
            ctx.moveTo(36, 20);
            ctx.bezierCurveTo(18, 38, -20, 40, -64, 22);
            ctx.lineTo(-42, 10);
            ctx.closePath();
          },
          ag,
          [
            [26, 22, 18, 34],
            [12, 22, 2, 36],
            [-4, 20, -14, 35],
            [-20, 18, -32, 32],
            [-36, 14, -48, 26],
          ],
          rayLight,
          rgba(sDark, 0.4),
        );
      }

      if (drawBody) {
        const bodyPath = () => {
          ctx.beginPath();
          // Iconic concave head slope rising into a proud arched knifefish humpback!
          ctx.moveTo(68, 8);
          ctx.quadraticCurveTo(54, 4, 42, -8);
          ctx.bezierCurveTo(28, -32, -4, -36, -34, -18);
          ctx.lineTo(-56, 4);
          ctx.lineTo(-42, 18);
          ctx.bezierCurveTo(-10, 24, 34, 24, 68, 12);
          ctx.closePath();
        };

        const bg = ctx.createLinearGradient(0, -34, 0, 24);
        bg.addColorStop(0, rgba(pal.secondary, 1));
        bg.addColorStop(0.45, rgba(pal.primary, 1));
        bg.addColorStop(1, rgba(pal.accent, 0.96));

        ctx.save();
        bodyPath();
        ctx.fillStyle = bg;
        ctx.fill();
        ctx.clip();
        paintScales(ctx, -44, 46, -28, 20, 8.5, 'rgba(255,255,255,0.45)', scaleLo);

        // Signature ringed pearl "cườm" ocelli spots along the lower posterior flank!
        const ocelliX = [-32, -18, -4, 10, 22];
        for (let i = 0; i < ocelliX.length; i++) {
          const ox = ocelliX[i];
          const oy = 8 + (i % 2) * 3;
          ctx.fillStyle = rgba(pal.accent, 0.96);
          ctx.beginPath();
          ctx.arc(ox, oy, 5.2, 0, Math.PI * 2);
          ctx.fill();

          ctx.fillStyle = '#18242b';
          ctx.beginPath();
          ctx.arc(ox, oy, 3.1, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();

        bodyPath();
        ctx.strokeStyle = ink;
        ctx.lineWidth = 1.65;
        ctx.stroke();

        paintGlassEye(ctx, 51, 3, 5.2, '#d8e9ef');
      }
      break;
    }

    // =========================================================================
    // 14. CÁ ĐIÊU HỒNG — Luminous Lotus-Coral Celebratory River Fish
    // =========================================================================
    case 'vn_ca_dieu_hong': {
      if (drawTail) {
        const g = ctx.createLinearGradient(-32, 0, -82, 0);
        g.addColorStop(0, rgba(pal.primary, 0.94));
        g.addColorStop(0.65, rgba(pal.secondary, 0.86));
        g.addColorStop(1, rgba(pal.accent, 0.78));
        paintSilkFin(
          ctx,
          () => {
            ctx.beginPath();
            ctx.moveTo(-34, -12);
            ctx.bezierCurveTo(-56, -34, -84, -30, -80, -4);
            ctx.quadraticCurveTo(-74, 0, -80, 4);
            ctx.bezierCurveTo(-84, 30, -56, 34, -34, 12);
            ctx.closePath();
          },
          g,
          [
            [-36, -8, -76, -22],
            [-36, -2, -74, -6],
            [-36, 2, -74, 6],
            [-36, 8, -76, 22],
          ],
          rayLight,
          rgba(sDark, 0.42),
        );
      }

      if (drawDorsal) {
        // Broad continuous coral-pink spiny-to-soft dorsal crest
        const dg = ctx.createLinearGradient(18, -22, -46, -48);
        dg.addColorStop(0, rgba(pal.secondary, 0.92));
        dg.addColorStop(0.6, rgba(pal.primary, 0.88));
        dg.addColorStop(1, rgba(pal.accent, 0.82));
        paintSilkFin(
          ctx,
          () => {
            ctx.beginPath();
            ctx.moveTo(28, -22);
            ctx.lineTo(18, -42);
            ctx.lineTo(8, -36);
            ctx.lineTo(-2, -46);
            ctx.lineTo(-14, -40);
            ctx.quadraticCurveTo(-36, -50, -48, -28);
            ctx.lineTo(-32, -12);
            ctx.closePath();
          },
          dg,
          [
            [18, -24, 14, -40],
            [4, -24, -2, -44],
            [-10, -22, -24, -42],
            [-24, -18, -42, -32],
          ],
          rayLight,
          rgba(sDark, 0.4),
        );

        const ag = ctx.createLinearGradient(0, 22, -38, 46);
        ag.addColorStop(0, rgba(pal.primary, 0.9));
        ag.addColorStop(1, rgba(pal.accent, 0.78));
        paintSilkFin(
          ctx,
          () => {
            ctx.beginPath();
            ctx.moveTo(6, 24);
            ctx.bezierCurveTo(-6, 46, -34, 46, -44, 24);
            ctx.lineTo(-32, 12);
            ctx.closePath();
          },
          ag,
          [
            [-2, 24, -12, 42],
            [-14, 22, -28, 40],
          ],
          rayLight,
          rgba(sDark, 0.4),
        );
      }

      if (drawBody) {
        const bodyPath = () => {
          ctx.beginPath();
          ctx.moveTo(62, 2);
          ctx.bezierCurveTo(50, -24, 16, -34, -14, -28);
          ctx.bezierCurveTo(-28, -24, -36, -14, -38, -10);
          ctx.lineTo(-38, 10);
          ctx.bezierCurveTo(-30, 26, -4, 34, 24, 28);
          ctx.bezierCurveTo(46, 24, 58, 12, 62, 5);
          ctx.closePath();
        };

        const bg = ctx.createLinearGradient(0, -32, 0, 32);
        bg.addColorStop(0, rgba(pal.secondary, 1));
        bg.addColorStop(0.45, rgba(pal.primary, 1));
        bg.addColorStop(0.85, rgba(pLight, 0.98));
        bg.addColorStop(1, rgba(pal.accent, 0.94));

        ctx.save();
        bodyPath();
        ctx.fillStyle = bg;
        ctx.fill();
        ctx.clip();
        paintScales(ctx, -34, 38, -26, 26, 10.2, 'rgba(255,244,238,0.48)', scaleLo);

        // Luminous rosy gill bloom
        ctx.fillStyle = rgba(pal.secondary, 0.35);
        ctx.beginPath();
        ctx.ellipse(34, 4, 10, 14, 0.15, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();

        bodyPath();
        ctx.strokeStyle = ink;
        ctx.lineWidth = 1.7;
        ctx.stroke();

        // Luminous translucent pectoral fan
        ctx.fillStyle = rgba(pal.accent, 0.68);
        ctx.beginPath();
        ctx.ellipse(22, 12, 14, 7, 0.32, 0, Math.PI * 2);
        ctx.fill();

        paintGlassEye(ctx, 45, -5, 5.8, '#ffbf96');
      }
      break;
    }

    // =========================================================================
    // 15. CÁ RỒNG KIM LONG VIỆT — Imperial Golden Dragon Arowana (UR)
    // =========================================================================
    case 'vn_ca_rong': {
      if (drawTail) {
        // Grand Imperial Arowana rear fan triad (sharp 24K golden rays, zero fuzzy halo!)
        const g = ctx.createRadialGradient(-44, 0, 6, -78, 0, 56);
        g.addColorStop(0, rgba(pal.secondary, 1));
        g.addColorStop(0.55, rgba(pal.primary, 0.96));
        g.addColorStop(1, rgba(pal.accent, 0.9));
        paintSilkFin(
          ctx,
          () => {
            ctx.beginPath();
            ctx.moveTo(-48, -11);
            ctx.bezierCurveTo(-74, -36, -102, -25, -102, 0);
            ctx.bezierCurveTo(-102, 25, -74, 36, -48, 11);
            ctx.closePath();
          },
          g,
          [
            [-50, -9, -95, -21],
            [-50, -4, -98, -10],
            [-50, 0, -99, 0],
            [-50, 4, -98, 10],
            [-50, 9, -95, 21],
          ],
          'rgba(255,250,218,0.78)',
          rgba(sDark, 0.6),
        );
      }

      if (drawDorsal) {
        // Rear-set royal dragon dorsal & matching elongated anal fin + wide sweeping pectoral wing
        const dg = ctx.createLinearGradient(-10, -18, -68, -42);
        dg.addColorStop(0, rgba(pal.secondary, 0.94));
        dg.addColorStop(0.65, rgba(pal.primary, 0.9));
        dg.addColorStop(1, rgba(pal.accent, 0.8));
        paintSilkFin(
          ctx,
          () => {
            ctx.beginPath();
            ctx.moveTo(-6, -18);
            ctx.bezierCurveTo(-24, -44, -56, -42, -70, -18);
            ctx.lineTo(-48, -10);
            ctx.closePath();
          },
          dg,
          [
            [-14, -18, -28, -38],
            [-28, -18, -46, -36],
            [-40, -15, -60, -28],
          ],
          'rgba(255,246,204,0.58)',
          rgba(sDark, 0.45),
        );

        const ag = ctx.createLinearGradient(0, 18, -66, 44);
        ag.addColorStop(0, rgba(pal.secondary, 0.94));
        ag.addColorStop(0.65, rgba(pal.primary, 0.9));
        ag.addColorStop(1, rgba(pal.accent, 0.8));
        paintSilkFin(
          ctx,
          () => {
            ctx.beginPath();
            ctx.moveTo(4, 18);
            ctx.bezierCurveTo(-18, 46, -54, 44, -70, 18);
            ctx.lineTo(-48, 10);
            ctx.closePath();
          },
          ag,
          [
            [-6, 18, -20, 40],
            [-22, 18, -38, 40],
            [-36, 15, -56, 30],
          ],
          'rgba(255,246,204,0.58)',
          rgba(sDark, 0.45),
        );
      }

      if (drawBody) {
        const bodyPath = () => {
          ctx.beginPath();
          // Majestic upturned Arowana lower jaw & flat royal dorsal backline!
          ctx.moveTo(86, -6);
          ctx.lineTo(74, -14);
          ctx.bezierCurveTo(38, -22, -16, -20, -54, -12);
          ctx.lineTo(-54, 12);
          ctx.bezierCurveTo(-12, 23, 36, 24, 68, 14);
          ctx.quadraticCurveTo(82, 8, 86, -6);
          ctx.closePath();
        };

        const bg = ctx.createLinearGradient(0, -22, 0, 24);
        bg.addColorStop(0, rgba(pal.secondary, 1));
        bg.addColorStop(0.4, rgba(pal.primary, 1));
        bg.addColorStop(0.75, rgba(pLight, 0.98));
        bg.addColorStop(1, rgba(pal.accent, 0.92));

        ctx.save();
        bodyPath();
        ctx.fillStyle = bg;
        ctx.fill();
        ctx.clip();

        // Large iconic metallic armor dragon scales (5 rows of gleaming gold frames!)
        paintScales(ctx, -48, 48, -16, 18, 13.5, 'rgba(255,250,214,0.72)', rgba(sDark, 0.48));

        // Metallic dorsal gold ridge luster
        ctx.fillStyle = 'rgba(255, 246, 200, 0.28)';
        ctx.fillRect(-52, -18, 120, 6);
        ctx.restore();

        bodyPath();
        ctx.strokeStyle = ink;
        ctx.lineWidth = 1.9;
        ctx.stroke();

        // Twin Royal Chin Barbels protruding proudly upward from the lower jaw!
        ctx.save();
        ctx.strokeStyle = rgba(pal.accent, 0.98);
        ctx.lineWidth = 2.6;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(83, -4);
        ctx.quadraticCurveTo(96, -14, 102, -24);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(82, 1);
        ctx.quadraticCurveTo(96, -5, 104, -12);
        ctx.stroke();
        ctx.restore();

        // Long sweeping Arowana dragon-wing pectoral fin
        const pg = ctx.createLinearGradient(44, 10, 12, 42);
        pg.addColorStop(0, rgba(pal.primary, 0.92));
        pg.addColorStop(1, rgba(pal.accent, 0.78));
        paintSilkFin(
          ctx,
          () => {
            ctx.beginPath();
            ctx.moveTo(46, 12);
            ctx.bezierCurveTo(38, 34, 18, 44, 8, 38);
            ctx.bezierCurveTo(18, 28, 30, 18, 38, 10);
            ctx.closePath();
          },
          pg,
          [
            [42, 14, 22, 36],
            [38, 14, 14, 36],
          ],
          'rgba(255,248,210,0.65)',
          rgba(sDark, 0.45),
        );

        paintGlassEye(ctx, 64, -6, 5.6, '#f8d86b');
      }
      break;
    }
  }

  // Seamless anatomical tail peduncle bridge & rear transition cap!
  if (part === 'tail') {
    paintTailRootBridge(ctx, speciesId, pal);
  } else if (part === 'body') {
    paintBodyPeduncleTransition(ctx, speciesId, pal);
  }

  ctx.restore();

  // Apply universal 3D volumetric sunlight + belly AO + water-bounce rim across EVERY species body!
  if (part === 'body') {
    applyVolumetricBodyShading(ctx, pal);
  }
}

export interface FishTextureKeys {
  tailKey: string;
  dorsalKey: string;
  bodyKey: string;
}

/**
 * Đảm bảo bộ 3 texture chuẩn 2× Retina WebGL (520×360 — tỷ lệ xuống 0.5× chuẩn từng pixel, không bị WebGL downscale blur!)
 */
export function ensurePhaserFishTextures(
  scene: Phaser.Scene,
  speciesId: string,
  variantCode?: string,
): FishTextureKeys {
  const pal = resolvePalette(speciesId, variantCode);
  const baseKey = `fish_art_v34_${speciesId}_${pal.variantCode}`;
  const tailKey = `${baseKey}_tail`;
  const dorsalKey = `${baseKey}_dorsal`;
  const bodyKey = `${baseKey}_body`;

  const makePart = (key: string, part: 'tail' | 'dorsal' | 'body') => {
    if (scene.textures.exists(key)) return;
    const canvas = document.createElement('canvas');
    // Exact 2x Retina WebGL sweet-spot (520x360 displayed ~0.5x = razor-sharp 2:1 pixel sampling!)
    canvas.width = 520;
    canvas.height = 360;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.scale(2, 2);
      drawSpeciesLayer(ctx, speciesId, pal.variantCode, part);
    }
    scene.textures.addCanvas(key, canvas);
  };

  makePart(tailKey, 'tail');
  makePart(dorsalKey, 'dorsal');
  makePart(bodyKey, 'body');

  return { tailKey, dorsalKey, bodyKey };
}

const thumbnailCache = new Map<string, string>();

/**
 * Tạo ảnh chân dung 3× Ultra-HD Thủy Mặc sắc nét (DataURL) dùng trong Gacha Cards, Bách Khoa, Kho Cá & Lai Tạo.
 */
export function getFishPortraitDataUrl(speciesId: string, variantCode?: string): string {
  const pal = resolvePalette(speciesId, variantCode);
  const cacheKey = `v3:${speciesId}:${pal.variantCode}`;
  const cached = thumbnailCache.get(cacheKey);
  if (cached) return cached;

  const canvas = document.createElement('canvas');
  canvas.width = 480;
  canvas.height = 330;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.save();
    ctx.scale(480 / 260, 330 / 180);
    drawSpeciesLayer(ctx, speciesId, pal.variantCode, 'tail');
    drawSpeciesLayer(ctx, speciesId, pal.variantCode, 'dorsal');
    ctx.restore();

    // Render body on isolated offscreen canvas so volumetric source-atop shading NEVER bleeds onto silk fins!
    const bodyCanvas = document.createElement('canvas');
    bodyCanvas.width = 480;
    bodyCanvas.height = 330;
    const bctx = bodyCanvas.getContext('2d');
    if (bctx) {
      bctx.imageSmoothingEnabled = true;
      bctx.imageSmoothingQuality = 'high';
      bctx.scale(480 / 260, 330 / 180);
      drawSpeciesLayer(bctx, speciesId, pal.variantCode, 'body', true);
      ctx.drawImage(bodyCanvas, 0, 0);
    }
  }
  const url = canvas.toDataURL('image/png');
  thumbnailCache.set(cacheKey, url);
  return url;
}
