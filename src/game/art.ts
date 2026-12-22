import type { CrestDef } from './crests';
import { clamp, isBellActive, isBossArchetype, isDiagonalPogo, PHYSICS } from './rules';
import type {
  ActorPos,
  AnchorBell,
  BellSoundwave,
  BellwayStation,
  BiomeId,
  CitadelElevatorProp,
  CollectibleNode,
  DeathCocoon,
  DestructibleSurface,
  Enemy,
  FallingStalactite,
  FlowerShrineProp,
  GrappleRing,
  LeverGate,
  LightSource,
  LoreRelic,
  LoreTablet,
  LostFleaNode,
  MagmaGate,
  MovingHazard,
  MovingPlatform,
  ParryFlash,
  Platform,
  PlayerSpellProj,
  PlayerState,
  Projectile,
  ResonanceDoor,
  RoomPortal,
  RosaryDrop,
  ShardDrop,
  ShrineBench,
  SilkOrbDrop,
  SilkRibbonNode,
  SilkTrialArena,
  SteamVent,
  StingShardTrap,
  ThreadStorm,
  ThrownNeedle,
  ToolPinProj,
  WeaverBellNode,
  WishBoardProp,
} from './types';
import { BIOME_PALETTES } from './world';

function hash01(n: number): number {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453123;
  return s - Math.floor(s);
}

export class ArtCache {
  private stonePattern: CanvasPattern | null = null;
  private glowSprites = new Map<string, HTMLCanvasElement>();

  getStonePattern(ctx: CanvasRenderingContext2D): CanvasPattern | null {
    if (this.stonePattern) return this.stonePattern;
    const tile = document.createElement('canvas');
    tile.width = 192;
    tile.height = 160;
    const tctx = tile.getContext('2d');
    if (!tctx) return null;

    tctx.fillStyle = '#111521';
    tctx.fillRect(0, 0, 192, 160);

    // Carved multi-course gothic stone bricks with subtle shading variation & beveled edges
    const rows = [
      { y: 0, h: 40, offset: 0, widths: [64, 72, 56] },
      { y: 40, h: 40, offset: 28, widths: [72, 64, 56] },
      { y: 80, h: 40, offset: 12, widths: [58, 74, 60] },
      { y: 120, h: 40, offset: 40, widths: [66, 62, 64] },
    ];
    for (let r = 0; r < rows.length; r++) {
      const row = rows[r];
      let x = -row.offset;
      let col = 0;
      while (x < 192) {
        const w = row.widths[(col + r) % row.widths.length];
        const tone = hash01(r * 19.3 + col * 7.1);
        tctx.fillStyle =
          tone > 0.65
            ? 'rgba(34, 42, 64, 0.42)'
            : tone > 0.3
              ? 'rgba(22, 28, 44, 0.36)'
              : 'rgba(13, 17, 28, 0.46)';
        tctx.fillRect(x + 2, row.y + 2, w - 4, row.h - 4);

        // Upper-left beveled chisel rim highlight
        tctx.strokeStyle = 'rgba(108, 124, 164, 0.20)';
        tctx.lineWidth = 1.1;
        tctx.beginPath();
        tctx.moveTo(x + 2, row.y + row.h - 3);
        tctx.lineTo(x + 2, row.y + 2);
        tctx.lineTo(x + w - 3, row.y + 2);
        tctx.stroke();

        // Lower-right carved shadow seam
        tctx.strokeStyle = 'rgba(4, 5, 10, 0.72)';
        tctx.lineWidth = 1.5;
        tctx.beginPath();
        tctx.moveTo(x + w - 1, row.y + 1);
        tctx.lineTo(x + w - 1, row.y + row.h - 1);
        tctx.lineTo(x + 1, row.y + row.h - 1);
        tctx.stroke();

        x += w;
        col++;
      }
    }

    // Mineral pitting, weathered slate grain & dark moss speckles
    for (let i = 0; i < 280; i++) {
      const rx = hash01(i * 1.7) * 192;
      const ry = hash01(i * 3.1) * 160;
      const rw = 2 + hash01(i * 5.3) * 10;
      const rh = 1 + hash01(i * 7.9) * 3;
      tctx.fillStyle =
        i % 9 === 0
          ? 'rgba(66, 94, 72, 0.14)'
          : i % 4 === 0
            ? 'rgba(108, 126, 168, 0.10)'
            : 'rgba(4, 6, 12, 0.28)';
      tctx.fillRect(rx, ry, rw, rh);
    }

    // Hand-inked weathered fractures across masonry seams
    tctx.strokeStyle = 'rgba(6, 8, 14, 0.65)';
    tctx.lineWidth = 1.2;
    tctx.beginPath();
    tctx.moveTo(16, 18);
    tctx.lineTo(38, 28);
    tctx.lineTo(44, 46);
    tctx.moveTo(108, 54);
    tctx.lineTo(126, 70);
    tctx.lineTo(148, 76);
    tctx.moveTo(46, 102);
    tctx.lineTo(62, 118);
    tctx.lineTo(58, 138);
    tctx.stroke();

    tctx.strokeStyle = 'rgba(116, 134, 174, 0.16)';
    tctx.lineWidth = 0.9;
    tctx.beginPath();
    tctx.moveTo(17, 17);
    tctx.lineTo(39, 27);
    tctx.moveTo(109, 53);
    tctx.lineTo(127, 69);
    tctx.stroke();

    this.stonePattern = ctx.createPattern(tile, 'repeat');
    return this.stonePattern;
  }

  drawGlow(
    ctx: CanvasRenderingContext2D,
    colorKey: string,
    innerRgba: string,
    midRgba: string,
    cx: number,
    cy: number,
    radius: number,
    alpha = 1
  ): void {
    let sprite = this.glowSprites.get(colorKey);
    if (!sprite) {
      sprite = document.createElement('canvas');
      sprite.width = 128;
      sprite.height = 128;
      const gctx = sprite.getContext('2d');
      if (gctx) {
        const g = gctx.createRadialGradient(64, 64, 2, 64, 64, 64);
        g.addColorStop(0, innerRgba);
        g.addColorStop(0.42, midRgba);
        g.addColorStop(1, 'rgba(0, 0, 0, 0)');
        gctx.fillStyle = g;
        gctx.fillRect(0, 0, 128, 128);
      }
      this.glowSprites.set(colorKey, sprite);
    }

    if (alpha !== 1) {
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.drawImage(sprite, cx - radius, cy - radius, radius * 2, radius * 2);
      ctx.restore();
    } else {
      ctx.drawImage(sprite, cx - radius, cy - radius, radius * 2, radius * 2);
    }
  }
}

/**
 * Computes physical proximity bend + rustle for brambles and grass blades
 * as Lyra, NPCs, or enemies pass through them.
 */
function computeActorFoliageBend(
  fx: number,
  fy: number,
  actors: readonly ActorPos[],
  timeElapsed: number
): number {
  let total = 0;
  for (let i = 0; i < actors.length; i++) {
    const a = actors[i];
    const dy = Math.abs(fy - a.y);
    if (dy > 58) continue;
    const dx = fx - a.x;
    const reach = a.radius + 26;
    if (Math.abs(dx) < reach) {
      const weight = 1 - Math.abs(dx) / reach;
      const pushDir = dx === 0 ? (a.vx >= 0 ? 1 : -1) : Math.sign(dx);
      const speedBoost = 1 + Math.min(1.4, Math.abs(a.vx) * 0.004);
      const rustle = Math.sin(timeElapsed * 24 + fx * 0.2) * Math.min(4.5, Math.abs(a.vx) * 0.014);
      total += pushDir * weight * 11 * speedBoost + rustle * weight;
    }
  }
  return clamp(total, -18, 18);
}

/**
 * Draws organic tapered pale coral-bramble stems with forked thorn tips,
 * physically bending and rustling when actors walk past.
 */
export function drawPaleBrambleBranch(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  height: number,
  lean: number,
  resActive: boolean,
  timeElapsed: number,
  seed: number,
  depth = 1,
  actors: readonly ActorPos[] = []
): void {
  const actorBend = computeActorFoliageBend(x, y - height * 0.35, actors, timeElapsed);
  const sway = Math.sin(timeElapsed * 1.35 + seed) * (depth > 1 ? 2.8 : 1.9) + actorBend;
  const tipX = x + lean + sway;
  const tipY = y - height + Math.abs(actorBend) * 0.22;
  const midX = x + lean * 0.36 + sway * 0.45;
  const midY = y - height * 0.54;

  const baseColor = resActive ? 'rgba(247, 224, 152, 0.78)' : 'rgba(216, 210, 194, 0.62)';
  const edgeInk = resActive ? 'rgba(130, 96, 36, 0.45)' : 'rgba(18, 22, 34, 0.55)';

  ctx.save();
  // Tapered main organic stem polygon (wide gnarled base -> fine thorn tip)
  const dx = tipX - x;
  const dy = tipY - y;
  const len = Math.max(1, Math.hypot(dx, dy));
  const nx = -dy / len;
  const ny = dx / len;
  const baseW = 2.6 + height * 0.032;

  ctx.fillStyle = baseColor;
  ctx.strokeStyle = edgeInk;
  ctx.lineWidth = 0.9;
  ctx.beginPath();
  ctx.moveTo(x - nx * baseW, y - ny * baseW);
  ctx.quadraticCurveTo(
    midX - nx * (baseW * 0.45),
    midY - ny * (baseW * 0.45),
    tipX,
    tipY
  );
  ctx.quadraticCurveTo(
    midX + nx * (baseW * 0.45),
    midY + ny * (baseW * 0.45),
    x + nx * baseW,
    y + ny * baseW
  );
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Organic curved side-forks & delicate tapered pale thorns
  const forks = height > 38 ? 4 : 3;
  ctx.lineCap = 'round';
  for (let i = 0; i < forks; i++) {
    const t = 0.28 + (i / forks) * 0.56;
    const inv = 1 - t;
    const bx = inv * inv * x + 2 * inv * t * midX + t * t * tipX;
    const by = inv * inv * y + 2 * inv * t * midY + t * t * tipY;
    const dir = (i % 2 === 0 ? 1 : -1) * (lean >= 0 ? 1 : -1);
    const subLen = (10 + hash01(seed + i * 4.1) * 14) * (1.08 - t * 0.4);
    const ex = bx + dir * subLen + actorBend * 0.25;
    const ey = by - subLen * (0.58 + hash01(seed + i * 2.3) * 0.35);
    const cpx = bx + dir * subLen * 0.38;
    const cpy = by - subLen * 0.14;

    const sw = 1.7 * (1 - t * 0.45);
    ctx.fillStyle = baseColor;
    ctx.beginPath();
    ctx.moveTo(bx, by + sw);
    ctx.quadraticCurveTo(cpx, cpy + sw * 0.4, ex, ey);
    ctx.quadraticCurveTo(cpx, cpy - sw * 0.4, bx, by - sw);
    ctx.closePath();
    ctx.fill();

    // Fine curling secondary sub-fork near outer tips
    if (i > 0 && hash01(seed + i * 9.7) > 0.35) {
      const fx = (bx + ex) * 0.56;
      const fy = (by + ey) * 0.56;
      const fex = fx + dir * (5 + hash01(seed + i * 6.3) * 6);
      const fey = fy - (7 + hash01(seed + i * 1.9) * 6);
      ctx.strokeStyle = baseColor;
      ctx.lineWidth = 1.05;
      ctx.beginPath();
      ctx.moveTo(fx, fy);
      ctx.quadraticCurveTo(fx + dir * 2, fy - 5, fex, fey);
      ctx.stroke();
    }
  }
  ctx.restore();
}

/**
 * Far-parallax distant cathedral silhouettes softened with cool slate-blue atmospheric fog.
 */
export function renderFarAtmosphericArches(
  ctx: CanvasRenderingContext2D,
  camX: number,
  viewWidth: number,
  viewHeight: number
): void {
  const span = 340;
  const parallaxX = camX * 0.36;
  const first = Math.floor(parallaxX / span) - 1;
  const last = Math.ceil((parallaxX + viewWidth) / span) + 1;

  ctx.save();
  // Distant cool slate-blue atmospheric depth fog wash
  const skyFog = ctx.createLinearGradient(0, 0, 0, viewHeight * 0.85);
  skyFog.addColorStop(0, 'rgba(18, 28, 48, 0.46)');
  skyFog.addColorStop(0.55, 'rgba(30, 44, 72, 0.28)');
  skyFog.addColorStop(1, 'rgba(11, 14, 24, 0)');
  ctx.fillStyle = skyFog;
  ctx.fillRect(0, 0, viewWidth, viewHeight);

  // Blurred / softened distant gothic arches & deep nave piers
  ctx.fillStyle = 'rgba(20, 29, 49, 0.42)';
  ctx.strokeStyle = 'rgba(78, 102, 146, 0.14)';
  ctx.lineWidth = 14;
  for (let i = first; i <= last; i++) {
    const sx = i * span - parallaxX;
    // Soft outer halo silhouette for simulated optical blur depth
    ctx.fillStyle = 'rgba(24, 34, 58, 0.28)';
    ctx.fillRect(sx - 24, 0, 48, viewHeight);
    ctx.fillStyle = 'rgba(14, 20, 36, 0.42)';
    ctx.fillRect(sx - 15, 0, 30, viewHeight);

    ctx.beginPath();
    ctx.moveTo(sx, viewHeight * 0.44);
    ctx.quadraticCurveTo(sx + span * 0.24, viewHeight * 0.1, sx + span * 0.5, viewHeight * 0.04);
    ctx.quadraticCurveTo(sx + span * 0.76, viewHeight * 0.1, sx + span, viewHeight * 0.44);
    ctx.stroke();

    // Distant hazy lancet silhouette
    ctx.fillStyle = 'rgba(64, 88, 132, 0.08)';
    ctx.beginPath();
    ctx.moveTo(sx + span * 0.5 - 22, viewHeight * 0.42);
    ctx.lineTo(sx + span * 0.5 - 22, viewHeight * 0.2);
    ctx.quadraticCurveTo(sx + span * 0.5, viewHeight * 0.08, sx + span * 0.5 + 22, viewHeight * 0.2);
    ctx.lineTo(sx + span * 0.5 + 22, viewHeight * 0.42);
    ctx.closePath();
    ctx.fill();
  }

  // Horizon cool mist veil separating far plane from playable midground
  const mistVeil = ctx.createLinearGradient(0, viewHeight * 0.3, 0, viewHeight);
  mistVeil.addColorStop(0, 'rgba(34, 48, 78, 0.06)');
  mistVeil.addColorStop(0.65, 'rgba(38, 54, 86, 0.19)');
  mistVeil.addColorStop(1, 'rgba(14, 18, 30, 0.26)');
  ctx.fillStyle = mistVeil;
  ctx.fillRect(0, viewHeight * 0.3, viewWidth, viewHeight * 0.7);
  ctx.restore();
}

