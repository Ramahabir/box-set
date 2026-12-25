// Cache the soft edges once for each depth, then move the flakes in real time.
function snowSprite(softness) {
  const sprite = surface(48, 48);
  const ctx = sprite.getContext('2d');
  const glow = ctx.createRadialGradient(24, 24, 0, 24, 24, 24);
  glow.addColorStop(0, '#fff');
  glow.addColorStop(0.52 - softness, '#f8fcffef');
  glow.addColorStop(0.78 - softness, '#e4f5ff55');
  glow.addColorStop(1, '#d4ecff00');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, 48, 48);
  return sprite;
}

function snowLayer(count, diameter, speed, opacity, softness) {
  const sprite = snowSprite(softness);
  const flakes = Array.from({length: count}, () => ({
    x: Math.random() * W,
    y: Math.random() * H,
    phase: Math.random() * Math.PI * 2,
    size: diameter * (0.65 + Math.random() * 0.7),
    speed: speed * (0.7 + Math.random() * 0.6),
    drift: 8 + Math.random() * 24
  }));
  return {flakes, sprite, opacity};
}

function drawSnow(ctx, layer, seconds, mask, head) {
  const wind = 24 * Math.sin(seconds * 0.48);
  const [eyeX, eyeY, scale] = head || [0, 0, 0];
  for (const flake of layer.flakes) {
    const phase = flake.phase + seconds * (0.7 + flake.speed * 0.005);
    const sway = flake.drift * Math.sin(phase);
    const x = (flake.x + wind + sway + seconds * flake.speed * 0.16 + W + 16) % (W + 32) - 16;
    const y = (flake.y + seconds * flake.speed + 4 * Math.cos(phase)) % (H + 32) - 16;
    let alpha = layer.opacity * (0.84 + 0.16 * Math.sin(phase * 1.7));
    if (mask && x >= 0 && x < W && y >= 0 && y < H) {
      const column = Math.floor(x / W * mask.width);
      const row = Math.floor(y / H * mask.height);
      alpha *= 1 - mask.pixels[row * mask.width + column] / 255;
    }
    // Keep the eyes clear even when large, out-of-focus flakes pass in front.
    if (scale > 0) {
      const dx = (x - eyeX * W) / scale;
      const dy = (y - eyeY * H) / scale;
      alpha *= clamp(0.12 + 5 * (dx * dx + dy * dy), 0, 1);
    }
    if (alpha < 0.02) continue;
    ctx.globalAlpha = alpha;
    const size = flake.size;
    ctx.drawImage(layer.sprite, x - size / 2, y - size / 2, size, size);
  }
  ctx.globalAlpha = 1;
}

class ChristmasFilter {
  constructor() {
    this.canvas = surface(W, H);
    this.ctx = this.canvas.getContext('2d');
    this.hat = new Image();
    this.hat.onerror = () => notify('The Santa hat could not load.');
    this.hat.src = asset('hat');
    this.far = snowLayer(270, 4.5, 39, 0.74, 0.12);
    this.mid = snowLayer(96, 8, 72, 0.92, 0.06);
    this.near = snowLayer(24, 19, 119, 0.68, 0.4);
    this.shadow = this.ctx.createRadialGradient(0, 0, 0, 0, 0, 520);
    this.shadow.addColorStop(0, '#180e1370');
    this.shadow.addColorStop(1, '#180e1300');
    const vignette = this.ctx.createRadialGradient(0.5, 0.5, 0.14, 0.5, 0.5, 0.7);
    vignette.addColorStop(0, '#659ec10a');
    vignette.addColorStop(1, '#154378a6');
    this.vignette = vignette;
  }

  drawHat(head) {
    const [x, y, , roll, faceWidth, brimOffset] = head;
    const ctx = this.ctx;
    ctx.save();
    ctx.translate(x * W, y * H);
    ctx.rotate(roll);
    ctx.translate(0, -brimOffset);
    // In the transparent artwork the brim runs from x=195 to 1255.
    // Align its bottom center with the forehead, excluding the pompom.
    const scale = faceWidth * 1.35 / 1060;
    ctx.scale(scale, scale * 0.95);
    ctx.save();
    ctx.scale(1, 0.17);
    ctx.fillStyle = this.shadow;
    ctx.fillRect(-520, -520, 1040, 1040);
    ctx.restore();
    ctx.drawImage(this.hat, -725, -1106);
    ctx.restore();
  }

  draw(time, head, mask, layers) {
    const ctx = this.ctx;
    const seconds = time / 1000;
    ctx.clearRect(0, 0, W, H);
    // Shade each box locally. Snow and face coordinates stay in camera space
    // so the renderer can crop them wherever the user places a box.
    for (const {kind, box} of layers) {
      if (kind !== CHRISTMAS) continue;
      const [x, y, width, height] = box;
      ctx.save();
      ctx.translate(x * W, y * H);
      ctx.scale(width * W, height * H);
      ctx.clearRect(0, 0, 1, 1);
      ctx.fillStyle = this.vignette;
      ctx.fillRect(0, 0, 1, 1);
      ctx.restore();
    }
    drawSnow(ctx, this.far, seconds, mask, head);
    if (head && this.hat.complete && this.hat.naturalWidth) this.drawHat(head);
    drawSnow(ctx, this.mid, seconds, null, head);
    drawSnow(ctx, this.near, seconds, null, head);
    return this.canvas;
  }
}