function drawGothicRoseWindow(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  radius: number,
  zoneAmber: boolean,
  resActive: boolean
): void {
  ctx.save();
  const tint = resActive
    ? 'rgba(247, 214, 130, 0.24)'
    : zoneAmber
      ? 'rgba(235, 178, 86, 0.22)'
      : 'rgba(148, 170, 218, 0.14)';
  const glass = resActive
    ? 'rgba(247, 214, 130, 0.08)'
    : zoneAmber
      ? 'rgba(224, 162, 72, 0.09)'
      : 'rgba(130, 152, 208, 0.05)';

  ctx.fillStyle = glass;
  ctx.strokeStyle = tint;
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.arc(cx, cy, radius * 0.66, 0, Math.PI * 2);
  ctx.stroke();

  const petals = 8;
  for (let i = 0; i < petals; i++) {
    const ang = (i / petals) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(ang) * radius * 0.22, cy + Math.sin(ang) * radius * 0.22);
    ctx.lineTo(cx + Math.cos(ang) * radius, cy + Math.sin(ang) * radius);
    ctx.stroke();

    // Small circular tracery foil in each outer spoke
    const fx = cx + Math.cos(ang + Math.PI / petals) * radius * 0.82;
    const fy = cy + Math.sin(ang + Math.PI / petals) * radius * 0.82;
    ctx.beginPath();
    ctx.arc(fx, fy, radius * 0.11, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();
}

export function renderMidgroundCathedral(
  ctx: CanvasRenderingContext2D,
  art: ArtCache,
  camX: number,
  timeElapsed: number,
  resActive: boolean
): void {
  const startArch = Math.floor((camX - 480) / 480) * 480;
  const endArch = camX + 2100;

  for (let ax = startArch; ax < endArch; ax += 480) {
    const zoneAmber = ax >= 2850;
    const zoneViolet = ax >= 1350 && ax < 2850;

    // 1. Soft feathered volumetric light shafts (zero hard polygon edges)
    const shaftX = ax + 240;
    const glowKey = resActive
      ? 'shaft_res'
      : zoneAmber
        ? 'shaft_amber'
        : zoneViolet
          ? 'shaft_violet'
          : 'shaft_moon';
    const inner = resActive
      ? 'rgba(247, 214, 130, 0.13)'
      : zoneAmber
        ? 'rgba(238, 178, 86, 0.15)'
        : zoneViolet
          ? 'rgba(162, 152, 224, 0.12)'
          : 'rgba(184, 204, 240, 0.12)';
    const mid = resActive
      ? 'rgba(242, 201, 109, 0.045)'
      : zoneAmber
        ? 'rgba(218, 148, 64, 0.045)'
        : 'rgba(140, 160, 210, 0.038)';

    ctx.save();
    ctx.translate(shaftX, 150);
    ctx.rotate(-0.22);
    ctx.scale(0.66, 2.55);
    art.drawGlow(ctx, glowKey, inner, mid, 0, 0, 215);
    ctx.restore();

    // 2. Receding fluted gothic pier pillar + carved capital
    const px = ax;
    ctx.save();
    const pillarGrad = ctx.createLinearGradient(px - 22, 0, px + 22, 0);
    pillarGrad.addColorStop(0, 'rgba(10, 12, 20, 0.65)');
    pillarGrad.addColorStop(0.5, zoneAmber ? 'rgba(42, 34, 34, 0.50)' : 'rgba(30, 36, 56, 0.52)');
    pillarGrad.addColorStop(1, 'rgba(9, 11, 18, 0.72)');
    ctx.fillStyle = pillarGrad;
    ctx.fillRect(px - 20, -140, 40, 920);

    // Fluted column ink grooves
    ctx.strokeStyle = zoneAmber ? 'rgba(186, 142, 74, 0.16)' : 'rgba(108, 124, 166, 0.16)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(px - 11, -120);
    ctx.lineTo(px - 11, 760);
    ctx.moveTo(px, -120);
    ctx.lineTo(px, 760);
    ctx.moveTo(px + 11, -120);
    ctx.lineTo(px + 11, 760);
    ctx.stroke();

    // Ornate flared Gothic capital ring
    ctx.fillStyle = zoneAmber ? 'rgba(54, 42, 36, 0.65)' : 'rgba(38, 46, 70, 0.65)';
    ctx.fillRect(px - 28, 148, 56, 12);
    ctx.strokeStyle = zoneAmber ? 'rgba(208, 158, 78, 0.28)' : 'rgba(128, 144, 188, 0.24)';
    ctx.strokeRect(px - 28, 148, 56, 12);

    // Pointed ribbed Gothic arch spanning toward next pier
    ctx.strokeStyle = zoneAmber ? 'rgba(196, 148, 74, 0.20)' : 'rgba(98, 114, 156, 0.18)';
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.moveTo(px + 20, 148);
    ctx.quadraticCurveTo(px + 110, -28, px + 240, -56);
    ctx.quadraticCurveTo(px + 370, -28, px + 460, 148);
    ctx.stroke();

    // Inner delicate arch molding highlight
    ctx.strokeStyle = zoneAmber ? 'rgba(242, 196, 108, 0.16)' : 'rgba(154, 174, 218, 0.14)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(px + 24, 148);
    ctx.quadraticCurveTo(px + 112, -16, px + 240, -44);
    ctx.quadraticCurveTo(px + 368, -16, px + 456, 148);
    ctx.stroke();
    ctx.restore();

    // 3. Distant gothic pointed lancet window silhouette in upper vault (with clean moveTo before arc!)
    ctx.save();
    ctx.strokeStyle = zoneAmber ? 'rgba(212, 164, 88, 0.18)' : 'rgba(128, 144, 184, 0.14)';
    ctx.fillStyle = zoneAmber ? 'rgba(230, 178, 92, 0.06)' : 'rgba(148, 168, 214, 0.05)';
    ctx.lineWidth = 2;
    const wx = ax + 240;
    ctx.beginPath();
    ctx.moveTo(wx - 28, 224);
    ctx.lineTo(wx - 28, 86);
    ctx.quadraticCurveTo(wx - 26, 36, wx, 10);
    ctx.quadraticCurveTo(wx + 26, 36, wx + 28, 86);
    ctx.lineTo(wx + 28, 224);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Clean mullion bar + separate trefoil oculus circle (zero stray connecting line)
    ctx.beginPath();
    ctx.moveTo(wx, 224);
    ctx.lineTo(wx, 20);
    ctx.moveTo(wx - 26, 134);
    ctx.lineTo(wx + 26, 134);
    ctx.moveTo(wx + 11, 66);
    ctx.arc(wx, 66, 11, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    // 4. Tattered swaying Choir Banner hung from pier crossbeam
    if (ax % 960 === 0 || zoneViolet) {
      const bx = ax + 115;
      const bSway = Math.sin(timeElapsed * 1.05 + ax * 0.008) * 5;
      ctx.save();
      ctx.fillStyle = zoneAmber
        ? 'rgba(116, 34, 34, 0.42)'
        : zoneViolet
          ? 'rgba(62, 42, 82, 0.42)'
          : 'rgba(84, 30, 36, 0.36)';
      ctx.strokeStyle = zoneAmber ? 'rgba(220, 174, 84, 0.25)' : 'rgba(160, 152, 138, 0.16)';
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.moveTo(bx - 16, 86);
      ctx.lineTo(bx + 16, 86);
      ctx.quadraticCurveTo(bx + 18 + bSway * 0.4, 155, bx + 14 + bSway, 214);
      ctx.lineTo(bx + 4 + bSway * 0.85, 198);
      ctx.lineTo(bx - 3 + bSway * 0.9, 222);
      ctx.lineTo(bx - 15 + bSway, 204);
      ctx.quadraticCurveTo(bx - 17 + bSway * 0.3, 148, bx - 16, 86);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Faint embroidered spindle motif
      ctx.strokeStyle = 'rgba(226, 194, 118, 0.22)';
      ctx.beginPath();
      ctx.moveTo(bx + bSway * 0.2, 108);
      ctx.lineTo(bx + bSway * 0.7, 176);
      ctx.moveTo(bx - 7 + bSway * 0.4, 132);
      ctx.lineTo(bx + 7 + bSway * 0.4, 132);
      ctx.stroke();
      ctx.restore();
    }

    // 5. Distant swaying hanging cathedral censer on iron chain
    const censerSway = Math.sin(timeElapsed * 0.9 + ax * 0.01) * 7;
    const cx = ax + 375;
    ctx.strokeStyle = 'rgba(195, 190, 180, 0.20)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(cx, -120);
    ctx.quadraticCurveTo(cx + censerSway * 0.5, 22, cx + censerSway, 138);
    ctx.stroke();

    ctx.fillStyle = 'rgba(28, 30, 42, 0.9)';
    ctx.beginPath();
    ctx.moveTo(cx + censerSway - 9, 138);
    ctx.lineTo(cx + censerSway + 9, 138);
    ctx.lineTo(cx + censerSway + 6, 156);
    ctx.lineTo(cx + censerSway - 6, 156);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = 'rgba(248, 212, 128, 0.72)';
    ctx.fillRect(cx + censerSway - 2.5, 144, 5, 5);

    art.drawGlow(
      ctx,
      'censer_amber',
      'rgba(245, 192, 98, 0.30)',
      'rgba(205, 135, 58, 0.09)',
      cx + censerSway,
      148,
      40
    );

    // 6. Delicate swaying catenary silk strands draping between arches
    ctx.strokeStyle = resActive ? 'rgba(245, 214, 138, 0.26)' : 'rgba(225, 218, 202, 0.16)';
    ctx.lineWidth = 1.15;
    ctx.beginPath();
    ctx.moveTo(ax, 38);
    ctx.quadraticCurveTo(ax + 240, 124 + Math.sin(timeElapsed * 1.1 + ax) * 5, ax + 480, 46);
    ctx.moveTo(ax, 92);
    ctx.quadraticCurveTo(ax + 240, 174, ax + 480, 102);
    ctx.moveTo(ax + 40, 148);
    ctx.quadraticCurveTo(ax + 260, 212, ax + 455, 156);
    ctx.stroke();
  }

  // Grand Rose Window centerpiece framing Zone 3 Boss Sanctum
  if (camX + 1650 >= 3250) {
    drawGothicRoseWindow(ctx, 3560, 185, 118, true, resActive);
    art.drawGlow(
      ctx,
      resActive ? 'sanctum_res' : 'sanctum_rose',
      resActive ? 'rgba(255, 226, 138, 0.22)' : 'rgba(235, 174, 82, 0.16)',
      'rgba(182, 108, 42, 0.04)',
      3560,
      185,
      245
    );
  }
}

export interface RoomPropsRenderOpts {
  biome?: BiomeId;
  roomId?: string;
  hasMerchant?: boolean;
  hasDreamStatue?: boolean;
}

export function renderWorldProps(
  ctx: CanvasRenderingContext2D,
  art: ArtCache,
  camX: number,
  timeElapsed: number,
  resActive: boolean,
  isTrialArena = false,
  actors: readonly ActorPos[] = [],
  opts?: RoomPropsRenderOpts
): void {
  if (isTrialArena) {
    // Clean symmetrical Sanctum Trial arena props all grounded strictly on floor y=520
    const floorY = 520;
    const trialLanterns = [180, 420, 820, 1060];
    for (const lxBase of trialLanterns) {
      const flicker = 0.92 + Math.sin(timeElapsed * 5.2 + lxBase) * 0.08;
      art.drawGlow(
        ctx,
        resActive ? 'lantern_res' : 'lantern_warm',
        resActive ? 'rgba(248, 215, 128, 0.34)' : 'rgba(238, 178, 92, 0.26)',
        'rgba(196, 124, 58, 0.07)',
        lxBase + 12,
        floorY - 62,
        122 * flicker
      );

      // Plinth base
      ctx.fillStyle = '#202638';
      ctx.fillRect(lxBase - 10, floorY - 7, 20, 7);
      ctx.fillStyle = '#36405b';
      ctx.fillRect(lxBase - 7, floorY - 12, 14, 5);
      ctx.fillStyle = '#627094';
      ctx.fillRect(lxBase - 11, floorY - 14, 22, 2.5);

      // Iron scroll bracket
      ctx.strokeStyle = '#394159';
      ctx.lineWidth = 3.4;
      ctx.beginPath();
      ctx.moveTo(lxBase, floorY - 14);
      ctx.lineTo(lxBase, floorY - 76);
      ctx.bezierCurveTo(lxBase, floorY - 92, lxBase + 18, floorY - 90, lxBase + 12, floorY - 70);
      ctx.stroke();

      // Hanging lantern
      const lx = lxBase + 12;
      const ly = floorY - 66;
      ctx.fillStyle = '#b08640';
      ctx.beginPath();
      ctx.moveTo(lx - 8, ly + 2);
      ctx.lineTo(lx, ly - 10);
      ctx.lineTo(lx + 8, ly + 2);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#241b13';
      ctx.fillRect(lx - 6, ly + 2, 12, 15);
      ctx.fillStyle = '#fff3cf';
      ctx.fillRect(lx - 4, ly + 4, 8, 11);
      ctx.strokeStyle = '#d4a652';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(lx - 6, ly + 2, 12, 15);

      drawPaleBrambleBranch(ctx, lxBase - 18, floorY, 34, -7, resActive, timeElapsed, lxBase * 0.09, 1, actors);
    }

    // Grand central archway frame grounded at floor y=520
    ctx.save();
    ctx.strokeStyle = 'rgba(132, 108, 72, 0.34)';
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.moveTo(490, floorY);
    ctx.lineTo(490, floorY - 150);
    ctx.quadraticCurveTo(495, floorY - 260, 620, floorY - 268);
    ctx.quadraticCurveTo(745, floorY - 260, 750, floorY - 150);
    ctx.lineTo(750, floorY);
    ctx.stroke();
    ctx.fillStyle = '#282d3f';
    ctx.fillRect(480, floorY - 12, 20, 12);
    ctx.fillRect(740, floorY - 12, 20, 12);
    ctx.restore();
    return;
  }

  const roomId = opts?.roomId;
  const biome = opts?.biome ?? 'mossy_grotto';
  const palette = BIOME_PALETTES[biome];

  // Subtle ruined distant archways on ground terraces for richer storytelling
  const ruinedArches = roomId
    ? [
        { x: 380, y: 500, w: 96, h: 122 },
        { x: 980, y: 500, w: 108, h: 132 },
      ]
    : [
        { x: 520, y: 520, w: 92, h: 120 },
        { x: 1120, y: 500, w: 108, h: 135 },
        { x: 2260, y: 460, w: 112, h: 132 },
        { x: 3000, y: 520, w: 68, h: 190 }, // Sanctum threshold gate silhouette
      ];
  for (const arch of ruinedArches) {
    if (arch.x < camX - 240 || arch.x > camX + 1850) continue;
    ctx.save();
    ctx.strokeStyle = 'rgba(84, 98, 134, 0.42)';
    ctx.fillStyle = 'rgba(18, 22, 34, 0.42)';
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.moveTo(arch.x - arch.w * 0.5, arch.y);
    ctx.lineTo(arch.x - arch.w * 0.5, arch.y - arch.h * 0.55);
    ctx.quadraticCurveTo(
      arch.x - arch.w * 0.46,
      arch.y - arch.h,
      arch.x,
      arch.y - arch.h
    );
    ctx.quadraticCurveTo(
      arch.x + arch.w * 0.46,
      arch.y - arch.h,
      arch.x + arch.w * 0.5,
      arch.y - arch.h * 0.55
    );
    ctx.lineTo(arch.x + arch.w * 0.5, arch.y);
    ctx.stroke();

    // Grounded pale stone column footings
    ctx.fillStyle = '#252c40';
    ctx.fillRect(arch.x - arch.w * 0.5 - 7, arch.y - 10, 14, 10);
    ctx.fillRect(arch.x + arch.w * 0.5 - 7, arch.y - 10, 14, 10);

    // Grounded pale bramble climbing up from left stone footing (physically bends near actors!)
    drawPaleBrambleBranch(
      ctx,
      arch.x - arch.w * 0.46,
      arch.y,
      46,
      11,
      resActive,
      timeElapsed,
      arch.x * 0.05,
      1,
      actors
    );
    ctx.restore();
  }

  // Ornate wrought-iron scroll lanterns + carved stone plinths + bioluminescent mushrooms
  const lanternSpots = roomId
    ? [
        { x: 245, y: 500 },
        { x: 650, y: 500 },
        { x: 1140, y: 500 },
      ]
    : [
        { x: 255, y: 520 },
        { x: 642, y: 520 },
        { x: 912, y: 500 },
        { x: 1475, y: 460 },
        { x: 2010, y: 460 },
        { x: 2928, y: 470 },
        { x: 3065, y: 520 },
        { x: 4015, y: 520 },
      ];

  for (const spot of lanternSpots) {
    if (spot.x < camX - 220 || spot.x > camX + 1850) continue;
    const flicker = 0.92 + Math.sin(timeElapsed * 5.2 + spot.x) * 0.08;

    art.drawGlow(
      ctx,
      resActive ? 'lantern_res' : `lantern_${biome}`,
      resActive ? 'rgba(248, 215, 128, 0.36)' : palette.lanternInner,
      resActive ? 'rgba(196, 134, 62, 0.08)' : palette.lanternMid,
      spot.x + 12,
      spot.y - 60,
      126 * flicker
    );

    // Carved stepped stone plinth base
    ctx.fillStyle = '#202638';
    ctx.fillRect(spot.x - 10, spot.y - 7, 20, 7);
    ctx.fillStyle = '#36405b';
    ctx.fillRect(spot.x - 7, spot.y - 12, 14, 5);
    ctx.fillStyle = '#627094';
    ctx.fillRect(spot.x - 11, spot.y - 14, 22, 2.5);

    // Ornate wrought-iron gothic curved scroll bracket
    ctx.strokeStyle = '#394159';
    ctx.lineWidth = 3.4;
    ctx.beginPath();
    ctx.moveTo(spot.x, spot.y - 14);
    ctx.lineTo(spot.x, spot.y - 76);
    ctx.bezierCurveTo(spot.x, spot.y - 92, spot.x + 18, spot.y - 90, spot.x + 12, spot.y - 70);
    ctx.stroke();

    ctx.strokeStyle = '#5a6687';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(spot.x + 4, spot.y - 70, 5, Math.PI * 0.45, Math.PI * 2);
    ctx.stroke();

    // Hanging gothic brass choir lantern with finial spire
    const lx = spot.x + 12;
    const ly = spot.y - 66;
    ctx.fillStyle = '#b08640';
    ctx.beginPath();
    ctx.moveTo(lx - 8, ly + 2);
    ctx.lineTo(lx, ly - 10);
    ctx.lineTo(lx + 8, ly + 2);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#241b13';
    ctx.fillRect(lx - 6, ly + 2, 12, 15);
    ctx.fillStyle = '#fff3cf';
    ctx.fillRect(lx - 4, ly + 4, 8, 11);

    ctx.strokeStyle = '#d4a652';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(lx - 6, ly + 2, 12, 15);
    ctx.beginPath();
    ctx.moveTo(lx, ly + 2);
    ctx.lineTo(lx, ly + 17);
    ctx.moveTo(lx - 6, ly + 9.5);
    ctx.lineTo(lx + 6, ly + 9.5);
    ctx.stroke();

    // Pale branching bramble thicket & glowing cavern shelf mushrooms near base
    drawPaleBrambleBranch(ctx, spot.x - 18, spot.y, 40, -8, resActive, timeElapsed, spot.x * 0.07, 1, actors);

    const mushX = spot.x + 19;
    ctx.fillStyle = '#2c3048';
    ctx.fillRect(mushX - 1.5, spot.y - 12, 3, 12);
    ctx.fillRect(mushX + 5.5, spot.y - 8, 2.2, 8);
    ctx.fillRect(mushX - 6, spot.y - 6, 1.8, 6);
    ctx.fillStyle = resActive ? '#f2c96d' : '#96aee8';
    ctx.beginPath();
    ctx.ellipse(mushX, spot.y - 13, 6.5, 3.2, 0.08, Math.PI, 0);
    ctx.ellipse(mushX + 6.5, spot.y - 9, 4.4, 2.4, -0.12, Math.PI, 0);
    ctx.ellipse(mushX - 5, spot.y - 6.5, 3.4, 2, 0.14, Math.PI, 0);
    ctx.fill();
  }

  // Scattered signature pale coral-bramble thickets across all chambers
  const brambleClusters = [
    { x: 96, y: 520, h: 64, lean: 14 },
    { x: 118, y: 520, h: 40, lean: -7 },
    { x: 438, y: 520, h: 42, lean: -9 },
    { x: 542, y: 420, h: 34, lean: 8 },
    { x: 1020, y: 500, h: 52, lean: 12 },
    { x: 1295, y: 500, h: 60, lean: -14 },
    { x: 1580, y: 460, h: 42, lean: 10 },
    { x: 2150, y: 460, h: 48, lean: -10 },
    { x: 2680, y: 470, h: 54, lean: 9 },
    { x: 3450, y: 520, h: 44, lean: 8 },
    { x: 3890, y: 520, h: 50, lean: -10 },
    { x: 4440, y: 520, h: 46, lean: 9 },
    { x: 5120, y: 520, h: 48, lean: -11 },
  ];
  for (const b of brambleClusters) {
    if (b.x < camX - 140 || b.x > camX + 1800) continue;
    drawPaleBrambleBranch(ctx, b.x, b.y, b.h, b.lean, resActive, timeElapsed, b.x * 0.13, 1, actors);
  }

  // Crumbling hooded weaver statues for quiet environmental storytelling
  const statues = [
    { x: 392, y: 520, scale: 1.0, flip: 1 },
    { x: 1560, y: 460, scale: 0.92, flip: -1 },
    { x: 2672, y: 470, scale: 1.06, flip: 1 },
  ];
  for (const st of statues) {
    if (st.x < camX - 120 || st.x > camX + 1760) continue;
    ctx.save();
    ctx.translate(st.x, st.y);
    ctx.scale(st.flip * st.scale, st.scale);

    // Cracked pedestal
    ctx.fillStyle = '#1b2030';
    ctx.strokeStyle = '#36405c';
    ctx.lineWidth = 1.4;
    ctx.fillRect(-20, -14, 40, 14);
    ctx.strokeRect(-20, -14, 40, 14);

    // Weathered kneeling figure silhouette
    ctx.fillStyle = '#252c40';
    ctx.strokeStyle = '#505c7e';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(-14, -14);
    ctx.quadraticCurveTo(-18, -38, -8, -56);
    ctx.quadraticCurveTo(0, -68, 9, -56);
    ctx.quadraticCurveTo(17, -36, 15, -14);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Tilted carved spire crown / clasped spindle
    ctx.strokeStyle = 'rgba(204, 188, 156, 0.34)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(-3, -52);
    ctx.lineTo(12, -26);
    ctx.moveTo(-5, -14);
    ctx.lineTo(-2, -32);
    ctx.lineTo(4, -40);
    ctx.stroke();
    ctx.restore();
  }

  // Quiet cloaked Pilgrim NPC resting beside opening lantern (Room 1 only)
  if ((!roomId || roomId === 'room_1') && camX < 620 && camX + 1700 > 240) {
    const nx = 304;
    const ny = 520;
    const bob = Math.sin(timeElapsed * 1.9) * 1.3;
    const staffSway = Math.sin(timeElapsed * 1.35) * 2.4;
    const isBlinking = (timeElapsed % 4.6) > 4.44;
    ctx.save();
    art.drawGlow(
      ctx,
      'npc_soft',
      'rgba(224, 212, 184, 0.14)',
      'rgba(180, 166, 142, 0.04)',
      nx,
      ny - 24,
      44
    );

    // Weathered travel pack / gently swaying walking staff
    ctx.strokeStyle = '#8b6f47';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(nx + 12, ny);
    ctx.lineTo(nx + 15 + staffSway, ny - 46 + bob * 0.4);
    ctx.stroke();
    ctx.fillStyle = '#f2c96d';
    ctx.beginPath();
    ctx.arc(nx + 15 + staffSway, ny - 48 + bob * 0.4, 2.8, 0, Math.PI * 2);
    ctx.fill();

    // Seated wool cloak with subtle breathing expansion
    const breathW = Math.sin(timeElapsed * 1.9) * 0.7;
    ctx.fillStyle = '#2a3044';
    ctx.strokeStyle = '#0f121b';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(nx - 14 - breathW, ny);
    ctx.quadraticCurveTo(nx - 13 - breathW, ny - 26 + bob, nx - 2, ny - 32 + bob);
    ctx.quadraticCurveTo(nx + 10 + breathW, ny - 26 + bob, nx + 11 + breathW, ny);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Pale round moth-pilgrim mask with gentle drooping horns
    ctx.fillStyle = '#e7dfd0';
    ctx.strokeStyle = '#141721';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.ellipse(nx, ny - 36 + bob, 7.5, 9, 0.08, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(nx - 5, ny - 42 + bob);
    ctx.quadraticCurveTo(nx - 12, ny - 52 + bob, nx - 16, ny - 44 + bob);
    ctx.moveTo(nx + 5, ny - 42 + bob);
    ctx.quadraticCurveTo(nx + 12, ny - 52 + bob, nx + 16, ny - 44 + bob);
    ctx.stroke();

    // Calm blinking dark eye hollows
    if (isBlinking) {
      ctx.strokeStyle = '#131621';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(nx - 4.2, ny - 35 + bob);
      ctx.lineTo(nx - 1.0, ny - 34.6 + bob);
      ctx.moveTo(nx + 1.0, ny - 34.6 + bob);
      ctx.lineTo(nx + 4.2, ny - 35 + bob);
      ctx.stroke();
    } else {
      ctx.fillStyle = '#131621';
      ctx.beginPath();
      ctx.arc(nx - 2.6, ny - 35 + bob, 1.5, 0, Math.PI * 2);
      ctx.arc(nx + 2.6, ny - 35 + bob, 1.5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  // Traveling Bug Merchant "Mender Grindle" in Hub Room 2 (x=1095, y=500)
  if ((opts?.hasMerchant ?? !roomId) && camX < 1380 && camX + 1700 > 920) {
    const mx = 1095;
    const my = 500;
    const nod = Math.sin(timeElapsed * 2.5) * 1.6;
    const bagSway = Math.sin(timeElapsed * 3.8) * 2.2;
    ctx.save();
    art.drawGlow(
      ctx,
      'merchant_lantern',
      'rgba(247, 198, 102, 0.24)',
      'rgba(196, 134, 52, 0.06)',
      mx,
      my - 28,
      62
    );

    // Merchant tent canopy awning pole & lantern
    ctx.strokeStyle = '#6f5233';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(mx - 26, my);
    ctx.lineTo(mx - 26, my - 58);
    ctx.lineTo(mx + 22, my - 58);
    ctx.stroke();

    ctx.fillStyle = 'rgba(136, 38, 44, 0.88)';
    ctx.strokeStyle = '#d4a64f';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(mx - 28, my - 58);
    ctx.lineTo(mx + 24, my - 58);
    ctx.lineTo(mx + 28, my - 46);
    ctx.lineTo(mx - 30, my - 46);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Hanging amber bottle & pearl rosary bag
    ctx.fillStyle = '#fef08a';
    ctx.beginPath();
    ctx.arc(mx + 18, my - 40, 4.5, 0, Math.PI * 2);
    ctx.fill();

    // Overstuffed satchel of clinking Rosary beads
    ctx.fillStyle = '#4e3927';
    ctx.strokeStyle = '#140f0b';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.ellipse(mx + 11 + bagSway * 0.4, my - 13, 11, 13, 0.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#fb7185';
    ctx.beginPath();
    ctx.arc(mx + 14 + bagSway * 0.4, my - 15, 3, 0, Math.PI * 2);
    ctx.arc(mx + 9 + bagSway * 0.4, my - 10, 2.5, 0, Math.PI * 2);
    ctx.fill();

    // Cloaked hunched merchant beetle torso
    ctx.fillStyle = '#5c4036';
    ctx.strokeStyle = '#160d0b';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(mx - 15, my);
    ctx.quadraticCurveTo(mx - 16, my - 28 + nod, mx - 2, my - 33 + nod);
    ctx.quadraticCurveTo(mx + 12, my - 26 + nod, mx + 10, my);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Pale mask + curved merchant goggles & long nodding antennae
    ctx.fillStyle = '#ebe1cf';
    ctx.beginPath();
    ctx.ellipse(mx - 1, my - 37 + nod, 8.5, 8, -0.1, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#d4a64f';
    ctx.beginPath();
    ctx.arc(mx - 4, my - 37 + nod, 2.8, 0, Math.PI * 2);
    ctx.arc(mx + 2.5, my - 37 + nod, 2.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#d9cfb8';
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.moveTo(mx - 4, my - 44 + nod);
    ctx.quadraticCurveTo(mx - 12, my - 56 + nod, mx - 18, my - 50 + nod);
    ctx.moveTo(mx + 3, my - 44 + nod);
    ctx.quadraticCurveTo(mx + 9, my - 56 + nod, mx + 15, my - 50 + nod);
    ctx.stroke();
    ctx.restore();
  }

  // Golden-Violet Godhome Dream Statue in Hub Room 2 (x=1225, y=500)
  if ((opts?.hasDreamStatue ?? !roomId) && camX < 1460 && camX + 1700 > 1020) {
    const dx = 1225;
    const dy = 500;
    const pulse = 0.8 + Math.sin(timeElapsed * 2.8) * 0.2;
    ctx.save();
    art.drawGlow(
      ctx,
      'dream_statue_glow',
      'rgba(247, 212, 126, 0.36)',
      'rgba(166, 120, 232, 0.12)',
      dx,
      dy - 46,
      86 * pulse
    );

    // Pedestal base
    ctx.fillStyle = '#24293d';
    ctx.strokeStyle = '#d4a64f';
    ctx.lineWidth = 1.6;
    ctx.fillRect(dx - 24, dy - 16, 48, 16);
    ctx.strokeRect(dx - 24, dy - 16, 48, 16);

    // Ascendant winged Godseeker-style golden statue
    const statGrad = ctx.createLinearGradient(dx, dy - 92, dx, dy - 16);
    statGrad.addColorStop(0, '#fae29c');
    statGrad.addColorStop(0.55, '#c89742');
    statGrad.addColorStop(1, '#4c3818');
    ctx.fillStyle = statGrad;
    ctx.strokeStyle = '#1b1309';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(dx - 16, dy - 16);
    ctx.lineTo(dx - 10, dy - 64);
    ctx.lineTo(dx - 22, dy - 84);
    ctx.lineTo(dx, dy - 96);
    ctx.lineTo(dx + 22, dy - 84);
    ctx.lineTo(dx + 10, dy - 64);
    ctx.lineTo(dx + 16, dy - 16);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Floating dream halo ring
    ctx.strokeStyle = `rgba(255, 236, 174, ${0.75 * pulse})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(dx, dy - 78, 15, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }
}

export function renderPlatformArt(
  ctx: CanvasRenderingContext2D,
  art: ArtCache,
  plat: Platform,
  resActive: boolean,
  timeElapsed: number,
  lights: readonly LightSource[] = [],
  actors: readonly ActorPos[] = []
): void {
  if (plat.kind === 'hazard_bramble') {
    // Dark grime-stained iron pit trough at base
    const baseGrime = ctx.createLinearGradient(plat.x, plat.y + 8, plat.x, plat.y + plat.h + 4);
    baseGrime.addColorStop(0, '#18141a');
    baseGrime.addColorStop(0.55, '#0c090e');
    baseGrime.addColorStop(1, '#050407');
    ctx.fillStyle = baseGrime;
    ctx.fillRect(plat.x, plat.y + 15, plat.w, plat.h);

    const grimeGlow = ctx.createLinearGradient(plat.x, plat.y + 6, plat.x, plat.y + 26);
    grimeGlow.addColorStop(0, 'rgba(64, 30, 36, 0)');
    grimeGlow.addColorStop(1, 'rgba(92, 24, 30, 0.36)');
    ctx.fillStyle = grimeGlow;
    ctx.fillRect(plat.x, plat.y + 6, plat.w, 20);

    // Back row of tarnished dark-steel iron spikes
    for (let sx = plat.x + 8; sx < plat.x + plat.w - 8; sx += 17) {
      const h = hash01(sx * 0.43);
      const tilt = (hash01(sx * 0.91) - 0.5) * 6;
      const tipH = 16 + h * 11;
      const tipX = sx + 3 + tilt;
      const tipY = plat.y + 22 - tipH;
      ctx.fillStyle = '#2d3342';
      ctx.strokeStyle = '#090b10';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(sx - 5, plat.y + 25);
      ctx.lineTo(tipX, tipY);
      ctx.lineTo(sx + 8, plat.y + 25);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }

    // Crusted rusted iron mounting rail & dark grime splatters along socket line
    ctx.fillStyle = '#1b1d26';
    ctx.fillRect(plat.x, plat.y + 20, plat.w, 6);
    ctx.strokeStyle = '#3c3034';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(plat.x, plat.y + 21);
    ctx.lineTo(plat.x + plat.w, plat.y + 21);
    ctx.stroke();

    // Foreground forged metallic chipped iron spikes with specular edges
    for (let sx = plat.x + 3; sx < plat.x + plat.w - 7; sx += 14) {
      const h = hash01(sx * 0.67);
      const lean = (hash01(sx * 0.31) - 0.5) * 5.5;
      const tipH = 17 + Math.round(h * 14);
      const baseW = 5 + h * 3;
      const tipX = sx + baseW * 0.5 + lean;
      const tipY = plat.y + 22 - tipH;

      // Left lit metallic bevel face
      const metalGrad = ctx.createLinearGradient(sx, tipY, sx + baseW, plat.y + 24);
      metalGrad.addColorStop(0, '#c6d1e3');
      metalGrad.addColorStop(0.45, '#68738a');
      metalGrad.addColorStop(1, '#262b38');
      ctx.fillStyle = metalGrad;
      ctx.strokeStyle = '#090b10';
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.moveTo(sx, plat.y + 24);
      // Slight chipped notch halfway up left bevel on alternating spikes
      if (h > 0.48) {
        const chipX = (sx + tipX) * 0.52 - 1.1;
        const chipY = (plat.y + 24 + tipY) * 0.5;
        ctx.lineTo(chipX, chipY + 1.8);
        ctx.lineTo(chipX + 1.8, chipY);
      }
      ctx.lineTo(tipX, tipY);
      ctx.lineTo(sx + baseW + 2, plat.y + 24);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Right shaded bevel facet
      ctx.fillStyle = 'rgba(12, 14, 22, 0.52)';
      ctx.beginPath();
      ctx.moveTo(tipX, tipY);
      ctx.lineTo(sx + baseW + 1.5, plat.y + 23.5);
      ctx.lineTo(sx + baseW * 0.48, plat.y + 23.5);
      ctx.closePath();
      ctx.fill();

      // Sharp bright steel specular edge gleam on upper bevel
      ctx.strokeStyle = h > 0.4 ? '#f2f6fc' : '#b7c4db';
      ctx.lineWidth = 1.05;
      ctx.beginPath();
      ctx.moveTo(sx + 1.2, plat.y + 19);
      ctx.lineTo(tipX, tipY);
      ctx.stroke();

      // Dark grime / rust patina at socket base
      ctx.fillStyle = 'rgba(42, 18, 16, 0.72)';
      ctx.fillRect(sx - 1, plat.y + 20, baseW + 3, 5);
    }
    return;
  }

  if (plat.kind === 'silk_bridge') {
    const midY = plat.y + plat.h * 0.5;
    if (plat.spectral && !resActive) {
      ctx.save();
      const shimmer = 0.28 + Math.sin(timeElapsed * 3.2 + plat.x) * 0.09;
      ctx.strokeStyle = `rgba(236, 230, 216, ${shimmer})`;
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.moveTo(plat.x + 6, plat.y + 4);
      ctx.quadraticCurveTo(plat.x + plat.w * 0.5, plat.y + 9, plat.x + plat.w - 6, plat.y + 4);
      ctx.moveTo(plat.x + 6, plat.y + plat.h - 4);
      ctx.quadraticCurveTo(plat.x + plat.w * 0.5, plat.y + plat.h - 9, plat.x + plat.w - 6, plat.y + plat.h - 4);
      ctx.stroke();

      ctx.strokeStyle = 'rgba(242, 201, 109, 0.42)';
      ctx.setLineDash([4, 8]);
      ctx.beginPath();
      ctx.moveTo(plat.x + 8, midY);
      ctx.lineTo(plat.x + plat.w - 8, midY);
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.fillStyle = 'rgba(242, 201, 109, 0.68)';
      for (let rx = plat.x + 32; rx < plat.x + plat.w - 24; rx += 40) {
        ctx.beginPath();
        ctx.moveTo(rx, midY - 4.5);
        ctx.lineTo(rx + 4.5, midY);
        ctx.lineTo(rx, midY + 4.5);
        ctx.lineTo(rx - 4.5, midY);
        ctx.closePath();
        ctx.fill();
      }

      ctx.fillStyle = '#997434';
      ctx.strokeStyle = '#1b140a';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(plat.x + 5, midY, 6, 0, Math.PI * 2);
      ctx.arc(plat.x + plat.w - 5, midY, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
      return;
    }

    // Awakened luminous gossamer bridge with dangling weave tassels
    ctx.save();
    const bridgeGlow = ctx.createLinearGradient(plat.x, plat.y - 10, plat.x, plat.y + plat.h + 14);
    bridgeGlow.addColorStop(0, 'rgba(242, 201, 109, 0.46)');
    bridgeGlow.addColorStop(1, 'rgba(242, 201, 109, 0)');
    ctx.fillStyle = bridgeGlow;
    ctx.fillRect(plat.x - 4, plat.y - 10, plat.w + 8, plat.h + 24);

    ctx.fillStyle = '#fcf6ea';
    ctx.fillRect(plat.x + 2, plat.y, plat.w - 4, 5);
    ctx.strokeStyle = '#f2c96d';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    for (let wx = plat.x + 6; wx + 18 <= plat.x + plat.w - 4; wx += 18) {
      ctx.moveTo(wx, plat.y + 4);
      ctx.lineTo(wx + 9, plat.y + plat.h - 2);
      ctx.lineTo(wx + 18, plat.y + 4);
    }
    ctx.stroke();

    // Subtle trailing golden silk filaments under bridge
    ctx.strokeStyle = 'rgba(247, 224, 152, 0.48)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let tx = plat.x + 22; tx < plat.x + plat.w - 18; tx += 36) {
      const sway = Math.sin(timeElapsed * 2.4 + tx * 0.05) * 4;
      ctx.moveTo(tx, plat.y + plat.h - 1);
      ctx.quadraticCurveTo(tx + sway, plat.y + plat.h + 12, tx + sway * 1.4, plat.y + plat.h + 20);
    }
    ctx.stroke();

    ctx.fillStyle = '#f7d682';
    ctx.strokeStyle = '#291d0c';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(plat.x + 5, plat.y + 4, 6, 0, Math.PI * 2);
    ctx.arc(plat.x + plat.w - 5, plat.y + 4, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
    return;
  }

  const isFloatingSlab = plat.h <= 42 && plat.w >= 100 && plat.w < 600;
  const stonePat = art.getStonePattern(ctx);

  if (isFloatingSlab) {
    // Chiseled suspended gothic cathedral slab with underside arch corbels & roots
    ctx.fillStyle = stonePat ?? '#1a1f30';
    ctx.beginPath();
    ctx.moveTo(plat.x, plat.y);
    ctx.lineTo(plat.x + plat.w, plat.y);
    ctx.lineTo(plat.x + plat.w - 5, plat.y + plat.h);
    ctx.lineTo(plat.x + plat.w * 0.78, plat.y + plat.h + 9);
    ctx.lineTo(plat.x + plat.w * 0.5, plat.y + plat.h + 19);
    ctx.lineTo(plat.x + plat.w * 0.22, plat.y + plat.h + 9);
    ctx.lineTo(plat.x + 5, plat.y + plat.h);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = '#080a10';
    ctx.lineWidth = 2.2;
    ctx.stroke();

    // Recessed carved stone molding + subtle central keystone diamond
    ctx.fillStyle = 'rgba(11, 14, 24, 0.76)';
    ctx.fillRect(plat.x + 12, plat.y + 9, plat.w - 24, plat.h - 12);
    ctx.strokeStyle = 'rgba(116, 132, 174, 0.45)';
    ctx.lineWidth = 1.4;
    ctx.strokeRect(plat.x + 12, plat.y + 9, plat.w - 24, plat.h - 12);

    const kcx = plat.x + plat.w * 0.5;
    const kcy = plat.y + plat.h + 4;
    ctx.fillStyle = '#313a54';
    ctx.strokeStyle = '#0b0e16';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(kcx, kcy - 5);
    ctx.lineTo(kcx + 6, kcy);
    ctx.lineTo(kcx, kcy + 7);
    ctx.lineTo(kcx - 6, kcy);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Hanging pale roots & moss tendrils underneath floating stone
    ctx.strokeStyle = 'rgba(128, 148, 126, 0.55)';
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.moveTo(plat.x + 26, plat.y + plat.h + 3);
    ctx.quadraticCurveTo(plat.x + 22, plat.y + plat.h + 17, plat.x + 28, plat.y + plat.h + 29);
    ctx.moveTo(plat.x + plat.w - 28, plat.y + plat.h + 3);
    ctx.quadraticCurveTo(plat.x + plat.w - 24, plat.y + plat.h + 15, plat.x + plat.w - 30, plat.y + plat.h + 26);
    ctx.stroke();
  } else {
    // Solid stone mass with ashlar courses + deep abyss mist fade
    ctx.fillStyle = stonePat ?? '#151926';
    ctx.fillRect(plat.x, plat.y, plat.w, plat.h);

    const abyssFade = ctx.createLinearGradient(plat.x, plat.y, plat.x, plat.y + Math.min(plat.h, 230));
    abyssFade.addColorStop(0, 'rgba(30, 36, 56, 0.32)');
    abyssFade.addColorStop(0.45, 'rgba(13, 16, 26, 0.72)');
    abyssFade.addColorStop(1, 'rgba(7, 9, 14, 0.97)');
    ctx.fillStyle = abyssFade;
    ctx.fillRect(plat.x, plat.y, plat.w, plat.h);

    // Varied carved gothic flagstones & ashlar blocks in upper 96px
    if (plat.w > 70 && plat.h > 60) {
      const courseBottom = Math.min(plat.y + plat.h - 12, plat.y + 96);
      ctx.strokeStyle = 'rgba(74, 88, 126, 0.30)';
      ctx.lineWidth = 1.25;
      ctx.beginPath();
      let row = 0;
      for (let ry = plat.y + 34; ry < courseBottom; ry += 32) {
        ctx.moveTo(plat.x + 6, ry);
        ctx.lineTo(plat.x + plat.w - 6, ry);
        let bx = plat.x + 18 + (row % 2) * 34;
        while (bx < plat.x + plat.w - 24) {
          const bw = 52 + Math.round(hash01(bx * 0.17 + row) * 48);
          ctx.moveTo(bx, ry - 26);
          ctx.lineTo(bx, ry);
          if ((Math.round(bx) + row) % 3 === 0) {
            ctx.fillStyle = 'rgba(46, 56, 84, 0.28)';
            ctx.fillRect(bx + 2, ry - 24, Math.min(bw - 4, plat.x + plat.w - bx - 8), 22);
          }
          bx += bw;
        }
        row++;
      }
      ctx.stroke();
    }

    // Subtle cliff lip rim light
    if (plat.w > 70 && plat.h > 70) {
      ctx.strokeStyle = 'rgba(104, 120, 160, 0.32)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(plat.x + 1, plat.y + 6);
      ctx.lineTo(plat.x + 1, plat.y + Math.min(plat.h, 150));
      ctx.moveTo(plat.x + plat.w - 1, plat.y + 6);
      ctx.lineTo(plat.x + plat.w - 1, plat.y + Math.min(plat.h, 150));
      ctx.stroke();
    }
  }

  // Top carved flagstone / mossy turf cap with beveled rim highlight & joint notches
  const isMoss = plat.kind === 'moss';
  ctx.fillStyle = isMoss ? '#23362c' : '#262e44';
  ctx.fillRect(plat.x - 1, plat.y, plat.w + 2, 10);
  ctx.fillStyle = isMoss ? '#648568' : '#7989b0';
  ctx.fillRect(plat.x - 1, plat.y, plat.w + 2, 2.5);
  // Subtle lower ledge bevel shadow
  ctx.fillStyle = 'rgba(5, 7, 13, 0.58)';
  ctx.fillRect(plat.x, plat.y + 9.5, plat.w, 2);

  if (!isMoss && plat.w > 48) {
    ctx.strokeStyle = 'rgba(10, 14, 24, 0.72)';
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    for (let sx = plat.x + 28; sx < plat.x + plat.w - 20; sx += 38) {
      ctx.moveTo(sx, plat.y);
      ctx.lineTo(sx, plat.y + 10);
    }
    ctx.stroke();
  }

  if (isMoss) {
    // Multi-layered dark moss overhangs draping beneath ledge lip
    ctx.fillStyle = '#192921';
    let mx = plat.x + 3;
    while (mx < plat.x + plat.w - 14) {
      const h = hash01(mx * 0.23);
      const width = 16 + Math.round(h * 20);
      const drop = 10 + Math.round(h * 18);
      ctx.beginPath();
      ctx.moveTo(mx, plat.y + 8);
      ctx.quadraticCurveTo(mx + width * 0.5, plat.y + 10 + drop, mx + width, plat.y + 8);
      ctx.closePath();
      ctx.fill();
      mx += 18 + Math.round(h * 20);
    }

    ctx.fillStyle = '#36503c';
    mx = plat.x + 6;
    while (mx < plat.x + plat.w - 16) {
      const h = hash01(mx * 0.41);
      const width = 14 + Math.round(h * 16);
      const drop = 6 + Math.round(h * 13);
      ctx.beginPath();
      ctx.moveTo(mx, plat.y + 8);
      ctx.quadraticCurveTo(mx + width * 0.5, plat.y + 8 + drop, mx + width, plat.y + 8);
      ctx.closePath();
      ctx.fill();
      mx += 22 + Math.round(h * 20);
    }

    // Back dark wind-swaying grass blade cluster
    ctx.strokeStyle = '#3f5f47';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    let gx = plat.x + 10;
    while (gx < plat.x + plat.w - 12) {
      const h1 = hash01(gx * 0.37);
      const h2 = hash01(gx * 0.71);
      const bladeH = 7 + h1 * 10;
      const bend =
        Math.sin(timeElapsed * 2.1 + gx * 0.04) * 2.5 +
        computeActorFoliageBend(gx, plat.y, actors, timeElapsed) * 0.65;
      ctx.moveTo(gx, plat.y + 1);
      ctx.quadraticCurveTo(gx + bend * 0.35, plat.y - bladeH * 0.55, gx - 3 + bend, plat.y - bladeH);
      gx += 16 + Math.round(h2 * 18);
    }
    ctx.stroke();

    // Foreground brighter mossy grass blades that bend & rustle around walking actors
    ctx.strokeStyle = '#7ea381';
    ctx.lineWidth = 1.35;
    ctx.beginPath();
    gx = plat.x + 14;
    while (gx < plat.x + plat.w - 14) {
      const h1 = hash01(gx * 0.53);
      const h2 = hash01(gx * 0.89);
      const bladeH = 6 + h1 * 9.5;
      const bend =
        Math.sin(timeElapsed * 2.4 + gx * 0.05) * 2.8 +
        computeActorFoliageBend(gx, plat.y, actors, timeElapsed) * 0.85;
      ctx.moveTo(gx, plat.y + 0.5);
      ctx.quadraticCurveTo(gx - 1 + bend * 0.4, plat.y - bladeH * 0.6, gx - 4 - h1 * 2 + bend, plat.y - bladeH);
      ctx.moveTo(gx + 3, plat.y + 0.5);
      ctx.quadraticCurveTo(gx + 2 + bend * 0.4, plat.y - bladeH * 0.5, gx + 4 + h2 * 3 + bend, plat.y - bladeH * 0.85);
      gx += 20 + Math.round(h2 * 24);
    }
    ctx.stroke();

    // Soft pale moss dew glints
    ctx.fillStyle = resActive ? 'rgba(247, 214, 130, 0.85)' : 'rgba(225, 220, 204, 0.65)';
    let fx = plat.x + 48;
    while (fx < plat.x + plat.w - 36) {
      const h = hash01(fx * 0.51);
      if (h > 0.52) {
        ctx.beginPath();
        ctx.arc(fx, plat.y - 7 - h * 4, 1.4, 0, Math.PI * 2);
        ctx.fill();
      }
      fx += 88 + Math.round(h * 64);
    }
  }

  // Dynamic rim-lighting along top edge of platforms near lanterns, bells, shrines, and spells
  if (lights.length > 0) {
    for (let i = 0; i < lights.length; i++) {
      const l = lights[i];
      if (Math.abs(plat.y - l.y) > l.radius) continue;
      const left = Math.max(plat.x, l.x - l.radius * 0.88);
      const right = Math.min(plat.x + plat.w, l.x + l.radius * 0.88);
      if (right <= left) continue;
      const grad = ctx.createLinearGradient(left, plat.y, right, plat.y);
      grad.addColorStop(0, 'rgba(255, 220, 140, 0)');
      grad.addColorStop(0.5, l.rimColor);
      grad.addColorStop(1, 'rgba(255, 220, 140, 0)');
      ctx.fillStyle = grad;
      ctx.fillRect(left, plat.y - 1, right - left, 3);
    }
  }
}

export function renderShrineArt(
  ctx: CanvasRenderingContext2D,
  art: ArtCache,
  s: ShrineBench,
  timeElapsed: number
): void {
  const pulse = 0.94 + Math.sin(timeElapsed * 3.5) * 0.06;
  art.drawGlow(
    ctx,
    s.activated ? 'shrine_gold' : 'shrine_cool',
    s.activated ? 'rgba(245, 208, 118, 0.42)' : 'rgba(156, 174, 216, 0.24)',
    s.activated ? 'rgba(214, 152, 64, 0.12)' : 'rgba(92, 108, 154, 0.07)',
    s.x - 6,
    s.y - 62,
    (s.activated ? 142 : 90) * pulse
  );

  // Ornamental gothic iron arch backing behind the resting bench
  ctx.strokeStyle = '#3b445c';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(s.x - 28, s.y - 20);
  ctx.lineTo(s.x - 28, s.y - 44);
  ctx.quadraticCurveTo(s.x, s.y - 62, s.x + 28, s.y - 44);
  ctx.lineTo(s.x + 28, s.y - 20);
  ctx.stroke();

  // Carved sanctuary stone bench with gothic arch leg cutouts
  ctx.fillStyle = '#242b3d';
  ctx.fillRect(s.x - 32, s.y - 16, 64, 16);
  ctx.fillStyle = '#111521';
  ctx.beginPath();
  ctx.arc(s.x - 13, s.y, 6.5, Math.PI, 0);
  ctx.arc(s.x + 13, s.y, 6.5, Math.PI, 0);
  ctx.fill();

  // Top seat slab + subtle crimson velvet runner
  ctx.fillStyle = '#6f7ca0';
  ctx.fillRect(s.x - 36, s.y - 20, 72, 4.5);
  ctx.fillStyle = s.activated ? '#9c2d33' : '#4a2630';
  ctx.fillRect(s.x - 18, s.y - 20, 36, 4.5);

  // Wrought-iron lantern crook
  ctx.strokeStyle = '#9a8466';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(s.x - 26, s.y - 20);
  ctx.lineTo(s.x - 26, s.y - 78);
  ctx.quadraticCurveTo(s.x - 26, s.y - 88, s.x - 8, s.y - 78);
  ctx.stroke();

  // Glowing hanging lantern orb
  ctx.fillStyle = s.activated ? '#fae29c' : '#b7c3df';
  ctx.strokeStyle = '#1b1d28';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(s.x - 8, s.y - 66, 8.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
}

export function renderBellArt(
  ctx: CanvasRenderingContext2D,
  art: ArtCache,
  b: AnchorBell,
  resActive: boolean,
  timeElapsed: number
): void {
  const active = isBellActive(b, resActive);
  ctx.save();
  const sway =
    b.ringTimer > 0
      ? Math.sin(timeElapsed * 24 + b.x * 0.02) * (0.42 * b.ringTimer)
      : Math.sin(timeElapsed * 1.6 + b.x * 0.01) * 0.05;
  ctx.translate(b.x, b.y);
  ctx.rotate(sway);

  // Braided chain links up into vault
  ctx.strokeStyle = active ? 'rgba(236, 230, 216, 0.56)' : 'rgba(236, 230, 216, 0.16)';
  ctx.lineWidth = 2.1;
  ctx.beginPath();
  ctx.moveTo(0, -195);
  ctx.lineTo(0, -b.radius + 2);
  ctx.stroke();
  if (active) {
    ctx.strokeStyle = 'rgba(200, 158, 82, 0.45)';
    ctx.lineWidth = 1.1;
    for (let cy = -b.radius - 10; cy > -150; cy -= 14) {
      ctx.beginPath();
      ctx.ellipse(0, cy, 2.5, 4.5, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  if (!active) {
    ctx.strokeStyle = 'rgba(236, 230, 216, 0.35)';
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.arc(0, 0, b.radius - 3, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
  } else {
    if (b.ringTimer > 0 || resActive) {
      art.drawGlow(
        ctx,
        'bell_halo',
        'rgba(248, 222, 142, 0.44)',
        'rgba(222, 168, 72, 0.14)',
        0,
        2,
        b.radius * 2.8
      );
      if (b.ringTimer > 0) {
        ctx.strokeStyle = `rgba(248, 222, 142, ${Math.min(1, b.ringTimer * 1.4)})`;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(0, 4, b.radius + (0.7 - b.ringTimer) * 42, 0, Math.PI * 2);
        ctx.stroke();
      }
    }

    // Cast-iron crown yoke at top
    ctx.fillStyle = '#3b2e1c';
    ctx.fillRect(-8, -b.radius - 4, 16, 7);

    // Flared cast-brass Choir Bell silhouette
    const bellGrad = ctx.createLinearGradient(-b.radius, 0, b.radius, 0);
    bellGrad.addColorStop(0, '#5f4318');
    bellGrad.addColorStop(0.32, b.ringTimer > 0 ? '#fce7a4' : '#e5bd6a');
    bellGrad.addColorStop(0.72, '#9e742e');
    bellGrad.addColorStop(1, '#473010');

    ctx.fillStyle = bellGrad;
    ctx.strokeStyle = '#181007';
    ctx.lineWidth = 2.1;
    ctx.beginPath();
    ctx.moveTo(-b.radius * 0.96, b.radius * 0.66);
    ctx.quadraticCurveTo(-b.radius * 0.72, b.radius * 0.25, -b.radius * 0.60, -b.radius * 0.36);
    ctx.quadraticCurveTo(-b.radius * 0.50, -b.radius * 0.92, 0, -b.radius * 0.95);
    ctx.quadraticCurveTo(b.radius * 0.50, -b.radius * 0.92, b.radius * 0.60, -b.radius * 0.36);
    ctx.quadraticCurveTo(b.radius * 0.72, b.radius * 0.25, b.radius * 0.96, b.radius * 0.66);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Engraved double brass rib bands + specular rim highlight
    ctx.strokeStyle = 'rgba(255, 244, 212, 0.52)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(-b.radius * 0.58, -2);
    ctx.quadraticCurveTo(0, 2, b.radius * 0.58, -2);
    ctx.moveTo(-b.radius * 0.78, b.radius * 0.36);
    ctx.quadraticCurveTo(0, b.radius * 0.42, b.radius * 0.78, b.radius * 0.36);
    ctx.stroke();

    // Luminous swinging clapper orb
    ctx.fillStyle = '#fff6da';
    ctx.strokeStyle = '#241808';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.arc(0, b.radius * 0.72, 5.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();
}

export function renderLyraArt(
  ctx: CanvasRenderingContext2D,
  art: ArtCache,
  p: PlayerState,
  cloakNodes: Array<{ x: number; y: number }>,
  timeElapsed: number,
  lights: readonly LightSource[] = []
): void {
  const pcx = p.x + p.w * 0.5;
  const bottomY = p.y + p.h;
  const flash = p.hitFlashTimer > 0;
  const resActive = p.resonanceTimer > 0;
  const isIdle = p.grounded && Math.abs(p.vx) < 20;
  const breath = isIdle ? Math.sin(timeElapsed * 3.1) * 1.2 : 0;

  // Compute nearest light source for subtle red cloak rim lighting
  let rimIntensity = 0;
  let rimTint = '#ffd98e';
  for (let i = 0; i < lights.length; i++) {
    const l = lights[i];
    const dist = Math.hypot(pcx - l.x, p.y + 20 - l.y);
    if (dist < l.radius) {
      const strength = (1 - dist / l.radius) * 0.85;
      if (strength > rimIntensity) {
        rimIntensity = strength;
        rimTint = l.rimColor;
      }
    }
  }

  // Grounded contact shadow when near floor
  if (p.grounded) {
    ctx.fillStyle = 'rgba(6, 7, 12, 0.52)';
    ctx.beginPath();
    ctx.ellipse(pcx, bottomY + 1, 16, 3.6, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Subtle ivory/gold readability halo (or Flea Brew golden rush aura)
  art.drawGlow(
    ctx,
    p.fleaBrewTimer > 0 ? 'lyra_flea' : resActive ? 'lyra_res' : 'lyra_soft',
    p.fleaBrewTimer > 0
      ? 'rgba(251, 191, 36, 0.34)'
      : resActive
        ? 'rgba(245, 212, 120, 0.28)'
        : 'rgba(236, 230, 216, 0.16)',
    'rgba(180, 175, 165, 0.03)',
    pcx,
    p.y + 22,
    p.fleaBrewTimer > 0 ? 60 : 52
  );

  // Flea Brew tonic golden fizz particles swirling around Lyra
  if (p.fleaBrewTimer > 0) {
    ctx.save();
    for (let i = 0; i < 4; i++) {
      const ang = timeElapsed * 6.5 + (i * Math.PI) / 2;
      const fx = pcx + Math.cos(ang) * 20;
      const fy = p.y + 22 + Math.sin(ang * 1.4) * 14;
      ctx.fillStyle = '#fde68a';
      ctx.beginPath();
      ctx.arc(fx, fy, 2.3, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  // 1. Multi-segment physics-simulated flowing vermilion cloak with torn gothic hem notches
  ctx.save();
  const tailGrad = ctx.createLinearGradient(
    cloakNodes[0].x,
    cloakNodes[0].y,
    cloakNodes[cloakNodes.length - 1].x,
    cloakNodes[cloakNodes.length - 1].y + 12
  );
  tailGrad.addColorStop(0, flash ? '#ffffff' : resActive ? '#e34e44' : '#ab262c');
  tailGrad.addColorStop(1, flash ? '#ffffff' : '#4a1117');
  ctx.fillStyle = tailGrad;
  ctx.strokeStyle = '#14080c';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(cloakNodes[0].x, cloakNodes[0].y + breath * 0.4);
  for (let i = 1; i < cloakNodes.length; i++) {
    ctx.lineTo(cloakNodes[i].x, cloakNodes[i].y - Math.max(0, 5 - i) * 0.8);
  }
  const last = cloakNodes[cloakNodes.length - 1];
  ctx.lineTo(last.x - p.facing * 9, last.y + 5);
  ctx.lineTo(last.x - p.facing * 3, last.y + 11);
  for (let i = cloakNodes.length - 1; i >= 0; i--) {
    const notch = i % 2 === 0 ? 3.8 : 0;
    ctx.lineTo(cloakNodes[i].x - p.facing * (5 + notch), cloakNodes[i].y + 11.5);
  }
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  if (rimIntensity > 0.08 && !flash) {
    ctx.strokeStyle = rimTint;
    ctx.globalAlpha = Math.min(0.75, rimIntensity * 0.85);
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(cloakNodes[0].x, cloakNodes[0].y + breath * 0.4);
    for (let i = 1; i < cloakNodes.length; i++) {
      ctx.lineTo(cloakNodes[i].x, cloakNodes[i].y - Math.max(0, 5 - i) * 0.8);
    }
    ctx.stroke();
  }
  ctx.restore();

  ctx.save();
  ctx.translate(pcx, bottomY);
  ctx.scale(p.facing * p.scaleX, p.scaleY);

  // 2. Agile dark limbs with subtle forward lean during movement
  const stride = p.grounded && Math.abs(p.vx) > 25 ? Math.sin(p.gaitPhase) * 7.2 : p.grounded ? 1.5 : 4;
  ctx.strokeStyle = '#10121b';
  ctx.lineWidth = 3.5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-2.5, -17);
  ctx.lineTo(-4.5 - stride * 0.6, -9);
  ctx.lineTo(-6 - stride, -1.5);
  ctx.moveTo(2.5, -17);
  ctx.lineTo(4.5 + stride * 0.6, -9);
  ctx.lineTo(6 + stride, -1.5);
  ctx.stroke();

  // 3. Sculpted tattered crimson cloak torso (with breathing & dynamic light rim highlight)
  const cloakGrad = ctx.createLinearGradient(-13, -34, 13, -9);
  cloakGrad.addColorStop(0, flash ? '#ffffff' : resActive ? '#ed5e4f' : '#d64545');
  cloakGrad.addColorStop(0.55, flash ? '#ffffff' : '#9c2329');
  cloakGrad.addColorStop(1, flash ? '#ffffff' : '#571219');
  ctx.fillStyle = cloakGrad;
  ctx.strokeStyle = '#14080c';
  ctx.lineWidth = 1.9;
  ctx.beginPath();
  ctx.moveTo(-4, -32 + breath * 0.5);
  ctx.lineTo(8.5, -28.5 + breath * 0.5);
  ctx.lineTo(14.5 + breath * 0.35, -11);
  ctx.lineTo(8.5, -14.5);
  ctx.lineTo(4, -7.5);
  ctx.lineTo(-1, -13);
  ctx.lineTo(-7, -7);
  ctx.lineTo(-12.5, -13);
  ctx.lineTo(-17.5, -9.5);
  ctx.quadraticCurveTo(-13, -24 + breath * 0.4, -4, -32 + breath * 0.5);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Subtle folded collar mantle & dynamic warm/light rim highlight along cloak shoulder
  ctx.strokeStyle = rimIntensity > 0.12 && !flash ? rimTint : 'rgba(255, 206, 188, 0.38)';
  ctx.lineWidth = rimIntensity > 0.12 ? 1.8 : 1.25;
  ctx.beginPath();
  ctx.moveTo(-4, -31.5 + breath * 0.5);
  ctx.lineTo(8.5, -28 + breath * 0.5);
  ctx.lineTo(13.8, -11.5);
  ctx.moveTo(-6, -26 + breath * 0.3);
  ctx.quadraticCurveTo(-9, -20, -12, -13);
  ctx.stroke();

  // Engraved brass throat clasp & tiny vermilion scarf tie
  ctx.fillStyle = '#e8be66';
  ctx.strokeStyle = '#241808';
  ctx.lineWidth = 0.9;
  ctx.beginPath();
  ctx.arc(2.5, -29.5, 2.7, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // 4. Sculpted Porcelain Crescent-Horned Weaver Mask (sharper Silksong-inspired curve)
  const maskGrad = ctx.createLinearGradient(-10, -56, 12, -29);
  maskGrad.addColorStop(0, flash ? '#ffffff' : '#fcf8f0');
  maskGrad.addColorStop(0.6, flash ? '#ffffff' : '#e6dece');
  maskGrad.addColorStop(1, flash ? '#ffffff' : '#bdb29c');
  ctx.fillStyle = maskGrad;
  ctx.strokeStyle = '#12141e';
  ctx.lineWidth = 1.9;
  ctx.beginPath();
  ctx.moveTo(-7.5, -29.5);
  ctx.quadraticCurveTo(-12.5, -45, -6.5, -57);
  ctx.quadraticCurveTo(-1, -45, 2.5, -43);
  ctx.quadraticCurveTo(10, -47, 12, -55);
  ctx.quadraticCurveTo(14.5, -39, 8.5, -29.5);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Deep obsidian eye socket
  ctx.fillStyle = '#0c0e16';
  ctx.beginPath();
  ctx.ellipse(4.1, -35.8, 2.4, 3.6, -0.18, 0, Math.PI * 2);
  ctx.fill();
  if (resActive) {
    ctx.fillStyle = '#fce7a4';
    ctx.beginPath();
    ctx.arc(4.4, -36.2, 1.0, 0, Math.PI * 2);
    ctx.fill();
  }

  // 5. Slender Silver Thorn-Rapier with fuller edge, brass crossguard & silk wrist ribbon
  ctx.save();
  ctx.translate(4, -22.5);
  ctx.rotate(p.slashTimer > 0 ? 0.52 : -0.14);

  // Flowing pale silk pommel ribbon
  const ribWave = Math.sin(timeElapsed * 8) * 2.5;
  ctx.strokeStyle = resActive ? '#f7d682' : '#e6dfd0';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(-6, 0);
  ctx.quadraticCurveTo(-12, ribWave, -17, -2 + ribWave);
  ctx.stroke();

  ctx.fillStyle = resActive ? '#fce7a4' : '#edf1fa';
  ctx.strokeStyle = '#1b2030';
  ctx.lineWidth = 1.05;
  ctx.beginPath();
  ctx.moveTo(0, -2.1);
  ctx.lineTo(34, 0);
  ctx.lineTo(0, 2.1);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Fuller gleam down blade
  ctx.strokeStyle = resActive ? '#ffffff' : 'rgba(255, 255, 255, 0.75)';
  ctx.lineWidth = 0.8;
  ctx.beginPath();
  ctx.moveTo(2, -0.4);
  ctx.lineTo(27, 0);
  ctx.stroke();

  // Crossguard
  ctx.fillStyle = '#d4a64f';
  ctx.fillRect(-2.5, -5.4, 3.6, 10.8);
  ctx.restore();

  // Crest-differentiated E Bind healing silk cocoon animation
  if (p.bindTimer > 0) {
    ctx.save();
    ctx.translate(0, -25);
    if (p.equippedCrest === 'reaper') {
      // Heavy golden scythe-ward dual rotating halo
      const spin = timeElapsed * 4.5;
      ctx.strokeStyle = 'rgba(242, 201, 109, 0.88)';
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.arc(0, 0, 32 + Math.sin(timeElapsed * 16) * 2.5, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = '#fff1c2';
      ctx.lineWidth = 2.0;
      ctx.beginPath();
      ctx.arc(0, 0, 22, spin, spin + Math.PI * 1.15);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, 0, 22, spin + Math.PI, spin + Math.PI * 2.15);
      ctx.stroke();
      for (let i = 0; i < 4; i++) {
        const a = spin + (i * Math.PI) / 2;
        ctx.fillStyle = '#f2c96d';
        ctx.beginPath();
        ctx.arc(Math.cos(a) * 32, Math.sin(a) * 32, 3, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (p.equippedCrest === 'wanderer') {
      // Rapid crisp cyan-white quick-stitch geometric rings
      const spin = timeElapsed * 14;
      ctx.strokeStyle = '#bae6fd';
      ctx.lineWidth = 2.1;
      ctx.beginPath();
      ctx.arc(0, 0, 20 + Math.sin(timeElapsed * 38) * 3, 0, Math.PI * 2);
      ctx.stroke();
      ctx.rotate(spin);
      ctx.strokeStyle = '#f0f9ff';
      ctx.lineWidth = 1.6;
      ctx.strokeRect(-14, -14, 28, 28);
      ctx.rotate(Math.PI / 4);
      ctx.strokeStyle = 'rgba(86, 174, 240, 0.85)';
      ctx.strokeRect(-12, -12, 24, 24);
    } else {
      // Hunter: balanced ivory silk weave cocoon
      const spin = timeElapsed * 8;
      ctx.strokeStyle = '#f5efe0';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.arc(0, 0, 26 + Math.sin(timeElapsed * 25) * 3, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(201, 60, 66, 0.72)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(0, 0, 19, spin, spin + Math.PI * 1.4);
      ctx.stroke();
    }
    ctx.restore();
  }

  ctx.restore();
}

export function renderSilkRibbonTrailArt(
  ctx: CanvasRenderingContext2D,
  nodes: readonly SilkRibbonNode[]
): void {
  if (nodes.length < 2) return;
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (let i = 1; i < nodes.length; i++) {
    const a = nodes[i - 1];
    const b = nodes[i];
    const alpha = clamp(b.life / b.maxLife, 0, 1);
    if (alpha <= 0.02) continue;
    ctx.strokeStyle = `rgba(252, 246, 232, ${alpha * 0.72})`;
    ctx.lineWidth = alpha * 7.5;
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();

    ctx.strokeStyle = `rgba(242, 201, 109, ${alpha * 0.42})`;
    ctx.lineWidth = alpha * 2.4;
    ctx.beginPath();
    ctx.moveTo(a.x, a.y - 3);
    ctx.lineTo(b.x, b.y - 3);
    ctx.stroke();
  }
  ctx.restore();
}

export function renderSlashArcArt(
  ctx: CanvasRenderingContext2D,
  p: PlayerState,
  charmReachMult = 1.0,
  crestDef?: CrestDef
): void {
  if (p.slashTimer <= 0) return;

  const progress = 1 - p.slashTimer / p.slashDuration;
  const resActive = p.resonanceTimer > 0;
  const pogo = isDiagonalPogo(p.slashDir);
  const crestReach = crestDef?.reachMult ?? 1.0;
  const reach = PHYSICS.SLASH_REACH * (resActive ? 1.45 : 1.0) * charmReachMult * crestReach;
  const pcx = p.x + p.w * 0.5;
  const pcy = p.y + p.h * 0.5;
  const alpha = 1 - progress * 0.7;

  ctx.save();
  ctx.translate(pcx, pcy);
  ctx.rotate(p.slashAngle);

  const sweepHalf = crestDef?.arcHalfAngle ?? 1.22;
  const startA = -sweepHalf + progress * 0.22;
  const endA = sweepHalf - progress * 0.12;
  const midR = reach * (0.76 + progress * 0.07);
  const thickBase = crestDef?.arcThicknessMult ?? 0.31;
  const maxThick =
    reach * (crestDef?.id === 'hunter' || !crestDef ? thickBase - progress * 0.11 : thickBase - progress * 0.05);
  const steps = 14;

  const traceTaperingCrescent = (cxOff: number, radialBoost: number, thickMult: number) => {
    ctx.beginPath();
    for (let i = 0; i <= steps; i++) {
      const u = i / steps;
      const a = startA + (endA - startA) * u;
      const w = Math.pow(Math.sin(u * Math.PI), 0.72) * maxThick * thickMult;
      const r = midR + radialBoost + w * 0.52;
      const px = cxOff + Math.cos(a) * r;
      const py = Math.sin(a) * r;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    for (let i = steps; i >= 0; i--) {
      const u = i / steps;
      const a = startA + (endA - startA) * u;
      const w = Math.pow(Math.sin(u * Math.PI), 0.72) * maxThick * thickMult;
      const r = midR + radialBoost - w * 0.48;
      ctx.lineTo(cxOff + Math.cos(a) * r, Math.sin(a) * r);
    }
    ctx.closePath();
  };

  const auraHex = pogo ? '#f2c96d' : (crestDef?.arcOuterColor ?? '#c93c42');
  const coreHex = pogo ? '#fff1b8' : resActive ? '#fae5ab' : (crestDef?.arcInnerColor ?? '#fcf8ee');

  // 1. Soft colored outer silk aura crescent
  ctx.globalAlpha = alpha * 0.46;
  ctx.fillStyle = auraHex;
  traceTaperingCrescent(8, 3, 1.38);
  ctx.fill();

  // 2. Razor-sharp tapered ivory/Crest-tinted silk slash crescent
  ctx.globalAlpha = alpha;
  ctx.fillStyle = coreHex;
  traceTaperingCrescent(8, 0, 1.0);
  ctx.fill();

  // 3. Delicate glowing inner silk filament sweep + flying spark pips (extra thrust streaks for Wanderer)
  ctx.strokeStyle = resActive ? '#fff7dc' : '#ffffff';
  ctx.lineWidth = crestDef?.id === 'reaper' ? 2.1 : 1.6;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(8, 0, midR - 2, startA * 0.8, endA * 0.8);
  ctx.stroke();

  if (crestDef?.id === 'wanderer') {
    ctx.strokeStyle = 'rgba(186, 230, 253, 0.85)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(12, -5);
    ctx.lineTo(reach + 14, -2);
    ctx.moveTo(12, 5);
    ctx.lineTo(reach + 10, 3);
    ctx.stroke();
  }

  ctx.fillStyle = crestDef?.id === 'wanderer' ? '#bae6fd' : '#fff5d4';
  const tipAngle = startA + (endA - startA) * clamp(progress * 1.15, 0.12, 0.92);
  for (let s = 0; s < 3; s++) {
    const ang = tipAngle - s * 0.16;
    const rad = midR + 4 + s * 4;
    ctx.beginPath();
    ctx.arc(8 + Math.cos(ang) * rad, Math.sin(ang) * rad, 2.2 - s * 0.5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

export function renderEnemyArt(
  ctx: CanvasRenderingContext2D,
  art: ArtCache,
  e: Enemy,
  timeElapsed: number
): void {
  const ecx = e.x + e.w * 0.5;
  const ecy = e.y + e.h * 0.5;
  const flash = e.hitFlashTimer > 0;
  const telegraph = e.aiState === 'telegraph';

  ctx.save();
  if (e.aiState === 'dying') {
    ctx.globalAlpha = clamp(e.koTimer * 2.5, 0, 1);
    ctx.translate(ecx, ecy);
    ctx.rotate(e.koTimer * 5 * e.facing);
    ctx.translate(-ecx, -ecy);
  }

  // Stagger visual slump
  const isStaggered = e.aiState === 'staggered';
  if (isStaggered) {
    ctx.translate(0, 5);
  }

  // Ground contact shadow for grounded foes
  if (e.grounded && e.aiState !== 'dying') {
    ctx.fillStyle = 'rgba(5, 6, 11, 0.54)';
    ctx.beginPath();
    ctx.ellipse(
      ecx,
      e.y + e.h + 1,
      e.w * 0.48,
      e.archetype === 'boss_vesper' || e.archetype === 'scarlet_cantor' ? 6 : 3.5,
      0,
      0,
      Math.PI * 2
    );
    ctx.fill();
  }

  // Dream Echo ethereal violet aura
  if (e.isDreamVariant && e.aiState !== 'dying') {
    art.drawGlow(
      ctx,
      'dream_echo_aura',
      'rgba(186, 134, 248, 0.34)',
      'rgba(124, 72, 206, 0.09)',
      ecx,
      ecy,
      110,
      0.85 + Math.sin(timeElapsed * 5.2) * 0.15
    );
  }

  if (telegraph) {
    ctx.strokeStyle = '#f59e0b';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.arc(ecx, ecy, Math.max(e.w, e.h) * 0.74, 0, Math.PI * 2);
    ctx.stroke();

    if (e.archetype === 'spindle_charger') {
      ctx.save();
      ctx.strokeStyle = 'rgba(245, 158, 11, 0.58)';
      ctx.setLineDash([8, 6]);
      ctx.beginPath();
      ctx.moveTo(ecx, ecy);
      ctx.lineTo(ecx + e.facing * 230, ecy);
      ctx.stroke();
      ctx.restore();
    }
  }

  if (e.archetype === 'skitterer') {
    // Multi-jointed chitin legs
    const legWave = Math.sin(timeElapsed * 15 + ecx * 0.1) * 3.2;
    ctx.strokeStyle = '#181e24';
    ctx.lineWidth = 2.3;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(ecx - 11, e.y + e.h - 8);
    ctx.lineTo(ecx - 16, e.y + e.h - 2);
    ctx.lineTo(ecx - 21, e.y + e.h + legWave * 0.4);
    ctx.moveTo(ecx - 1, e.y + e.h - 8);
    ctx.lineTo(ecx - 3, e.y + e.h - 2);
    ctx.lineTo(ecx - 6, e.y + e.h - legWave * 0.4);
    ctx.moveTo(ecx + 11, e.y + e.h - 8);
    ctx.lineTo(ecx + 16, e.y + e.h - 2);
    ctx.lineTo(ecx + 21, e.y + e.h + legWave * 0.4);
    ctx.stroke();

    // Jagged curved pale-bone coral antlers
    ctx.fillStyle = flash ? '#ffffff' : '#e6dece';
    ctx.strokeStyle = '#14171c';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(ecx - 10, e.y + 6);
    ctx.quadraticCurveTo(ecx - 16, e.y - 6, ecx - 9, e.y - 11);
    ctx.lineTo(ecx - 3, e.y + 4);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(ecx + 1, e.y + 4);
    ctx.quadraticCurveTo(ecx - 2, e.y - 10, ecx + 4, e.y - 12);
    ctx.lineTo(ecx + 8, e.y + 5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Overlapping armored slate-moss carapace plates
    const shellGrad = ctx.createLinearGradient(ecx, e.y, ecx, e.y + e.h);
    shellGrad.addColorStop(0, flash ? '#ffffff' : telegraph ? '#c44d42' : '#4a6457');
    shellGrad.addColorStop(1, flash ? '#ffffff' : '#1b2421');
    ctx.fillStyle = shellGrad;
    ctx.strokeStyle = '#0e1312';
    ctx.lineWidth = 2.1;
    ctx.beginPath();
    ctx.ellipse(ecx, ecy + 3, e.w * 0.50, e.h * 0.46, 0, Math.PI, 0);
    ctx.lineTo(ecx + e.w * 0.50, e.y + e.h - 5);
    ctx.lineTo(ecx - e.w * 0.50, e.y + e.h - 5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Ribbed plate overlaps
    ctx.strokeStyle = 'rgba(220, 224, 210, 0.34)';
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.moveTo(ecx - 6, e.y + 4);
    ctx.quadraticCurveTo(ecx - 9, ecy + 3, ecx - 6, e.y + e.h - 6);
    ctx.moveTo(ecx + 4, e.y + 5);
    ctx.quadraticCurveTo(ecx + 1, ecy + 3, ecx + 4, e.y + e.h - 6);
    ctx.stroke();

    // Pale porcelain face-shield + curved ivory tusk-mandible
    ctx.fillStyle = flash ? '#ffffff' : '#ece5d6';
    ctx.strokeStyle = '#141210';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.ellipse(ecx + e.facing * 11, ecy + 2, 7.5, 9.5, e.facing * 0.25, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(ecx + e.facing * 14, ecy + 5);
    ctx.quadraticCurveTo(ecx + e.facing * 24, ecy + 4, ecx + e.facing * 27, ecy - 4);
    ctx.lineTo(ecx + e.facing * 15, ecy + 11);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = telegraph ? '#fde68a' : '#b83b3b';
    ctx.beginPath();
    ctx.arc(ecx + e.facing * 12, ecy + 1, 2.8, 0, Math.PI * 2);
    ctx.fill();
  } else if (e.archetype === 'bell_moth') {
    const wingFlap = Math.sin(timeElapsed * 18) * 10;
    art.drawGlow(
      ctx,
      'moth_amber',
      'rgba(245, 168, 32, 0.36)',
      'rgba(245, 158, 11, 0.10)',
      ecx,
      ecy + 6,
      40
    );

    // Scalloped stained-glass wings with dark ink edges & filigree veins
    for (const side of [-1, 1] as const) {
      ctx.save();
      ctx.translate(ecx + side * 6, ecy - 2);
      ctx.rotate(side * (0.28 + wingFlap * 0.025));
      const wingGrad = ctx.createLinearGradient(0, -14, side * 26, 8);
      wingGrad.addColorStop(0, flash ? '#ffffff' : 'rgba(226, 194, 118, 0.88)');
      wingGrad.addColorStop(0.65, flash ? '#ffffff' : 'rgba(138, 158, 206, 0.72)');
      wingGrad.addColorStop(1, flash ? '#ffffff' : 'rgba(72, 84, 128, 0.65)');
      ctx.fillStyle = wingGrad;
      ctx.strokeStyle = '#1d160c';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.bezierCurveTo(side * 10, -20, side * 32, -16, side * 28, 0);
      ctx.quadraticCurveTo(side * 22, 10, side * 12, 8);
      ctx.quadraticCurveTo(side * 6, 14, 0, 6);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Golden eye-spot & leaded vein lines
      ctx.strokeStyle = 'rgba(255, 240, 196, 0.50)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(side * 22, -4);
      ctx.moveTo(0, 2);
      ctx.lineTo(side * 16, 6);
      ctx.stroke();
      ctx.fillStyle = '#fae29c';
      ctx.beginPath();
      ctx.arc(side * 17, -3, 2.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Feathery antennae
    ctx.strokeStyle = '#e5bd6a';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(ecx - 4, ecy - 12);
    ctx.quadraticCurveTo(ecx - 12, ecy - 22, ecx - 16, ecy - 19);
    ctx.moveTo(ecx + 4, ecy - 12);
    ctx.quadraticCurveTo(ecx + 12, ecy - 22, ecx + 16, ecy - 19);
    ctx.stroke();

    // Bell-shaped brass thorax + hanging clapper
    const bodyGrad = ctx.createLinearGradient(ecx - 10, ecy, ecx + 10, ecy);
    bodyGrad.addColorStop(0, flash ? '#ffffff' : '#5e431a');
    bodyGrad.addColorStop(0.45, flash ? '#ffffff' : '#e0b45c');
    bodyGrad.addColorStop(1, flash ? '#ffffff' : '#4a3312');
    ctx.fillStyle = bodyGrad;
    ctx.strokeStyle = '#140f08';
    ctx.lineWidth = 1.7;
    ctx.beginPath();
    ctx.moveTo(ecx - 11, ecy + 9);
    ctx.quadraticCurveTo(ecx - 9, ecy - 14, ecx, ecy - 14);
    ctx.quadraticCurveTo(ecx + 9, ecy - 14, ecx + 11, ecy + 9);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = telegraph ? '#fef08a' : '#fbbf24';
    ctx.beginPath();
    ctx.arc(ecx, ecy + 12, 4.8, 0, Math.PI * 2);
    ctx.fill();
  } else if (e.archetype === 'spindle_charger') {
    // Towering armored gothic sentinel (replaces old roundRect!)
    // Braced armored greaves
    ctx.fillStyle = '#1b1d28';
    ctx.fillRect(ecx - 13, e.y + e.h - 14, 8, 14);
    ctx.fillRect(ecx + 5, e.y + e.h - 14, 8, 14);

    // Flared crimson surcoat & gold embroidery
    const coatGrad = ctx.createLinearGradient(ecx, e.y + 10, ecx, e.y + e.h);
    coatGrad.addColorStop(0, flash ? '#ffffff' : telegraph ? '#c94a38' : '#96292f');
    coatGrad.addColorStop(1, flash ? '#ffffff' : '#421217');
    ctx.fillStyle = coatGrad;
    ctx.strokeStyle = '#140c0f';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(ecx - 18, e.y + 16);
    ctx.lineTo(ecx + 18, e.y + 16);
    ctx.lineTo(ecx + 24, e.y + e.h - 6);
    ctx.lineTo(ecx + 8, e.y + e.h - 11);
    ctx.lineTo(ecx, e.y + e.h - 4);
    ctx.lineTo(ecx - 10, e.y + e.h - 11);
    ctx.lineTo(ecx - 24, e.y + e.h - 6);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Central embroidered gold stole strip
    ctx.fillStyle = '#d4a64f';
    ctx.fillRect(ecx - 3.5, e.y + 16, 7, e.h - 24);

    // Broad layered brass shoulder pauldrons
    ctx.fillStyle = flash ? '#ffffff' : '#b88b3d';
    ctx.strokeStyle = '#1a1208';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.ellipse(ecx - 16, e.y + 18, 11, 7, -0.3, 0, Math.PI * 2);
    ctx.ellipse(ecx + 16, e.y + 18, 11, 7, 0.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Peaked porcelain-and-brass spire horn helmet with barred visor slit
    ctx.fillStyle = flash ? '#ffffff' : '#ebe4d6';
    ctx.strokeStyle = '#14131a';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(ecx - 13, e.y + 18);
    ctx.quadraticCurveTo(ecx - 12, e.y - 6, ecx, e.y - 16);
    ctx.quadraticCurveTo(ecx + 12, e.y - 6, ecx + 13, e.y + 18);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Barred visor slit
    ctx.fillStyle = '#141724';
    ctx.fillRect(ecx + e.facing * 2 - 9, e.y + 5, 18, 6);
    ctx.fillStyle = telegraph ? '#fde68a' : '#f59e0b';
    ctx.fillRect(ecx + e.facing * 4 - 4, e.y + 6.5, 8, 3);

    // Heavy barbed loom-spindle lance
    ctx.fillStyle = '#f2ede0';
    ctx.strokeStyle = '#1c1712';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(ecx + e.facing * 12, ecy - 5);
    ctx.lineTo(ecx + e.facing * 50, ecy + 2);
    ctx.lineTo(ecx + e.facing * 12, ecy + 9);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#d4a64f';
    ctx.beginPath();
    ctx.arc(ecx + e.facing * 16, ecy + 2, 5.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else if (e.archetype === 'weaver_pod') {
    // Splayed silk suspension strands
    ctx.strokeStyle = 'rgba(236, 230, 216, 0.48)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(ecx, e.y - 125);
    ctx.lineTo(ecx, e.y + 2);
    ctx.moveTo(ecx - 18, e.y - 80);
    ctx.lineTo(ecx - 9, e.y + 6);
    ctx.moveTo(ecx + 18, e.y - 80);
    ctx.lineTo(ecx + 9, e.y + 6);
    ctx.stroke();

    art.drawGlow(
      ctx,
      'pod_violet',
      'rgba(182, 128, 236, 0.30)',
      'rgba(128, 78, 186, 0.09)',
      ecx,
      ecy,
      38
    );

    // Woven silk-and-briar lantern cocoon
    const podGrad = ctx.createRadialGradient(ecx - 5, ecy - 5, 2, ecx, ecy, 24);
    podGrad.addColorStop(0, flash ? '#ffffff' : telegraph ? '#fde047' : '#9c74b8');
    podGrad.addColorStop(1, flash ? '#ffffff' : '#2e1e3b');
    ctx.fillStyle = podGrad;
    ctx.strokeStyle = '#180f20';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(ecx, e.y - 2);
    ctx.bezierCurveTo(ecx + 22, e.y + 6, ecx + 22, e.y + e.h - 4, ecx, e.y + e.h + 4);
    ctx.bezierCurveTo(ecx - 22, e.y + e.h - 4, ecx - 22, e.y + 6, ecx, e.y - 2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Criss-cross ivory silk wraps
    ctx.strokeStyle = 'rgba(236, 228, 212, 0.56)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(ecx - 14, ecy - 6);
    ctx.quadraticCurveTo(ecx, ecy + 4, ecx + 14, ecy - 6);
    ctx.moveTo(ecx - 14, ecy + 8);
    ctx.quadraticCurveTo(ecx, ecy - 2, ecx + 14, ecy + 8);
    ctx.stroke();

    // Glowing amber spore vents
    ctx.fillStyle = telegraph ? '#fef08a' : '#f2c96d';
    ctx.beginPath();
    ctx.arc(ecx - 6, ecy - 1, 2.5, 0, Math.PI * 2);
    ctx.arc(ecx + 6, ecy - 1, 2.5, 0, Math.PI * 2);
    ctx.arc(ecx, ecy + 8, 3, 0, Math.PI * 2);
    ctx.fill();
  } else if (e.archetype === 'moss_pilgrim') {
    // Hunched mossy carapace bearer holding a wide chitin shield in front
    ctx.fillStyle = '#1b211f';
    ctx.fillRect(ecx - 11, e.y + e.h - 11, 7, 11);
    ctx.fillRect(ecx + 4, e.y + e.h - 11, 7, 11);

    // Moss-draped hunched shell back
    ctx.fillStyle = flash ? '#ffffff' : telegraph ? '#c86a38' : '#3a5743';
    ctx.strokeStyle = '#0f1713';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(ecx - e.facing * 4, ecy + 2, 16, 18, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Pale mask cowl
    ctx.fillStyle = flash ? '#ffffff' : '#e6decf';
    ctx.beginPath();
    ctx.ellipse(ecx + e.facing * 5, e.y + 13, 8, 9, e.facing * 0.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = telegraph ? '#fde68a' : '#12151f';
    ctx.beginPath();
    ctx.arc(ecx + e.facing * 8, e.y + 12, 2.2, 0, Math.PI * 2);
    ctx.fill();

    // Heavy frontal chitin-and-moss tower shield (blocks frontal horizontal slashes)
    const sx = ecx + e.facing * 15;
    ctx.fillStyle = flash ? '#ffffff' : '#6c7c66';
    ctx.strokeStyle = '#d9cfb8';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(sx - e.facing * 4, e.y + 6);
    ctx.lineTo(sx + e.facing * 7, e.y + 12);
    ctx.lineTo(sx + e.facing * 7, e.y + e.h - 5);
    ctx.lineTo(sx - e.facing * 4, e.y + e.h - 2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Shield boss rivet
    ctx.fillStyle = '#d4a64f';
    ctx.beginPath();
    ctx.arc(sx + e.facing * 2, ecy + 4, 3.2, 0, Math.PI * 2);
    ctx.fill();
  } else if (e.archetype === 'bell_hopper') {
    const flap = Math.sin(timeElapsed * 20 + ecx * 0.1) * 8;
    art.drawGlow(
      ctx,
      'hopper_gold',
      'rgba(245, 192, 86, 0.26)',
      'rgba(200, 128, 42, 0.08)',
      ecx,
      ecy,
      36
    );
    // Fluttering wings
    for (const side of [-1, 1] as const) {
      ctx.save();
      ctx.translate(ecx + side * 6, ecy - 6);
      ctx.rotate(side * (0.3 + flap * 0.03));
      ctx.fillStyle = flash ? '#ffffff' : 'rgba(218, 206, 178, 0.8)';
      ctx.strokeStyle = '#1d160c';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.ellipse(side * 12, -2, 13, 6, side * 0.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
    // Hooded robed acolyte body
    ctx.fillStyle = flash ? '#ffffff' : telegraph ? '#e0604a' : '#78343a';
    ctx.strokeStyle = '#140c0f';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(ecx, e.y + 4);
    ctx.lineTo(ecx + 14, e.y + e.h - 4);
    ctx.lineTo(ecx - 14, e.y + e.h - 4);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Porcelain beak-mask + swinging brass handbell
    ctx.fillStyle = '#f2eadc';
    ctx.beginPath();
    ctx.arc(ecx + e.facing * 2, e.y + 10, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = telegraph ? '#fef08a' : '#e5b24e';
    ctx.beginPath();
    ctx.arc(ecx + e.facing * 12, ecy + 8, 6.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else if (e.archetype === 'gloom_stalker') {
    const clinging = Boolean(e.clinging);
    ctx.save();
    if (clinging) {
      // Upside-down silk tether to ceiling beam
      ctx.strokeStyle = 'rgba(232, 224, 210, 0.55)';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(ecx, e.y - 16);
      ctx.lineTo(ecx, e.y + 6);
      ctx.stroke();
      ctx.translate(ecx, ecy);
      ctx.scale(e.facing, -1);
    } else {
      ctx.translate(ecx, ecy);
      ctx.scale(e.facing, 1);
    }
    // Sleek dark obsidian mantis torso + scythe claws
    ctx.fillStyle = flash ? '#ffffff' : telegraph ? '#be123c' : '#241b35';
    ctx.strokeStyle = '#0b0812';
    ctx.lineWidth = 1.9;
    ctx.beginPath();
    ctx.ellipse(0, 2, 13, 17, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Scythe forelimbs
    ctx.strokeStyle = flash ? '#ffffff' : '#d8d4e6';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(4, -2);
    ctx.lineTo(18, -10);
    ctx.lineTo(22, 6);
    ctx.moveTo(-4, 0);
    ctx.lineTo(12, 8);
    ctx.lineTo(16, 17);
    ctx.stroke();
    // Pale twin predator eyes
    ctx.fillStyle = telegraph ? '#fda4af' : '#e0f2fe';
    ctx.beginPath();
    ctx.arc(5, -7, 2.3, 0, Math.PI * 2);
    ctx.arc(-1, -7, 2.0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  } else if (e.archetype === 'boss_vesper') {
    const p2 = e.phase === 2;
    const isRoaring = e.subAction === 'roar' && (e.aiState === 'telegraph' || e.aiState === 'attack');
    art.drawGlow(
      ctx,
      p2 ? 'vesper_p2_inf' : 'vesper_p1',
      p2 ? 'rgba(255, 134, 34, 0.44)' : 'rgba(232, 184, 88, 0.28)',
      p2 ? 'rgba(214, 84, 18, 0.14)' : 'rgba(140, 88, 42, 0.08)',
      ecx,
      ecy,
      p2 ? 114 : 96
    );

    if (isRoaring) {
      const pulse = 1 + Math.sin(timeElapsed * 28) * 0.18;
      ctx.strokeStyle = 'rgba(255, 146, 46, 0.72)';
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.arc(ecx, ecy - 10, 62 * pulse, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Billowing outer pleated cathedral cloak
    const backLean = e.aiState === 'backstep' ? -e.facing * 8 : 0;
    const vesperGrad = ctx.createLinearGradient(e.x, e.y + 18, e.x, e.y + e.h);
    vesperGrad.addColorStop(0, flash ? '#ffffff' : p2 ? '#8f3119' : '#3a2c44');
    vesperGrad.addColorStop(0.55, flash ? '#ffffff' : p2 ? '#4d1a14' : '#231b2e');
    vesperGrad.addColorStop(1, flash ? '#ffffff' : '#100c18');
    ctx.fillStyle = vesperGrad;
    ctx.strokeStyle = p2 ? '#ff9d3b' : '#c89e52';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(ecx - 24 + backLean, e.y + 30);
    ctx.lineTo(ecx + 24 + backLean, e.y + 30);
    ctx.lineTo(e.x + e.w + 10, e.y + e.h);
    ctx.lineTo(ecx + 14, e.y + e.h - 6);
    ctx.lineTo(ecx, e.y + e.h + 1);
    ctx.lineTo(ecx - 14, e.y + e.h - 6);
    ctx.lineTo(e.x - 10, e.y + e.h);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Embroidered ceremonial stoles + Phase 2 orange infection seams
    ctx.strokeStyle = p2 ? '#ffb84d' : 'rgba(242, 201, 109, 0.72)';
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.moveTo(ecx - 10 + backLean, e.y + 32);
    ctx.lineTo(ecx - 20, e.y + e.h - 4);
    ctx.moveTo(ecx + 10 + backLean, e.y + 32);
    ctx.lineTo(ecx + 20, e.y + e.h - 4);
    ctx.stroke();

    // Broad baroque gilded shoulder pauldrons
    ctx.fillStyle = flash ? '#ffffff' : p2 ? '#d98a38' : '#c99c47';
    ctx.strokeStyle = '#1b130a';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(ecx - 24 + backLean, e.y + 34, 15, 9, -0.35, 0, Math.PI * 2);
    ctx.ellipse(ecx + 24 + backLean, e.y + 34, 15, 9, 0.35, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Towering sculpted Gilded Bell-Mitre Crown (flares up during Roar)
    const crownLift = isRoaring ? -6 : 0;
    const crownGrad = ctx.createLinearGradient(ecx - 24, e.y - 12 + crownLift, ecx + 24, e.y + 32);
    crownGrad.addColorStop(0, flash ? '#ffffff' : p2 ? '#ffd285' : '#fae29c');
    crownGrad.addColorStop(0.5, flash ? '#ffffff' : p2 ? '#e07b28' : '#d4a246');
    crownGrad.addColorStop(1, flash ? '#ffffff' : '#733f14');
    ctx.fillStyle = crownGrad;
    ctx.strokeStyle = '#181007';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(ecx - 26 + backLean, e.y + 32 + crownLift);
    ctx.quadraticCurveTo(ecx - 20 + backLean, e.y + 2 + crownLift, ecx - 8 + backLean, e.y - 12 + crownLift);
    ctx.lineTo(ecx + backLean, e.y - 4 + crownLift);
    ctx.lineTo(ecx + 8 + backLean, e.y - 12 + crownLift);
    ctx.quadraticCurveTo(ecx + 20 + backLean, e.y + 2 + crownLift, ecx + 26 + backLean, e.y + 32 + crownLift);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Phase II glowing orange infection cracks on bell-crest
    if (p2) {
      ctx.strokeStyle = '#ff9a2e';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(ecx - 8 + backLean, e.y + 20 + crownLift);
      ctx.lineTo(ecx - 1 + backLean, e.y + 3 + crownLift);
      ctx.lineTo(ecx + 8 + backLean, e.y + 13 + crownLift);
      ctx.moveTo(ecx - 3 + backLean, e.y + 42);
      ctx.lineTo(ecx + 4 + backLean, e.y + 56);
      ctx.stroke();
    }

    // Shadowed cowl face + piercing eyes (bright orange infection glow in Phase 2)
    ctx.fillStyle = '#0d0b14';
    ctx.fillRect(ecx - 14 + backLean, e.y + 20 + crownLift, 28, 11);
    ctx.fillStyle = telegraph || isRoaring ? '#fff3d4' : p2 ? '#ff8b1f' : '#f59e0b';
    ctx.beginPath();
    ctx.arc(ecx - 6 + e.facing * 2 + backLean, e.y + 25.5 + crownLift, p2 ? 3.2 : 2.6, 0, Math.PI * 2);
    ctx.arc(ecx + 6 + e.facing * 2 + backLean, e.y + 25.5 + crownLift, p2 ? 3.2 : 2.6, 0, Math.PI * 2);
    ctx.fill();

    // Articulated Swinging Brass Censer-Flail Mace
    const maceSway = Math.sin(timeElapsed * 4.5) * 4;
    const handX = ecx + e.facing * 22;
    const handY = e.y + 46;
    const maceX = ecx + e.facing * 52 + maceSway;
    const maceY = e.y + 62 + Math.abs(maceSway) * 0.6;
    ctx.strokeStyle = '#f2c96d';
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.moveTo(handX, handY);
    ctx.lineTo(maceX, maceY);
    ctx.stroke();

    ctx.fillStyle = p2 ? '#f7b952' : '#dfa846';
    ctx.strokeStyle = '#1f150a';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(maceX, maceY, 13.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#fff3cf';
    ctx.beginPath();
    ctx.arc(maceX, maceY, 5, 0, Math.PI * 2);
    ctx.fill();
  } else if (e.archetype === 'scarlet_cantor') {
    // Grimm-inspired original boss: Scarlet Cantor, Wick-Bearer
    const p2 = e.phase === 2;
    art.drawGlow(
      ctx,
      p2 ? 'cantor_p2' : 'cantor_p1',
      p2 ? 'rgba(255, 92, 74, 0.42)' : 'rgba(224, 58, 62, 0.32)',
      'rgba(120, 18, 28, 0.09)',
      ecx,
      ecy,
      98
    );

    // Orbiting ritual flame wisps around mantle
    for (let k = 0; k < (p2 ? 4 : 2); k++) {
      const ang = timeElapsed * (p2 ? 3.8 : 2.5) + (k * Math.PI * 2) / (p2 ? 4 : 2);
      const wx = ecx + Math.cos(ang) * 48;
      const wy = ecy - 6 + Math.sin(ang) * 20;
      ctx.fillStyle = '#ff6b52';
      ctx.beginPath();
      ctx.arc(wx, wy, 4.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fff2c2';
      ctx.beginPath();
      ctx.arc(wx, wy, 2.2, 0, Math.PI * 2);
      ctx.fill();
    }

    // Sweeping tattered crimson velvet mantle
    const billow = Math.sin(timeElapsed * 5.6) * 5;
    const capeGrad = ctx.createLinearGradient(ecx, e.y + 20, ecx, e.y + e.h);
    capeGrad.addColorStop(0, flash ? '#ffffff' : p2 ? '#e03e42' : '#a8222a');
    capeGrad.addColorStop(0.55, flash ? '#ffffff' : '#5e0f19');
    capeGrad.addColorStop(1, flash ? '#ffffff' : '#1b070c');
    ctx.fillStyle = capeGrad;
    ctx.strokeStyle = '#e5a365';
    ctx.lineWidth = 2.1;
    ctx.beginPath();
    ctx.moveTo(ecx - 18, e.y + 28);
    ctx.lineTo(ecx + 18, e.y + 28);
    ctx.lineTo(ecx + 32 - e.facing * billow, e.y + e.h - 2);
    ctx.lineTo(ecx + 14, e.y + e.h - 10);
    ctx.lineTo(ecx + 2, e.y + e.h + 2);
    ctx.lineTo(ecx - 12, e.y + e.h - 12);
    ctx.lineTo(ecx - 30 - e.facing * billow, e.y + e.h - 1);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Tall curved scarlet choir-collar ribs
    ctx.fillStyle = flash ? '#ffffff' : '#210b12';
    ctx.strokeStyle = '#df534e';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(ecx - 20, e.y + 30);
    ctx.lineTo(ecx - 28, e.y + 12);
    ctx.lineTo(ecx - 8, e.y + 26);
    ctx.lineTo(ecx + 8, e.y + 26);
    ctx.lineTo(ecx + 28, e.y + 12);
    ctx.lineTo(ecx + 20, e.y + 30);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Pale porcelain face + horned wick-flame mitre
    ctx.fillStyle = flash ? '#ffffff' : '#f2ece2';
    ctx.strokeStyle = '#18090e';
    ctx.lineWidth = 2.0;
    ctx.beginPath();
    ctx.moveTo(ecx - 14, e.y + 26);
    ctx.quadraticCurveTo(ecx - 20, e.y - 4, ecx - 22, e.y - 22);
    ctx.quadraticCurveTo(ecx - 6, e.y - 2, ecx, e.y + 6);
    ctx.quadraticCurveTo(ecx + 6, e.y - 2, ecx + 22, e.y - 22);
    ctx.quadraticCurveTo(ecx + 20, e.y - 4, ecx + 14, e.y + 26);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Glowing scarlet ember eyes
    ctx.fillStyle = telegraph ? '#ffffff' : p2 ? '#ffdf8c' : '#ff4d45';
    ctx.beginPath();
    ctx.ellipse(ecx - 5 + e.facing * 2, e.y + 18, 2.8, 4.4, -0.25, 0, Math.PI * 2);
    ctx.ellipse(ecx + 5 + e.facing * 2, e.y + 18, 2.8, 4.4, 0.25, 0, Math.PI * 2);
    ctx.fill();

    // Lit golden candle-wick spear held forward
    ctx.strokeStyle = '#e5a365';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(ecx + e.facing * 8, e.y + 42);
    ctx.lineTo(ecx + e.facing * 48, e.y + 26);
    ctx.stroke();
    ctx.fillStyle = '#ff6b52';
    ctx.beginPath();
    ctx.arc(ecx + e.facing * 50, e.y + 24, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fff5cc';
    ctx.beginPath();
    ctx.arc(ecx + e.facing * 50, e.y + 24, 2.8, 0, Math.PI * 2);
    ctx.fill();
  } else if (e.archetype === 'lady_hornet') {
    const p2 = e.phase === 2;
    const isLungeWindup = e.aiState === 'telegraph' && e.subAction === 'lunge';
    const isDivePause = e.aiState === 'telegraph' && e.subAction === 'aerial_dive';
    const isStormCharge = e.aiState === 'telegraph' && e.subAction === 'thread_storm';
    const isThrowWindup = e.aiState === 'telegraph' && e.subAction === 'needle_throw';
    const isEntering = e.aiState === 'entering';
    const crouchY = isLungeWindup || isStaggered ? 12 : isThrowWindup ? 5 : 0;

    // Silk drop line during dramatic spire entrance
    if (isEntering) {
      ctx.strokeStyle = 'rgba(248, 240, 224, 0.72)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(ecx, e.y - 420);
      ctx.lineTo(ecx, e.y + 8);
      ctx.stroke();
    }

    // Aerial Dive telegraph aim-line & glint star
    if (isDivePause && e.targetX !== undefined && e.targetY !== undefined) {
      ctx.save();
      ctx.strokeStyle = 'rgba(255, 222, 166, 0.58)';
      ctx.lineWidth = 1.6;
      ctx.setLineDash([7, 6]);
      ctx.beginPath();
      ctx.moveTo(ecx, ecy);
      ctx.lineTo(e.targetX, e.targetY);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = '#fff5d4';
      const gs = 12 + Math.sin(timeElapsed * 36) * 4;
      ctx.beginPath();
      ctx.moveTo(ecx, ecy - gs);
      ctx.lineTo(ecx + 3.5, ecy - 3.5);
      ctx.lineTo(ecx + gs, ecy);
      ctx.lineTo(ecx + 3.5, ecy + 3.5);
      ctx.lineTo(ecx, ecy + gs);
      ctx.lineTo(ecx - 3.5, ecy + 3.5);
      ctx.lineTo(ecx - gs, ecy);
      ctx.lineTo(ecx - 3.5, ecy - 3.5);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    // Thread Storm wind-up halo ring
    if (isStormCharge) {
      ctx.strokeStyle = 'rgba(255, 244, 220, 0.75)';
      ctx.lineWidth = 2;
      ctx.setLineDash([6, 4]);
      ctx.beginPath();
      ctx.arc(ecx, ecy, 44 + Math.sin(timeElapsed * 24) * 8, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    art.drawGlow(
      ctx,
      p2 ? 'hornet_p2' : 'hornet_p1',
      p2 ? 'rgba(232, 62, 68, 0.36)' : 'rgba(196, 52, 62, 0.24)',
      'rgba(100, 18, 28, 0.08)',
      ecx,
      ecy + crouchY * 0.4,
      78
    );

    // Trailing silk scarf ribbon
    const scarfWave = Math.sin(timeElapsed * 8.5) * 6;
    ctx.strokeStyle = p2 ? '#f7d8a8' : '#e8e0cf';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(ecx - e.facing * 6, e.y + 24 + crouchY);
    ctx.quadraticCurveTo(
      ecx - e.facing * 26,
      e.y + 20 + crouchY + scarfWave,
      ecx - e.facing * 42,
      e.y + 34 + crouchY - scarfWave * 0.5
    );
    ctx.stroke();

    // Sweeping agile crimson spire cloak
    const cloakGrad = ctx.createLinearGradient(ecx, e.y + 18 + crouchY, ecx, e.y + e.h);
    cloakGrad.addColorStop(0, flash ? '#ffffff' : p2 ? '#d6343c' : '#a8232d');
    cloakGrad.addColorStop(0.6, flash ? '#ffffff' : '#63121b');
    cloakGrad.addColorStop(1, flash ? '#ffffff' : '#24070c');
    ctx.fillStyle = cloakGrad;
    ctx.strokeStyle = '#f2c96d';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(ecx - 9, e.y + 22 + crouchY);
    ctx.lineTo(ecx + 9, e.y + 22 + crouchY);
    ctx.lineTo(ecx + 22 - e.facing * 6, e.y + e.h - 2);
    ctx.lineTo(ecx + 8, e.y + e.h - 9);
    ctx.lineTo(ecx, e.y + e.h + 1);
    ctx.lineTo(ecx - 8, e.y + e.h - 9);
    ctx.lineTo(ecx - 22 - e.facing * 6, e.y + e.h - 2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Tall slender ivory horned mask
    ctx.fillStyle = flash ? '#ffffff' : '#f4eee2';
    ctx.strokeStyle = '#120b10';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(ecx - 10, e.y + 22 + crouchY);
    ctx.quadraticCurveTo(ecx - 14, e.y + 4 + crouchY, ecx - 9, e.y - 20 + crouchY);
    ctx.quadraticCurveTo(ecx - 2, e.y - 4 + crouchY, ecx, e.y + 4 + crouchY);
    ctx.quadraticCurveTo(ecx + 2, e.y - 4 + crouchY, ecx + 9, e.y - 20 + crouchY);
    ctx.quadraticCurveTo(ecx + 14, e.y + 4 + crouchY, ecx + 10, e.y + 22 + crouchY);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Sharp dark mask eye-slits
    ctx.fillStyle = isLungeWindup || isDivePause ? '#e5504a' : '#0f0c14';
    ctx.beginPath();
    ctx.ellipse(ecx - 4 + e.facing * 2.5, e.y + 15 + crouchY, 2.2, 4.2, -0.15, 0, Math.PI * 2);
    ctx.ellipse(ecx + 4 + e.facing * 2.5, e.y + 15 + crouchY, 2.2, 4.2, 0.15, 0, Math.PI * 2);
    ctx.fill();

    // Slender tapered needle-blade (hidden when currently thrown on silk thread)
    if (!(e.aiState === 'attack' && e.subAction === 'needle_throw')) {
      const needleAng = isLungeWindup
        ? e.facing === 1 ? 0 : Math.PI
        : isDivePause
          ? e.aimAngle
          : isStaggered
            ? Math.PI * 0.42
            : e.facing === 1
              ? -0.22
              : Math.PI + 0.22;
      const nx = ecx + Math.cos(needleAng) * 52;
      const ny = e.y + 34 + crouchY + Math.sin(needleAng) * 52;
      ctx.strokeStyle = flash ? '#ffffff' : '#edf2fa';
      ctx.lineWidth = 3.2;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(ecx - Math.cos(needleAng) * 14, e.y + 34 + crouchY - Math.sin(needleAng) * 14);
      ctx.lineTo(nx, ny);
      ctx.stroke();
      // Needle eye pommel
      ctx.strokeStyle = '#c89e52';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(ecx - Math.cos(needleAng) * 16, e.y + 34 + crouchY - Math.sin(needleAng) * 16, 4, 0, Math.PI * 2);
      ctx.stroke();
    }
  } else if (e.archetype === 'boss_moss_mother') {
    const p2 = e.phase === 2;
    const wingFlap = Math.sin(timeElapsed * 15) * 10;
    art.drawGlow(
      ctx,
      p2 ? 'moss_mother_p2' : 'moss_mother_p1',
      p2 ? 'rgba(255, 168, 72, 0.36)' : 'rgba(74, 222, 128, 0.30)',
      'rgba(22, 101, 52, 0.08)',
      ecx,
      ecy,
      92
    );

    // Leafy translucent moth wings
    ctx.fillStyle = flash ? '#ffffff' : 'rgba(134, 239, 172, 0.42)';
    ctx.strokeStyle = '#14532d';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(ecx - 26, ecy - 12 + wingFlap * 0.4, 28, 16, -0.45, 0, Math.PI * 2);
    ctx.ellipse(ecx + 26, ecy - 12 + wingFlap * 0.4, 28, 16, 0.45, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Fuzzy moss-shrouded thorax & carapace dome
    const bodyGrad = ctx.createRadialGradient(ecx, ecy - 6, 8, ecx, ecy, 44);
    bodyGrad.addColorStop(0, flash ? '#ffffff' : '#86efac');
    bodyGrad.addColorStop(0.65, flash ? '#ffffff' : '#2e6f40');
    bodyGrad.addColorStop(1, flash ? '#ffffff' : '#142c1d');
    ctx.fillStyle = bodyGrad;
    ctx.strokeStyle = '#0a140d';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.ellipse(ecx, ecy + 4, 34, 32, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Three glowing spore-eyes
    ctx.fillStyle = telegraph || p2 ? '#fb923c' : '#fde68a';
    ctx.beginPath();
    ctx.arc(ecx - 10 + e.facing * 4, ecy - 2, 4, 0, Math.PI * 2);
    ctx.arc(ecx + 10 + e.facing * 4, ecy - 2, 4, 0, Math.PI * 2);
    ctx.arc(ecx + e.facing * 4, ecy - 12, 3.2, 0, Math.PI * 2);
    ctx.fill();
  } else if (e.archetype === 'boss_forge_overseer') {
    const p2 = e.phase === 2;
    art.drawGlow(
      ctx,
      p2 ? 'forge_p2' : 'forge_p1',
      p2 ? 'rgba(255, 118, 42, 0.42)' : 'rgba(245, 158, 11, 0.30)',
      'rgba(154, 52, 18, 0.1)',
      ecx,
      ecy,
      105
    );

    // Towering wrought-iron armor chassis
    const hull = ctx.createLinearGradient(ecx, e.y, ecx, e.y + e.h);
    hull.addColorStop(0, flash ? '#ffffff' : '#574c48');
    hull.addColorStop(0.55, flash ? '#ffffff' : '#2e2624');
    hull.addColorStop(1, flash ? '#ffffff' : '#161212');
    ctx.fillStyle = hull;
    ctx.strokeStyle = '#f59e0b';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(ecx - 26, e.y + 18);
    ctx.lineTo(ecx + 26, e.y + 18);
    ctx.lineTo(ecx + 36, e.y + e.h - 6);
    ctx.lineTo(ecx - 36, e.y + e.h - 6);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Glowing furnace chest grate
    const coreColor = telegraph || p2 ? '#ff6b2b' : '#fbbf24';
    ctx.fillStyle = '#1c0d07';
    ctx.fillRect(ecx - 16, e.y + 42, 32, 26);
    ctx.fillStyle = coreColor;
    ctx.fillRect(ecx - 12, e.y + 46, 24, 18);
    ctx.strokeStyle = '#29150e';
    ctx.lineWidth = 2;
    for (let gx = ecx - 6; gx <= ecx + 6; gx += 6) {
      ctx.beginPath();
      ctx.moveTo(gx, e.y + 45);
      ctx.lineTo(gx, e.y + 65);
      ctx.stroke();
    }

    // Horned iron helm & furnace slit visor
    ctx.fillStyle = flash ? '#ffffff' : '#3d3330';
    ctx.strokeStyle = '#d97706';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(ecx, e.y + 16, 18, Math.PI, 0);
    ctx.lineTo(ecx + 18, e.y + 26);
    ctx.lineTo(ecx - 18, e.y + 26);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = coreColor;
    ctx.fillRect(ecx - 11 + e.facing * 3, e.y + 14, 22, 5);

    // Massive forge anvil-hammer arm
    const swing = e.aiState === 'attack' ? 18 : telegraph ? -14 : Math.sin(timeElapsed * 3.5) * 4;
    const hx = ecx + e.facing * 38;
    const hy = e.y + 58 + swing;
    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(ecx + e.facing * 18, e.y + 42);
    ctx.lineTo(hx, hy);
    ctx.stroke();
    ctx.fillStyle = '#475569';
    ctx.strokeStyle = '#fb923c';
    ctx.lineWidth = 2;
    ctx.fillRect(hx - 14, hy - 10, 28, 20);
    ctx.strokeRect(hx - 14, hy - 10, 28, 20);
  } else if (e.archetype === 'boss_grand_weaver') {
    const p2 = e.phase === 2;
    const floatY = Math.sin(timeElapsed * 2.8) * 6;
    art.drawGlow(
      ctx,
      p2 ? 'weaver_p2' : 'weaver_p1',
      p2 ? 'rgba(255, 198, 92, 0.44)' : 'rgba(248, 240, 224, 0.34)',
      p2 ? 'rgba(190, 24, 93, 0.14)' : 'rgba(200, 168, 96, 0.10)',
      ecx,
      ecy + floatY,
      118
    );

    // Rotating radiant golden Loom Halo Ring behind sovereign
    ctx.save();
    ctx.translate(ecx, e.y + 38 + floatY);
    ctx.rotate(timeElapsed * (p2 ? 1.5 : 0.75));
    ctx.strokeStyle = p2 ? 'rgba(251, 113, 133, 0.78)' : 'rgba(242, 201, 109, 0.72)';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.arc(0, 0, 48, 0, Math.PI * 2);
    ctx.stroke();
    for (let s = 0; s < 6; s++) {
      const ang = (s * Math.PI) / 3;
      ctx.beginPath();
      ctx.moveTo(Math.cos(ang) * 34, Math.sin(ang) * 34);
      ctx.lineTo(Math.cos(ang) * 56, Math.sin(ang) * 56);
      ctx.stroke();
    }
    ctx.restore();

    // Flowing pale ivory-silk imperial vestments
    const robe = ctx.createLinearGradient(ecx, e.y + 22 + floatY, ecx, e.y + e.h + floatY);
    robe.addColorStop(0, flash ? '#ffffff' : '#faf6ec');
    robe.addColorStop(0.55, flash ? '#ffffff' : p2 ? '#581c2f' : '#2e293d');
    robe.addColorStop(1, flash ? '#ffffff' : '#0f0d16');
    ctx.fillStyle = robe;
    ctx.strokeStyle = '#f2c96d';
    ctx.lineWidth = 2.1;
    ctx.beginPath();
    ctx.moveTo(ecx - 16, e.y + 26 + floatY);
    ctx.lineTo(ecx + 16, e.y + 26 + floatY);
    ctx.lineTo(ecx + 32, e.y + e.h + floatY);
    ctx.lineTo(ecx + 10, e.y + e.h - 10 + floatY);
    ctx.lineTo(ecx, e.y + e.h + 4 + floatY);
    ctx.lineTo(ecx - 10, e.y + e.h - 10 + floatY);
    ctx.lineTo(ecx - 32, e.y + e.h + floatY);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Tall Six-Eyed Weaver Sovereign Mask
    ctx.fillStyle = flash ? '#ffffff' : '#fdfbf5';
    ctx.strokeStyle = '#140f1c';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(ecx - 16, e.y + 26 + floatY);
    ctx.quadraticCurveTo(ecx - 20, e.y - 10 + floatY, ecx, e.y - 22 + floatY);
    ctx.quadraticCurveTo(ecx + 20, e.y - 10 + floatY, ecx + 16, e.y + 26 + floatY);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = telegraph || p2 ? '#fb7185' : '#d97706';
    for (let row = 0; row < 3; row++) {
      ctx.beginPath();
      ctx.arc(ecx - 6, e.y + 2 + row * 7 + floatY, 2.3, 0, Math.PI * 2);
      ctx.arc(ecx + 6, e.y + 2 + row * 7 + floatY, 2.3, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Dynamic stagger breathing ring & orbiting stars
  if (isStaggered && e.aiState !== 'dying') {
    ctx.strokeStyle = 'rgba(242, 201, 109, 0.85)';
    ctx.lineWidth = 2;
    ctx.setLineDash([6, 5]);
    ctx.beginPath();
    ctx.ellipse(ecx, e.y - 6, 22, 6, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    for (let s = 0; s < 3; s++) {
      const ang = timeElapsed * 5.2 + (s * Math.PI * 2) / 3;
      const sx = ecx + Math.cos(ang) * 22;
      const sy = e.y - 6 + Math.sin(ang) * 6;
      ctx.fillStyle = '#fff3c4';
      ctx.beginPath();
      ctx.arc(sx, sy, 2.8, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Crisp luminous white hit-flash silhouette pulse over struck enemies
  if (flash && e.aiState !== 'dying') {
    ctx.fillStyle = 'rgba(255, 252, 240, 0.58)';
    ctx.beginPath();
    ctx.ellipse(ecx, ecy, e.w * 0.56, e.h * 0.54, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Damaged non-boss overhead HP bar
  if (!isBossArchetype(e.archetype) && e.hp < e.maxHp && e.aiState !== 'dying') {
    ctx.fillStyle = 'rgba(10, 11, 18, 0.85)';
    ctx.fillRect(e.x, e.y - 12, e.w, 4.5);
    ctx.fillStyle = '#b83b3b';
    ctx.fillRect(e.x, e.y - 12, e.w * (e.hp / e.maxHp), 4.5);
  }

  ctx.restore();
}

export function renderProjectileArt(ctx: CanvasRenderingContext2D, pr: Projectile): void {
  ctx.save();
  if (pr.kind === 'bell_shockwave') {
    ctx.fillStyle = '#f2c96d';
    ctx.strokeStyle = '#241808';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(pr.x - pr.radius, pr.y + pr.radius);
    ctx.lineTo(pr.x, pr.y - pr.radius * 1.45);
    ctx.lineTo(pr.x + pr.radius, pr.y + pr.radius);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else {
    ctx.fillStyle = pr.kind === 'amber_chime' ? '#f59e0b' : '#c084fc';
    ctx.beginPath();
    ctx.arc(pr.x, pr.y, pr.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fffbeb';
    ctx.beginPath();
    ctx.arc(pr.x, pr.y, pr.radius * 0.45, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

export function renderFallingStalactitesArt(
  ctx: CanvasRenderingContext2D,
  stalactites: FallingStalactite[],
  timeElapsed: number
): void {
  for (const st of stalactites) {
    ctx.save();
    const cx = st.x + st.w * 0.5;
    if (st.state === 'telegraph') {
      // Falling orange-amber dust shaft warning line from ceiling
      const pulse = 0.45 + Math.sin(timeElapsed * 26 + st.id) * 0.25;
      ctx.fillStyle = `rgba(255, 166, 68, ${pulse * 0.24})`;
      ctx.fillRect(st.x + 2, 0, st.w - 4, st.floorY);
      ctx.fillStyle = `rgba(255, 200, 120, ${pulse})`;
      for (let d = 0; d < 4; d++) {
        const dy = ((timeElapsed * 180 + d * 42 + st.id * 17) % 140);
        ctx.fillRect(cx - 2 + Math.sin(d * 3 + st.id) * 6, dy, 3, 5);
      }
      // Cracking rock tip peeking from ceiling
      ctx.fillStyle = '#473c46';
      ctx.strokeStyle = '#ff9d3b';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(st.x - 4, 0);
      ctx.lineTo(st.x + st.w + 4, 0);
      ctx.lineTo(cx, 26 + Math.sin(timeElapsed * 42) * 3);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else if (st.state === 'falling') {
      ctx.fillStyle = '#5c4c52';
      ctx.strokeStyle = '#ffb85c';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(st.x, st.y);
      ctx.lineTo(st.x + st.w, st.y);
      ctx.lineTo(cx, st.y + st.h);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#2d252b';
      ctx.beginPath();
      ctx.moveTo(cx, st.y);
      ctx.lineTo(st.x + st.w - 3, st.y);
      ctx.lineTo(cx, st.y + st.h - 4);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }
}

export function renderThrownNeedleArt(
  ctx: CanvasRenderingContext2D,
  needle: ThrownNeedle
): void {
  if (!needle.active) return;
  ctx.save();
  // Taut glistening silk tether back to Lady Hornet's hand
  ctx.strokeStyle = 'rgba(248, 240, 224, 0.9)';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(needle.originX, needle.originY);
  ctx.lineTo(needle.x, needle.y);
  ctx.stroke();

  // Sharp flying needle blade
  const tipX = needle.x + needle.dir * 34;
  const tailX = needle.x - needle.dir * 18;
  ctx.strokeStyle = '#edf3fc';
  ctx.lineWidth = 4.2;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(tailX, needle.y);
  ctx.lineTo(tipX, needle.y);
  ctx.stroke();
  ctx.fillStyle = '#ff6b6b';
  ctx.beginPath();
  ctx.arc(tailX, needle.y, 4.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

export function renderThreadStormArt(
  ctx: CanvasRenderingContext2D,
  storm: ThreadStorm,
  timeElapsed: number
): void {
  if (!storm.active) return;
  ctx.save();
  const fade = Math.min(1, storm.timer / 0.28);
  const grad = ctx.createRadialGradient(
    storm.x,
    storm.y,
    storm.radius * 0.1,
    storm.x,
    storm.y,
    storm.radius
  );
  grad.addColorStop(0, `rgba(255, 244, 226, ${0.14 * fade})`);
  grad.addColorStop(0.7, `rgba(255, 232, 200, ${0.22 * fade})`);
  grad.addColorStop(1, `rgba(224, 72, 72, ${0.08 * fade})`);
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(storm.x, storm.y, storm.radius, 0, Math.PI * 2);
  ctx.fill();

  // Rapidly crisscrossing razor silk loops
  ctx.strokeStyle = `rgba(250, 244, 232, ${0.82 * fade})`;
  ctx.lineWidth = 2.2;
  for (let k = 0; k < 7; k++) {
    const ang = storm.spin + k * 0.92;
    const rx = storm.radius * (0.62 + (k % 3) * 0.16);
    const ry = storm.radius * (0.28 + ((k + 1) % 3) * 0.14);
    ctx.save();
    ctx.translate(storm.x, storm.y);
    ctx.rotate(ang);
    ctx.beginPath();
    ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // Outer crimson razor perimeter ring
  ctx.strokeStyle = `rgba(232, 82, 78, ${0.58 * fade})`;
  ctx.lineWidth = 2.5 + Math.sin(timeElapsed * 35) * 0.8;
  ctx.beginPath();
  ctx.arc(storm.x, storm.y, storm.radius, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

export function renderRelicArt(
  ctx: CanvasRenderingContext2D,
  art: ArtCache,
  relic: LoreRelic,
  resActive: boolean,
  timeElapsed: number
): void {
  if (relic.collected) return;

  const bob = Math.sin(timeElapsed * 2.8 + relic.bobPhase) * 5;
  const rx = relic.x;
  const ry = relic.y + bob;
  const pulse = 0.72 + Math.sin(timeElapsed * 3.6 + relic.bobPhase) * 0.22;

  ctx.save();
  art.drawGlow(
    ctx,
    resActive ? 'relic_res' : 'relic_gold',
    resActive ? 'rgba(255, 232, 160, 0.44)' : 'rgba(242, 201, 109, 0.36)',
    resActive ? 'rgba(232, 178, 72, 0.14)' : 'rgba(200, 158, 82, 0.10)',
    rx,
    ry,
    resActive ? 44 : 36,
    pulse
  );

  ctx.strokeStyle = 'rgba(242, 201, 109, 0.44)';
  ctx.lineWidth = 1.25;
  ctx.beginPath();
  ctx.arc(rx, ry, 14 + Math.sin(timeElapsed * 2.2 + relic.bobPhase) * 2, 0, Math.PI * 2);
  ctx.stroke();

  ctx.fillStyle = '#181410';
  ctx.strokeStyle = '#c89e52';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(rx, ry - 13.5);
  ctx.lineTo(rx + 10.5, ry);
  ctx.lineTo(rx, ry + 13.5);
  ctx.lineTo(rx - 10.5, ry);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#f5ecd7';
  ctx.beginPath();
  ctx.moveTo(rx, ry - 7.8);
  ctx.lineTo(rx + 5.8, ry);
  ctx.lineTo(rx, ry + 7.8);
  ctx.lineTo(rx - 5.8, ry);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = resActive ? '#f2c96d' : '#b83b3b';
  ctx.beginPath();
  ctx.arc(rx, ry, 2.3, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

/**
 * Dynamic additive 2D lighting pass ('lighter') casting soft flickering radial pools
 * from lanterns, bells, shrines, bosses, and Silk/Soul effects onto terrain and actors.
 */
export function renderAdditiveLightingArt(
  ctx: CanvasRenderingContext2D,
  art: ArtCache,
  lights: readonly LightSource[],
  camX: number
): void {
  if (lights.length === 0) return;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < lights.length; i++) {
    const l = lights[i];
    if (l.x + l.radius < camX - 80 || l.x - l.radius > camX + 1780) continue;
    art.drawGlow(ctx, l.key, l.innerRgba, l.midRgba, l.x, l.y, l.radius, l.alpha);
  }
  ctx.restore();
}

/**
 * Perpetual diagonal melancholic rain streaks + floor splash ripples for Zone 2
 * (Suspended Choir Nave).
 */
export function renderRainArt(
  ctx: CanvasRenderingContext2D,
  camX: number,
  timeElapsed: number,
  viewWidth: number,
  viewHeight: number,
  forceRain = false
): void {
  // Zone 2 spans x: 1350..2950 — or always active in Weeping Aqueducts rooms
  let intensity = forceRain ? 0.92 : 0;
  if (!forceRain) {
    const viewCenter = camX + viewWidth * 0.5;
    if (viewCenter >= 1220 && viewCenter <= 3060) {
      const fadeIn = clamp((viewCenter - 1220) / 260, 0, 1);
      const fadeOut = clamp((3060 - viewCenter) / 260, 0, 1);
      intensity = Math.min(fadeIn, fadeOut);
    }
  }
  if (intensity <= 0.02) return;

  ctx.save();
  ctx.strokeStyle = `rgba(176, 198, 232, ${0.26 * intensity})`;
  ctx.lineWidth = 1.15;
  ctx.beginPath();
  const count = 90;
  for (let i = 0; i < count; i++) {
    const rx = ((i * 97.3 + timeElapsed * 140) % (viewWidth + 180)) - 90;
    const ry = ((i * 63.7 + timeElapsed * 760) % (viewHeight + 80)) - 40;
    ctx.moveTo(rx, ry);
    ctx.lineTo(rx - 7, ry + 24);
  }
  ctx.stroke();

  // Subtle floor splash pips along lower frame
  ctx.fillStyle = `rgba(198, 218, 246, ${0.22 * intensity})`;
  for (let i = 0; i < 16; i++) {
    const px = ((i * 149.1 + Math.floor(timeElapsed * 7 + i) * 31) % viewWidth);
    const py = viewHeight - 36 - (i % 5) * 28;
    const r = ((timeElapsed * 4 + i * 0.37) % 1) * 7;
    ctx.globalAlpha = (1 - r / 7) * intensity * 0.45;
    ctx.fillRect(px - r * 0.5, py, r, 1.5);
  }
  ctx.restore();
}

export function renderShardArt(
  ctx: CanvasRenderingContext2D,
  shard: ShardDrop,
  timeElapsed: number
): void {
  const pulse = 0.72 + Math.sin(timeElapsed * 8 + shard.id) * 0.28;
  const r = shard.value >= 10 ? 7.5 : 5.2;
  ctx.save();
  ctx.translate(shard.x, shard.y);
  ctx.rotate(Math.sin(timeElapsed * 5 + shard.id) * 0.35);
  ctx.fillStyle = shard.value >= 10 ? '#f7d982' : '#c89e52';
  ctx.strokeStyle = '#18120a';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(0, -r);
  ctx.lineTo(r * 0.68, 0);
  ctx.lineTo(0, r);
  ctx.lineTo(-r * 0.68, 0);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = `rgba(255, 249, 224, ${pulse})`;
  ctx.beginPath();
  ctx.moveTo(0, -r * 0.48);
  ctx.lineTo(r * 0.28, 0);
  ctx.lineTo(0, r * 0.48);
  ctx.lineTo(-r * 0.28, 0);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

export function renderPlayerSpellArt(
  ctx: CanvasRenderingContext2D,
  spell: PlayerSpellProj,
  timeElapsed: number
): void {
  ctx.save();
  ctx.translate(spell.x, spell.y);
  const dir = spell.vx >= 0 ? 1 : -1;
  ctx.scale(dir, 1);

  if (spell.kind === 'thread_lance') {
    // Piercing porcelain-gold crescent spirit wave (Vengeful Spirit style)
    ctx.fillStyle = 'rgba(242, 201, 109, 0.28)';
    ctx.beginPath();
    ctx.ellipse(-6, 0, spell.radius * 1.5, spell.radius * 0.9, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#fdf8ec';
    ctx.strokeStyle = '#f2c96d';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(spell.radius * 1.15, 0);
    ctx.quadraticCurveTo(0, -spell.radius * 0.92, -spell.radius * 1.05, -spell.radius * 0.46);
    ctx.lineTo(-spell.radius * 0.55, 0);
    ctx.lineTo(-spell.radius * 1.05, spell.radius * 0.46);
    ctx.quadraticCurveTo(0, spell.radius * 0.92, spell.radius * 1.15, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else {
    // Crimson Heart dash ember orb
    const pulse = 1 + Math.sin(timeElapsed * 20 + spell.id) * 0.14;
    ctx.fillStyle = 'rgba(235, 76, 62, 0.35)';
    ctx.beginPath();
    ctx.arc(0, 0, spell.radius * 1.45 * pulse, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ff6b52';
    ctx.beginPath();
    ctx.arc(0, 0, spell.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fff3cf';
    ctx.beginPath();
    ctx.arc(0, 0, spell.radius * 0.45, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

export function renderDestructibleArt(
  ctx: CanvasRenderingContext2D,
  surf: DestructibleSurface,
  timeElapsed: number
): void {
  if (surf.broken) return;
  ctx.save();
  const flash = surf.hitFlashTimer > 0;
  const dmgRatio = 1 - surf.hp / Math.max(1, surf.maxHp);
  ctx.fillStyle = flash
    ? '#fff8e8'
    : surf.kind === 'fragile_floor'
      ? '#2d2834'
      : '#24293d';
  ctx.strokeStyle = '#0c0e16';
  ctx.lineWidth = 2;
  ctx.fillRect(surf.x, surf.y, surf.w, surf.h);
  ctx.strokeRect(surf.x, surf.y, surf.w, surf.h);

  // Glowing golden fracture seams (amplified when revealed by a Hanging Bell soundwave)
  const revealed = (surf.revealedTimer ?? 0) > 0;
  const pulse =
    (revealed ? 0.92 : 0.55) +
    Math.sin(timeElapsed * (revealed ? 11 : 4) + surf.x) * (revealed ? 0.12 : 0.25) +
    dmgRatio * 0.35;
  if (revealed) {
    ctx.fillStyle = `rgba(248, 222, 142, ${0.14 + Math.sin(timeElapsed * 10) * 0.06})`;
    ctx.fillRect(surf.x - 4, surf.y - 4, surf.w + 8, surf.h + 8);
  }
  ctx.strokeStyle = flash
    ? '#ffffff'
    : revealed
      ? `rgba(255, 240, 178, ${clamp(pulse, 0.7, 1)})`
      : `rgba(242, 201, 109, ${clamp(pulse, 0.35, 1)})`;
  ctx.lineWidth = (revealed ? 2.8 : 1.6) + dmgRatio * 1.4;
  ctx.beginPath();
  if (surf.kind === 'fragile_floor') {
    const midY = surf.y + surf.h * 0.5;
    ctx.moveTo(surf.x + 14, surf.y + 3);
    ctx.lineTo(surf.x + surf.w * 0.35, midY + 3);
    ctx.lineTo(surf.x + surf.w * 0.55, surf.y + 4);
    ctx.lineTo(surf.x + surf.w - 16, midY + 4);
  } else {
    const midX = surf.x + surf.w * 0.5;
    ctx.moveTo(surf.x + 4, surf.y + 16);
    ctx.lineTo(midX + 3, surf.y + surf.h * 0.42);
    ctx.lineTo(surf.x + 5, surf.y + surf.h * 0.68);
    ctx.lineTo(midX + 2, surf.y + surf.h - 14);
  }
  ctx.stroke();
  ctx.restore();
}

export function renderCollectibleNodeArt(
  ctx: CanvasRenderingContext2D,
  art: ArtCache,
  node: CollectibleNode,
  timeElapsed: number
): void {
  if (node.collected) return;
  const bob = Math.sin(timeElapsed * 3.1 + node.bobPhase) * 4.5;
  const x = node.x;
  const y = node.y + bob;
  ctx.save();
  if (node.kind === 'mask_shard') {
    art.drawGlow(ctx, 'shard_mask', 'rgba(248, 250, 252, 0.36)', 'rgba(186, 230, 253, 0.1)', x, y, 36);
    ctx.fillStyle = '#faf8f2';
    ctx.strokeStyle = '#60a5fa';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x, y - 14);
    ctx.lineTo(x + 11, y - 2);
    ctx.lineTo(x + 7, y + 12);
    ctx.lineTo(x - 7, y + 12);
    ctx.lineTo(x - 11, y - 2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#1e293b';
    ctx.beginPath();
    ctx.arc(x - 3.5, y, 2, 0, Math.PI * 2);
    ctx.arc(x + 3.5, y, 2, 0, Math.PI * 2);
    ctx.fill();
  } else if (node.kind === 'spool_fragment') {
    art.drawGlow(ctx, 'shard_spool', 'rgba(245, 224, 152, 0.38)', 'rgba(234, 179, 8, 0.1)', x, y, 36);
    ctx.fillStyle = '#f8f2e4';
    ctx.strokeStyle = '#d4a64f';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(x, y, 11, 13, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = '#b45309';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(x - 8, y - 4);
    ctx.lineTo(x + 8, y - 4);
    ctx.moveTo(x - 9, y + 2);
    ctx.lineTo(x + 9, y + 2);
    ctx.stroke();
  } else {
    art.drawGlow(ctx, 'rosary_cache', 'rgba(251, 113, 133, 0.32)', 'rgba(190, 18, 60, 0.08)', x, y, 32);
    for (let i = 0; i < 4; i++) {
      const ang = timeElapsed * 1.4 + (i * Math.PI) / 2;
      const rx = x + Math.cos(ang) * 7;
      const ry = y + Math.sin(ang) * 5;
      ctx.fillStyle = '#fda4af';
      ctx.strokeStyle = '#4c0519';
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.arc(rx, ry, 4.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
  }
  ctx.restore();
}

export function renderLoreTabletArt(
  ctx: CanvasRenderingContext2D,
  art: ArtCache,
  tab: LoreTablet,
  timeElapsed: number
): void {
  ctx.save();
  const glow = tab.resonated || tab.glowTimer > 0;
  if (glow) {
    art.drawGlow(ctx, 'tablet_glow', 'rgba(242, 201, 109, 0.34)', 'rgba(217, 119, 6, 0.08)', tab.x, tab.y - 28, 56);
  }
  ctx.fillStyle = '#1e2436';
  ctx.strokeStyle = glow ? '#f2c96d' : '#526082';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(tab.x - 16, tab.y);
  ctx.lineTo(tab.x - 14, tab.y - 44);
  ctx.quadraticCurveTo(tab.x, tab.y - 56, tab.x + 14, tab.y - 44);
  ctx.lineTo(tab.x + 16, tab.y);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  const glyphAlpha = glow ? 0.95 : 0.45 + Math.sin(timeElapsed * 2.5 + tab.x) * 0.15;
  ctx.strokeStyle = `rgba(242, 201, 109, ${glyphAlpha})`;
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(tab.x - 7, tab.y - 34);
  ctx.lineTo(tab.x + 7, tab.y - 34);
  ctx.moveTo(tab.x, tab.y - 39);
  ctx.lineTo(tab.x, tab.y - 16);
  ctx.moveTo(tab.x - 6, tab.y - 24);
  ctx.lineTo(tab.x + 6, tab.y - 24);
  ctx.stroke();
  ctx.restore();
}

export function renderLeverGateArt(
  ctx: CanvasRenderingContext2D,
  lg: LeverGate
): void {
  ctx.save();
  // Sliding Iron Gate
  const liftY = lg.openProgress * (lg.gateH - 8);
  const visH = Math.max(8, lg.gateH - liftY);
  ctx.fillStyle = '#252a38';
  ctx.strokeStyle = '#7985a8';
  ctx.lineWidth = 2;
  ctx.fillRect(lg.gateX, lg.gateY, lg.gateW, visH);
  ctx.strokeRect(lg.gateX, lg.gateY, lg.gateW, visH);
  ctx.strokeStyle = '#0d1018';
  for (let bx = lg.gateX + 8; bx < lg.gateX + lg.gateW - 4; bx += 10) {
    ctx.beginPath();
    ctx.moveTo(bx, lg.gateY);
    ctx.lineTo(bx, lg.gateY + visH);
    ctx.stroke();
  }

  // Interactive Lever Switch
  ctx.fillStyle = '#333b52';
  ctx.fillRect(lg.leverX - 10, lg.leverY - 7, 20, 7);
  ctx.strokeStyle = lg.opened ? '#4ade80' : '#f2c96d';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(lg.leverX, lg.leverY - 6);
  ctx.lineTo(lg.leverX + (lg.opened ? 14 : -14), lg.leverY - 26);
  ctx.stroke();
  ctx.fillStyle = lg.opened ? '#4ade80' : '#f2c96d';
  ctx.beginPath();
  ctx.arc(lg.leverX + (lg.opened ? 14 : -14), lg.leverY - 27, 4, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

export function renderGrappleRingArt(
  ctx: CanvasRenderingContext2D,
  art: ArtCache,
  ring: GrappleRing,
  timeElapsed: number
): void {
  ctx.save();
  const pulse = ring.pulseTimer > 0 ? 1 + Math.sin(timeElapsed * 28) * 0.16 : 1 + Math.sin(timeElapsed * 3.2 + ring.x) * 0.05;

  if (ring.kind === 'bramble_node') {
    // Luminous Bramble Grapple Node suspended over spike pits & chasms
    art.drawGlow(
      ctx,
      'bramble_node_glow',
      'rgba(110, 231, 183, 0.38)',
      'rgba(242, 201, 109, 0.1)',
      ring.x,
      ring.y,
      44 * pulse
    );

    // Coiled thorn-vine tether rising into darkness
    ctx.strokeStyle = 'rgba(74, 148, 108, 0.7)';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(ring.x, ring.y - 115);
    ctx.bezierCurveTo(
      ring.x - 10,
      ring.y - 78,
      ring.x + 10,
      ring.y - 42,
      ring.x,
      ring.y - ring.radius
    );
    ctx.stroke();

    // Outer bioluminescent bramble thorns
    ctx.translate(ring.x, ring.y);
    ctx.rotate(Math.sin(timeElapsed * 1.4 + ring.x) * 0.12);
    ctx.fillStyle = '#14332a';
    ctx.strokeStyle = ring.pulseTimer > 0 ? '#fef08a' : '#6ee7b7';
    ctx.lineWidth = 2;
    ctx.beginPath();
    const spikes = 6;
    for (let i = 0; i < spikes * 2; i++) {
      const r = (i % 2 === 0 ? ring.radius + 5 : ring.radius * 0.65) * pulse;
      const a = (i * Math.PI) / spikes;
      if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
      else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Inner luminous pale-gold blossom core
    ctx.fillStyle = ring.pulseTimer > 0 ? '#fffbeb' : '#a7f3d0';
    ctx.beginPath();
    ctx.arc(0, 0, 7.2 * pulse, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fef3c7';
    ctx.beginPath();
    ctx.arc(-1.5, -1.5, 2.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    return;
  }

  art.drawGlow(
    ctx,
    'grapple_ring_gold',
    'rgba(250, 214, 120, 0.34)',
    'rgba(217, 154, 48, 0.08)',
    ring.x,
    ring.y,
    36 * pulse
  );

  // Overhead anchor filament
  ctx.strokeStyle = 'rgba(232, 224, 210, 0.48)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(ring.x, ring.y - 120);
  ctx.lineTo(ring.x, ring.y - ring.radius);
  ctx.stroke();

  // Golden grapple hoop
  ctx.strokeStyle = ring.pulseTimer > 0 ? '#fffbeb' : '#f2c96d';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(ring.x, ring.y, ring.radius * pulse, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = '#241808';
  ctx.lineWidth = 1.2;
  ctx.stroke();
  ctx.restore();
}

export function renderBellSoundwaveArt(
  ctx: CanvasRenderingContext2D,
  wave: BellSoundwave
): void {
  if (wave.alpha <= 0.02) return;
  ctx.save();
  ctx.strokeStyle = `rgba(252, 226, 138, ${wave.alpha * 0.9})`;
  ctx.lineWidth = 4.2 * Math.max(0.35, wave.alpha);
  ctx.beginPath();
  ctx.arc(wave.x, wave.y, wave.radius, 0, Math.PI * 2);
  ctx.stroke();

  if (wave.radius > 24) {
    ctx.strokeStyle = `rgba(255, 246, 210, ${wave.alpha * 0.55})`;
    ctx.lineWidth = 1.8;
    ctx.setLineDash([12, 10]);
    ctx.beginPath();
    ctx.arc(wave.x, wave.y, wave.radius - 16, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
  }
  ctx.restore();
}

export function renderResonanceDoorArt(
  ctx: CanvasRenderingContext2D,
  door: ResonanceDoor,
  timeElapsed: number
): void {
  ctx.save();
  const visH = Math.max(6, door.h * (1 - door.openProgress));
  const active = door.openTimer > 0;
  const pct = active ? clamp(door.openTimer / Math.max(0.1, door.duration), 0, 1) : 0;

  // Frame lintel showing remaining resonance countdown
  ctx.fillStyle = '#1c1824';
  ctx.strokeStyle = active ? '#f7dca0' : '#7a6340';
  ctx.lineWidth = 1.8;
  ctx.fillRect(door.x - 4, door.y - 10, door.w + 8, 10);
  ctx.strokeRect(door.x - 4, door.y - 10, door.w + 8, 10);
  if (active) {
    ctx.fillStyle = '#f2c96d';
    ctx.fillRect(door.x - 2, door.y - 8, (door.w + 4) * pct, 6);
  }

  // Sliding gilded barrier
  if (door.openProgress < 0.98) {
    const grad = ctx.createLinearGradient(door.x, door.y, door.x + door.w, door.y);
    grad.addColorStop(0, '#3a2b17');
    grad.addColorStop(0.5, active ? '#f5d47a' : '#8f6b2e');
    grad.addColorStop(1, '#261b0e');
    ctx.fillStyle = grad;
    ctx.strokeStyle = '#0e0b08';
    ctx.lineWidth = 2;
    ctx.fillRect(door.x, door.y, door.w, visH);
    ctx.strokeRect(door.x, door.y, door.w, visH);

    // Chime diamond sigil on door face
    const pulse = 0.65 + Math.sin(timeElapsed * 5 + door.x) * 0.25;
    if (visH > 32) {
      ctx.strokeStyle = `rgba(255, 240, 178, ${pulse})`;
      ctx.lineWidth = 1.6;
      const cx = door.x + door.w * 0.5;
      const cy = door.y + Math.min(visH * 0.5, 52);
      ctx.beginPath();
      ctx.moveTo(cx, cy - 11);
      ctx.lineTo(cx + 6, cy);
      ctx.lineTo(cx, cy + 11);
      ctx.lineTo(cx - 6, cy);
      ctx.closePath();
      ctx.stroke();
    }
  }
  ctx.restore();
}

export function renderMovingHazardArt(
  ctx: CanvasRenderingContext2D,
  haz: MovingHazard,
  timeElapsed: number
): void {
  ctx.save();
  // Iron chain to ceiling anchor
  ctx.strokeStyle = 'rgba(138, 150, 178, 0.52)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(haz.originX, haz.originY - 120);
  ctx.lineTo(haz.x, haz.y);
  ctx.stroke();

  // Spinning spiked thorn iron censer
  ctx.translate(haz.x, haz.y);
  ctx.rotate(timeElapsed * 3.5 + haz.phase);
  ctx.fillStyle = '#362d38';
  ctx.strokeStyle = '#e11d48';
  ctx.lineWidth = 1.8;
  const spikes = 8;
  ctx.beginPath();
  for (let i = 0; i < spikes * 2; i++) {
    const r = i % 2 === 0 ? haz.radius + 5 : haz.radius * 0.58;
    const ang = (i * Math.PI) / spikes;
    const px = Math.cos(ang) * r;
    const py = Math.sin(ang) * r;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

export function renderRosaryDropArt(
  ctx: CanvasRenderingContext2D,
  drop: RosaryDrop,
  timeElapsed: number
): void {
  ctx.save();
  const gleam = 0.7 + Math.sin(timeElapsed * 10 + drop.id) * 0.3;
  ctx.fillStyle = '#e11d48';
  ctx.strokeStyle = '#3b0716';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.arc(drop.x, drop.y, 5.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = `rgba(255, 228, 236, ${gleam})`;
  ctx.beginPath();
  ctx.arc(drop.x - 1.5, drop.y - 1.5, 1.8, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

export function renderSilkOrbDropArt(
  ctx: CanvasRenderingContext2D,
  orb: SilkOrbDrop,
  timeElapsed: number
): void {
  ctx.save();
  const pulse = 1 + Math.sin(timeElapsed * 14 + orb.id) * 0.16;
  ctx.fillStyle = 'rgba(247, 217, 130, 0.36)';
  ctx.beginPath();
  ctx.arc(orb.x, orb.y, 9 * pulse, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#fffbeb';
  ctx.beginPath();
  ctx.arc(orb.x, orb.y, 4.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

export function renderDeathCocoonArt(
  ctx: CanvasRenderingContext2D,
  art: ArtCache,
  cocoon: DeathCocoon,
  timeElapsed: number
): void {
  if (!cocoon.active) return;
  const bob = Math.sin(timeElapsed * 2.4 + cocoon.bobPhase) * 5;
  const y = cocoon.y + bob;
  ctx.save();
  art.drawGlow(
    ctx,
    'death_cocoon',
    'rgba(245, 240, 226, 0.34)',
    'rgba(225, 29, 72, 0.12)',
    cocoon.x,
    y,
    46
  );
  // Silk suspension thread + woven white silk cocoon
  ctx.strokeStyle = 'rgba(248, 244, 232, 0.72)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(cocoon.x, y - 90);
  ctx.lineTo(cocoon.x, y - 16);
  ctx.stroke();

  ctx.fillStyle = '#f5f0e4';
  ctx.strokeStyle = '#9f1239';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.ellipse(cocoon.x, y, 13, 18, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#fb7185';
  ctx.beginPath();
  ctx.arc(cocoon.x, y, 4, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

export function renderToolPinArt(
  ctx: CanvasRenderingContext2D,
  pin: ToolPinProj
): void {
  ctx.save();
  ctx.translate(pin.x, pin.y);
  ctx.rotate(Math.atan2(pin.vy, pin.vx));
  ctx.strokeStyle = pin.fromTrap ? '#fbbf24' : '#e2e8f0';
  ctx.lineWidth = 2.8;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-12, 0);
  ctx.lineTo(12, 0);
  ctx.stroke();
  ctx.fillStyle = '#f2c96d';
  ctx.beginPath();
  ctx.arc(-11, 0, 2.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

export function renderStingShardTrapArt(
  ctx: CanvasRenderingContext2D,
  trap: StingShardTrap,
  timeElapsed: number
): void {
  ctx.save();
  ctx.translate(trap.x, trap.y);
  ctx.rotate(trap.spin + timeElapsed * 2.4);
  // Silk tether halo
  ctx.strokeStyle = 'rgba(248, 240, 224, 0.52)';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.arc(0, 0, 14, 0, Math.PI * 2);
  ctx.stroke();

  // Metallic star spike trap
  ctx.fillStyle = trap.armedTimer <= 0 ? '#f2c96d' : '#94a3b8';
  ctx.strokeStyle = '#141720';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const r = i % 2 === 0 ? 11 : 4;
    const ang = (i * Math.PI) / 4;
    if (i === 0) ctx.moveTo(Math.cos(ang) * r, Math.sin(ang) * r);
    else ctx.lineTo(Math.cos(ang) * r, Math.sin(ang) * r);
  }
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

export function renderMovingPlatformArt(
  ctx: CanvasRenderingContext2D,
  mp: MovingPlatform,
  timeElapsed: number
): void {
  ctx.save();
  const isCitadel = mp.kind === 'citadel_lift';
  ctx.fillStyle = isCitadel ? '#2a2438' : '#33231d';
  ctx.strokeStyle = isCitadel ? '#f2c96d' : '#f59e0b';
  ctx.lineWidth = 2;
  ctx.fillRect(mp.x, mp.y, mp.w, mp.h);
  ctx.strokeRect(mp.x, mp.y, mp.w, mp.h);

  // Rotating drive cogs at ends
  for (const cx of [mp.x + 12, mp.x + mp.w - 12]) {
    ctx.save();
    ctx.translate(cx, mp.y + mp.h * 0.5);
    ctx.rotate(timeElapsed * 2.5);
    ctx.fillStyle = isCitadel ? '#fae29c' : '#d97706';
    ctx.beginPath();
    ctx.arc(0, 0, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  ctx.restore();
}

export function renderSteamVentArt(
  ctx: CanvasRenderingContext2D,
  vent: SteamVent,
  timeElapsed: number
): void {
  ctx.save();
  const grad = ctx.createLinearGradient(vent.x, vent.y + vent.h, vent.x, vent.y);
  grad.addColorStop(0, 'rgba(255, 198, 130, 0.26)');
  grad.addColorStop(0.55, 'rgba(226, 232, 240, 0.14)');
  grad.addColorStop(1, 'rgba(226, 232, 240, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(vent.x, vent.y, vent.w, vent.h);

  // Rising animated steam ribbons
  ctx.strokeStyle = 'rgba(241, 245, 249, 0.34)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 4; i++) {
    const px = vent.x + ((i + 0.5) / 4) * vent.w;
    const phase = ((timeElapsed * 120 + i * 55) % vent.h);
    const py = vent.y + vent.h - phase;
    const wave = Math.sin(timeElapsed * 6 + i * 2) * 5;
    ctx.beginPath();
    ctx.moveTo(px + wave, py);
    ctx.lineTo(px - wave, Math.max(vent.y, py - 24));
    ctx.stroke();
  }

  // Iron vent grate base
  ctx.fillStyle = '#33221c';
  ctx.strokeStyle = '#d97706';
  ctx.lineWidth = 1.6;
  ctx.fillRect(vent.x - 4, vent.y + vent.h - 10, vent.w + 8, 10);
  ctx.strokeRect(vent.x - 4, vent.y + vent.h - 10, vent.w + 8, 10);
  ctx.restore();
}

export function renderMagmaGateArt(
  ctx: CanvasRenderingContext2D,
  mg: MagmaGate,
  timeElapsed: number
): void {
  ctx.save();
  const isOpen = mg.openTimer > 0;
  // Iron Gate Barricade
  if (!isOpen) {
    const g = ctx.createLinearGradient(mg.gateX, mg.gateY, mg.gateX, mg.gateY + mg.gateH);
    g.addColorStop(0, '#451a03');
    g.addColorStop(0.5, '#7c2d12');
    g.addColorStop(1, '#451a03');
    ctx.fillStyle = g;
    ctx.strokeStyle = '#fb923c';
    ctx.lineWidth = 2;
    ctx.fillRect(mg.gateX, mg.gateY, mg.gateW, mg.gateH);
    ctx.strokeRect(mg.gateX, mg.gateY, mg.gateW, mg.gateH);
  } else {
    ctx.strokeStyle = 'rgba(251, 146, 60, 0.35)';
    ctx.setLineDash([5, 5]);
    ctx.strokeRect(mg.gateX, mg.gateY, mg.gateW, mg.gateH);
    ctx.setLineDash([]);
  }

  // Copper Switch Crystal (hit with Nail/Harpoon to open)
  const pulse = 0.75 + Math.sin(timeElapsed * 5) * 0.25;
  ctx.fillStyle = '#292524';
  ctx.fillRect(mg.switchX - 10, mg.switchY - 12, 20, 12);
  ctx.fillStyle = isOpen ? '#4ade80' : '#fb923c';
  ctx.strokeStyle = '#18181b';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(mg.switchX, mg.switchY - 36);
  ctx.lineTo(mg.switchX + 10, mg.switchY - 22);
  ctx.lineTo(mg.switchX, mg.switchY - 10);
  ctx.lineTo(mg.switchX - 10, mg.switchY - 22);
  ctx.closePath();
  ctx.globalAlpha = pulse;
  ctx.fill();
  ctx.globalAlpha = 1;
  ctx.stroke();

  if (isOpen) {
    ctx.fillStyle = '#86efac';
    ctx.font = 'bold 10px monospace';
    ctx.textAlign = 'center';
    ctx.fillText(`${mg.openTimer.toFixed(1)}s`, mg.switchX, mg.switchY - 42);
  }
  ctx.restore();
}

export function renderLostFleaArt(
  ctx: CanvasRenderingContext2D,
  art: ArtCache,
  flea: LostFleaNode,
  timeElapsed: number
): void {
  if (flea.rescued) return;
  const hop = Math.abs(Math.sin(timeElapsed * 4.2 + flea.bobPhase)) * 7;
  const x = flea.x;
  const y = flea.y - hop;
  ctx.save();
  art.drawGlow(ctx, 'flea_glow', 'rgba(253, 230, 138, 0.36)', 'rgba(234, 179, 8, 0.1)', x, y, 36);

  // Delicate wicker/glass bell cage
  ctx.strokeStyle = 'rgba(248, 250, 252, 0.65)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(x, y, 16, Math.PI, 0);
  ctx.lineTo(x + 16, y + 12);
  ctx.lineTo(x - 16, y + 12);
  ctx.closePath();
  ctx.stroke();

  // Furry plump flea body + bright amber eyes
  ctx.fillStyle = '#f5e6c8';
  ctx.strokeStyle = '#451a03';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.ellipse(x, y + 3, 9, 8, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#1e293b';
  ctx.beginPath();
  ctx.arc(x - 3, y + 1, 1.8, 0, Math.PI * 2);
  ctx.arc(x + 3, y + 1, 1.8, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

export function renderWeaverBellArt(
  ctx: CanvasRenderingContext2D,
  art: ArtCache,
  bell: WeaverBellNode,
  timeElapsed: number
): void {
  if (bell.collected) return;
  const bob = Math.sin(timeElapsed * 2.8 + bell.bobPhase) * 5;
  const x = bell.x;
  const y = bell.y + bob;
  ctx.save();
  art.drawGlow(ctx, 'weaver_bell', 'rgba(125, 211, 252, 0.44)', 'rgba(56, 189, 248, 0.14)', x, y, 44);
  ctx.strokeStyle = 'rgba(186, 230, 253, 0.65)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(x, y, 18 + Math.sin(timeElapsed * 4) * 2.5, 0, Math.PI * 2);
  ctx.stroke();

  // Silver-gold Choir Weaver Bell
  ctx.fillStyle = '#e0f2fe';
  ctx.strokeStyle = '#0284c7';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(x - 11, y + 10);
  ctx.quadraticCurveTo(x - 9, y - 10, x, y - 13);
  ctx.quadraticCurveTo(x + 9, y - 10, x + 11, y + 10);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#f2c96d';
  ctx.beginPath();
  ctx.arc(x, y + 12, 3.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

export function renderBellwayStationArt(
  ctx: CanvasRenderingContext2D,
  art: ArtCache,
  station: BellwayStation,
  unlocked: boolean,
  timeElapsed: number
): void {
  ctx.save();
  const x = station.x;
  const y = station.y;
  art.drawGlow(
    ctx,
    unlocked ? 'bellway_on' : 'bellway_off',
    unlocked ? 'rgba(242, 201, 109, 0.32)' : 'rgba(148, 163, 184, 0.18)',
    'rgba(120, 90, 40, 0.08)',
    x,
    y - 44,
    72
  );

  // Carved Stag archway
  ctx.fillStyle = '#1b2030';
  ctx.strokeStyle = unlocked ? '#f2c96d' : '#64748b';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(x - 28, y);
  ctx.lineTo(x - 26, y - 54);
  ctx.quadraticCurveTo(x, y - 82, x + 26, y - 54);
  ctx.lineTo(x + 28, y);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Hanging Stag-Signal Bell inside arch
  const swing = unlocked ? Math.sin(timeElapsed * 2.2) * 3 : 0;
  ctx.fillStyle = unlocked ? '#f2c96d' : '#475569';
  ctx.beginPath();
  ctx.arc(x + swing, y - 42, 9, Math.PI, 0);
  ctx.lineTo(x + 11 + swing, y - 28);
  ctx.lineTo(x - 11 + swing, y - 28);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

export function renderWishBoardArt(
  ctx: CanvasRenderingContext2D,
  art: ArtCache,
  wb: WishBoardProp,
  hasClaimable: boolean,
  timeElapsed: number
): void {
  ctx.save();
  const x = wb.x;
  const y = wb.y;
  art.drawGlow(
    ctx,
    'wish_board_glow',
    hasClaimable ? 'rgba(253, 224, 71, 0.34)' : 'rgba(226, 212, 178, 0.22)',
    'rgba(180, 140, 70, 0.06)',
    x,
    y - 40,
    62
  );

  // Wooden Wish Notice Board & pinned parchment slips
  ctx.fillStyle = '#4a3222';
  ctx.strokeStyle = '#1f130c';
  ctx.lineWidth = 2;
  ctx.fillRect(x - 22, y - 62, 4, 62);
  ctx.fillRect(x + 18, y - 62, 4, 62);
  ctx.fillStyle = '#5c3d28';
  ctx.strokeStyle = '#d4a64f';
  ctx.fillRect(x - 28, y - 68, 56, 38);
  ctx.strokeRect(x - 28, y - 68, 56, 38);

  // Pinned parchments
  const slips = [-18, -3, 11];
  slips.forEach((dx, idx) => {
    ctx.fillStyle = idx === 1 ? '#fde68a' : '#f5efe0';
    ctx.fillRect(x + dx, y - 62 + (idx % 2) * 5, 11, 14);
  });

  if (hasClaimable) {
    const bob = Math.sin(timeElapsed * 5) * 3;
    ctx.fillStyle = '#fde047';
    ctx.beginPath();
    ctx.arc(x, y - 80 + bob, 4.5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

export function renderFlowerShrineArt(
  ctx: CanvasRenderingContext2D,
  art: ArtCache,
  shrine: FlowerShrineProp,
  carryingFlower: boolean,
  claimed: boolean,
  timeElapsed: number
): void {
  ctx.save();
  const x = shrine.x;
  const y = shrine.y;
  const showFlower =
    shrine.kind === 'source' ? !carryingFlower && !claimed : claimed;

  art.drawGlow(
    ctx,
    'flower_shrine',
    'rgba(249, 168, 212, 0.34)',
    'rgba(219, 39, 119, 0.08)',
    x,
    y - 28,
    56
  );

  // Carved alabaster pedestal
  ctx.fillStyle = '#282c3e';
  ctx.strokeStyle = '#f9a8d4';
  ctx.lineWidth = 1.6;
  ctx.fillRect(x - 15, y - 24, 30, 24);
  ctx.strokeRect(x - 15, y - 24, 30, 24);

  if (showFlower) {
    const sway = Math.sin(timeElapsed * 2.5) * 2;
    ctx.strokeStyle = '#86efac';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x, y - 24);
    ctx.quadraticCurveTo(x + sway, y - 34, x + sway * 1.2, y - 42);
    ctx.stroke();

    ctx.fillStyle = '#fdf2f8';
    ctx.strokeStyle = '#f472b6';
    ctx.lineWidth = 1.5;
    for (let p = 0; p < 5; p++) {
      const ang = (p * Math.PI * 2) / 5 + timeElapsed * 0.4;
      ctx.beginPath();
      ctx.ellipse(
        x + sway * 1.2 + Math.cos(ang) * 5,
        y - 44 + Math.sin(ang) * 5,
        4.2,
        2.5,
        ang,
        0,
        Math.PI * 2
      );
      ctx.fill();
      ctx.stroke();
    }
  }
  ctx.restore();
}

export function renderCitadelElevatorArt(
  ctx: CanvasRenderingContext2D,
  art: ArtCache,
  elev: CitadelElevatorProp,
  unlocked: boolean,
  bellCount: number,
  timeElapsed: number
): void {
  ctx.save();
  const cx = elev.x + elev.w * 0.5;
  const cy = elev.y + elev.h * 0.5;
  art.drawGlow(
    ctx,
    unlocked ? 'elev_open' : 'elev_locked',
    unlocked ? 'rgba(242, 201, 109, 0.36)' : 'rgba(125, 211, 252, 0.22)',
    'rgba(100, 116, 139, 0.08)',
    cx,
    cy,
    85
  );

  // Ornate gilded elevator cage
  ctx.fillStyle = unlocked ? 'rgba(42, 34, 24, 0.85)' : 'rgba(20, 24, 38, 0.85)';
  ctx.strokeStyle = unlocked ? '#f2c96d' : '#64748b';
  ctx.lineWidth = 2.6;
  ctx.fillRect(elev.x, elev.y, elev.w, elev.h);
  ctx.strokeRect(elev.x, elev.y, elev.w, elev.h);

  // 3 Weaver Bell seals along top lintel
  for (let i = 0; i < 3; i++) {
    const bx = elev.x + 24 + i * 31;
    const lit = i < bellCount;
    ctx.fillStyle = lit ? '#7dd3fc' : '#1e293b';
    ctx.strokeStyle = lit ? '#f2c96d' : '#475569';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(bx, elev.y - 12, 7 + (lit ? Math.sin(timeElapsed * 4 + i) * 0.8 : 0), 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();
}

export function renderSilkTrialGatesArt(
  ctx: CanvasRenderingContext2D,
  trial: SilkTrialArena,
  timeElapsed: number
): void {
  if (!trial.active || trial.cleared) return;
  ctx.save();
  const pulse = 0.55 + Math.sin(timeElapsed * 8) * 0.25;
  ctx.strokeStyle = `rgba(242, 201, 109, ${pulse})`;
  ctx.fillStyle = `rgba(184, 59, 59, ${pulse * 0.22})`;
  ctx.lineWidth = 3.5;
  for (const gx of [trial.leftGateX, trial.rightGateX]) {
    ctx.fillRect(gx - 8, trial.gateY, 16, trial.gateH);
    ctx.beginPath();
    ctx.moveTo(gx, trial.gateY);
    ctx.lineTo(gx, trial.gateY + trial.gateH);
    ctx.stroke();
  }
  ctx.restore();
}

export function renderRoomPortalArt(
  ctx: CanvasRenderingContext2D,
  portal: RoomPortal,
  locked: boolean,
  timeElapsed: number
): void {
  ctx.save();
  const pulse = 0.42 + Math.sin(timeElapsed * 3.5 + portal.x) * 0.16;
  const cx = portal.x + portal.w * 0.5;
  const cy = portal.y + portal.h * 0.5;
  ctx.fillStyle = locked ? `rgba(220, 38, 38, ${pulse * 0.35})` : `rgba(242, 201, 109, ${pulse * 0.24})`;
  ctx.fillRect(portal.x, portal.y, portal.w, portal.h);

  ctx.strokeStyle = locked ? 'rgba(248, 113, 113, 0.85)' : 'rgba(242, 201, 109, 0.72)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  if (portal.direction === 'right') {
    ctx.moveTo(cx - 5, cy - 8);
    ctx.lineTo(cx + 6, cy);
    ctx.lineTo(cx - 5, cy + 8);
  } else if (portal.direction === 'left') {
    ctx.moveTo(cx + 5, cy - 8);
    ctx.lineTo(cx - 6, cy);
    ctx.lineTo(cx + 5, cy + 8);
  } else {
    ctx.moveTo(cx - 8, cy + 5);
    ctx.lineTo(cx, cy - 6);
    ctx.lineTo(cx + 8, cy + 5);
  }
  ctx.stroke();
  ctx.restore();
}

export function renderParryFlashArt(
  ctx: CanvasRenderingContext2D,
  flash: ParryFlash
): void {
  if (flash.alpha <= 0.01) return;
  ctx.save();
  ctx.translate(flash.x, flash.y);
  ctx.globalAlpha = flash.alpha;

  // Expanding silver-gold metallic shockwave ring
  ctx.strokeStyle = '#fff8dc';
  ctx.lineWidth = Math.max(1.2, 4.5 * flash.alpha);
  ctx.beginPath();
  ctx.arc(0, 0, flash.radius, 0, Math.PI * 2);
  ctx.stroke();

  // Sharp cross-flare metallic blade glint
  ctx.rotate(flash.angle);
  const flareLen = 22 + flash.radius * 0.85;
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = Math.max(1.2, 3.8 * flash.alpha);
  ctx.beginPath();
  ctx.moveTo(-flareLen, 0);
  ctx.lineTo(flareLen, 0);
  ctx.moveTo(0, -flareLen * 0.62);
  ctx.lineTo(0, flareLen * 0.62);
  ctx.stroke();

  // Secondary warm gold diagonal needles
  ctx.rotate(Math.PI * 0.25);
  ctx.strokeStyle = '#fde68a';
  ctx.lineWidth = Math.max(1, 2.0 * flash.alpha);
  ctx.beginPath();
  ctx.moveTo(-flareLen * 0.56, 0);
  ctx.lineTo(flareLen * 0.56, 0);
  ctx.moveTo(0, -flareLen * 0.56);
  ctx.lineTo(0, flareLen * 0.56);
  ctx.stroke();

  // Brilliant white-core star
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(0, 0, Math.max(2, 9 * flash.alpha), 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}
