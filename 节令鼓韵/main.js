/* =========================================================
 * 节令鼓韵 · main.js
 * rAF 渲染、手绘画布、关卡流程与输入判定
 * ========================================================= */
(function () {
  'use strict';

  const W = 1000;
  const H = 600;
  const TAU = Math.PI * 2;
  const KAI = '"Kaiti SC", "STKaiti", "KaiTi", "FangSong", "Songti SC", serif';
  const SERIF = '"Songti SC", "STSong", "SimSun", "Noto Serif CJK SC", serif';
  const SANS = '"PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif';
  const DRAGON_PATHS = {
    head: 'assets/dragon/head.png',
    body: 'assets/dragon/body.png',
    claw: 'assets/dragon/claw.png',
    tail: 'assets/dragon/tail.png'
  };
  const DRAGON_ART = { head: null, body: null, claw: null, tail: null };
  let dragonArtReady = false;
  let dragonArtAttempted = false;

  function preloadDragonArt() {
    if (dragonArtAttempted || typeof Image !== 'function') return;
    dragonArtAttempted = true;
    const keys = Object.keys(DRAGON_PATHS);
    let finished = 0;
    let loaded = 0;
    const finish = () => {
      finished += 1;
      if (finished === keys.length) dragonArtReady = loaded === keys.length;
    };
    keys.forEach((key) => {
      const image = new Image();
      image.decoding = 'async';
      image.onload = () => {
        DRAGON_ART[key] = image;
        loaded += 1;
        finish();
      };
      image.onerror = finish;
      image.src = DRAGON_PATHS[key];
    });
  }

  const $ = (selector, root) => (root || document).querySelector(selector);
  const $$ = (selector, root) => Array.from((root || document).querySelectorAll(selector));
  const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
  const lerp = (a, b, t) => a + (b - a) * t;
  const easeOut = (t) => 1 - Math.pow(1 - clamp(t, 0, 1), 3);
  const easeInOut = (t) => {
    const x = clamp(t, 0, 1);
    return x < 0.5 ? 2 * x * x : 1 - Math.pow(-2 * x + 2, 2) / 2;
  };
  const rand = (min, max) => min + Math.random() * (max - min);
  const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
  const formatNumber = (value) => String(Math.max(0, Math.round(value))).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  const formatSigned = (value) => (value > 0 ? '+' : '') + Math.round(value) + ' ms';
  const formatPercent = (value) => (Number(value) || 0).toFixed(1) + '%';

  function hexToRgba(hex, alpha) {
    const clean = String(hex).replace('#', '');
    const full = clean.length === 3 ? clean.split('').map((c) => c + c).join('') : clean;
    const value = parseInt(full, 16);
    const r = (value >> 16) & 255;
    const g = (value >> 8) & 255;
    const b = value & 255;
    return 'rgba(' + r + ',' + g + ',' + b + ',' + alpha + ')';
  }

  function wobblyEllipse(ctx, cx, cy, rx, ry, rotation, seed, wobble) {
    const steps = 48;
    const wob = wobble === undefined ? 0.012 : wobble;
    const rot = rotation || 0;
    ctx.beginPath();
    for (let i = 0; i <= steps; i += 1) {
      const a = (i / steps) * TAU;
      const f = 1 + Math.sin(a * 3 + seed * 1.7) * wob + Math.sin(a * 5 - seed * 2.1) * wob * 0.55;
      const x = Math.cos(a) * rx * f;
      const y = Math.sin(a) * ry * f;
      const xr = x * Math.cos(rot) - y * Math.sin(rot);
      const yr = x * Math.sin(rot) + y * Math.cos(rot);
      if (i === 0) ctx.moveTo(cx + xr, cy + yr);
      else ctx.lineTo(cx + xr, cy + yr);
    }
    ctx.closePath();
  }

  function roundedRectPath(ctx, x, y, width, height, radius) {
    const r = Math.min(radius, width / 2, height / 2);
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + width - r, y);
    ctx.quadraticCurveTo(x + width, y, x + width, y + r);
    ctx.lineTo(x + width, y + height - r);
    ctx.quadraticCurveTo(x + width, y + height, x + width - r, y + height);
    ctx.lineTo(x + r, y + height);
    ctx.quadraticCurveTo(x, y + height, x, y + height - r);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();
  }

  function drawText(ctx, text, x, y, size, color, options) {
    const opt = options || {};
    ctx.save();
    ctx.font = (opt.weight || 700) + ' ' + size + 'px ' + (opt.font || KAI);
    ctx.fillStyle = color;
    ctx.textAlign = opt.align || 'center';
    ctx.textBaseline = opt.baseline || 'middle';
    if (opt.letterSpacing && 'letterSpacing' in ctx) ctx.letterSpacing = opt.letterSpacing;
    if (opt.angle) {
      ctx.translate(x, y);
      ctx.rotate(opt.angle);
      ctx.fillText(text, 0, 0);
    } else {
      ctx.fillText(text, x, y);
    }
    ctx.restore();
  }

  function drawSeal(ctx, char, x, y, size, bg, fg, angle) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle || 0);
    ctx.fillStyle = bg || '#c8402f';
    ctx.strokeStyle = fg || '#fbf2dd';
    ctx.lineWidth = 1.5;
    ctx.fillRect(-size / 2, -size / 2, size, size);
    ctx.strokeRect(-size / 2 + 3, -size / 2 + 3, size - 6, size - 6);
    ctx.font = '700 ' + size * 0.55 + 'px ' + KAI;
    ctx.fillStyle = fg || '#fbf2dd';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(char, 0, 2);
    ctx.restore();
  }

  function drawCloud(ctx, x, y, scale, fill, stroke, seed) {
    const s = scale || 1;
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(s, s);
    ctx.beginPath();
    ctx.moveTo(-96, 24);
    ctx.bezierCurveTo(-128, 5, -112, -28, -72, -25);
    ctx.bezierCurveTo(-64, -65, -8, -70, 18, -40);
    ctx.bezierCurveTo(52, -64, 105, -36, 94, 2);
    ctx.bezierCurveTo(128, 10, 125, 41, 82, 38);
    ctx.bezierCurveTo(40, 57, -49, 52, -96, 24);
    ctx.closePath();
    ctx.fillStyle = fill || '#fbf2dd';
    ctx.strokeStyle = stroke || '#25221d';
    ctx.lineWidth = 2.2;
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-55, 2);
    ctx.bezierCurveTo(-47, -18, -18, -20, -8, -2);
    ctx.bezierCurveTo(1, -15, 29, -10, 32, 8);
    ctx.strokeStyle = hexToRgba(stroke || '#25221d', 0.6);
    ctx.lineWidth = 1.4;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(-31, 3, 15, 0.1, 4.4);
    ctx.stroke();
    ctx.restore();
  }

  function drawSun(ctx, x, y, radius, fill, stroke) {
    wobblyEllipse(ctx, x, y, radius, radius, 0, x * 0.01 + y, 0.009);
    ctx.fillStyle = fill;
    ctx.fill();
    if (stroke) {
      ctx.strokeStyle = stroke;
      ctx.lineWidth = 2;
      ctx.stroke();
    }
  }

  function drawLantern(ctx, x, y, scale, swing, fill, stroke, tassel) {
    const s = scale || 1;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(swing || 0);
    ctx.scale(s, s);
    ctx.strokeStyle = stroke || '#25221d';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(0, -1);
    ctx.lineTo(0, 30);
    ctx.stroke();
    ctx.fillStyle = fill || '#c8402f';
    ctx.strokeStyle = stroke || '#25221d';
    ctx.lineWidth = 2;
    wobblyEllipse(ctx, 0, 57, 26, 34, 0, x + 3, 0.03);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#d9a441';
    ctx.fillRect(-16, 26, 32, 7);
    ctx.fillRect(-16, 84, 32, 6);
    ctx.strokeStyle = hexToRgba(stroke || '#25221d', 0.36);
    ctx.lineWidth = 1.2;
    for (let i = -1; i <= 1; i += 1) {
      ctx.beginPath();
      ctx.moveTo(i * 11, 30);
      ctx.quadraticCurveTo(i * 20, 55, i * 11, 84);
      ctx.stroke();
    }
    ctx.strokeStyle = stroke || '#25221d';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(0, 90);
    ctx.lineTo(0, 113);
    ctx.stroke();
    ctx.strokeStyle = tassel || '#c8402f';
    ctx.lineWidth = 2.5;
    for (let i = -1; i <= 1; i += 1) {
      ctx.beginPath();
      ctx.moveTo(0, 94);
      ctx.quadraticCurveTo(i * 8, 105, i * 5, 119);
      ctx.stroke();
    }
    ctx.restore();
  }

  const FLOWER_LANTERN_PALETTES = Object.freeze([
    { petal: '#c43a2e', petalAlt: '#e87049', inner: '#efbd63', core: '#ffe7a4', leaf: '#2c6e60', tassel: '#e7b45a' },
    { petal: '#d95a4a', petalAlt: '#f09a76', inner: '#f2ce79', core: '#fff0c3', leaf: '#317c6b', tassel: '#e9bd70' },
    { petal: '#a8322d', petalAlt: '#cf4a37', inner: '#e3a445', core: '#ffdf96', leaf: '#286558', tassel: '#dfa958' }
  ]);

  // 第三关的一朵莲花灯：花瓣、灯芯、金箍和流苏组成一盏可悬挂的花灯。
  function drawFlowerLantern(ctx, x, y, scale, time, variant, glow) {
    const palette = FLOWER_LANTERN_PALETTES[variant % FLOWER_LANTERN_PALETTES.length];
    const s = clamp(scale, 0.08, 2);
    const phase = variant * 1.7 + x * 0.011;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(Math.sin(time * 1.15 + phase) * 0.055);
    ctx.scale(s, s);

    const intensity = glow === false ? 0.3 : (0.55 + 0.45 * (0.5 + 0.5 * Math.sin(time * 2.15 + phase)));
    const aura = ctx.createRadialGradient(0, 0, 8, 0, 0, 70);
    aura.addColorStop(0, 'rgba(255,230,166,' + (0.34 * intensity).toFixed(3) + ')');
    aura.addColorStop(0.55, 'rgba(240,204,128,' + (0.13 * intensity).toFixed(3) + ')');
    aura.addColorStop(1, 'rgba(240,204,128,0)');
    ctx.fillStyle = aura;
    ctx.beginPath();
    ctx.arc(0, 0, 70, 0, TAU);
    ctx.fill();

    // 背后的两片青叶
    for (const dir of [-1, 1]) {
      ctx.save();
      ctx.rotate(dir * (0.54 + Math.sin(phase) * 0.04));
      ctx.beginPath();
      ctx.moveTo(0, -28);
      ctx.bezierCurveTo(dir * 25, -50, dir * 47, -27, dir * 19, -9);
      ctx.bezierCurveTo(dir * 8, -1, dir * 4, -18, 0, -28);
      ctx.closePath();
      ctx.fillStyle = palette.leaf;
      ctx.fill();
      ctx.strokeStyle = 'rgba(30, 24, 20, 0.62)';
      ctx.lineWidth = 1.4;
      ctx.stroke();
      ctx.restore();
    }

    // 外层花瓣
    for (let i = 0; i < 8; i += 1) {
      const angle = i * TAU / 8 + 0.12;
      ctx.save();
      ctx.rotate(angle);
      ctx.beginPath();
      ctx.moveTo(0, -7);
      ctx.bezierCurveTo(9, -16, 15, -31, 0, -46);
      ctx.bezierCurveTo(-15, -31, -9, -16, 0, -7);
      ctx.closePath();
      ctx.fillStyle = i % 2 === 0 ? palette.petal : palette.petalAlt;
      ctx.fill();
      ctx.strokeStyle = 'rgba(37, 26, 22, 0.66)';
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, -13);
      ctx.quadraticCurveTo(2, -28, 0, -40);
      ctx.strokeStyle = 'rgba(255, 239, 205, 0.34)';
      ctx.lineWidth = 1.1;
      ctx.stroke();
      ctx.restore();
    }

    // 内层金瓣
    for (let i = 0; i < 8; i += 1) {
      const angle = i * TAU / 8 + 0.52;
      ctx.save();
      ctx.rotate(angle);
      ctx.beginPath();
      ctx.moveTo(0, -5);
      ctx.bezierCurveTo(6, -12, 10, -23, 0, -33);
      ctx.bezierCurveTo(-10, -23, -6, -12, 0, -5);
      ctx.closePath();
      ctx.fillStyle = i % 2 === 0 ? palette.inner : palette.core;
      ctx.globalAlpha = 0.9;
      ctx.fill();
      ctx.strokeStyle = 'rgba(95, 48, 25, 0.44)';
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.globalAlpha = 1;
      ctx.restore();
    }

    // 灯芯
    const core = ctx.createRadialGradient(0, -1, 2, 0, 0, 21);
    core.addColorStop(0, '#fff9db');
    core.addColorStop(0.38, palette.core);
    core.addColorStop(1, 'rgba(229, 134, 46, 0.92)');
    ctx.fillStyle = core;
    ctx.beginPath();
    ctx.arc(0, 0, 20, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = 'rgba(77, 38, 22, 0.7)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, 0, 25, 0, TAU);
    ctx.strokeStyle = 'rgba(240, 204, 128, 0.8)';
    ctx.lineWidth = 1.2;
    ctx.stroke();
    // 灯芯上的小印章花
    ctx.fillStyle = 'rgba(164, 46, 38, 0.86)';
    for (let i = 0; i < 5; i += 1) {
      const angle = i * TAU / 5 - Math.PI / 2;
      ctx.beginPath();
      ctx.arc(Math.cos(angle) * 5.5, Math.sin(angle) * 5.5, 2.4, 0, TAU);
      ctx.fill();
    }
    ctx.beginPath();
    ctx.arc(0, 0, 2.2, 0, TAU);
    ctx.fillStyle = '#f0cc80';
    ctx.fill();

    // 上下金箍与提环
    ctx.fillStyle = '#d7a445';
    ctx.strokeStyle = 'rgba(54, 32, 21, 0.72)';
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.moveTo(-18, -47);
    ctx.lineTo(18, -47);
    ctx.lineTo(14, -57);
    ctx.lineTo(-14, -57);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, -66, 8, Math.PI * 0.15, Math.PI * 0.85, true);
    ctx.strokeStyle = '#e7b45a';
    ctx.lineWidth = 2.4;
    ctx.stroke();
    ctx.fillStyle = '#d7a445';
    ctx.fillRect(-15, 38, 30, 6);
    ctx.strokeRect(-15, 38, 30, 6);

    // 流苏
    ctx.strokeStyle = 'rgba(50, 27, 20, 0.7)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(0, 44);
    ctx.lineTo(0, 51);
    ctx.stroke();
    ctx.fillStyle = palette.tassel;
    ctx.beginPath();
    ctx.arc(0, 52, 4.5, 0, TAU);
    ctx.fill();
    for (let i = -2; i <= 2; i += 1) {
      const drift = Math.sin(time * 1.7 + phase + i * 0.7) * (2 + Math.abs(i));
      ctx.beginPath();
      ctx.moveTo(i * 3, 55);
      ctx.quadraticCurveTo(i * 5 + drift, 69, i * 8 + drift, 82);
      ctx.strokeStyle = i % 2 === 0 ? palette.tassel : '#c8402f';
      ctx.lineWidth = i === 0 ? 2.4 : 1.8;
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawPetal(ctx, x, y, size, angle, fill, alpha) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    ctx.globalAlpha = alpha === undefined ? 1 : alpha;
    ctx.beginPath();
    ctx.moveTo(0, -size);
    ctx.bezierCurveTo(size * 0.9, -size * 0.45, size * 0.62, size * 0.56, 0, size * 0.88);
    ctx.bezierCurveTo(-size * 0.77, size * 0.4, -size * 0.8, -size * 0.42, 0, -size);
    ctx.fillStyle = fill || '#e77f74';
    ctx.fill();
    ctx.strokeStyle = hexToRgba('#25221d', 0.32);
    ctx.lineWidth = 0.8;
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, -size * 0.55);
    ctx.quadraticCurveTo(size * 0.1, 0, 0, size * 0.55);
    ctx.strokeStyle = hexToRgba('#fbf2dd', 0.45);
    ctx.stroke();
    ctx.restore();
  }

  function drawMountain(ctx, points, fill, stroke, seed) {
    ctx.beginPath();
    ctx.moveTo(points[0][0], points[0][1]);
    for (let i = 1; i < points.length; i += 1) {
      const prev = points[i - 1];
      const p = points[i];
      if (i < points.length - 1) {
        ctx.quadraticCurveTo(prev[0], prev[1], (prev[0] + p[0]) / 2, (prev[1] + p[1]) / 2);
      } else {
        ctx.lineTo(p[0], p[1]);
      }
    }
    ctx.lineTo(points[points.length - 1][0], H + 100);
    ctx.lineTo(points[0][0], H + 100);
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
    if (stroke) {
      ctx.strokeStyle = stroke;
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }
  }

  function drawWaveLine(ctx, y, amplitude, phase, color, width) {
    ctx.beginPath();
    for (let x = -30; x <= W + 30; x += 18) {
      const yy = y + Math.sin(x * 0.018 + phase) * amplitude + Math.sin(x * 0.045 - phase * 1.5) * amplitude * 0.28;
      if (x === -30) ctx.moveTo(x, yy);
      else ctx.lineTo(x, yy);
    }
    ctx.strokeStyle = color;
    ctx.lineWidth = width || 1.5;
    ctx.stroke();
  }

  function drawLilyPad(ctx, x, y, rx, ry, fill, stroke, seed) {
    wobblyEllipse(ctx, x, y, rx, ry, -0.04, seed, 0.018);
    ctx.fillStyle = fill;
    ctx.fill();
    ctx.strokeStyle = stroke;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + rx * 0.86, y - ry * 0.46);
    ctx.lineTo(x + rx * 0.94, y + ry * 0.28);
    ctx.closePath();
    ctx.fillStyle = 'rgba(244, 230, 198, 0.13)';
    ctx.fill();
    ctx.strokeStyle = hexToRgba('#25221d', 0.22);
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(x - rx * 0.55, y + 2);
    ctx.quadraticCurveTo(x, y - ry * 0.7, x + rx * 0.6, y - ry * 0.18);
    ctx.strokeStyle = hexToRgba(stroke || '#25221d', 0.34);
    ctx.stroke();
    ctx.restore();
  }

  function drawLotus(ctx, x, y, scale, color, stroke, angle) {
    const s = scale || 1;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle || 0);
    ctx.scale(s, s);
    for (let layer = 1; layer >= 0; layer -= 1) {
      for (let i = 0; i < 7; i += 1) {
        const a = (i / 7) * TAU + layer * 0.35 - Math.PI / 2;
        ctx.save();
        ctx.rotate(a);
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.bezierCurveTo(-12 - layer * 5, -17 - layer * 6, -9 - layer * 4, -38 - layer * 8, 0, -48 - layer * 11);
        ctx.bezierCurveTo(10 + layer * 4, -34 - layer * 8, 14 + layer * 6, -17 - layer * 4, 0, 0);
        ctx.fillStyle = layer === 1 ? hexToRgba(color, 0.72) : color;
        ctx.fill();
        ctx.strokeStyle = hexToRgba(stroke || '#25221d', 0.45);
        ctx.lineWidth = 1;
        ctx.stroke();
        ctx.restore();
      }
    }
    ctx.beginPath();
    ctx.arc(0, -4, 8, 0, TAU);
    ctx.fillStyle = '#d9a441';
    ctx.fill();
    ctx.restore();
  }

  function drawFrog(ctx, x, y, scale, angry, time) {
    const s = scale || 1;
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(s, s);
    const breathe = Math.sin((time || 0) * 8) * 1.1;
    ctx.strokeStyle = '#25221d';
    ctx.lineWidth = 1.9;
    ctx.fillStyle = angry ? '#cd6d48' : '#7ba66b';
    // 后腿
    ctx.beginPath();
    ctx.ellipse(-23, 12, 17, 8, 0.55, 0, TAU);
    ctx.ellipse(23, 12, 17, 8, -0.55, 0, TAU);
    ctx.fill();
    ctx.stroke();
    // 身体
    wobblyEllipse(ctx, 0, 0, 30, 22 + breathe, 0, 8, 0.025);
    ctx.fill();
    ctx.stroke();
    // 眼睛
    ctx.fillStyle = '#f4e6c6';
    ctx.beginPath();
    ctx.arc(-13, -22, 10, 0, TAU);
    ctx.arc(13, -22, 10, 0, TAU);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#25221d';
    ctx.beginPath();
    ctx.arc(-13, -22, 3.4, 0, TAU);
    ctx.arc(13, -22, 3.4, 0, TAU);
    ctx.fill();
    // 嘴
    ctx.beginPath();
    ctx.arc(0, 1, 16, 0.15, Math.PI - 0.15);
    ctx.strokeStyle = '#25221d';
    ctx.lineWidth = 2;
    ctx.stroke();
    if (angry) {
      drawSeal(ctx, '勿', 40, -28, 28, '#c8402f', '#fbf2dd', 0.12);
    }
    ctx.restore();
  }

  function drawDragonHead(ctx, x, y, scale, angle, bodyColor, accent) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle || 0);
    ctx.scale(scale || 1, scale || 1);
    ctx.fillStyle = bodyColor || '#c8402f';
    ctx.strokeStyle = '#25221d';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(-20, -10);
    ctx.bezierCurveTo(18, -36, 63, -28, 76, -2);
    ctx.bezierCurveTo(48, 5, 31, 2, 24, 18);
    ctx.bezierCurveTo(4, 39, -21, 23, -20, -10);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // 角
    ctx.beginPath();
    ctx.moveTo(7, -14);
    ctx.quadraticCurveTo(0, -47, 24, -45);
    ctx.quadraticCurveTo(16, -31, 20, -19);
    ctx.moveTo(37, -18);
    ctx.quadraticCurveTo(43, -45, 59, -35);
    ctx.quadraticCurveTo(47, -26, 51, -15);
    ctx.fillStyle = accent || '#d9a441';
    ctx.fill();
    ctx.stroke();
    // 须
    ctx.strokeStyle = accent || '#d9a441';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(71, 3);
    ctx.bezierCurveTo(101, -2, 90, -23, 78, -17);
    ctx.moveTo(75, 7);
    ctx.bezierCurveTo(106, 17, 88, 31, 70, 24);
    ctx.stroke();
    // 眼
    ctx.fillStyle = '#fbf2dd';
    ctx.beginPath();
    ctx.arc(35, -3, 7, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = '#25221d';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.fillStyle = '#25221d';
    ctx.beginPath();
    ctx.arc(37, -3, 2.6, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = hexToRgba('#25221d', 0.4);
    ctx.beginPath();
    ctx.moveTo(-1, 6);
    ctx.quadraticCurveTo(24, 25, 57, 9);
    ctx.stroke();
    ctx.restore();
  }

  function drawFestivalDragonBody(ctx, pts, time) {
    const n = pts.length;
    if (!n) return;
    const center = { x: 500, y: 300 };
    const data = [];
    for (let i = 0; i < n; i += 1) {
      const t = i / Math.max(1, n - 1);
      const width = lerp(23, 2.2, Math.pow(t, 0.84)) + (i === 0 ? 2 : 0);
      const prev = pts[Math.max(0, i - 1)];
      const next = pts[Math.min(n - 1, i + 1)];
      let tx = next.x - prev.x;
      let ty = next.y - prev.y;
      const len = Math.hypot(tx, ty) || 1;
      tx /= len;
      ty /= len;
      let nx = -ty;
      let ny = tx;
      const radialX = pts[i].x - center.x;
      const radialY = pts[i].y - center.y;
      if (nx * radialX + ny * radialY < 0) {
        nx = -nx;
        ny = -ny;
      }
      data.push({ p: pts[i], w: width, t: { x: tx, y: ty }, n: { x: nx, y: ny } });
    }
    const left = data.map((d) => ({ x: d.p.x + d.n.x * d.w, y: d.p.y + d.n.y * d.w }));
    const right = data.map((d) => ({ x: d.p.x - d.n.x * d.w, y: d.p.y - d.n.y * d.w }));
    const trace = () => {
      ctx.beginPath();
      ctx.moveTo(left[0].x, left[0].y);
      for (let i = 1; i < n; i += 1) ctx.lineTo(left[i].x, left[i].y);
      for (let i = n - 1; i >= 0; i -= 1) ctx.lineTo(right[i].x, right[i].y);
      ctx.closePath();
    };
    ctx.save();
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    trace();
    ctx.shadowColor = 'rgba(255, 205, 120, 0.45)';
    ctx.shadowBlur = 20;
    const bodyGradient = ctx.createLinearGradient(pts[0].x, pts[0].y, pts[n - 1].x, pts[n - 1].y);
    bodyGradient.addColorStop(0, '#e07049');
    bodyGradient.addColorStop(0.55, '#cf5038');
    bodyGradient.addColorStop(1, '#922c2c');
    ctx.fillStyle = bodyGradient;
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = 'rgba(28, 17, 14, 0.95)';
    ctx.lineWidth = 3.2;
    ctx.stroke();

    // 金色腹甲：沿着朝内的那一条边描一条暖色亮边。
    ctx.beginPath();
    for (let i = 1; i < n - 1; i += 1) {
      const x = data[i].p.x - data[i].n.x * data[i].w * 0.46;
      const y = data[i].p.y - data[i].n.y * data[i].w * 0.46;
      if (i === 1) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.strokeStyle = 'rgba(240, 204, 128, 0.78)';
    ctx.lineWidth = 3.4;
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255, 242, 208, 0.36)';
    ctx.lineWidth = 1;
    ctx.stroke();

    // 鳞片
    for (let i = 3; i < n - 2; i += 2) {
      const d = data[i];
      const radius = Math.max(4, d.w * 0.58);
      ctx.save();
      ctx.translate(d.p.x, d.p.y);
      ctx.rotate(Math.atan2(d.t.y, d.t.x));
      ctx.beginPath();
      ctx.arc(0, -1, radius, 0.25, Math.PI - 0.25);
      ctx.strokeStyle = 'rgba(255, 240, 204, 0.46)';
      ctx.lineWidth = 1.2;
      ctx.stroke();
      ctx.restore();
    }

    // 背鳍：从靠外的一侧竖起的金白色火焰鳍。
    for (let i = 2; i < n - 3; i += 2) {
      const d = data[i];
      const tip = {
        x: d.p.x + d.n.x * (d.w + 15 + Math.sin(time * 3.2 + i * 0.7) * 3),
        y: d.p.y + d.n.y * (d.w + 15 + Math.sin(time * 3.2 + i * 0.7) * 3)
      };
      ctx.beginPath();
      ctx.moveTo(left[Math.max(0, i - 1)].x, left[Math.max(0, i - 1)].y);
      ctx.quadraticCurveTo(tip.x, tip.y, left[Math.min(n - 1, i + 1)].x, left[Math.min(n - 1, i + 1)].y);
      ctx.quadraticCurveTo(d.p.x + d.n.x * d.w * 0.45, d.p.y + d.n.y * d.w * 0.45,
        left[Math.max(0, i - 1)].x, left[Math.max(0, i - 1)].y);
      ctx.fillStyle = i % 4 === 0 ? '#fff0c9' : '#e8b85c';
      ctx.fill();
      ctx.strokeStyle = 'rgba(31, 18, 14, 0.8)';
      ctx.lineWidth = 1.1;
      ctx.stroke();
    }

    // 四足。以短而有力的爪脚补足“龙”的轮廓。
    for (const legIndex of [4, 10, 15]) {
      const d = data[legIndex];
      if (!d) continue;
      const base = {
        x: d.p.x + d.n.x * d.w * 0.55,
        y: d.p.y + d.n.y * d.w * 0.55
      };
      const bend = {
        x: base.x + d.n.x * 11 + d.t.x * 14,
        y: base.y + d.n.y * 11 + d.t.y * 14
      };
      const foot = {
        x: bend.x + d.n.x * 13 - d.t.x * 3,
        y: bend.y + d.n.y * 13 - d.t.y * 3
      };
      ctx.strokeStyle = '#211512';
      ctx.lineWidth = 8;
      ctx.beginPath();
      ctx.moveTo(base.x, base.y);
      ctx.quadraticCurveTo(bend.x, bend.y, foot.x, foot.y);
      ctx.stroke();
      ctx.strokeStyle = '#c94a36';
      ctx.lineWidth = 5;
      ctx.stroke();
      for (let k = -1; k <= 1; k += 1) {
        ctx.beginPath();
        ctx.moveTo(foot.x, foot.y);
        ctx.lineTo(foot.x + d.n.x * 9 + d.t.x * k * 7, foot.y + d.n.y * 9 + d.t.y * k * 7);
        ctx.strokeStyle = '#fff0cf';
        ctx.lineWidth = 1.8;
        ctx.stroke();
      }
    }

    // 尾巴上的火焰绒
    const tail = data[n - 1];
    for (let k = -1; k <= 1; k += 1) {
      ctx.beginPath();
      ctx.moveTo(tail.p.x, tail.p.y);
      ctx.quadraticCurveTo(
        tail.p.x + tail.t.x * 24 + tail.n.x * k * 18,
        tail.p.y + tail.t.y * 24 + tail.n.y * k * 18,
        tail.p.x + tail.t.x * 42 + tail.n.x * k * 25,
        tail.p.y + tail.t.y * 42 + tail.n.y * k * 25
      );
      ctx.quadraticCurveTo(
        tail.p.x + tail.t.x * 24 + tail.n.x * k * 8,
        tail.p.y + tail.t.y * 24 + tail.n.y * k * 8,
        tail.p.x, tail.p.y
      );
      ctx.fillStyle = k === 0 ? '#fff0ca' : '#e6b153';
      ctx.fill();
      ctx.strokeStyle = 'rgba(31, 18, 14, 0.76)';
      ctx.lineWidth = 1;
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawDragonFromGeneratedArt(ctx, pts, hx, hy, headAngle, time) {
    if (!dragonArtReady || !DRAGON_ART.head || !DRAGON_ART.body || !DRAGON_ART.claw || !DRAGON_ART.tail) {
      return false;
    }
    const n = pts.length;
    if (n < 3) return false;
    const tangents = [];
    const normals = [];
    const center = { x: 500, y: 300 };
    for (let i = 0; i < n; i += 1) {
      const prev = pts[Math.max(0, i - 1)];
      const next = pts[Math.min(n - 1, i + 1)];
      let tx = next.x - prev.x;
      let ty = next.y - prev.y;
      const len = Math.hypot(tx, ty) || 1;
      tx /= len;
      ty /= len;
      let nx = -ty;
      let ny = tx;
      if (nx * (pts[i].x - center.x) + ny * (pts[i].y - center.y) < 0) {
        nx = -nx;
        ny = -ny;
      }
      tangents.push({ x: tx, y: ty });
      normals.push({ x: nx, y: ny });
    }
    const drawPart = (img, x, y, angle, width, flip) => {
      const height = width * (img.naturalHeight / Math.max(1, img.naturalWidth));
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(angle);
      if (flip) ctx.scale(-1, 1);
      ctx.drawImage(img, -width * 0.5, -height * 0.5, width, height);
      ctx.restore();
    };
    // 计算路径长度，用躯干贴图沿曲线做薄片拼装。
    const segLengths = [];
    let totalLength = 0;
    for (let i = 1; i < n; i += 1) {
      const length = Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y);
      segLengths.push(length);
      totalLength += length;
    }
    const samplePath = (t) => {
      let distance = clamp(t, 0, 1) * totalLength;
      for (let i = 0; i < segLengths.length; i += 1) {
        if (distance <= segLengths[i] || i === segLengths.length - 1) {
          const local = segLengths[i] > 0 ? clamp(distance / segLengths[i], 0, 1) : 0;
          const x = lerp(pts[i].x, pts[i + 1].x, local);
          const y = lerp(pts[i].y, pts[i + 1].y, local);
          const tx = (pts[i + 1].x - pts[i].x) / (segLengths[i] || 1);
          const ty = (pts[i + 1].y - pts[i].y) / (segLengths[i] || 1);
          return { x, y, tx, ty };
        }
        distance -= segLengths[i];
      }
      return { x: pts[n - 1].x, y: pts[n - 1].y, tx: 1, ty: 0 };
    };

    // 尾巴先放在路径尽头，之后躯干薄片会覆盖连接处。
    const last = pts[n - 1];
    const lastT = tangents[n - 1];
    drawPart(DRAGON_ART.tail, last.x + lastT.x * 13, last.y + lastT.y * 13,
      Math.atan2(lastT.y, lastT.x) + Math.PI, 166, false);

    // 躯干：把生成的龙身素材切成竖直薄片，沿曲线排布并用少量重叠消除缝。
    const slices = 64;
    const body = DRAGON_ART.body;
    const sourceSlice = body.naturalWidth / slices * 1.12;
    const targetSlice = (totalLength / slices) * 1.55;
    for (let i = slices - 1; i >= 0; i -= 1) {
      const t = (i + 0.5) / slices;
      const path = samplePath(t);
      const sx = clamp(t * body.naturalWidth - sourceSlice * 0.5, 0, body.naturalWidth - sourceSlice);
      const w = targetSlice;
      const h = lerp(142, 82, t);
      ctx.save();
      ctx.translate(path.x, path.y);
      ctx.rotate(Math.atan2(path.ty, path.tx));
      // 让金色背鳍朝外、米白腹甲朝内。
      ctx.scale(1, -1);
      ctx.drawImage(body, sx, 0, sourceSlice, body.naturalHeight, -w * 0.5, -h * 0.5, w, h);
      ctx.restore();
    }

    // 两只脚爪：从躯干外侧探出。
    for (const index of [6, 13, 18]) {
      const p = pts[index];
      if (!p) continue;
      const nx = normals[index].x;
      const ny = normals[index].y;
      drawPart(DRAGON_ART.claw, p.x + nx * 15, p.y + ny * 15,
        Math.atan2(nx, -ny) + 0.1, 74, index === 13);
    }

    // 龙首。
    drawPart(DRAGON_ART.head, hx, hy, headAngle + 0.02, 176, false);
    return true;
  }

  function drawFestivalDragonHead(ctx, x, y, scale, angle, time) {
    const ink = '#1f1411';
    const red = '#dc6846';
    const redDark = '#a8352c';
    const gold = '#f0cc80';
    const cream = '#fff1d0';
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle || 0);
    ctx.scale(scale || 1, scale || 1);

    const aura = ctx.createRadialGradient(8, 0, 3, 8, 0, 112);
    aura.addColorStop(0, 'rgba(255, 227, 160, 0.25)');
    aura.addColorStop(0.55, 'rgba(255, 203, 122, 0.08)');
    aura.addColorStop(1, 'rgba(255, 203, 122, 0)');
    ctx.fillStyle = aura;
    ctx.beginPath();
    ctx.arc(8, 0, 112, 0, TAU);
    ctx.fill();

    // 鬃毛：在头后方散开的金色焰片。
    ctx.fillStyle = gold;
    ctx.strokeStyle = ink;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-22, -34);
    ctx.bezierCurveTo(-59, -62, -82, -38, -57, -18);
    ctx.bezierCurveTo(-92, -13, -82, 24, -48, 20);
    ctx.bezierCurveTo(-69, 52, -30, 56, -5, 34);
    ctx.bezierCurveTo(2, 50, 26, 47, 29, 28);
    ctx.bezierCurveTo(31, 12, 8, 5, -13, 8);
    ctx.bezierCurveTo(-34, 18, -41, -12, -22, -34);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = 'rgba(168, 53, 44, 0.8)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 3; i += 1) {
      ctx.beginPath();
      ctx.moveTo(-25, -22 + i * 20);
      ctx.quadraticCurveTo(-48, -26 + i * 22, -53 + i * 3, 4 + i * 13);
      ctx.stroke();
    }

    // 头部主体
    const headGradient = ctx.createLinearGradient(-30, -40, 70, 35);
    headGradient.addColorStop(0, '#e9794d');
    headGradient.addColorStop(0.6, red);
    headGradient.addColorStop(1, '#bb3a2f');
    ctx.fillStyle = headGradient;
    ctx.beginPath();
    ctx.moveTo(-30, -25);
    ctx.bezierCurveTo(-17, -45, 15, -47, 32, -31);
    ctx.bezierCurveTo(53, -28, 71, -20, 84, -7);
    ctx.bezierCurveTo(88, -2, 85, 7, 75, 9);
    ctx.bezierCurveTo(65, 12, 60, 9, 53, 8);
    ctx.lineTo(49, 17);
    ctx.bezierCurveTo(34, 28, 9, 33, -14, 25);
    ctx.bezierCurveTo(-38, 15, -45, -7, -30, -25);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = ink;
    ctx.lineWidth = 2.7;
    ctx.stroke();

    // 口腔
    ctx.fillStyle = '#431c18';
    ctx.beginPath();
    ctx.moveTo(49, 7);
    ctx.bezierCurveTo(59, 1, 75, 4, 80, 8);
    ctx.bezierCurveTo(72, 17, 60, 19, 50, 17);
    ctx.closePath();
    ctx.fill();
    // 牙与舌
    ctx.fillStyle = cream;
    for (let i = 0; i < 3; i += 1) {
      const tx = 57 + i * 7;
      ctx.beginPath();
      ctx.moveTo(tx, 9);
      ctx.lineTo(tx + 4, 9);
      ctx.lineTo(tx + 2, 15);
      ctx.closePath();
      ctx.fill();
    }
    ctx.strokeStyle = '#ef8b66';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(57, 16);
    ctx.quadraticCurveTo(64, 12, 73, 12);
    ctx.stroke();

    // 金色额头纹
    ctx.strokeStyle = gold;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(1, -34);
    ctx.bezierCurveTo(24, -35, 45, -24, 63, -13);
    ctx.moveTo(9, -24);
    ctx.quadraticCurveTo(28, -19, 45, -7);
    ctx.stroke();

    // 眼睛
    ctx.fillStyle = cream;
    ctx.beginPath();
    ctx.ellipse(27, -13, 10, 6.5, -0.1, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = ink;
    ctx.lineWidth = 1.4;
    ctx.stroke();
    ctx.fillStyle = '#171b17';
    ctx.beginPath();
    ctx.arc(30, -13, 3, 0, TAU);
    ctx.fill();
    ctx.fillStyle = 'rgba(255, 246, 218, 0.9)';
    ctx.beginPath();
    ctx.arc(31, -14, 1, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = gold;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(14, -22);
    ctx.quadraticCurveTo(25, -30, 39, -22);
    ctx.stroke();

    // 鼻孔与吻部纹
    ctx.strokeStyle = ink;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(68, -2, 4, 0.2, 4.9);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255, 241, 208, 0.65)';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(44, 1);
    ctx.quadraticCurveTo(56, 4, 65, 1);
    ctx.stroke();

    // 鹿角
    const antler = (baseX, baseY, flip) => {
      ctx.strokeStyle = ink;
      ctx.lineWidth = 8;
      ctx.beginPath();
      ctx.moveTo(baseX, baseY);
      ctx.bezierCurveTo(baseX - 10 * flip, baseY - 26, baseX + 4 * flip, baseY - 44, baseX + 18 * flip, baseY - 50);
      ctx.moveTo(baseX + 1 * flip, baseY - 27);
      ctx.lineTo(baseX - 12 * flip, baseY - 39);
      ctx.stroke();
      ctx.strokeStyle = gold;
      ctx.lineWidth = 4.2;
      ctx.stroke();
    };
    antler(4, -28, 1);
    antler(28, -31, 1.25);

    // 耳朵 / 鳍
    ctx.fillStyle = gold;
    ctx.beginPath();
    ctx.moveTo(-5, -27);
    ctx.quadraticCurveTo(-24, -44, -35, -22);
    ctx.quadraticCurveTo(-19, -22, -11, -14);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = ink;
    ctx.lineWidth = 1.4;
    ctx.stroke();

    // 长须
    const whiskerWave = Math.sin(time * 1.8) * 4;
    ctx.strokeStyle = cream;
    ctx.lineWidth = 2.2;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(77, 0);
    ctx.bezierCurveTo(103, -17 + whiskerWave, 121, -11, 113, 6 + whiskerWave);
    ctx.moveTo(74, 10);
    ctx.bezierCurveTo(102, 20 - whiskerWave, 117, 33, 98, 39 - whiskerWave);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(31, 20, 17, 0.5)';
    ctx.lineWidth = 0.8;
    ctx.stroke();

    // 下巴上的白须
    ctx.fillStyle = cream;
    ctx.beginPath();
    ctx.moveTo(23, 28);
    ctx.quadraticCurveTo(15, 51, -4, 48);
    ctx.quadraticCurveTo(7, 40, 5, 31);
    ctx.quadraticCurveTo(13, 36, 23, 28);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(31, 20, 17, 0.75)';
    ctx.lineWidth = 1;
    ctx.stroke();

    // 面颊金鳞
    ctx.strokeStyle = 'rgba(255, 241, 208, 0.62)';
    ctx.lineWidth = 1.2;
    for (let i = 0; i < 3; i += 1) {
      ctx.beginPath();
      ctx.arc(5 + i * 8, 5 + i * 4, 7 - i, 0.2, Math.PI - 0.4);
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawPaperCutMedallion(ctx, x, y, radius, fill, cutColor, seed) {
    ctx.save();
    ctx.translate(x, y);
    // 外圈剪纸花瓣
    for (let i = 0; i < 12; i += 1) {
      ctx.save();
      ctx.rotate((i / 12) * TAU);
      ctx.beginPath();
      ctx.ellipse(0, -radius * 0.78, radius * 0.2, radius * 0.38, 0, 0, TAU);
      ctx.fillStyle = fill;
      ctx.fill();
      ctx.strokeStyle = 'rgba(37,34,29,0.35)';
      ctx.lineWidth = 0.8;
      ctx.stroke();
      ctx.restore();
    }
    ctx.beginPath();
    ctx.arc(0, 0, radius * 0.62, 0, TAU);
    ctx.fillStyle = fill;
    ctx.fill();
    ctx.strokeStyle = 'rgba(37,34,29,0.35)';
    ctx.lineWidth = 0.9;
    ctx.stroke();
    // 纸张透出的镂空纹样
    ctx.fillStyle = cutColor;
    for (let i = 0; i < 8; i += 1) {
      ctx.save();
      ctx.rotate((i / 8) * TAU + 0.12);
      ctx.beginPath();
      ctx.ellipse(0, -radius * 0.4, radius * 0.04, radius * 0.13, 0, 0, TAU);
      ctx.fill();
      ctx.restore();
    }
    ctx.beginPath();
    ctx.arc(0, 0, radius * 0.17, 0, TAU);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(0, 0, radius * 0.075, 0, TAU);
    ctx.fillStyle = fill;
    ctx.fill();
    ctx.restore();
  }

  function drawArrowGlyph(ctx, direction, x, y, size, color) {
    ctx.save();
    ctx.translate(x, y);
    ctx.strokeStyle = color;
    ctx.fillStyle = color;
    ctx.lineWidth = Math.max(2, size * 0.09);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    const angles = { up: -Math.PI / 2, down: Math.PI / 2, left: Math.PI, right: 0 };
    ctx.rotate(angles[direction] || 0);
    ctx.beginPath();
    ctx.moveTo(-size * 0.46, 0);
    ctx.lineTo(size * 0.42, 0);
    ctx.moveTo(size * 0.08, -size * 0.32);
    ctx.lineTo(size * 0.44, 0);
    ctx.lineTo(size * 0.08, size * 0.32);
    ctx.stroke();
    ctx.restore();
  }

  function drawSpringDrum(ctx, cx, cy, pulse) {
    // 架
    ctx.strokeStyle = '#4b3527';
    ctx.lineWidth = 13;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(cx - 120, cy + 215);
    ctx.lineTo(cx - 54, cy + 104);
    ctx.moveTo(cx + 120, cy + 215);
    ctx.lineTo(cx + 54, cy + 104);
    ctx.moveTo(cx - 92, cy + 213);
    ctx.lineTo(cx + 16, cy + 213);
    ctx.moveTo(cx + 88, cy + 213);
    ctx.lineTo(cx - 20, cy + 213);
    ctx.stroke();
    // 鼓身
    ctx.fillStyle = '#c8402f';
    ctx.strokeStyle = '#25221d';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(cx - 196, cy + 3);
    ctx.bezierCurveTo(cx - 185, cy + 122, cx - 154, cy + 192, cx - 74, cy + 207);
    ctx.quadraticCurveTo(cx, cy + 224, cx + 74, cy + 207);
    ctx.bezierCurveTo(cx + 154, cy + 192, cx + 185, cy + 122, cx + 196, cy + 3);
    ctx.quadraticCurveTo(cx, cy + 66, cx - 196, cy + 3);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // 鼓身金纹
    ctx.strokeStyle = 'rgba(240, 204, 128, 0.9)';
    ctx.lineWidth = 2;
    for (let side = -1; side <= 1; side += 2) {
      ctx.beginPath();
      ctx.arc(cx + side * 112, cy + 98, 38, 0.4, 4.1);
      ctx.arc(cx + side * 120, cy + 150, 23, 2.7, 5.9);
      ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(37, 34, 29, 0.3)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(cx - 192, cy + 64);
    ctx.quadraticCurveTo(cx, cy + 124, cx + 192, cy + 64);
    ctx.stroke();
    // 鼓皮
    const scaleY = 1 - pulse * 0.012;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(1, scaleY);
    ctx.fillStyle = '#fbf2dd';
    ctx.strokeStyle = '#25221d';
    ctx.lineWidth = 3;
    wobblyEllipse(ctx, 0, 0, 207, 98, 0, 4, 0.006);
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = 'rgba(37, 34, 29, 0.24)';
    ctx.lineWidth = 1.4;
    wobblyEllipse(ctx, 0, 0, 173, 77, 0, 9, 0.008);
    ctx.stroke();
    // 鼓钉
    for (let i = 0; i < 18; i += 1) {
      const a = (i / 18) * TAU;
      const px = Math.cos(a) * 188;
      const py = Math.sin(a) * 85;
      ctx.beginPath();
      ctx.arc(px, py, 4.3, 0, TAU);
      ctx.fillStyle = '#d9a441';
      ctx.fill();
      ctx.strokeStyle = '#40372b';
      ctx.lineWidth = 1.1;
      ctx.stroke();
    }
    ctx.globalAlpha = 0.28;
    drawSeal(ctx, '春', 0, -2, 58, '#c8402f', '#fbf2dd', -0.08);
    ctx.globalAlpha = 1;
    ctx.restore();
    // 槌
    const strike = pulse * 30;
    drawMallet(ctx, cx - 280, cy - 150, cx - 96 + strike, cy - 48 + strike * 0.25, -0.42);
    drawMallet(ctx, cx + 280, cy - 150, cx + 96 - strike, cy - 48 + strike * 0.25, 0.42, true);
  }

  function drawMallet(ctx, x1, y1, x2, y2, angle, mirror) {
    ctx.save();
    ctx.strokeStyle = '#25221d';
    ctx.lineWidth = 18;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.quadraticCurveTo((x1 + x2) / 2, y1 + 38, x2, y2);
    ctx.stroke();
    ctx.strokeStyle = '#b9804c';
    ctx.lineWidth = 12;
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(x2, y2);
    ctx.arc(x2, y2, 20, 0, TAU);
    ctx.fillStyle = '#d9513f';
    ctx.fill();
    ctx.strokeStyle = '#25221d';
    ctx.lineWidth = 2.5;
    ctx.stroke();
    ctx.strokeStyle = '#d9a441';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(x2 - (mirror ? -17 : 17), y2 + 8);
    ctx.lineTo(x2 + (mirror ? -24 : 24), y2 + 20);
    ctx.stroke();
    ctx.restore();
  }

  class StageRenderer {
    constructor(canvas, chart) {
      this.canvas = canvas;
      this.ctx = canvas.getContext('2d');
      this.chart = chart;
      this.level = chart;
      this.p = chart.palette;
      this.dpr = 1;
      this.w = 1;
      this.h = 1;
      this.scale = 1;
      this.ox = 0;
      this.oy = 0;
      this.time = 0;
      this.shake = 0;
      this.hitPulse = 0;
      this.lastHitAt = -9;
      this.lastGrade = '';
      this.lastDir = null;
      this.lastSide = null;
      this.paddlePulse = { L: 0, R: 0 };
      this.holdFx = 0;
      this.breakAt = -9;
      this.completeAt = -9;
      this.finalAt = -9;
      this.ambientAcc = 0;
      this.fx = [];
      this.birdAt = -9;
      this.dragonflyAt = -9;
      this.curtainAt = -9;
      this.eventAt = {};
      this.resize();
    }

    resize() {
      const rect = this.canvas.getBoundingClientRect();
      const width = Math.max(1, rect.width || this.canvas.clientWidth || 1);
      const height = Math.max(1, rect.height || this.canvas.clientHeight || 1);
      this.dpr = Math.min(window.devicePixelRatio || 1, 2);
      this.canvas.width = Math.round(width * this.dpr);
      this.canvas.height = Math.round(height * this.dpr);
      this.w = width;
      this.h = height;
      this.scale = Math.min(width / W, height / H);
      this.ox = (width - W * this.scale) / 2;
      this.oy = (height - H * this.scale) / 2;
      this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    }

    targetFor(note) {
      const levelId = this.level.id;
      if (!note) {
        if (levelId === 5) return { x: 500, y: 285 };
        return { x: 500, y: 305 };
      }
      if (levelId === 2) return { x: note.lane === 'L' ? 318 : 682, y: 418 };
      if (levelId === 4) return { x: note.lane === 'L' ? 352 : 648, y: 426 };
      if (levelId === 5) {
        return note.lane === 'L' ? { x: 228, y: 300 } : { x: 772, y: 300 };
      }
      return { x: 500, y: 305 };
    }

    renderPreview(time) {
      this.time = time === undefined ? 1.1 : time;
      this.render(this.time, null);
    }

    render(time, session) {
      const ctx = this.ctx;
      const p = this.p;
      ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
      ctx.fillStyle = p.sky;
      ctx.fillRect(0, 0, this.w, this.h);
      // 在横宽比之外补一层纸色，避免移动端留白突兀
      const grad = ctx.createLinearGradient(0, 0, 0, this.h);
      grad.addColorStop(0, p.sky);
      grad.addColorStop(1, p.sky2 || p.sky);
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, this.w, this.h);
      ctx.save();
      ctx.translate(this.ox, this.oy);
      ctx.scale(this.scale, this.scale);
      if (this.shake > 0.1) {
        ctx.translate(rand(-this.shake, this.shake), rand(-this.shake, this.shake));
      }
      const levelId = this.level.id;
      if (levelId === 1) this.drawSpring(time, session);
      else if (levelId === 2) this.drawPond(time, session);
      else if (levelId === 3) this.drawFlowerLanterns(time, session);
      else if (levelId === 4) this.drawBoatRace(time, session);
      else if (levelId === 5) this.drawShadowBells(time, session);
      this.drawFx(time);
      this.drawLevelMark(time);
      ctx.restore();
      if (this.shake > 0.1) {
        ctx.globalAlpha = 0.06;
        ctx.fillStyle = p.ink;
        ctx.fillRect(0, 0, this.w, this.h);
        ctx.globalAlpha = 1;
      }
    }

    update(dt, time, session) {
      const step = clamp(dt, 0, 0.06);
      this.time = time;
      this.hitPulse = Math.max(0, this.hitPulse - step * 4.2);
      this.shake = Math.max(0, this.shake - step * 28);
      this.holdFx = Math.max(0, this.holdFx - step * 1.8);
      this.paddlePulse.L = Math.max(0, this.paddlePulse.L - step * 5);
      this.paddlePulse.R = Math.max(0, this.paddlePulse.R - step * 5);
      if (session) {
        this.ambientAcc += step;
        if (this.ambientAcc > (this.level.id === 3 ? 0.18 : 0.34)) {
          this.ambientAcc = 0;
          this.spawnAmbient(time);
        }
      }
      for (const particle of this.fx) {
        particle.age += step;
        particle.x += particle.vx * step;
        particle.y += particle.vy * step;
        if (particle.gravity) particle.vy += particle.gravity * step;
        if (particle.drag) {
          particle.vx *= Math.pow(particle.drag, step * 60);
          particle.vy *= Math.pow(particle.drag, step * 60);
        }
        particle.rot += particle.vr * step;
      }
      this.fx = this.fx.filter((particle) => particle.age < particle.life);
      if (this.fx.length > 260) this.fx.splice(0, this.fx.length - 260);
    }

    spawnAmbient(time) {
      const levelId = this.level.id;
      if (levelId === 1) {
        this.addParticle(rand(80, 950), rand(420, 590), {
          shape: 'petal', vx: rand(-18, 18), vy: rand(-10, 16), life: rand(3.2, 5.2),
          size: rand(3.2, 6.5), color: pick(['#e78f83', '#f2b0a1', '#d95443']), rot: rand(0, TAU), vr: rand(-2, 2), gravity: 3
        });
      } else if (levelId === 2) {
        this.addParticle(rand(100, 900), rand(440, 570), {
          shape: 'ring', vx: 0, vy: 0, life: rand(1.2, 2), size: rand(6, 18), grow: rand(14, 30),
          color: 'rgba(244,230,198,0.44)', lineWidth: 1.2
        });
      } else if (levelId === 3) {
        this.addParticle(rand(150, 850), rand(130, 520), {
          shape: 'spark', vx: rand(-5, 5), vy: rand(-16, -5), life: rand(1.8, 3.4),
          size: rand(1.2, 2.6), color: pick(['#f0cc80', '#f08b50']), glow: true
        });
      } else if (levelId === 4) {
        this.addParticle(rand(390, 630), rand(450, 535), {
          shape: 'droplet', vx: rand(-36, 36), vy: rand(-72, -24), life: rand(0.45, 0.9),
          size: rand(1.5, 3.4), color: 'rgba(244,230,198,0.72)', gravity: 140
        });
      } else {
        this.addParticle(rand(240, 760), rand(110, 520), {
          shape: 'spark', vx: rand(-4, 4), vy: rand(-12, -2), life: rand(2.4, 4.2),
          size: rand(0.9, 2.1), color: pick(['#f0cc80', '#f5e8cb', '#d7b461']), glow: true
        });
      }
    }

    addParticle(x, y, options) {
      const o = options || {};
      this.fx.push({
        x: x, y: y,
        vx: o.vx || 0, vy: o.vy || 0,
        gravity: o.gravity || 0, drag: o.drag || 1,
        size: o.size || 3, grow: o.grow || 0,
        life: o.life || 1, age: 0,
        shape: o.shape || 'dot',
        color: o.color || '#f0cc80',
        rot: o.rot || 0, vr: o.vr || 0,
        alpha: o.alpha === undefined ? 1 : o.alpha,
        lineWidth: o.lineWidth || 2,
        glow: !!o.glow,
        text: o.text || '',
        dir: o.dir || null
      });
    }

    addRing(x, y, color, start, end, life, lineWidth) {
      this.addParticle(x, y, {
        shape: 'ring', color: color, size: start, grow: end - start,
        life: life || 0.5, lineWidth: lineWidth || 3
      });
    }

    burstPetals(x, y, count, color) {
      const palette = color ? [color] : ['#ed9a8d', '#d95a48', '#f3d796', '#f6e7c9'];
      for (let i = 0; i < count; i += 1) {
        const angle = rand(0, TAU);
        const speed = rand(45, 190);
        this.addParticle(x + rand(-15, 15), y + rand(-12, 12), {
          shape: 'petal', vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed - 30,
          gravity: 70, drag: 0.985, life: rand(0.9, 2.1), size: rand(3, 7),
          color: pick(palette), rot: rand(0, TAU), vr: rand(-7, 7), alpha: 0.95
        });
      }
    }

    burstWater(x, y, count, direction) {
      for (let i = 0; i < count; i += 1) {
        const angle = direction === 'up' ? rand(-2.4, -0.7) : rand(-2.9, -0.2);
        const speed = rand(50, 185);
        this.addParticle(x + rand(-8, 8), y + rand(-4, 8), {
          shape: 'droplet', vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed,
          gravity: 250, life: rand(0.5, 1.1), size: rand(1.6, 4.5),
          color: pick(['#f4e6c6', '#8cc3b1', '#d5eee0']), alpha: 0.9
        });
      }
    }

    burstSparks(x, y, count, color) {
      for (let i = 0; i < count; i += 1) {
        const angle = rand(0, TAU);
        const speed = rand(30, 150);
        this.addParticle(x, y, {
          shape: Math.random() > 0.55 ? 'spark' : 'dot',
          vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed - 10,
          gravity: 26, drag: 0.975, life: rand(0.7, 1.75), size: rand(1.2, 3.3),
          color: color || pick(['#f0cc80', '#f6e8c8', '#d9a441']), rot: angle, vr: rand(-3, 3), glow: true
        });
      }
    }

    burstInk(x, y, count) {
      for (let i = 0; i < count; i += 1) {
        const angle = rand(0, TAU);
        const speed = rand(25, 100);
        this.addParticle(x, y, {
          shape: 'ink', vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed,
          gravity: 95, drag: 0.96, life: rand(0.45, 1.1), size: rand(2.5, 7),
          color: 'rgba(37,34,29,0.72)', rot: angle, vr: rand(-5, 5), alpha: 0.8
        });
      }
    }

    onHit(note, grade, time) {
      this.time = time === undefined ? this.time : time;
      this.lastHitAt = this.time;
      this.lastGrade = grade;
      this.hitPulse = 1;
      this.shake = grade === 'perfect' ? 4.5 : 3;
      const target = this.targetFor(note);
      const levelId = this.level.id;
      if (levelId === 1) {
        this.addRing(target.x, target.y, 'rgba(240,204,128,0.9)', 40, 160, 0.55, 4);
        this.burstPetals(target.x, target.y, grade === 'perfect' ? 18 : 10);
      } else if (levelId === 2) {
        this.lastSide = note.lane;
        this.addRing(target.x, target.y, 'rgba(244,230,198,0.9)', 24, 120, 0.65, 3);
        this.burstWater(target.x, target.y, grade === 'perfect' ? 16 : 9, 'up');
        this.burstPetals(target.x, target.y - 20, grade === 'perfect' ? 7 : 3, '#f0b6aa');
      } else if (levelId === 3) {
        this.addRing(target.x, target.y, 'rgba(240,204,128,0.95)', 70, 200, 0.8, 5);
        this.burstSparks(target.x, target.y, grade === 'perfect' ? 16 : 9);
      } else if (levelId === 4) {
        this.lastSide = note.lane;
        this.paddlePulse[note.lane] = 1;
        this.addRing(target.x, target.y, 'rgba(244,230,198,0.92)', 20, 110, 0.5, 3);
        this.burstWater(target.x, target.y, grade === 'perfect' ? 18 : 10, 'up');
        this.shake = grade === 'perfect' ? 6 : 4;
      } else if (levelId === 5) {
        this.lastSide = note.lane;
        this.lastDir = note.lane === 'L' ? 'left' : 'right';
        this.addRing(target.x, target.y, 'rgba(240,204,128,0.95)', 26, 120, 0.7, 3);
        this.burstSparks(target.x, target.y, grade === 'perfect' ? 18 : 10, '#f0cc80');
      }
    }

    onMiss(note) {
      const target = this.targetFor(note);
      this.shake = 5;
      this.burstInk(target.x, target.y, 8);
      this.addParticle(target.x, target.y, {
        shape: 'ring', color: 'rgba(200,64,47,0.7)', size: 28, grow: 75,
        life: 0.45, lineWidth: 2
      });
    }

    onHoldStart(note, grade) {
      this.holdFx = 1;
      const target = this.targetFor(note);
      this.addRing(target.x, target.y, 'rgba(240,204,128,0.95)', 56, 200, 0.7, 4);
      this.burstSparks(target.x, target.y, 12);
      this.lastGrade = grade;
      this.lastHitAt = this.time;
    }

    onHoldComplete(note) {
      this.completeAt = this.time;
      this.holdFx = 1.4;
      const target = this.targetFor(note);
      this.burstSparks(target.x, target.y, 30, '#f0cc80');
      this.addRing(target.x, target.y, 'rgba(244,230,198,0.95)', 50, 250, 1.1, 5);
      this.shake = 4;
    }

    onHoldBreak(note) {
      this.breakAt = this.time;
      const target = this.targetFor(note);
      this.burstInk(target.x, target.y, 14);
      this.shake = 8;
    }

    onFrogPenalty(frog) {
      const target = this.targetFor({ lane: frog.lane });
      this.burstWater(target.x, target.y, 14, 'up');
      this.burstInk(target.x, target.y - 10, 7);
      this.addRing(target.x, target.y - 20, 'rgba(200,64,47,0.75)', 18, 110, 0.55, 3);
      this.shake = 6;
    }

    onVisualEvent(type, time) {
      this.eventAt[type] = time === undefined ? this.time : time;
      if (type === 'petalBurst') {
        this.burstPetals(500, 305, 24);
      } else if (type === 'petalRain') {
        for (let i = 0; i < 22; i += 1) {
          this.addParticle(rand(80, 940), rand(-30, 80), {
            shape: 'petal', vx: rand(-16, 16), vy: rand(15, 40), life: rand(4, 7),
            size: rand(3, 7), color: pick(['#ed9a8d', '#d95a48', '#f3d796']),
            rot: rand(0, TAU), vr: rand(-2.4, 2.4), gravity: 4
          });
        }
      } else if (type === 'bird') {
        this.birdAt = this.time;
      } else if (type === 'gong' || type === 'bell') {
        this.burstSparks(500, 300, 18);
        this.shake = 3;
      } else if (type === 'ripple') {
        for (let i = 0; i < 5; i += 1) {
          this.addRing(320 + rand(-40, 40), 450 + rand(-20, 30), 'rgba(244,230,198,0.55)',
            8 + i * 18, 64 + i * 24, 1.4 + i * 0.2, 1.4);
        }
      } else if (type === 'dragonfly') {
        this.dragonflyAt = this.time;
      } else if (type === 'frog') {
        this.burstWater(rand(260, 740), 450, 8, 'up');
      } else if (type === 'lotusBloom') {
        this.burstPetals(320, 414, 10, '#f0b6aa');
        this.burstPetals(680, 414, 10, '#f0b6aa');
      } else if (type === 'lanternLight') {
        this.burstSparks(500, 295, 22, '#f0cc80');
      } else if (type === 'lanternParade') {
        this.burstSparks(500, 260, 18, '#f08b50');
        this.burstPetals(500, 270, 12, '#e87049');
      } else if (type === 'cloud') {
        this.burstSparks(500, 280, 10);
      } else if (type === 'waves' || type === 'waveCrest') {
        this.burstWater(rand(200, 800), 490, 22, 'up');
      } else if (type === 'splash') {
        this.burstWater(rand(300, 700), 480, 16, 'up');
      } else if (type === 'curtain') {
        this.curtainAt = this.time;
        this.burstSparks(500, 280, 12);
      } else if (type === 'puppet') {
        this.burstSparks(500, 285, 12);
      } else if (type === 'finale') {
        this.finalAt = this.time;
        this.shake = 5;
        this.burstPetals(500, 300, 36);
        this.burstSparks(500, 300, 24);
      }
    }

    drawFx() {
      const ctx = this.ctx;
      for (const f of this.fx) {
        const t = f.age / f.life;
        const alpha = f.alpha * (t < 0.12 ? t / 0.12 : 1) * (1 - Math.pow(t, 1.9));
        if (alpha <= 0) continue;
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.translate(f.x, f.y);
        if (f.shape === 'petal') {
          ctx.rotate(f.rot);
          drawPetal(ctx, 0, 0, f.size, 0, f.color, 1);
        } else if (f.shape === 'droplet') {
          ctx.fillStyle = f.color;
          ctx.beginPath();
          ctx.ellipse(0, 0, f.size * 0.72, f.size * 1.5, f.rot, 0, TAU);
          ctx.fill();
        } else if (f.shape === 'ring') {
          const radius = f.size + f.grow * easeOut(t);
          ctx.strokeStyle = f.color;
          ctx.lineWidth = f.lineWidth;
          ctx.beginPath();
          ctx.ellipse(0, 0, radius, radius * 0.58, 0, 0, TAU);
          ctx.stroke();
        } else if (f.shape === 'spark') {
          ctx.rotate(f.rot);
          ctx.fillStyle = f.color;
          if (f.glow) {
            ctx.globalAlpha = alpha * 0.27;
            ctx.beginPath();
            ctx.arc(0, 0, f.size * 4, 0, TAU);
            ctx.fill();
            ctx.globalAlpha = alpha;
          }
          ctx.beginPath();
          ctx.arc(0, 0, f.size, 0, TAU);
          ctx.fill();
        } else if (f.shape === 'ink') {
          ctx.rotate(f.rot);
          ctx.fillStyle = f.color;
          wobblyEllipse(ctx, 0, 0, f.size * 1.6, f.size, 0, f.rot * 3, 0.18);
          ctx.fill();
        } else if (f.shape === 'beam') {
          ctx.strokeStyle = f.color;
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.lineTo(0, 0);
          ctx.stroke();
        } else {
          ctx.fillStyle = f.color;
          ctx.beginPath();
          ctx.arc(0, 0, f.size, 0, TAU);
          ctx.fill();
        }
        ctx.restore();
      }
    }

    drawLevelMark(time) {
      const p = this.p;
      const dark = this.level.id === 5;
      const color = dark ? '#f3e7cb' : '#25221d';
      ctxSaveAlpha(this.ctx, 0.5, () => {
        this.ctx.strokeStyle = color;
        this.ctx.lineWidth = 1;
        this.ctx.beginPath();
        this.ctx.moveTo(42, 548);
        this.ctx.lineTo(42, 566);
        this.ctx.stroke();
        drawText(this.ctx, this.level.chapter + ' · ' + this.level.title, 52, 558, 12, color, {
          align: 'left', font: SERIF, weight: 700
        });
      });
      drawSeal(
        this.ctx, this.level.seal, 68, 505, 34,
        dark ? 'rgba(200,64,47,0.9)' : 'rgba(200,64,47,0.82)',
        '#fbf2dd', -0.04
      );
    }

    /* 以下场景绘制方法在文件下部扩展 */
  }

  function ctxSaveAlpha(ctx, alpha, drawFn) {
    ctx.save();
    ctx.globalAlpha = alpha;
    drawFn();
    ctx.restore();
  }

  /* =========================================================
   * 第一关 · 击鼓迎春
   * ========================================================= */
  StageRenderer.prototype.drawSpring = function (time, session) {
    const ctx = this.ctx;
    const p = this.p;
    const sky = ctx.createLinearGradient(0, -80, 0, H);
    sky.addColorStop(0, '#f8efd9');
    sky.addColorStop(0.56, p.sky);
    sky.addColorStop(1, '#e8cfa3');
    ctx.fillStyle = sky;
    ctx.fillRect(-100, -100, W + 200, H + 200);

    drawSun(ctx, 812, 143, 76, 'rgba(200,64,47,0.82)', 'rgba(37,34,29,0.42)');
    drawCloud(ctx, 198, 122, 0.78, '#f9f0dc', 'rgba(37,34,29,0.62)', 2);
    drawCloud(ctx, 684, 198, 0.58, 'rgba(249,240,220,0.85)', 'rgba(37,34,29,0.3)', 4);

    drawMountain(ctx, [[-50, 350], [110, 184], [232, 322], [352, 210], [442, 342], [-50, 440]],
      'rgba(36,118,107,0.35)', 'rgba(37,34,29,0.28)', 3);
    drawMountain(ctx, [[512, 362], [640, 232], [736, 325], [850, 206], [1040, 354], [1040, 480], [490, 480]],
      'rgba(36,118,107,0.25)', 'rgba(37,34,29,0.25)', 6);
    drawMountain(ctx, [[-30, 420], [135, 326], [252, 420], [386, 342], [520, 420], [690, 322], [838, 416], [1030, 350], [1030, 600], [-30, 600]],
      'rgba(36,118,107,0.15)', null, 1);

    // 春风与花枝
    ctx.save();
    ctx.strokeStyle = 'rgba(68,50,35,0.72)';
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-10, 422);
    ctx.bezierCurveTo(74, 344, 132, 366, 222, 296);
    ctx.moveTo(62, 382);
    ctx.bezierCurveTo(70, 330, 113, 299, 148, 260);
    ctx.stroke();
    ctx.lineWidth = 2;
    for (let i = 0; i < 7; i += 1) {
      const bx = 34 + i * 24 + Math.sin(i * 1.7) * 16;
      const by = 385 - i * 14 + Math.cos(i) * 12;
      ctx.beginPath();
      ctx.moveTo(bx, by);
      ctx.quadraticCurveTo(bx + 12, by - 16, bx + 26, by - 17);
      ctx.stroke();
      drawPetal(ctx, bx + 28, by - 18, 7 + (i % 3) * 2, i * 0.8, i % 2 ? '#eea39a' : '#d97569');
      if (i < 4) drawPetal(ctx, bx + 14, by - 27, 5, -0.7, '#f2b7aa');
    }
    ctx.restore();

    // 台面
    const floor = ctx.createLinearGradient(0, 470, 0, 600);
    floor.addColorStop(0, 'rgba(244,230,198,0)');
    floor.addColorStop(0.55, 'rgba(244,230,198,0.66)');
    floor.addColorStop(1, 'rgba(155,113,72,0.23)');
    ctx.fillStyle = floor;
    ctx.fillRect(-40, 430, W + 80, 180);

    // 灯笼
    const swayA = Math.sin(time * 1.15 + 0.7) * 0.075;
    const swayB = Math.sin(time * 1.02 + 2.1) * 0.072;
    drawLantern(ctx, 126, 14, 0.94, swayA, '#c8402f', '#25221d', '#d9a441');
    drawLantern(ctx, 872, 2, 0.72, swayB, '#c8402f', '#25221d', '#d9a441');
    drawLantern(ctx, 948, 82, 0.48, swayB * 1.3, '#d9513f', '#25221d', '#d9a441');

    // 春鼓
    drawSpringDrum(ctx, 500, 302, this.hitPulse);

    // 固定目标符
    ctx.save();
    ctx.globalAlpha = 0.66 + 0.25 * Math.sin(time * 4) * this.hitPulse;
    ctx.strokeStyle = 'rgba(217,164,65,0.9)';
    ctx.lineWidth = 2.2;
    ctx.setLineDash([4, 9]);
    wobblyEllipse(ctx, 500, 305, 139, 57, 0, 7, 0.018);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.globalAlpha = 0.38;
    drawSeal(ctx, '击', 667, 333, 36, '#c8402f', '#fbf2dd', 0.09);
    ctx.restore();

    // 接近的节拍环
    const notes = this.chart.notes || [];
    for (let i = 0; i < notes.length; i += 1) {
      const note = notes[i];
      if (note.result !== null || note.state !== 'pending') continue;
      const remain = note.time - time;
      if (remain > 2.15 || remain < -0.12) continue;
      const p0 = clamp(1 - remain / 2.15, 0, 1);
      const ring = easeInOut(p0);
      const rx = lerp(322, 139, ring);
      const ry = lerp(156, 57, ring);
      const closeness = clamp(1 - Math.abs(remain) / 2.15, 0, 1);
      const alpha = 0.12 + closeness * 0.7;
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.strokeStyle = remain < 0.24 ? '#c8402f' : (i % 2 ? '#24766b' : '#c8402f');
      ctx.lineWidth = 1.8 + closeness * 2;
      ctx.setLineDash([10, 13]);
      ctx.lineDashOffset = -time * 30;
      wobblyEllipse(ctx, 500, 305, rx, ry, 0, i + 9, 0.014);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = i % 2 ? 'rgba(36,118,107,0.85)' : 'rgba(200,64,47,0.82)';
      for (let j = 0; j < 4; j += 1) {
        const a = time * 0.8 + (j / 4) * TAU;
        const px = 500 + Math.cos(a) * rx;
        const py = 305 + Math.sin(a) * ry;
        drawPetal(ctx, px, py, 4 + closeness * 3, a - Math.PI / 2, i % 2 ? '#7bb8a2' : '#e78272', 0.8);
      }
      ctx.restore();
    }

    // 飞燕（视觉事件）
    if (this.birdAt > 0 && time - this.birdAt < 4.8) {
      const progress = (time - this.birdAt) / 4.8;
      const bx = lerp(-80, W + 80, progress);
      const by = 165 + Math.sin(progress * TAU * 1.4) * 25;
      ctx.save();
      ctx.fillStyle = 'rgba(37,34,29,0.72)';
      for (let i = 0; i < 2; i += 1) {
        const x = bx + i * 34;
        const y = by + i * 16;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.quadraticCurveTo(x + 8, y - 9, x + 18, y - 2);
        ctx.quadraticCurveTo(x + 9, y + 2, x, y);
        ctx.quadraticCurveTo(x - 9, y + 2, x - 18, y - 2);
        ctx.quadraticCurveTo(x - 8, y - 9, x, y);
        ctx.fill();
      }
      ctx.restore();
    }

    // 前景花影
    ctx.save();
    ctx.globalAlpha = 0.32;
    for (let i = 0; i < 4; i += 1) {
      drawPetal(ctx, 88 + i * 27, 568 - i * 11, 11 + i * 2, time * 0.2 + i, '#c8402f');
      drawPetal(ctx, 915 - i * 20, 574 - i * 8, 8 + i * 1.5, -time * 0.25 + i, '#d9a441');
    }
    ctx.restore();
  };

  /* =========================================================
   * 第二关 · 荷塘采莲
   * ========================================================= */
  StageRenderer.prototype.drawPond = function (time, session) {
    const ctx = this.ctx;
    const p = this.p;
    const sky = ctx.createLinearGradient(0, 0, 0, 260);
    sky.addColorStop(0, '#f5e8c9');
    sky.addColorStop(0.72, '#eadbb8');
    sky.addColorStop(1, 'rgba(214,226,198,0)');
    ctx.fillStyle = sky;
    ctx.fillRect(-100, -100, W + 200, 420);
    drawSun(ctx, 782, 96, 54, 'rgba(217,164,65,0.74)', 'rgba(37,34,29,0.22)');
    drawCloud(ctx, 175, 105, 0.57, 'rgba(251,242,221,0.9)', 'rgba(37,34,29,0.28)', 2);
    drawCloud(ctx, 665, 158, 0.36, 'rgba(251,242,221,0.74)', 'rgba(37,34,29,0.22)', 5);

    drawMountain(ctx, [[-20, 244], [100, 150], [188, 230], [306, 175], [394, 246], [-20, 300]],
      'rgba(36,118,107,0.32)', 'rgba(37,34,29,0.16)', 2);
    drawMountain(ctx, [[528, 242], [665, 160], [752, 218], [850, 145], [1050, 244], [1050, 310], [520, 310]],
      'rgba(36,118,107,0.25)', 'rgba(37,34,29,0.15)', 8);

    const water = ctx.createLinearGradient(0, 228, 0, 600);
    water.addColorStop(0, '#a7cbb2');
    water.addColorStop(0.32, p.water || '#3c9183');
    water.addColorStop(1, p.waterDeep || '#195c55');
    ctx.fillStyle = water;
    ctx.fillRect(-100, 224, W + 200, 430);

    // 远处水纹
    for (let i = 0; i < 10; i += 1) {
      drawWaveLine(ctx, 260 + i * 27, 3 + (i % 3), time * 0.28 + i * 0.8,
        'rgba(231,246,233,' + (0.08 + i * 0.006) + ')', 1.1);
    }

    // 荷叶群
    const pads = [
      [70, 310, 72, 22, 1], [155, 368, 42, 14, 2], [240, 504, 84, 25, 3],
      [404, 332, 43, 14, 4], [454, 525, 61, 18, 5], [555, 300, 34, 11, 6],
      [741, 340, 52, 16, 7], [852, 390, 72, 23, 8], [918, 496, 96, 29, 9],
      [526, 468, 49, 16, 10], [128, 466, 46, 15, 11], [822, 540, 62, 18, 12]
    ];
    for (const pad of pads) {
      drawLilyPad(ctx, pad[0], pad[1], pad[2], pad[3], 'rgba(49,124,91,0.8)',
        'rgba(20,74,63,0.8)', pad[4]);
    }
    // 装饰荷花
    drawLotus(ctx, 70, 303, 0.52, '#e89788', '#66352d', -0.15);
    drawLotus(ctx, 852, 384, 0.44, '#f1b0a0', '#66352d', 0.2);
    drawLotus(ctx, 918, 489, 0.4, '#ec9e90', '#66352d', -0.12);

    // 两片目标荷叶
    const targets = { L: { x: 318, y: 418 }, R: { x: 682, y: 418 } };
    for (const lane of ['L', 'R']) {
      const t = targets[lane];
      drawLilyPad(ctx, t.x, t.y, 142, 48, 'rgba(49,136,105,0.94)', 'rgba(20,64,56,0.96)', lane === 'L' ? 4 : 7);
      ctx.save();
      ctx.globalAlpha = 0.68;
      ctx.strokeStyle = 'rgba(244,230,198,0.9)';
      ctx.lineWidth = 1.4;
      ctx.setLineDash([4, 8]);
      wobblyEllipse(ctx, t.x, t.y, 104, 37, 0, lane === 'L' ? 12 : 16, 0.02);
      ctx.stroke();
      ctx.setLineDash([]);
      drawSeal(ctx, lane === 'L' ? '左' : '右', t.x, t.y + 6, 30,
        lane === 'L' ? 'rgba(36,118,107,0.7)' : 'rgba(200,64,47,0.7)', '#fbf2dd', lane === 'L' ? -0.05 : 0.05);
      ctx.restore();
    }

    // 青蛙警示
    if (this.chart.frogs) {
      for (const frog of this.chart.frogs) {
        const diff = time - frog.time;
        if (diff < -1.1 || diff > 0.38) continue;
        if (frog.state === 'triggered') continue;
        const t = targets[frog.lane];
        const appear = clamp((diff + 1.1) / 0.35, 0, 1);
        const leave = clamp((diff - 0.05) / 0.33, 0, 1);
        const hop = Math.sin(clamp((diff + 1.1) / 1.2, 0, 1) * Math.PI) * 34;
        ctx.save();
        ctx.globalAlpha = 0.9 * appear * (1 - leave);
        drawFrog(ctx, t.x, t.y - 32 - hop, 0.9, Math.abs(diff) < 0.45, time);
        ctx.restore();
      }
    }

    // 莲花接近提示
    const notes = this.chart.notes || [];
    for (let i = 0; i < notes.length; i += 1) {
      const note = notes[i];
      if (note.result !== null || note.state !== 'pending') continue;
      const remain = note.time - time;
      if (remain > 1.9 || remain < -0.1) continue;
      const t = targets[note.lane] || targets.L;
      const prog = easeOut(1 - remain / 1.9);
      const startX = note.lane === 'L' ? -30 : W + 30;
      const nx = lerp(startX, t.x, prog);
      const ny = t.y - 32 + Math.sin(time * 3 + i) * 2;
      const closeness = clamp(1 - Math.abs(remain) / 1.9, 0, 1);
      ctx.save();
      ctx.globalAlpha = 0.32 + closeness * 0.66;
      // 行舟般的水痕
      ctx.strokeStyle = 'rgba(244,230,198,0.63)';
      ctx.lineWidth = 1.4;
      for (let k = 0; k < 3; k += 1) {
        ctx.beginPath();
        ctx.moveTo(lerp(nx, startX, 0.16 + k * 0.08), ny + 31 + k * 6);
        ctx.quadraticCurveTo(lerp(nx, startX, 0.4), ny + 18 + k * 7, lerp(nx, startX, 0.54), ny + 32 + k * 6);
        ctx.stroke();
      }
      // 荷叶与小莲花
      drawLilyPad(ctx, nx, ny + 24, 36, 12, 'rgba(41,120,88,0.7)', 'rgba(20,64,56,0.6)', i);
      drawLotus(ctx, nx, ny + 17, 0.5 + closeness * 0.13, note.lane === 'L' ? '#f0b0a0' : '#e89788', '#66352d', Math.sin(time * 1.5 + i) * 0.08);
      // 目标收束环
      ctx.strokeStyle = remain < 0.24 ? 'rgba(200,64,47,0.9)' : 'rgba(240,204,128,0.82)';
      ctx.lineWidth = 1.6 + closeness * 2;
      ctx.setLineDash([6, 9]);
      ctx.lineDashOffset = -time * 38;
      wobblyEllipse(ctx, t.x, t.y - 4, lerp(96, 44, closeness), lerp(35, 20, closeness), 0, i + 5, 0.025);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();
    }

    // 浮萍与芦草
    ctx.save();
    ctx.strokeStyle = 'rgba(28,85,61,0.8)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 9; i += 1) {
      const bx = -8 + i * 18;
      const bh = 100 + Math.sin(i * 2.1) * 60;
      ctx.beginPath();
      ctx.moveTo(bx, 590);
      ctx.quadraticCurveTo(bx + 8 + Math.sin(time + i) * 5, 590 - bh * 0.7, bx + 18 + i * 4, 590 - bh);
      ctx.stroke();
    }
    for (let i = 0; i < 8; i += 1) {
      const bx = W - 6 - i * 16;
      const bh = 85 + Math.cos(i * 1.7) * 55;
      ctx.beginPath();
      ctx.moveTo(bx, 590);
      ctx.quadraticCurveTo(bx - 7 + Math.cos(time * 0.8 + i) * 4, 590 - bh * 0.65, bx - 12 - i * 3, 590 - bh);
      ctx.stroke();
    }
    ctx.restore();

    // 蜻蜓
    const dfAge = this.dragonflyAt > 0 ? time - this.dragonflyAt : 99;
    const dfX = dfAge < 7 ? lerp(150, 850, dfAge / 7) : 720 + Math.sin(time * 0.45) * 70;
    const dfY = 196 + Math.sin(time * 0.7) * 26;
    ctx.save();
    ctx.translate(dfX, dfY);
    ctx.rotate(Math.sin(time * 1.4) * 0.16);
    ctx.strokeStyle = 'rgba(37,34,29,0.72)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, 4);
    ctx.lineTo(0, 18);
    ctx.stroke();
    ctx.fillStyle = 'rgba(217,164,65,0.85)';
    ctx.beginPath();
    ctx.ellipse(0, 0, 3.2, 7, 0, 0, TAU);
    ctx.fill();
    ctx.fillStyle = 'rgba(244,230,198,0.72)';
    ctx.beginPath();
    ctx.ellipse(-10, -3, 13, 4, -0.4, 0, TAU);
    ctx.ellipse(10, -3, 13, 4, 0.4, 0, TAU);
    ctx.fill();
    ctx.restore();

    // 水面光斑
    ctx.save();
    ctx.globalAlpha = 0.16;
    for (let i = 0; i < 5; i += 1) {
      wobblyEllipse(ctx, 130 + i * 190, 500 + Math.sin(time + i) * 12, 70 - i * 8, 8, 0, i, 0.08);
      ctx.fillStyle = '#f8eccd';
      ctx.fill();
    }
    ctx.restore();
  };

  /* =========================================================
   * 第三关 · 花灯巡游
   * ========================================================= */
  StageRenderer.prototype.drawFlowerLanterns = function (time, session) {
    const ctx = this.ctx;
    const p = this.p;
    const sky = ctx.createLinearGradient(0, -60, 0, H);
    sky.addColorStop(0, '#3f2022');
    sky.addColorStop(0.45, p.sky);
    sky.addColorStop(1, '#2b1b1b');
    ctx.fillStyle = sky;
    ctx.fillRect(-100, -100, W + 200, H + 200);

    // 暗金云纹
    ctx.save();
    ctx.globalAlpha = 0.18;
    drawCloud(ctx, 160, 175, 1.2, 'rgba(46,24,22,0.2)', '#f0cc80', 3);
    drawCloud(ctx, 804, 132, 0.86, 'rgba(46,24,22,0.2)', '#f0cc80', 5);
    drawCloud(ctx, 760, 440, 1.15, 'rgba(46,24,22,0.2)', '#f0cc80', 8);
    ctx.restore();

    // 远处屋檐
    ctx.save();
    ctx.strokeStyle = 'rgba(240,204,128,0.25)';
    ctx.fillStyle = 'rgba(28,17,17,0.6)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 4; i += 1) {
      const bx = -80 + i * 330;
      const by = 440 + i * 8;
      ctx.beginPath();
      ctx.moveTo(bx, by);
      ctx.quadraticCurveTo(bx + 100, by - 30, bx + 176, by - 92);
      ctx.quadraticCurveTo(bx + 246, by - 30, bx + 330, by - 7);
      ctx.lineTo(bx + 330, by + 40);
      ctx.lineTo(bx, by + 40);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(bx + 56, by + 36);
      ctx.lineTo(bx + 56, by + 90);
      ctx.moveTo(bx + 280, by + 34);
      ctx.lineTo(bx + 280, by + 94);
      ctx.stroke();
    }
    ctx.restore();

    // 月门
    ctx.save();
    ctx.fillStyle = 'rgba(245,230,198,0.075)';
    wobblyEllipse(ctx, 500, 300, 183, 178, 0, 4, 0.012);
    ctx.fill();
    ctx.strokeStyle = 'rgba(240,204,128,0.7)';
    ctx.lineWidth = 2.2;
    wobblyEllipse(ctx, 500, 300, 184, 180, 0, 5, 0.012);
    ctx.stroke();
    ctx.globalAlpha = 0.34;
    ctx.strokeStyle = '#f0cc80';
    ctx.lineWidth = 1;
    ctx.setLineDash([3, 10]);
    wobblyEllipse(ctx, 500, 300, 160, 154, 0, 9, 0.01);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();

    // 云门内的一串花灯：引路灯按长按进度绕门巡游，其余花灯沿红绳跟随。
    const notes = this.chart.notes || [];
    const active = notes.find((note) => note.state === 'holding');
    const nextHold = notes.filter((note) => note.state === 'pending' && note.time - time > -0.1)
      .sort((a, b) => a.time - b.time)[0];
    let leadAngle = -Math.PI / 2 + Math.sin(time * 0.48) * 1.12;
    let leadRadius = 164;
    if (active) {
      const progress = clamp((time - active.time) / Math.max(0.1, active.endTime - active.time), 0, 1);
      leadAngle = -Math.PI / 2 + progress * TAU * 1.06;
      leadRadius = 154;
    }
    let lift = 0;
    if (this.completeAt > 0 && time - this.completeAt < 2) {
      lift = easeOut((time - this.completeAt) / 2) * 34;
    }
    const leadX = 500 + Math.cos(leadAngle) * leadRadius;
    const leadY = 300 + Math.sin(leadAngle) * leadRadius * 0.76 - lift;
    const lanternCount = 8;
    const lanternScales = [0.9, 0.72, 0.66, 0.61, 0.57, 0.53, 0.49, 0.45];
    const anchors = [];
    for (let i = 0; i < lanternCount; i += 1) {
      let ax;
      let ay;
      if (i === 0) {
        ax = leadX;
        ay = leadY;
      } else {
        const angle = leadAngle - i * 0.38;
        const rr = 168 + i * 4.2 + Math.sin(time * 0.92 + i * 0.8) * 5;
        ax = 500 + Math.cos(angle) * rr;
        ay = 300 + Math.sin(angle) * rr * 0.74 + Math.sin(time * 1.12 + i * 0.7) * 3.2 - lift * 0.55;
      }
      ax += Math.sin(time * 0.9 + i * 1.15) * 2.2;
      anchors.push({ x: ax, y: ay, scale: lanternScales[i] });
    }

    ctx.save();
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    const traceCord = () => {
      ctx.beginPath();
      ctx.moveTo(anchors[0].x, anchors[0].y);
      for (let i = 1; i < anchors.length; i += 1) {
        const prev = anchors[i - 1];
        const next = anchors[i];
        const mx = (prev.x + next.x) * 0.5;
        const my = (prev.y + next.y) * 0.5 + 8;
        ctx.quadraticCurveTo(mx, my, next.x, next.y);
      }
    };
    // 灯绳：深墨外沿 + 红绸 + 细金线
    traceCord();
    ctx.strokeStyle = 'rgba(32,19,17,0.72)';
    ctx.lineWidth = 4.6;
    ctx.stroke();
    traceCord();
    ctx.strokeStyle = 'rgba(184,58,46,0.95)';
    ctx.lineWidth = 2.2;
    ctx.stroke();
    traceCord();
    ctx.strokeStyle = 'rgba(240,204,128,0.72)';
    ctx.lineWidth = 0.9;
    ctx.setLineDash([2, 7]);
    ctx.stroke();
    ctx.setLineDash([]);

    // 从尾灯向引路灯绘制，让引路灯压在最前面。
    for (let i = lanternCount - 1; i >= 0; i -= 1) {
      const anchor = anchors[i];
      const scale = anchor.scale;
      const drop = 54 * scale + 18 + Math.sin(time * 1.3 + i * 0.7) * 1.5;
      const lx = anchor.x + Math.sin(time * 0.94 + i * 1.4) * 2.5;
      const ly = anchor.y + drop;
      // 悬挂的细绳
      ctx.strokeStyle = 'rgba(37,24,19,0.7)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(anchor.x, anchor.y);
      ctx.quadraticCurveTo(lx, (anchor.y + ly) * 0.5, lx, ly - 62 * scale);
      ctx.stroke();
      // 绳结金珠
      ctx.fillStyle = '#e7b45a';
      ctx.beginPath();
      ctx.arc(anchor.x, anchor.y, 2.7, 0, TAU);
      ctx.fill();
      drawFlowerLantern(ctx, lx, ly, scale, time, i % 3, active ? true : (i === 0 || this.holdFx > 0.04));
    }
    ctx.restore();

    // 环形灯门与长按提示
    const cue = active || (nextHold && nextHold.time - time < 3.2 ? nextHold : null);
    if (cue) {
      const activeHold = cue.state === 'holding';
      const start = cue.time;
      const end = cue.endTime;
      const progress = activeHold ? clamp((time - start) / Math.max(0.1, end - start), 0, 1) : 0;
      const remain = start - time;
      const approach = activeHold ? 1 : clamp(1 - remain / 3.2, 0, 1);
      const ringR = activeHold ? 154 : lerp(310, 154, easeInOut(approach));
      const close = activeHold ? 1 : clamp(1 - Math.abs(remain) / 0.7, 0, 1);
      ctx.save();
      ctx.globalAlpha = 0.35 + approach * 0.55;
      ctx.strokeStyle = 'rgba(240,204,128,0.64)';
      ctx.lineWidth = 2;
      ctx.setLineDash([5, 12]);
      wobblyEllipse(ctx, 500, 300, ringR, ringR * 0.82, 0, 6, 0.01);
      ctx.stroke();
      ctx.setLineDash([]);
      if (activeHold) {
        ctx.strokeStyle = 'rgba(27,20,17,0.65)';
        ctx.lineWidth = 14;
        ctx.beginPath();
        ctx.ellipse(500, 300, 168, 138, 0, -Math.PI / 2, Math.PI * 1.5);
        ctx.stroke();
        ctx.strokeStyle = 'rgba(240,204,128,0.96)';
        ctx.lineWidth = 10;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.ellipse(500, 300, 168, 138, 0, -Math.PI / 2,
          -Math.PI / 2 + progress * TAU);
        ctx.stroke();
        // 节拍刻点
        const beatCount = Math.max(1, Math.round((end - start) / this.chart.spb));
        for (let i = 0; i <= beatCount; i += 1) {
          const a = -Math.PI / 2 + (i / beatCount) * TAU;
          const isPast = i / beatCount <= progress;
          ctx.beginPath();
          ctx.arc(500 + Math.cos(a) * 188, 300 + Math.sin(a) * 155, isPast ? 4.5 : 2.8, 0, TAU);
          ctx.fillStyle = isPast ? '#f0cc80' : 'rgba(240,204,128,0.35)';
          ctx.fill();
        }
        ctx.globalAlpha = 0.92;
        drawText(ctx, '稳住 · 花灯过环', 500, 520, 18, 'rgba(248,240,220,0.86)', {
          font: KAI, weight: 700, letterSpacing: '0.12em'
        });
      } else {
        // 待按提示：先给节拍预告，进入 ±Good 窗口后变成醒目的“按！”。
        const goodWindow = (this.chart.windows.good || 100) / 1000;
        const isNow = Math.abs(remain) <= goodWindow;
        drawFlowerLantern(ctx, 500, 142 - close * 20, 0.32, time, 1, true);
        if (isNow) {
          ctx.save();
          ctx.globalAlpha = 0.52 + 0.38 * Math.sin(time * 28);
          ctx.strokeStyle = '#fff2d0';
          ctx.lineWidth = 6;
          wobblyEllipse(ctx, 500, 300, 151, 126, 0, 11, 0.01);
          ctx.stroke();
          ctx.restore();
        }
        ctx.globalAlpha = 0.72 + close * 0.28;
        const label = isNow ? '按！' : (remain < 0.7 ? '要按了' : '准备按住');
        drawText(ctx, label, 500, 504, isNow ? 38 : (remain < 0.7 ? 25 : 18),
          isNow ? '#fff2d0' : (remain < 0.7 ? '#f0cc80' : 'rgba(248,240,220,0.74)'), {
            font: KAI, weight: 700, letterSpacing: isNow ? '0.12em' : '0.1em'
          });
        drawText(ctx, isNow ? '别松手' : '看到顶部提示变红时按住', 500, 535, 11,
          'rgba(248,240,220,0.62)', { font: SERIF, weight: 700, letterSpacing: '0.08em' });
      }
      ctx.restore();
    }

    // 灯绳绷断时散开的墨色与花瓣
    if (this.breakAt > 0 && time - this.breakAt < 0.9) {
      const life = 1 - (time - this.breakAt) / 0.9;
      ctx.save();
      ctx.globalAlpha = life * 0.85;
      ctx.strokeStyle = '#c8402f';
      ctx.lineWidth = 2.4;
      for (let i = 0; i < 8; i += 1) {
        const a = i * 0.8;
        ctx.beginPath();
        ctx.moveTo(500 + Math.cos(a) * 90, 300 + Math.sin(a) * 78);
        ctx.lineTo(500 + Math.cos(a + 0.1) * (160 + i * 4), 300 + Math.sin(a + 0.1) * (135 + i * 3));
        ctx.stroke();
      }
      ctx.restore();
    }

    // 两侧灯笼
    const sway = Math.sin(time * 0.9) * 0.07;
    drawLantern(ctx, 72, 66, 0.8, sway, '#c8402f', '#25221d', '#f0cc80');
    drawLantern(ctx, 936, 38, 0.64, -sway, '#c8402f', '#25221d', '#f0cc80');

    // 地面雾与花灯点点
    ctx.save();
    const mist = ctx.createLinearGradient(0, 430, 0, H);
    mist.addColorStop(0, 'rgba(240,204,128,0)');
    mist.addColorStop(0.7, 'rgba(240,204,128,0.075)');
    mist.addColorStop(1, 'rgba(20,15,14,0.3)');
    ctx.fillStyle = mist;
    ctx.fillRect(0, 380, W, 260);
    ctx.globalAlpha = 0.55;
    for (let i = 0; i < 6; i += 1) {
      const lx = 92 + i * 164;
      const ly = 538 + Math.sin(i * 2 + time * 0.35) * 7;
      drawPetal(ctx, lx, ly, 4 + (i % 3), time * 0.25 + i, 'rgba(240,204,128,0.72)');
    }
    ctx.restore();
  };

  /* =========================================================
   * 第四关 · 龙舟竞渡
   * ========================================================= */
  StageRenderer.prototype.drawBoatRace = function (time, session) {
    const ctx = this.ctx;
    const p = this.p;
    const sky = ctx.createLinearGradient(0, 0, 0, 290);
    sky.addColorStop(0, '#f8efd9');
    sky.addColorStop(0.72, '#ead9b7');
    sky.addColorStop(1, 'rgba(223,203,164,0)');
    ctx.fillStyle = sky;
    ctx.fillRect(-100, -100, W + 200, 420);
    drawSun(ctx, 769, 105, 58, 'rgba(200,64,47,0.8)', 'rgba(37,34,29,0.28)');
    drawCloud(ctx, 174, 98, 0.52, 'rgba(251,242,221,0.9)', 'rgba(37,34,29,0.3)', 8);
    drawCloud(ctx, 594, 160, 0.44, 'rgba(251,242,221,0.8)', 'rgba(37,34,29,0.25)', 2);

    drawMountain(ctx, [[-40, 284], [112, 188], [218, 264], [344, 195], [450, 290], [-40, 350]],
      'rgba(36,118,107,0.28)', 'rgba(37,34,29,0.17)', 3);
    drawMountain(ctx, [[520, 282], [650, 190], [760, 258], [865, 185], [1050, 284], [1050, 400], [500, 400]],
      'rgba(36,118,107,0.23)', 'rgba(37,34,29,0.15)', 5);

    // 两岸
    ctx.fillStyle = '#6b915f';
    ctx.beginPath();
    ctx.moveTo(-50, 320);
    ctx.bezierCurveTo(100, 300, 190, 326, 262, 362);
    ctx.lineTo(262, 600);
    ctx.lineTo(-50, 600);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(37,34,29,0.25)';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = '#5f8758';
    ctx.beginPath();
    ctx.moveTo(1050, 312);
    ctx.bezierCurveTo(908, 314, 830, 344, 760, 375);
    ctx.lineTo(760, 600);
    ctx.lineTo(1050, 600);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // 河水
    const river = ctx.createLinearGradient(0, 293, 0, 600);
    river.addColorStop(0, '#91bca6');
    river.addColorStop(0.3, p.water || '#2d8a7d');
    river.addColorStop(1, p.waterDeep || '#155c56');
    ctx.fillStyle = river;
    ctx.beginPath();
    ctx.moveTo(-50, 294);
    ctx.bezierCurveTo(170, 282, 340, 310, 500, 298);
    ctx.bezierCurveTo(684, 284, 856, 307, 1050, 292);
    ctx.lineTo(1050, 600);
    ctx.lineTo(-50, 600);
    ctx.closePath();
    ctx.fill();

    // 远景浪线
    for (let i = 0; i < 13; i += 1) {
      drawWaveLine(ctx, 318 + i * 21, 3.4 + (i % 3), time * 0.65 + i * 0.56,
        'rgba(244,230,198,' + (0.08 + (i % 4) * 0.02) + ')', 1.2);
    }

    // 终点旗
    ctx.save();
    ctx.translate(887, 300);
    ctx.strokeStyle = '#25221d';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(0, -84);
    ctx.lineTo(0, 85);
    ctx.stroke();
    ctx.fillStyle = '#c8402f';
    ctx.beginPath();
    ctx.moveTo(0, -82);
    ctx.quadraticCurveTo(34 + Math.sin(time * 2.1) * 9, -70, 48, -45);
    ctx.quadraticCurveTo(20, -38, 0, -18);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#25221d';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    drawText(ctx, '端', 22, -47, 18, '#f4e6c6');
    ctx.restore();

    // 芦苇
    ctx.save();
    ctx.strokeStyle = 'rgba(37,64,47,0.7)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 16; i += 1) {
      const side = i < 8 ? 1 : -1;
      const bx = side === 1 ? 20 + i * 18 : W - 20 - (i - 8) * 18;
      const bh = 42 + Math.sin(i * 2.2) * 38;
      ctx.beginPath();
      ctx.moveTo(bx, 362);
      ctx.quadraticCurveTo(bx + side * 12, 362 - bh * 0.6, bx + side * (8 + Math.sin(time + i) * 8), 362 - bh);
      ctx.stroke();
    }
    ctx.restore();

    // 龙舟
    const bob = Math.sin(time * 2.35) * 4 + (this.paddlePulse.L - this.paddlePulse.R) * 2.5;
    const hullY = 413 + bob;
    const paddleL = Math.sin(time * 4.2) * 0.03 + this.paddlePulse.L * 0.62;
    const paddleR = Math.sin(time * 4.2 + 1) * 0.03 + this.paddlePulse.R * 0.62;
    ctx.save();
    ctx.translate(500, hullY);
    // 船影与水花
    ctx.globalAlpha = 0.3;
    ctx.fillStyle = '#0e3d39';
    ctx.beginPath();
    ctx.ellipse(0, 82, 235, 27, 0, 0, TAU);
    ctx.fill();
    ctx.globalAlpha = 1;
    // 左桨
    ctx.save();
    ctx.translate(-155, 22);
    ctx.rotate(-0.55 + paddleL * 0.5);
    ctx.strokeStyle = '#25221d';
    ctx.lineWidth = 13;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(-102, 96);
    ctx.stroke();
    ctx.strokeStyle = '#bd8a52';
    ctx.lineWidth = 8;
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(-111, 104, 25, 11, 0.55, 0, TAU);
    ctx.fillStyle = '#c8402f';
    ctx.fill();
    ctx.strokeStyle = '#25221d';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.restore();
    // 右桨
    ctx.save();
    ctx.translate(155, 22);
    ctx.rotate(0.55 - paddleR * 0.5);
    ctx.strokeStyle = '#25221d';
    ctx.lineWidth = 13;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(102, 96);
    ctx.stroke();
    ctx.strokeStyle = '#bd8a52';
    ctx.lineWidth = 8;
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(111, 104, 25, 11, -0.55, 0, TAU);
    ctx.fillStyle = '#c8402f';
    ctx.fill();
    ctx.strokeStyle = '#25221d';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.restore();

    // 船身
    ctx.fillStyle = '#c8402f';
    ctx.strokeStyle = '#25221d';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-236, 0);
    ctx.bezierCurveTo(-236, 52, -178, 88, -80, 91);
    ctx.lineTo(80, 91);
    ctx.bezierCurveTo(178, 88, 236, 52, 236, 0);
    ctx.quadraticCurveTo(160, 21, 80, 17);
    ctx.quadraticCurveTo(0, 13, -80, 17);
    ctx.quadraticCurveTo(-160, 21, -236, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // 金色船沿
    ctx.strokeStyle = '#e7b44b';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(-236, 0);
    ctx.quadraticCurveTo(-160, 25, -80, 21);
    ctx.quadraticCurveTo(0, 17, 80, 21);
    ctx.quadraticCurveTo(160, 25, 236, 0);
    ctx.stroke();
    // 船身纹样
    ctx.strokeStyle = 'rgba(244,230,198,0.44)';
    ctx.lineWidth = 1.5;
    for (let i = -3; i <= 3; i += 1) {
      ctx.beginPath();
      ctx.arc(i * 35, 47, 16, 0.25, 2.9);
      ctx.stroke();
    }
    // 龙头
    drawDragonHead(ctx, 233, -3, 0.82, 0.05, '#c8402f', '#e7b44b');
    // 龙尾
    ctx.save();
    ctx.translate(-232, -10);
    ctx.rotate(-0.45 + Math.sin(time * 2.1) * 0.08);
    ctx.fillStyle = '#c8402f';
    ctx.strokeStyle = '#25221d';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(-45, -38, -71, -14);
    ctx.quadraticCurveTo(-45, -10, -56, 16);
    ctx.quadraticCurveTo(-26, 7, 0, 22);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
    // 鼓与鼓手
    ctx.save();
    ctx.translate(0, 27);
    drawBoatDrum(ctx, 0, 0, 0.7);
    ctx.restore();
    // 划手
    for (let i = 0; i < 3; i += 1) {
      const crewX = -88 + i * 88;
      const crewBob = Math.sin(time * 4.2 + i * 0.9) * 2;
      ctx.save();
      ctx.translate(crewX, -10 + crewBob);
      ctx.fillStyle = '#f0dcb4';
      ctx.strokeStyle = '#25221d';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, -21, 10, 0, TAU);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#24766b';
      ctx.beginPath();
      ctx.ellipse(0, 1, 12, 19, 0, 0, TAU);
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = '#25221d';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(0, 10);
      ctx.lineTo(20, 39);
      ctx.stroke();
      ctx.fillStyle = '#c8402f';
      ctx.beginPath();
      ctx.moveTo(-9, -28);
      ctx.lineTo(9, -28);
      ctx.lineTo(6, -35);
      ctx.lineTo(-6, -35);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
    ctx.restore();

    // 水花与船边泡沫
    ctx.save();
    ctx.globalAlpha = 0.6;
    ctx.strokeStyle = 'rgba(244,230,198,0.7)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 8; i += 1) {
      const fx = 250 + i * 64;
      const fy = 448 + Math.sin(time * 2.2 + i) * 4;
      ctx.beginPath();
      ctx.arc(fx, fy, 12 + (i % 3) * 8, 0.15, Math.PI - 0.2);
      ctx.stroke();
    }
    ctx.restore();

    // 固定桨位
    const targets = { L: { x: 352, y: 426 }, R: { x: 648, y: 426 } };
    for (const lane of ['L', 'R']) {
      const t = targets[lane];
      const active = this.paddlePulse[lane];
      ctx.save();
      ctx.globalAlpha = 0.66 + active * 0.24;
      ctx.strokeStyle = active > 0.2 ? '#f0cc80' : 'rgba(240,204,128,0.64)';
      ctx.lineWidth = 2;
      ctx.setLineDash([5, 8]);
      wobblyEllipse(ctx, t.x, t.y, 35 + active * 12, 25 + active * 6, 0, lane === 'L' ? 4 : 7, 0.03);
      ctx.stroke();
      ctx.setLineDash([]);
      drawSeal(ctx, lane === 'L' ? '左' : '右', t.x, t.y - 47, 27,
        'rgba(37,34,29,0.7)', lane === 'L' ? '#f4e6c6' : '#f0cc80', lane === 'L' ? -0.07 : 0.07);
      ctx.restore();
    }

    // 接近的浪头
    const notes = this.chart.notes || [];
    for (let i = 0; i < notes.length; i += 1) {
      const note = notes[i];
      if (note.result !== null || note.state !== 'pending') continue;
      const remain = note.time - time;
      if (remain > 1.55 || remain < -0.1) continue;
      const t = targets[note.lane] || targets.L;
      const closeness = clamp(1 - remain / 1.55, 0, 1);
      const step = easeOut(closeness);
      const outerX = note.lane === 'L' ? -40 : W + 40;
      const mx = lerp(outerX, t.x, step);
      const my = t.y + 30 + Math.sin(closeness * 11 + i) * 6;
      ctx.save();
      ctx.globalAlpha = 0.16 + closeness * 0.7;
      // 浪头轨迹
      ctx.strokeStyle = 'rgba(244,230,198,0.64)';
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.moveTo(mx + (note.lane === 'L' ? -80 : 80), my + 17);
      ctx.quadraticCurveTo(mx, my - 2, mx + (note.lane === 'L' ? -30 : 30), my + 15);
      ctx.stroke();
      // 浪花图形
      ctx.translate(mx, my);
      ctx.fillStyle = '#f4e6c6';
      ctx.strokeStyle = 'rgba(37,34,29,0.55)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(-22, 6);
      ctx.quadraticCurveTo(-25, -17, -5, -20);
      ctx.quadraticCurveTo(-2, -11, 7, -15);
      ctx.quadraticCurveTo(24, -10, 20, 8);
      ctx.quadraticCurveTo(12, 18, -5, 16);
      ctx.quadraticCurveTo(-17, 15, -22, 6);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
      // 收束环
      ctx.save();
      ctx.globalAlpha = 0.36 + closeness * 0.52;
      ctx.strokeStyle = remain < 0.2 ? '#f2e5c4' : 'rgba(240,204,128,0.82)';
      ctx.lineWidth = 1.6 + closeness * 2.2;
      ctx.setLineDash([6, 8]);
      ctx.lineDashOffset = -time * 46;
      wobblyEllipse(ctx, t.x, t.y, lerp(90, 40, closeness), lerp(66, 26, closeness), 0, i + 2, 0.04);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();
    }

    // 近景水沫
    ctx.save();
    ctx.globalAlpha = 0.28;
    for (let i = 0; i < 9; i += 1) {
      ctx.beginPath();
      ctx.ellipse(80 + i * 105, 570 + Math.sin(i * 1.7 + time) * 7, 37, 5.5, 0, 0, TAU);
      ctx.strokeStyle = '#f4e6c6';
      ctx.lineWidth = 1.2;
      ctx.stroke();
    }
    ctx.restore();
  };

  function drawBoatDrum(ctx, x, y, scale) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(scale, scale);
    ctx.fillStyle = '#c8402f';
    ctx.strokeStyle = '#25221d';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(0, 14, 34, 18, 0, 0, TAU);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#f4e6c6';
    wobblyEllipse(ctx, 0, 3, 34, 17, 0, 3, 0.02);
    ctx.fill();
    ctx.stroke();
    for (let i = 0; i < 10; i += 1) {
      const a = (i / 10) * TAU;
      ctx.beginPath();
      ctx.arc(Math.cos(a) * 30, 3 + Math.sin(a) * 14, 2, 0, TAU);
      ctx.fillStyle = '#d9a441';
      ctx.fill();
    }
    ctx.strokeStyle = '#7d5535';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-35, -39);
    ctx.quadraticCurveTo(-16, -36, -8, -17);
    ctx.moveTo(35, -39);
    ctx.quadraticCurveTo(16, -36, 8, -17);
    ctx.stroke();
    ctx.restore();
  }

  /* =========================================================
   * 第五关 · 编钟皮影
   * ========================================================= */
  StageRenderer.prototype.drawShadowBells = function (time, session) {
    const ctx = this.ctx;
    const p = this.p;
    const stage = ctx.createLinearGradient(0, 0, 0, H);
    stage.addColorStop(0, '#111b18');
    stage.addColorStop(0.6, p.sky);
    stage.addColorStop(1, '#0c1412');
    ctx.fillStyle = stage;
    ctx.fillRect(-100, -100, W + 200, H + 200);

    // 舞台后光
    const glow = ctx.createRadialGradient(500, 260, 18, 500, 280, 440);
    glow.addColorStop(0, 'rgba(240,204,128,0.16)');
    glow.addColorStop(0.42, 'rgba(200,64,47,0.07)');
    glow.addColorStop(1, 'rgba(11,18,16,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, W, H);

    // 背景云纹
    ctx.save();
    ctx.globalAlpha = 0.12;
    drawCloud(ctx, 186, 126, 1.1, 'rgba(31,48,42,0.2)', '#d7b461', 4);
    drawCloud(ctx, 836, 142, 0.92, 'rgba(31,48,42,0.2)', '#d7b461', 8);
    ctx.restore();

    // 台面
    const floor = ctx.createLinearGradient(0, 430, 0, 600);
    floor.addColorStop(0, 'rgba(49,39,29,0)');
    floor.addColorStop(0.42, 'rgba(80,55,34,0.35)');
    floor.addColorStop(1, 'rgba(35,25,19,0.9)');
    ctx.fillStyle = floor;
    ctx.fillRect(-20, 420, W + 40, 200);
    ctx.strokeStyle = 'rgba(217,180,97,0.16)';
    ctx.lineWidth = 1;
    for (let i = 0; i < 7; i += 1) {
      ctx.beginPath();
      ctx.moveTo(70 + i * 145, 452);
      ctx.lineTo(30 + i * 145, 600);
      ctx.stroke();
    }

    // 舞台框与皮影戏台
    ctx.save();
    ctx.fillStyle = 'rgba(55,37,24,0.9)';
    ctx.strokeStyle = '#d7b461';
    ctx.lineWidth = 2;
    roundedRectPath(ctx, 330, 141, 340, 310, 9);
    ctx.fill();
    ctx.stroke();
    const paper = ctx.createLinearGradient(345, 156, 655, 435);
    paper.addColorStop(0, '#f4e2ba');
    paper.addColorStop(0.5, '#e5c58e');
    paper.addColorStop(1, '#c49e65');
    ctx.fillStyle = paper;
    ctx.fillRect(348, 158, 304, 276);
    ctx.strokeStyle = 'rgba(94,60,33,0.32)';
    ctx.lineWidth = 1;
    for (let i = 0; i < 9; i += 1) {
      ctx.beginPath();
      ctx.moveTo(348 + i * 41, 160);
      ctx.lineTo(348 + i * 37, 432);
      ctx.stroke();
    }
    // 幕布木雕角花
    ctx.strokeStyle = 'rgba(240,204,128,0.65)';
    ctx.lineWidth = 2;
    for (let side = -1; side <= 1; side += 2) {
      ctx.beginPath();
      ctx.moveTo(500 + side * 113, 149);
      ctx.quadraticCurveTo(500 + side * 155, 152, 500 + side * 155, 178);
      ctx.quadraticCurveTo(500 + side * 130, 164, 500 + side * 111, 169);
      ctx.stroke();
    }
    // 顶上帘头
    ctx.fillStyle = '#7d2d26';
    ctx.beginPath();
    ctx.moveTo(326, 140);
    ctx.quadraticCurveTo(500, 167, 674, 140);
    ctx.lineTo(674, 158);
    ctx.quadraticCurveTo(500, 186, 326, 158);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#d7b461';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.restore();

    // 皮影
    this.drawPuppet(ctx, time);

    // 大红剪纸窗花：贴在皮影戏台两角
    ctx.save();
    ctx.globalAlpha = 0.84;
    drawPaperCutMedallion(ctx, 397, 198, 25, '#a4362d', '#e4c48c', 3);
    drawPaperCutMedallion(ctx, 603, 198, 25, '#a4362d', '#e4c48c', 8);
    ctx.restore();

    // 灯杆
    ctx.save();
    ctx.strokeStyle = 'rgba(125,82,42,0.78)';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(312, 78);
    ctx.lineTo(312, 330);
    ctx.moveTo(688, 78);
    ctx.lineTo(688, 330);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(240,204,128,0.2)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(312, 92);
    ctx.lineTo(312, 322);
    ctx.moveTo(688, 92);
    ctx.lineTo(688, 322);
    ctx.stroke();
    ctx.restore();

    // 编钟双音：只保留左、右两面主钟。
    const bells = [
      { lane: 'L', dir: 'left', x: 228, y: 300 },
      { lane: 'R', dir: 'right', x: 772, y: 300 }
    ];

    // 左右钟架
    ctx.save();
    ctx.lineCap = 'round';
    ctx.strokeStyle = '#66462a';
    ctx.lineWidth = 12;
    ctx.beginPath();
    ctx.moveTo(138, 155);
    ctx.lineTo(138, 510);
    ctx.moveTo(862, 155);
    ctx.lineTo(862, 510);
    ctx.moveTo(138, 196);
    ctx.lineTo(316, 196);
    ctx.moveTo(862, 196);
    ctx.lineTo(684, 196);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(240,204,128,0.34)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(148, 170);
    ctx.lineTo(148, 500);
    ctx.moveTo(852, 170);
    ctx.lineTo(852, 500);
    ctx.moveTo(150, 190);
    ctx.lineTo(312, 190);
    ctx.moveTo(850, 190);
    ctx.lineTo(688, 190);
    ctx.stroke();
    ctx.fillStyle = '#d7b461';
    ctx.strokeStyle = '#201712';
    ctx.lineWidth = 1;
    for (const px of [138, 862]) {
      for (const py of [196, 510]) {
        ctx.beginPath();
        ctx.arc(px, py, 6, 0, TAU);
        ctx.fill();
        ctx.stroke();
      }
    }
    ctx.restore();

    // 两侧悬挂绳与顶部匾额
    ctx.save();
    ctx.strokeStyle = 'rgba(217,180,97,0.72)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(228, 197);
    ctx.lineTo(228, 228);
    ctx.moveTo(772, 197);
    ctx.lineTo(772, 228);
    ctx.moveTo(500, 0);
    ctx.lineTo(500, 66);
    ctx.stroke();
    ctx.fillStyle = 'rgba(87,43,32,0.93)';
    ctx.strokeStyle = '#d7b461';
    ctx.lineWidth = 2;
    roundedRectPath(ctx, 432, 66, 136, 42, 8);
    ctx.fill();
    ctx.stroke();
    ctx.globalAlpha = 0.38;
    drawCloud(ctx, 500, 88, 0.26, 'rgba(87,43,32,0.2)', '#f0cc80', 4);
    ctx.globalAlpha = 1;
    drawText(ctx, '编 钟', 500, 88, 20, '#f0cc80', { font: KAI, weight: 700, letterSpacing: '0.22em' });
    ctx.restore();

    // 两面编钟
    for (const bell of bells) {
      const sideGlow = ctx.createRadialGradient(bell.x, bell.y, 8, bell.x, bell.y, 150);
      sideGlow.addColorStop(0, 'rgba(240,204,128,0.15)');
      sideGlow.addColorStop(1, 'rgba(240,204,128,0)');
      ctx.fillStyle = sideGlow;
      ctx.fillRect(bell.x - 155, bell.y - 170, 310, 300);
      const active = this.lastSide === bell.lane && time - this.lastHitAt < 0.7;
      this.drawBell(ctx, bell.x, bell.y, bell.dir, active, time);
      drawText(ctx, bell.lane === 'L' ? '左钟' : '右钟', bell.x, 397, 13,
        'rgba(240,204,128,0.72)', { font: SERIF, weight: 700, letterSpacing: '0.14em' });
    }

    // 左右大印
    drawArrowGlyph(ctx, 'left', 166, 280, 22, 'rgba(240,204,128,0.58)');
    drawText(ctx, '左', 166, 310, 14, 'rgba(240,204,128,0.64)', { font: SERIF, weight: 700 });
    drawArrowGlyph(ctx, 'right', 834, 280, 22, 'rgba(240,204,128,0.58)');
    drawText(ctx, '右', 834, 310, 14, 'rgba(240,204,128,0.64)', { font: SERIF, weight: 700 });

    // 下方香案，补足双钟舞台的空处
    ctx.save();
    ctx.globalAlpha = 0.82;
    ctx.fillStyle = '#4b3021';
    ctx.strokeStyle = 'rgba(217,180,97,0.5)';
    ctx.lineWidth = 1.6;
    roundedRectPath(ctx, 420, 494, 160, 16, 4);
    ctx.fill();
    ctx.stroke();
    ctx.fillRect(436, 510, 9, 42);
    ctx.fillRect(555, 510, 9, 42);
    ctx.strokeStyle = 'rgba(217,180,97,0.35)';
    ctx.beginPath();
    ctx.moveTo(438, 520);
    ctx.lineTo(563, 520);
    ctx.stroke();
    const censer = ctx.createLinearGradient(470, 478, 530, 500);
    censer.addColorStop(0, '#d7b461');
    censer.addColorStop(1, '#7d5a2c');
    ctx.fillStyle = censer;
    ctx.strokeStyle = '#1d1611';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.ellipse(500, 484, 34, 13, 0, 0, TAU);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(470, 482, 8, 0, TAU);
    ctx.arc(530, 482, 8, 0, TAU);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(240,204,128,0.32)';
    ctx.lineWidth = 1.4;
    for (let i = 0; i < 3; i += 1) {
      ctx.beginPath();
      ctx.moveTo(494 + i * 6, 469);
      ctx.quadraticCurveTo(480 + i * 7 + Math.sin(time * 0.8 + i) * 8, 436 - i * 4,
        495 + i * 6 + Math.cos(time * 0.7 + i) * 9, 410 - i * 6);
      ctx.stroke();
    }
    ctx.restore();

    // 收束环与左右箭头
    const notes = this.chart.notes || [];
    for (let i = 0; i < notes.length; i += 1) {
      const note = notes[i];
      if (note.result !== null || note.state !== 'pending') continue;
      const remain = note.time - time;
      if (remain > 2.1 || remain < -0.1) continue;
      const lane = note.lane;
      if (lane !== 'L' && lane !== 'R') continue;
      const target = this.targetFor(note);
      const closeness = clamp(1 - remain / 2.1, 0, 1);
      const radius = lerp(88, 34, easeOut(closeness));
      ctx.save();
      ctx.globalAlpha = 0.2 + closeness * 0.72;
      ctx.strokeStyle = remain < 0.22 ? '#f4e6c6' : '#f2d58e';
      ctx.lineWidth = 1.4 + closeness * 2.3;
      ctx.setLineDash([5, 8]);
      ctx.lineDashOffset = -time * 38;
      ctx.beginPath();
      ctx.arc(target.x, target.y - 4, radius, 0, TAU);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.globalAlpha = 0.24 + closeness * 0.58;
      drawArrowGlyph(ctx, lane === 'L' ? 'left' : 'right',
        target.x + (lane === 'L' ? 64 : -64), target.y + 46,
        14 + closeness * 7, '#f0cc80');
      ctx.restore();
    }

    // 侧幕
    const curtainWave = Math.sin(time * 0.8) * 8;
    ctx.save();
    ctx.fillStyle = 'rgba(111,35,31,0.96)';
    ctx.strokeStyle = 'rgba(217,180,97,0.6)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-30, -20);
    ctx.lineTo(118, -20);
    ctx.quadraticCurveTo(84, 180, 116 + curtainWave, 610);
    ctx.lineTo(-30, 610);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = 'rgba(57,21,20,0.55)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 4; i += 1) {
      ctx.beginPath();
      ctx.moveTo(20 + i * 24, 0);
      ctx.quadraticCurveTo(55 + i * 15 + curtainWave * 0.3, 260, 36 + i * 22, 590);
      ctx.stroke();
    }
    ctx.fillStyle = 'rgba(111,35,31,0.96)';
    ctx.strokeStyle = 'rgba(217,180,97,0.6)';
    ctx.beginPath();
    ctx.moveTo(W + 30, -20);
    ctx.lineTo(W - 118, -20);
    ctx.quadraticCurveTo(W - 84, 180, W - 116 - curtainWave, 610);
    ctx.lineTo(W + 30, 610);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    for (let i = 0; i < 4; i += 1) {
      ctx.beginPath();
      ctx.moveTo(W - 20 - i * 24, 0);
      ctx.quadraticCurveTo(W - 55 - i * 15 - curtainWave * 0.3, 260, W - 36 - i * 22, 590);
      ctx.stroke();
    }
    // 上方帷幔
    ctx.fillStyle = 'rgba(111,35,31,0.9)';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(250, 98, 500, 38);
    ctx.quadraticCurveTo(750, 98, 1000, 0);
    ctx.lineTo(1000, -30);
    ctx.lineTo(0, -30);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    // 舞台落款与灯点
    ctx.save();
    ctx.globalAlpha = 0.52;
    for (let i = 0; i < 5; i += 1) {
      drawLantern(ctx, 128 + (i > 2 ? 744 : 0), 30 + (i % 3) * 18, 0.3,
        Math.sin(time * 1.1 + i) * 0.08, '#c8402f', '#1a1510', '#f0cc80');
    }
    ctx.restore();
  };

  StageRenderer.prototype.drawPuppet = function (ctx, time) {
    const react = this.lastHitAt > 0 ? clamp(1 - (time - this.lastHitAt) / 0.8, 0, 1) : 0;
    const dir = this.lastDir;
    let lean = 0;
    let crouch = 0;
    let lift = 0;
    let armL = 0.55 + Math.sin(time * 1.4) * 0.08;
    let armR = 0.55 - Math.sin(time * 1.4) * 0.08;
    let legSwing = Math.sin(time * 1.8) * 3;
    if (react > 0 && dir) {
      if (dir === 'left') {
        lean = -0.11 * react;
        armL = lerp(armL, 2.05, react);
        armR = lerp(armR, 0.18, react);
        legSwing -= 8 * react;
      } else if (dir === 'right') {
        lean = 0.11 * react;
        armR = lerp(armR, 2.05, react);
        armL = lerp(armL, 0.18, react);
        legSwing += 8 * react;
      } else if (dir === 'up') {
        lift = -13 * react;
        armL = lerp(armL, 2.5, react);
        armR = lerp(armR, 2.5, react);
      } else if (dir === 'down') {
        crouch = 13 * react;
        armL = lerp(armL, 0.17, react);
        armR = lerp(armR, 0.17, react);
      }
    }
    ctx.save();
    ctx.beginPath();
    ctx.rect(349, 159, 302, 273);
    ctx.clip();
    // 纸幕后方的光晕
    const pulse = 0.5 + 0.5 * Math.sin(time * 1.3);
    const paperGlow = ctx.createRadialGradient(500, 285, 15, 500, 285, 220);
    paperGlow.addColorStop(0, 'rgba(255,242,202,0.62)');
    paperGlow.addColorStop(0.6, 'rgba(237,205,147,0.11)');
    paperGlow.addColorStop(1, 'rgba(196,158,101,0)');
    ctx.fillStyle = paperGlow;
    ctx.fillRect(348, 158, 304, 276);

    ctx.translate(500, 344 + crouch + lift);
    ctx.rotate(lean);
    ctx.translate(Math.sin(time * 1.7) * 2, 0);
    const shadow = '#22312a';
    const gold = 'rgba(244,226,186,0.76)';
    const ink = '#18231f';
    // 皮影操作杆
    ctx.strokeStyle = 'rgba(102,69,38,0.55)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(0, -72);
    ctx.lineTo(-34, 136);
    ctx.moveTo(-45, 30);
    ctx.lineTo(42, 151);
    ctx.moveTo(45, 30);
    ctx.lineTo(81, 150);
    ctx.stroke();

    // 腿与脚
    ctx.strokeStyle = shadow;
    ctx.lineWidth = 12;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-19, 62);
    ctx.quadraticCurveTo(-34 + legSwing, 104, -27 + legSwing, 142);
    ctx.moveTo(19, 62);
    ctx.quadraticCurveTo(34 - legSwing, 104, 27 - legSwing, 142);
    ctx.stroke();
    ctx.fillStyle = '#111b17';
    ctx.beginPath();
    ctx.ellipse(-31 + legSwing, 148, 17, 6, -0.25, 0, TAU);
    ctx.ellipse(31 - legSwing, 148, 17, 6, 0.25, 0, TAU);
    ctx.fill();

    // 长袍
    ctx.fillStyle = shadow;
    ctx.strokeStyle = ink;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-34, -58);
    ctx.quadraticCurveTo(-57, 3, -53, 74);
    ctx.quadraticCurveTo(-27, 91, 0, 84);
    ctx.quadraticCurveTo(28, 92, 53, 74);
    ctx.quadraticCurveTo(57, 3, 34, -58);
    ctx.quadraticCurveTo(0, -76, -34, -58);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // 袍上剪纸纹
    ctx.strokeStyle = gold;
    ctx.lineWidth = 1.4;
    for (let side = -1; side <= 1; side += 2) {
      ctx.beginPath();
      ctx.moveTo(side * 10, -35);
      ctx.bezierCurveTo(side * 44, -24, side * 28, -1, side * 14, 3);
      ctx.bezierCurveTo(side * 42, 10, side * 34, 34, side * 10, 27);
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.moveTo(-33, 46);
    ctx.quadraticCurveTo(0, 57, 33, 46);
    ctx.stroke();
    // 腰带
    ctx.fillStyle = '#8a3229';
    ctx.fillRect(-36, 7, 72, 7);
    ctx.strokeStyle = '#d9a441';
    ctx.lineWidth = 1;
    ctx.strokeRect(-36, 7, 72, 7);
    // 袖
    const drawArm = (side, angle) => {
      const sx = side * 31;
      const sy = -42;
      const elbowX = sx + side * Math.sin(angle) * 34;
      const elbowY = sy + Math.cos(angle) * 34;
      const handX = elbowX + side * Math.sin(angle + 0.2) * 32;
      const handY = elbowY + Math.cos(angle + 0.2) * 32;
      ctx.strokeStyle = shadow;
      ctx.lineWidth = 13;
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.quadraticCurveTo(elbowX - side * 5, elbowY - 3, handX, handY);
      ctx.stroke();
      // 长袖
      ctx.fillStyle = shadow;
      ctx.beginPath();
      ctx.moveTo(sx, sy - 7);
      ctx.quadraticCurveTo(elbowX, elbowY - 14, handX + side * 7, handY + 20);
      ctx.quadraticCurveTo(elbowX + side * 6, handY - 2, sx, sy + 8);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = ink;
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.fillStyle = '#d7b461';
      ctx.beginPath();
      ctx.arc(handX, handY, 4.4, 0, TAU);
      ctx.fill();
      ctx.strokeStyle = shadow;
      ctx.lineWidth = 1;
      ctx.stroke();
    };
    drawArm(-1, armL);
    drawArm(1, armR);

    // 头
    ctx.save();
    ctx.translate(0, -79 + Math.sin(time * 1.7) * 1.3);
    ctx.fillStyle = shadow;
    ctx.strokeStyle = ink;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(0, 0, 24, 28, -0.03, 0, TAU);
    ctx.fill();
    ctx.stroke();
    // 发髻与冠
    ctx.fillStyle = '#101a16';
    ctx.beginPath();
    ctx.arc(-2, -27, 15, Math.PI, TAU);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#b34436';
    ctx.beginPath();
    ctx.moveTo(-18, -30);
    ctx.quadraticCurveTo(-4, -57, 19, -32);
    ctx.lineTo(11, -24);
    ctx.quadraticCurveTo(-2, -41, -13, -23);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#d7b461';
    ctx.lineWidth = 1;
    ctx.stroke();
    // 侧脸
    ctx.fillStyle = 'rgba(243,226,188,0.75)';
    ctx.beginPath();
    ctx.moveTo(17, -5);
    ctx.quadraticCurveTo(29, 2, 35, 9);
    ctx.quadraticCurveTo(23, 13, 14, 12);
    ctx.closePath();
    ctx.fill();
    // 眼
    ctx.fillStyle = '#f4e6c6';
    ctx.beginPath();
    ctx.ellipse(10, -2, 5.2, 2.2, 0.08, 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#14201a';
    ctx.beginPath();
    ctx.arc(12, -2, 1.5, 0, TAU);
    ctx.fill();
    // 耳坠
    ctx.strokeStyle = '#d7b461';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(-21, 5);
    ctx.quadraticCurveTo(-30, 17, -24, 26);
    ctx.stroke();
    ctx.restore();

    // 领口
    ctx.strokeStyle = gold;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(-22, -51);
    ctx.quadraticCurveTo(0, -32, 22, -51);
    ctx.stroke();
    ctx.restore();
    // 顶部和底部的纸面泛光
    ctx.save();
    const vignette = ctx.createLinearGradient(0, 158, 0, 435);
    vignette.addColorStop(0, 'rgba(60,37,20,0.28)');
    vignette.addColorStop(0.18, 'rgba(60,37,20,0)');
    vignette.addColorStop(0.8, 'rgba(60,37,20,0)');
    vignette.addColorStop(1, 'rgba(60,37,20,0.3)');
    ctx.fillStyle = vignette;
    ctx.fillRect(348, 158, 304, 276);
    ctx.restore();
  };

  StageRenderer.prototype.drawBell = function (ctx, x, y, direction, active, time) {
    const swingBase = active ? Math.sin(time * 24) * 0.09 * Math.max(0, 1 - (time - this.lastHitAt) / 0.7) : 0;
    ctx.save();
    ctx.translate(x, y - 38);
    ctx.rotate(swingBase);
    // 悬挂绳
    ctx.strokeStyle = 'rgba(217,180,97,0.76)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, -34);
    ctx.lineTo(0, 0);
    ctx.stroke();
    // 钟体
    const bronze = ctx.createLinearGradient(-46, 0, 50, 72);
    bronze.addColorStop(0, '#b58b47');
    bronze.addColorStop(0.45, '#8d6a35');
    bronze.addColorStop(1, '#5d4424');
    ctx.fillStyle = bronze;
    ctx.strokeStyle = '#171e1a';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(-22, 0);
    ctx.quadraticCurveTo(-43, 25, -49, 61);
    ctx.quadraticCurveTo(-28, 55, -20, 72);
    ctx.quadraticCurveTo(0, 64, 20, 72);
    ctx.quadraticCurveTo(28, 55, 49, 61);
    ctx.quadraticCurveTo(43, 25, 22, 0);
    ctx.quadraticCurveTo(0, -8, -22, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // 高光
    ctx.strokeStyle = 'rgba(244,230,198,0.35)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(-28, 9);
    ctx.quadraticCurveTo(-37, 31, -33, 53);
    ctx.moveTo(29, 9);
    ctx.quadraticCurveTo(36, 31, 32, 52);
    ctx.stroke();
    // 铭文
    ctx.strokeStyle = 'rgba(240,204,128,0.66)';
    ctx.lineWidth = 1.2;
    for (let i = 0; i < 3; i += 1) {
      ctx.beginPath();
      ctx.moveTo(-17 + i * 8, 42);
      ctx.quadraticCurveTo(-9 + i * 8, 48, -3 + i * 8, 43);
      ctx.stroke();
    }
    // 钟口
    ctx.strokeStyle = 'rgba(28,22,15,0.8)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-23, 68);
    ctx.quadraticCurveTo(0, 59, 23, 68);
    ctx.stroke();
    // 方向印
    ctx.fillStyle = active ? 'rgba(240,204,128,0.92)' : 'rgba(240,204,128,0.18)';
    ctx.beginPath();
    ctx.arc(0, 45, 18, 0, TAU);
    ctx.fill();
    drawArrowGlyph(ctx, direction, 0, 45, 13, active ? '#4a3a20' : '#e4c67c');
    ctx.restore();
    // 固定律动圈
    ctx.save();
    ctx.globalAlpha = active ? 0.9 : 0.26;
    ctx.strokeStyle = active ? '#f0cc80' : 'rgba(240,204,128,0.6)';
    ctx.lineWidth = active ? 2.2 : 1.2;
    ctx.setLineDash([3, 8]);
    ctx.beginPath();
    ctx.arc(x, y - 4, 58 + (active ? 7 : 0), 0, TAU);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();
  };

  /* =========================================================
   * 应用状态 / 存档 / DOM
   * ========================================================= */
  const LEVELS = window.JIELING.Levels || [];
  const Tools = window.JIELING.LevelTools;
  const audio = new window.JIELING.AudioEngine();
  const STORAGE_SETTINGS = 'jieling.settings.v1';
  const STORAGE_PROGRESS = 'jieling.progress.v1';
  const CN_NUMBERS = ['一', '二', '三', '四', '五'];
  const GOOD_CREDIT = 0.8;

  function readStorage(key, fallback) {
    try {
      const raw = window.localStorage.getItem(key);
      if (!raw) return fallback;
      const parsed = JSON.parse(raw);
      return parsed === null || parsed === undefined ? fallback : parsed;
    } catch (error) {
      return fallback;
    }
  }

  function writeStorage(key, value) {
    try {
      window.localStorage.setItem(key, JSON.stringify(value));
    } catch (error) {
      // 无痕模式或空间不足时，游戏仍可运行，只是不保存进度。
    }
  }

  function loadProgress() {
    const raw = readStorage(STORAGE_PROGRESS, {});
    const clean = {};
    if (!raw || typeof raw !== 'object') return clean;
    for (const level of LEVELS) {
      const item = raw[level.id];
      if (!item || typeof item !== 'object') continue;
      clean[level.id] = {
        score: Math.max(0, Math.round(Number(item.score) || 0)),
        accuracy: clamp(Number(item.accuracy) || 0, 0, 100),
        grade: typeof item.grade === 'string' ? item.grade.slice(0, 1) : 'D',
        title: typeof item.title === 'string' ? item.title : '有板有眼',
        bestCombo: Math.max(0, Math.round(Number(item.bestCombo) || 0)),
        completedAt: Number(item.completedAt) || 0
      };
    }
    return clean;
  }

  function loadSettings() {
    const raw = readStorage(STORAGE_SETTINGS, {});
    const source = raw && typeof raw === 'object' ? raw : {};
    return {
      calibrationMs: clamp(Math.round(Number(source.calibrationMs) || 0), -150, 150),
      muted: !!source.muted,
      volume: clamp(Number(source.volume) || 0.82, 0, 1)
    };
  }

  const state = {
    screen: 'menu',
    progress: loadProgress(),
    settings: loadSettings(),
    selected: null,
    chart: null,
    stage: null,
    session: null,
    result: null,
    raf: 0,
    starting: false,
    startToken: 0,
    tutorialOpen: false,
    openModal: null,
    returnFocus: null,
    calibration: {
      open: false,
      running: false,
      total: 8,
      count: 0,
      median: null,
      timer: 0
    },
    toastTimer: 0,
    flashTimer: 0,
    keyboardActionAt: 0
  };

  audio.setVolume(state.settings.volume);
  audio.setMuted(state.settings.muted);
  audio.setCalibration(state.settings.calibrationMs);

  const dom = {
    app: $('.app'),
    body: document.body,
    menu: $('#screen-menu'),
    select: $('#screen-select'),
    game: $('#screen-game'),
    result: $('#screen-result'),
    levelGrid: $('#level-grid'),
    menuProgress: $('#menu-progress'),
    stageFrame: $('#stage-frame'),
    canvas: $('#game-canvas'),
    touchDeck: $('#touch-deck'),
    gameHint: $('#game-hint'),
    hudSeal: $('#hud-seal'),
    hudTitle: $('#hud-title'),
    hudChapter: $('#hud-chapter'),
    hudScore: $('#hud-score'),
    hudCombo: $('#hud-combo'),
    hudAccuracy: $('#hud-accuracy'),
    progressFill: $('#progress-fill'),
    progressMarker: $('#progress-marker'),
    countIn: $('#count-in'),
    holdCue: $('#hold-cue'),
    holdCueKicker: $('#hold-cue-kicker'),
    holdCueWord: $('#hold-cue-word'),
    holdCueFill: $('#hold-cue-fill'),
    judgementLayer: $('#judgement-layer'),
    timingLegend: $('#timing-legend'),
    comboBadge: $('#combo-badge'),
    comboBadgeNumber: $('#combo-badge-number'),
    stageFlash: $('#stage-flash'),
    stageBigNote: $('#stage-big-note'),
    tutorialOverlay: $('#tutorial-overlay'),
    tutorialArt: $('#tutorial-art'),
    tutChapter: $('#tut-chapter'),
    tutTitle: $('#tut-title'),
    tutSub: $('#tut-sub'),
    tutSteps: $('#tut-steps'),
    tutBpm: $('#tut-bpm'),
    tutDuration: $('#tut-duration'),
    tutControl: $('#tut-control'),
    tutWindow: $('#tut-window'),
    tutTip: $('#tut-tip'),
    btnTutorialBack: $('#btn-tutorial-back'),
    btnTutorialStart: $('#btn-tutorial-start'),
    resultChapter: $('#result-chapter'),
    resultGrade: $('#result-grade'),
    resultHeading: $('#result-heading'),
    resultSub: $('#result-sub'),
    resultScore: $('#result-score'),
    resultPerfect: $('#result-perfect'),
    resultGood: $('#result-good'),
    resultMiss: $('#result-miss'),
    resultAccuracy: $('#result-accuracy'),
    resultCombo: $('#result-combo'),
    resultCalibration: $('#result-calibration'),
    resultUnlock: $('#result-unlock'),
    resultNewBest: $('#result-newbest'),
    resultConfetti: $('#result-confetti'),
    btnResultSelect: $('#btn-result-select'),
    btnResultRetry: $('#btn-result-retry'),
    btnResultNext: $('#btn-result-next'),
    calibrationOverlay: $('#calibration-overlay'),
    calibrationPad: $('#calibration-pad'),
    calibrationPadMessage: $('#cal-pad-message'),
    calibrationCount: $('#calibration-count'),
    calibrationMedian: $('#calibration-median'),
    calibrationOffsetLabel: $('#calibration-offset-label'),
    calibrationRange: $('#calibration-range'),
    calibrationStart: $('#btn-calibration-start'),
    calibrationSave: $('#btn-calibration-save'),
    helpOverlay: $('#help-overlay'),
    toast: $('#toast'),
    a11yStatus: $('#a11y-status')
  };

  const soundButtons = [$('#btn-sound-select'), $('#btn-sound-game')].filter(Boolean);

  function durationOf(level) {
    return (level.countIn + level.bars * 4 + (level.tailBeats || 0)) * 60 / level.bpm;
  }

  function syncTimingLegend(level) {
    if (!level) return;
    const windows = level.windows || Tools.WINDOWS;
    if (dom.timingLegend) {
      dom.timingLegend.innerHTML = '<span class="perfect-dot"></span>Perfect ±' + windows.perfect +
        'ms <span class="good-dot"></span>Good ±' + windows.good + 'ms' +
        (level.holdGrace ? ' <span class="grace-note">松手缓冲 ' + Math.round(level.holdGrace * 1000) + 'ms</span>' : '');
    }
    if (dom.tutWindow) {
      dom.tutWindow.textContent = 'Perfect ±' + windows.perfect + ' ms / Good ±' + windows.good + ' ms' +
        (level.holdGrace ? ' / 松手缓冲 ' + Math.round(level.holdGrace * 1000) + ' ms' : '');
    }
  }

  // 所有关卡共用的顶部节拍提示。内部 DOM id 沿用 hold-cue，但现已覆盖五关。
  function setPadCue(action, show, now) {
    if (!dom.touchDeck) return;
    const pads = dom.touchDeck.querySelectorAll('.pad');
    pads.forEach((pad) => {
      const isTarget = !!show && pad.dataset.action === action;
      pad.classList.toggle('is-cue', isTarget);
      pad.classList.toggle('is-now', !!(isTarget && now));
    });
  }

  function hideTimingCue() {
    if (dom.holdCue) {
      dom.holdCue.hidden = true;
      dom.holdCue.classList.remove('is-soon', 'is-urgent', 'is-now');
      dom.holdCue.dataset.mode = '';
      dom.holdCue.dataset.signature = '';
    }
    if (dom.holdCueFill) dom.holdCueFill.style.width = '0%';
    if (dom.touchDeck) {
      dom.touchDeck.querySelectorAll('.pad.is-cue, .pad.is-now').forEach((pad) => {
        pad.classList.remove('is-cue', 'is-now');
      });
    }
  }

  function cueCopy(level, note, mode) {
    const arrow = (note.lane === 'L' || note.dir === 'left') ? '←' : '→';
    if (level.id === 1) {
      if (mode === 'now') return { kicker: '就是这一拍', word: '击！', action: 'tap' };
      if (mode === 'urgent') return { kicker: '鼓点到了', word: '要落槌了', action: 'tap' };
      return { kicker: '听准鼓心', word: '准备击鼓', action: 'tap' };
    }
    if (level.id === 2) {
      const label = note.lane === 'L' ? '左莲' : '右莲';
      if (mode === 'now') return { kicker: '就是这一拍', word: arrow + ' ' + label + '！', action: note.lane === 'L' ? 'left' : 'right' };
      if (mode === 'urgent') return { kicker: '水纹动了', word: '快接' + label, action: note.lane === 'L' ? 'left' : 'right' };
      return { kicker: '下一朵莲花', word: '准备接' + label, action: note.lane === 'L' ? 'left' : 'right' };
    }
    if (level.id === 3) {
      if (mode === 'now') return { kicker: '就是这一拍', word: '按！按住', action: 'hold' };
      if (mode === 'urgent') return { kicker: '花灯到了', word: '要按了', action: 'hold' };
      return { kicker: '看准灯串', word: '准备按住', action: 'hold' };
    }
    if (level.id === 4) {
      const label = note.lane === 'L' ? '左桨' : '右桨';
      if (mode === 'now') return { kicker: '就是这一桨', word: arrow + ' ' + label + '！', action: note.lane === 'L' ? 'left' : 'right' };
      if (mode === 'urgent') return { kicker: '鼓点催桨', word: '快划' + label, action: note.lane === 'L' ? 'left' : 'right' };
      return { kicker: '听鼓落桨', word: '准备划' + label, action: note.lane === 'L' ? 'left' : 'right' };
    }
    // 第五关：左右两钟
    const bell = note.lane === 'L' ? '左钟' : '右钟';
    if (mode === 'now') return { kicker: '就是这一声', word: arrow + ' 按！', action: note.lane === 'L' ? 'left' : 'right' };
    if (mode === 'urgent') return { kicker: '听准左右', word: '快敲' + bell, action: note.lane === 'L' ? 'left' : 'right' };
    return { kicker: '下一声编钟', word: '准备敲' + bell, action: note.lane === 'L' ? 'left' : 'right' };
  }

  function updateTimingCue(s, now) {
    if (!dom.holdCue) return;
    if (!s || !s.active || s.finished || s.tutorialOpen || s.activeHold) {
      hideTimingCue();
      return;
    }
    const next = s.notes.find((note) => note.state === 'pending');
    if (!next) {
      hideTimingCue();
      return;
    }
    const remain = next.time - now;
    const goodSec = (s.chart.windows.good || 100) / 1000;
    const leadSec = s.level.id === 3 ? 1.8 : 1.25;
    if (remain > leadSec || remain < -goodSec) {
      hideTimingCue();
      return;
    }
    let mode = 'soon';
    if (Math.abs(remain) <= goodSec) mode = 'now';
    else if (remain <= 0.6) mode = 'urgent';
    const info = cueCopy(s.level, next, mode);
    dom.holdCue.hidden = false;
    const signature = mode + '|' + info.action + '|' + info.kicker + '|' + info.word;
    if (dom.holdCue.dataset.signature !== signature) {
      dom.holdCue.dataset.signature = signature;
      dom.holdCue.dataset.mode = mode;
      dom.holdCue.classList.remove('is-soon', 'is-urgent', 'is-now');
      dom.holdCue.classList.add('is-' + mode);
      dom.holdCueKicker.textContent = info.kicker;
      dom.holdCueWord.textContent = info.word;
    }
    const fill = clamp(1 - Math.max(remain, 0) / leadSec, 0, 1);
    dom.holdCueFill.style.width = (fill * 100).toFixed(1) + '%';
    setPadCue(info.action, remain <= 0.85 || Math.abs(remain) <= goodSec, mode === 'now');
  }

  function getLevel(levelId) {
    return LEVELS.find((level) => level.id === levelId) || null;
  }

  function showToast(message) {
    if (!dom.toast) return;
    dom.toast.textContent = message;
    dom.toast.classList.add('show');
    window.clearTimeout(state.toastTimer);
    state.toastTimer = window.setTimeout(() => dom.toast.classList.remove('show'), 3200);
  }

  function announce(message) {
    if (!dom.a11yStatus) return;
    dom.a11yStatus.textContent = '';
    window.setTimeout(() => {
      dom.a11yStatus.textContent = message;
    }, 20);
  }

  async function ensureAudio(showError) {
    try {
      const ready = await audio.unlock();
      if (!ready && showError) showToast('浏览器没有开启声音，请点击页面后再试。');
      updateSoundButtons();
      return ready;
    } catch (error) {
      if (showError) showToast('声音没有启动，请检查浏览器的自动播放设置。');
      return false;
    }
  }

  function updateSoundButtons() {
    const on = !state.settings.muted;
    for (const button of soundButtons) {
      button.textContent = on ? '声' : '静';
      button.setAttribute('aria-pressed', String(on));
      button.setAttribute('aria-label', on ? '静音' : '开启声音');
      button.title = on ? '静音' : '开启声音';
      button.classList.toggle('is-muted', !on);
    }
  }

  function toggleSound() {
    ensureAudio(false);
    state.settings.muted = !state.settings.muted;
    audio.setMuted(state.settings.muted);
    writeStorage(STORAGE_SETTINGS, state.settings);
    updateSoundButtons();
    if (!state.settings.muted) {
      window.setTimeout(() => {
        audio.playUIClick();
      }, 70);
      showToast('声音已开启');
    } else {
      showToast('已静音');
    }
  }

  function firstUserGesture() {
    ensureAudio(false);
  }

  /* =========================================================
   * 屏幕切换与选关
   * ========================================================= */
  function showScreen(name) {
    const map = { menu: dom.menu, select: dom.select, game: dom.game, result: dom.result };
    for (const key of Object.keys(map)) {
      const screen = map[key];
      if (!screen) continue;
      const active = key === name;
      screen.hidden = !active;
      screen.classList.toggle('is-active', active);
      screen.classList.remove('is-entering');
      if (active) {
        // 强制一次布局，让入场动效重新播放。
        void screen.offsetWidth;
        screen.classList.add('is-entering');
      }
    }
    state.screen = name;
    dom.body.classList.toggle('screen-locked', name === 'game');
    const active = map[name];
    if (document.activeElement && document.activeElement !== document.body && active && !active.contains(document.activeElement)) {
      try { document.activeElement.blur(); } catch (error) { /* 忽略 */ }
    }
    // 切换屏幕时焦点/scrollIntoView 可能改变页面滚动位置，补两次归零。
    window.scrollTo(0, 0);
    window.requestAnimationFrame(() => window.scrollTo(0, 0));
    window.setTimeout(() => window.scrollTo(0, 0), 120);
    if (name === 'menu') updateMenuProgress();
    if (name === 'select') renderLevelGrid();
  }

  function updateMenuProgress() {
    const cleared = LEVELS.filter((level) => !!state.progress[level.id]).length;
    if (!cleared) {
      dom.menuProgress.textContent = '尚无战绩 · 从立春开始';
      return;
    }
    if (cleared === LEVELS.length) {
      const last = state.progress[5];
      dom.menuProgress.textContent = '五时节已全部点亮' + (last ? ' · 最佳 ' + last.grade : '');
      return;
    }
    dom.menuProgress.textContent = '已通 ' + cleared + ' / 5 节 · 下一时节待启';
  }

  function renderLevelGrid() {
    if (!dom.levelGrid) return;
    const difficultyDots = (value) => {
      let html = '';
      for (let i = 1; i <= 5; i += 1) html += '<i class="' + (i <= value ? 'on' : '') + '"></i>';
      return '<span class="card-stars" aria-hidden="true">' + html + '</span>';
    };
    dom.levelGrid.innerHTML = LEVELS.map((level) => {
      const unlocked = Tools.isUnlocked(level.id, state.progress);
      const best = state.progress[level.id];
      const cover = level.cover
        ? '<img class="card-cover" src="' + level.cover + '" alt="" loading="lazy" draggable="false">'
        : '';
      const glyphHidden = level.cover ? ' hidden' : '';
      const motif = level.cover ? '' : '<span class="card-motif" aria-hidden="true"></span>';
      const lock = unlocked ? '' : '<span class="card-lock"><b>锁</b><span>完成上一关后解锁</span></span>';
      const grade = unlocked && best ? '<span class="card-grade" aria-label="最佳评级 ' + best.grade + '">' + best.grade + '</span>' : '';
      const cardStyle = '--card-sky:' + level.palette.sky + ';--card-sky2:' + level.palette.sky2 + ';--card-accent:' + level.palette.primary + ';--card-glow:' + level.palette.accent + ';';
      const actionLabel = unlocked ? (best ? '再次游玩' : '进入关卡') : '尚未解锁';
      return '' +
        '<button class="level-card" type="button" data-level="' + level.id + '" ' +
        (unlocked ? '' : 'disabled ') + 'aria-label="第' + CN_NUMBERS[level.id - 1] + '关 ' + level.title + '，' + actionLabel + '" style="' + cardStyle + '">' +
          '<span class="card-visual">' +
            cover +
            '<span class="card-glyph"' + glyphHidden + '>' + level.seal + '</span>' +
            motif +
            '<span class="card-chapter">' + level.chapter + '</span>' +
            '<span class="card-index">' + CN_NUMBERS[level.id - 1] + '</span>' +
            grade +
            lock +
          '</span>' +
          '<span class="card-info">' +
            '<h3>' + level.title + '</h3>' +
            '<p>' + level.subtitle + '</p>' +
            '<span class="card-meta">' +
              '<span>' + level.bpm + ' BPM · ' + Tools.formatDuration(durationOf(level)) + '</span>' +
              difficultyDots(level.difficulty) +
            '</span>' +
          '</span>' +
        '</button>';
    }).join('');
    $$('.card-cover', dom.levelGrid).forEach((img) => {
      img.addEventListener('error', () => {
        const visual = img.closest('.card-visual');
        const glyph = visual ? $('.card-glyph', visual) : null;
        if (glyph) glyph.hidden = false;
        img.remove();
      });
    });
  }

  function levelNumber(level) {
    return '第' + CN_NUMBERS[level.id - 1] + '关';
  }

  function resetHud(level) {
    dom.hudSeal.textContent = level.seal;
    dom.hudTitle.textContent = level.title;
    dom.hudChapter.textContent = level.chapter + ' · ' + levelNumber(level);
    dom.hudScore.textContent = '0';
    dom.hudCombo.textContent = '0';
    dom.hudAccuracy.textContent = '100.0%';
    dom.progressFill.style.width = '0%';
    dom.progressMarker.style.left = '0%';
    dom.judgementLayer.innerHTML = '';
    dom.comboBadge.classList.remove('show');
    dom.comboBadgeNumber.textContent = '0';
    dom.countIn.classList.remove('show');
    dom.countIn.innerHTML = '';
    hideTimingCue();
    syncTimingLegend(level);
    dom.stageBigNote.classList.remove('show');
    dom.gameHint.textContent = level.controlHint + ' · 听四拍后落手';
  }

  function renderTouchDeck(level) {
    const deck = dom.touchDeck;
    deck.innerHTML = '';
    const button = (action, main, small, extraClass, aria) => {
      const el = document.createElement('button');
      el.type = 'button';
      el.className = 'pad ' + (extraClass || '');
      el.dataset.action = action;
      el.setAttribute('aria-label', aria || main);
      const strong = document.createElement('strong');
      strong.textContent = main;
      const span = document.createElement('small');
      span.textContent = small;
      el.appendChild(strong);
      el.appendChild(span);
      return el;
    };
    if (level.judgeType === 'tap') {
      deck.appendChild(button('tap', '击鼓', '空格 / 点击画面', 'pad-wide'));
    } else if (level.judgeType === 'lane') {
      if (level.id === 5) {
        deck.appendChild(button('left', '← 左钟', '按 ← / A', 'pad-pair', '敲左钟'));
        deck.appendChild(button('right', '右钟 →', '按 → / D', 'pad-pair', '敲右钟'));
      } else {
        deck.appendChild(button('left', '← 左莲', '按 ← 或点左叶', 'pad-pair', '采集左莲'));
        deck.appendChild(button('right', '右莲 →', '按 → 或点右叶', 'pad-pair', '采集右莲'));
      }
    } else if (level.judgeType === 'hold') {
      deck.appendChild(button('hold', '花灯 · 按住', '长按 / 连续轻打', 'pad-hold', '按住花灯引路'));
    } else if (level.judgeType === 'alternate') {
      deck.appendChild(button('left', '左边桨', '按 ← / A', 'pad-pair', '划左桨'));
      deck.appendChild(button('right', '右边桨', '按 → / D', 'pad-pair', '划右桨'));
    } else if (level.judgeType === 'direction') {
      const dpad = document.createElement('div');
      dpad.className = 'dpad';
      for (const dir of ['up', 'left', 'right', 'down']) {
        const el = button(dir, { up: '↑', down: '↓', left: '←', right: '→' }[dir],
          '', 'pad pad-' + dir, { up: '敲上方编钟', down: '敲下方编钟', left: '敲左方编钟', right: '敲右方编钟' }[dir]);
        el.className = 'pad pad-' + dir;
        dpad.appendChild(el);
      }
      deck.appendChild(dpad);
    }
  }

  function fillTutorial(level) {
    const chart = state.chart;
    const fallback = '' +
      '<div class="tutorial-art-fallback">' +
        '<b>' + level.seal + '</b>' +
        '<span class="art-ring ring-a"></span>' +
        '<span class="art-ring ring-b"></span>' +
        '<span class="art-cloud"></span>' +
      '</div>';
    dom.tutorialArt.style.setProperty('--teal', level.palette.secondary);
    if (level.cover) {
      dom.tutorialArt.innerHTML = '<img src="' + level.cover + '" alt="' + (level.coverAlt || level.title) + '手绘插画" draggable="false">';
      const img = $('img', dom.tutorialArt);
      if (img) {
        img.addEventListener('error', () => {
          dom.tutorialArt.innerHTML = fallback;
        });
      }
    } else {
      dom.tutorialArt.innerHTML = fallback;
    }
    dom.tutChapter.textContent = level.chapter + ' · ' + levelNumber(level);
    dom.tutTitle.textContent = level.tutorial.title;
    dom.tutSub.textContent = level.subtitle;
    dom.tutSteps.innerHTML = level.tutorial.steps.map((step) => '<li>' + step + '</li>').join('');
    dom.tutBpm.textContent = level.bpm + ' BPM';
    dom.tutDuration.textContent = Tools.formatDuration(chart ? chart.duration : durationOf(level));
    dom.tutControl.textContent = level.controlHint;
    syncTimingLegend(level);
    dom.tutTip.textContent = level.tutorial.tip;
    dom.btnTutorialStart.disabled = false;
    dom.btnTutorialStart.textContent = '听四拍，开始';
    dom.btnTutorialBack.disabled = false;
  }

  function openLevel(level, options) {
    const opt = options || {};
    if (!level) return;
    cleanupRound();
    ensureAudio(false);
    state.startToken += 1;
    state.selected = level;
    state.chart = Tools.prepareLevel(level);
    state.result = null;
    dom.tutorialOverlay.hidden = true;
    state.tutorialOpen = false;
    showScreen('game');
    resetHud(level);
    renderTouchDeck(level);
    dom.touchDeck.querySelectorAll('.pad').forEach((pad) => {
      pad.classList.remove('is-active');
    });
    // 此时 screen 已取消 hidden，可安全测量画布尺寸。
    state.stage = new StageRenderer(dom.canvas, state.chart);
    state.stage.resize();
    state.stage.renderPreview(1.4);
    fillTutorial(level);
    const layoutRedraw = () => {
      if (!state.stage || state.screen !== 'game') return;
      state.stage.resize();
      if (!state.session || !state.session.active) state.stage.renderPreview(1.6);
    };
    window.requestAnimationFrame(layoutRedraw);

    if (opt.autoStart) {
      window.setTimeout(() => {
        if (state.screen === 'game' && state.selected === level) beginRound();
      }, 90);
    } else {
      dom.tutorialOverlay.hidden = false;
      state.tutorialOpen = true;
      window.setTimeout(() => {
        if (state.tutorialOpen) dom.btnTutorialStart.focus({ preventScroll: true });
      }, 90);
    }
  }

  function showSelect() {
    cleanupRound();
    state.selected = null;
    state.chart = null;
    state.stage = null;
    dom.tutorialOverlay.hidden = true;
    state.tutorialOpen = false;
    showScreen('select');
  }

  /* =========================================================
   * 弹窗 / 校准 / 说明
   * ========================================================= */
  function focusableIn(container) {
    if (!container) return [];
    return $$('button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])', container)
      .filter((el) => !el.disabled && el.offsetParent !== null);
  }

  function openModal(kind, overlay, initialFocus) {
    if (state.openModal === 'calibration' && kind !== 'calibration') closeCalibration(false);
    if (state.openModal === 'help' && kind !== 'help') closeHelp(false);
    state.returnFocus = document.activeElement;
    state.openModal = kind;
    overlay.hidden = false;
    dom.body.classList.add('modal-open');
    dom.app.inert = true;
    window.setTimeout(() => {
      const target = initialFocus || focusableIn(overlay)[0];
      if (target) target.focus({ preventScroll: true });
    }, 30);
  }

  function closeModalShell(kind, overlay, restoreFocus) {
    if (state.openModal !== kind) return false;
    overlay.hidden = true;
    state.openModal = null;
    dom.body.classList.remove('modal-open');
    dom.app.inert = false;
    if (restoreFocus !== false && state.returnFocus && typeof state.returnFocus.focus === 'function') {
      try { state.returnFocus.focus({ preventScroll: true }); } catch (error) { /* 忽略 */ }
    }
    state.returnFocus = null;
    return true;
  }

  function openCalibration() {
    ensureAudio(false);
    if (state.openModal === 'help') closeHelp(false);
    state.calibration.open = true;
    state.calibration.running = false;
    state.calibration.count = 0;
    state.calibration.median = null;
    window.clearTimeout(state.calibration.timer);
    dom.calibrationRange.value = String(state.settings.calibrationMs);
    dom.calibrationCount.textContent = '0 / 8';
    dom.calibrationMedian.textContent = '—';
    dom.calibrationPadMessage.textContent = '先点“开始 8 拍”';
    dom.calibrationStart.textContent = '开始 8 拍';
    dom.calibrationStart.disabled = false;
    dom.calibrationPad.classList.remove('is-listening');
    updateCalibrationLabels();
    openModal('calibration', dom.calibrationOverlay, dom.calibrationStart);
  }

  function stopCalibrationTimer() {
    window.clearTimeout(state.calibration.timer);
    state.calibration.timer = 0;
  }

  function closeCalibration(restoreFocus) {
    if (!state.calibration.open) return;
    state.calibration.open = false;
    state.calibration.running = false;
    stopCalibrationTimer();
    audio.stopCalibration();
    audio.setCalibration(state.settings.calibrationMs);
    dom.calibrationPad.classList.remove('is-listening');
    closeModalShell('calibration', dom.calibrationOverlay, restoreFocus);
  }

  function updateCalibrationLabels() {
    const value = clamp(Math.round(Number(dom.calibrationRange.value) || 0), -150, 150);
    dom.calibrationOffsetLabel.textContent = formatSigned(value);
    if (!state.calibration.running) {
      dom.calibrationRange.style.setProperty('--offset', value);
    }
  }

  function renderCalibrationProgress(sample) {
    state.calibration.count = sample.count;
    dom.calibrationCount.textContent = sample.count + ' / ' + state.calibration.total;
    if (sample.median !== null && sample.median !== undefined) {
      state.calibration.median = sample.median;
      dom.calibrationMedian.textContent = formatSigned(sample.median);
      dom.calibrationRange.value = String(clamp(Math.round(sample.median), -150, 150));
      updateCalibrationLabels();
    }
  }

  async function startCalibrationRun() {
    if (!state.calibration.open) return;
    await ensureAudio(true);
    if (!state.calibration.open) {
      audio.stopCalibration();
      return;
    }
    try {
      state.calibration.total = 8;
      state.calibration.count = 0;
      state.calibration.median = null;
      dom.calibrationStart.disabled = true;
      dom.calibrationStart.textContent = '听着木鱼声…';
      dom.calibrationCount.textContent = '0 / 8';
      dom.calibrationMedian.textContent = '—';
      dom.calibrationPadMessage.textContent = '听到木鱼声，轻点鼓面或按空格';
      dom.calibrationPad.classList.add('is-listening');
      const info = await audio.startCalibration(state.calibration.total);
      if (!state.calibration.open) {
        audio.stopCalibration();
        return;
      }
      state.calibration.running = true;
      const waitMs = info.firstClickInMs + (info.count - 1) * info.interval * 1000 + 500;
      stopCalibrationTimer();
      state.calibration.timer = window.setTimeout(() => {
        finishCalibrationRun();
      }, Math.max(1600, waitMs));
      dom.calibrationPad.focus({ preventScroll: true });
    } catch (error) {
      state.calibration.running = false;
      dom.calibrationStart.disabled = false;
      dom.calibrationStart.textContent = '重新开始';
      dom.calibrationPad.classList.remove('is-listening');
      dom.calibrationPadMessage.textContent = '音频未启动，请再试一次';
      showToast('校准需要浏览器声音权限。');
    }
  }

  function handleCalibrationTap(eventTimestamp) {
    if (!state.calibration.open || !state.calibration.running) return;
    const sample = audio.tapCalibration(eventTimestamp);
    if (!sample) return;
    renderCalibrationProgress(sample);
    dom.calibrationPadMessage.textContent = sample.count < sample.total
      ? '第 ' + sample.count + ' 次已记录 · 继续听'
      : '采样完成，可保存或微调';
    if (sample.count >= sample.total) finishCalibrationRun();
  }

  function finishCalibrationRun() {
    if (!state.calibration.running) return;
    state.calibration.running = false;
    stopCalibrationTimer();
    const result = audio.getCalibrationResult();
    audio.stopCalibration();
    state.calibration.median = result.median;
    dom.calibrationPad.classList.remove('is-listening');
    dom.calibrationStart.disabled = false;
    dom.calibrationStart.textContent = result.count > 0 ? '再测一次' : '重新开始';
    dom.calibrationCount.textContent = result.count + ' / ' + state.calibration.total;
    dom.calibrationMedian.textContent = result.median === null ? '—' : formatSigned(result.median);
    if (result.count > 0 && result.median !== null) {
      dom.calibrationRange.value = String(clamp(Math.round(result.median), -150, 150));
      updateCalibrationLabels();
      dom.calibrationPadMessage.textContent = '已记录 ' + result.count + ' 次 · 中位数 ' + formatSigned(result.median);
    } else {
      dom.calibrationPadMessage.textContent = '没有采到有效敲击，请再试一次';
    }
  }

  function saveCalibration() {
    if (state.calibration.running) finishCalibrationRun();
    const value = clamp(Math.round(Number(dom.calibrationRange.value) || 0), -150, 150);
    state.settings.calibrationMs = value;
    audio.setCalibration(value);
    writeStorage(STORAGE_SETTINGS, state.settings);
    closeCalibration(true);
    showToast('输入补偿已保存：' + formatSigned(value));
  }

  function openHelp() {
    if (state.openModal === 'calibration') closeCalibration(false);
    openModal('help', dom.helpOverlay, $('#btn-help-close'));
  }

  function closeHelp(restoreFocus) {
    if (!state.openModal && dom.helpOverlay.hidden) return;
    closeModalShell('help', dom.helpOverlay, restoreFocus);
  }

  /* =========================================================
   * 单轮游戏：时钟、判定、计分与结算
   * ========================================================= */
  function clearHeldSources() {
    if (state.session) {
      state.session.heldSources.clear();
      state.session.pointerGesture = null;
    }
    $$('.pad.is-active').forEach((pad) => pad.classList.remove('is-active'));
  }

  function addHoldSource(source) {
    const s = state.session;
    if (!s) return;
    s.heldSources.add(source);
    if (s.activeHold) s.activeHold.lastHoldAlive = audio.getSongTime();
  }

  function removeHoldSource(source) {
    const s = state.session;
    if (!s) return;
    s.heldSources.delete(source);
  }

  function showCountInNumber(count) {
    const labels = { 4: '静听', 3: '蓄势', 2: '落心', 1: '起' };
    dom.countIn.classList.remove('show');
    // 重排一次，让数字切换时重新播放小动画。
    void dom.countIn.offsetWidth;
    dom.countIn.innerHTML = '<span>' + count + '</span><small>听鼓 · ' + (labels[count] || '准备') + '</small>';
    dom.countIn.classList.add('show');
  }

  function hideCountIn() {
    dom.countIn.classList.remove('show');
    dom.countIn.innerHTML = '';
  }

  function resetHoldsForSession(s) {
    s.heldSources.clear();
    s.activeHold = null;
    s.pointerGesture = null;
  }

  function createSession(level, chart) {
    chart.notes.forEach((note) => {
      note.state = 'pending';
      note.result = null;
      note.judged = false;
      note.headGrade = null;
      note.headAwarded = false;
      note.lastHoldAlive = 0;
    });
    chart.frogs.forEach((frog) => {
      frog.state = 'pending';
    });
    return {
      level: level,
      chart: chart,
      notes: chart.notes,
      frogs: chart.frogs,
      active: true,
      started: true,
      finished: false,
      score: 0,
      combo: 0,
      maxCombo: 0,
      stats: {
        perfect: 0,
        good: 0,
        miss: 0,
        frogMistakes: 0,
        judgedNotes: 0
      },
      heldSources: new Set(),
      activeHold: null,
      pointerGesture: null,
      countShown: 0,
      countdownDone: false,
      visualEventIndex: 0,
      lastFrame: performance.now(),
      now: 0,
      countInFrom: 0,
      flashTimer: 0,
      judgementTimer: 0
    };
  }

  function beginRound() {
    if (state.starting) return;
    if (state.session && state.session.active) return;
    const level = state.selected;
    const chart = state.chart;
    if (!level || !chart) return;
    state.starting = true;
    const token = ++state.startToken;
    dom.btnTutorialStart.disabled = true;
    dom.btnTutorialStart.textContent = '调弦中…';
    dom.tutorialOverlay.hidden = true;
    state.tutorialOpen = false;
    hideCountIn();
    resetHud(level);
    audio.setCalibration(state.settings.calibrationMs);

    audio.startSong(chart).then((result) => {
      if (token !== state.startToken || state.selected !== level || state.screen !== 'game') {
        if (audio.currentLevel === chart) audio.stopSong();
        return;
      }
      state.starting = false;
      const s = createSession(level, chart);
      state.session = s;
      state.stage = new StageRenderer(dom.canvas, chart);
      state.stage.resize();
      resetHud(level);
      resetHoldsForSession(s);
      dom.btnTutorialStart.disabled = false;
      dom.btnTutorialStart.textContent = '听四拍，开始';
      dom.stageFrame.focus({ preventScroll: true });
      dom.body.classList.add('is-playing');
      s.lastFrame = performance.now();
      state.raf = window.requestAnimationFrame(gameLoop);
      if (result && result.error) showToast('外部音乐载入失败，已改用内置合成曲。');
    }).catch(() => {
      if (token !== state.startToken) return;
      state.starting = false;
      dom.btnTutorialStart.disabled = false;
      dom.btnTutorialStart.textContent = '再试一次';
      dom.tutorialOverlay.hidden = false;
      state.tutorialOpen = true;
      showToast('音轨没有启动，请再点一次“开始”。');
    });
  }

  function gameLoop(frameTime) {
    const s = state.session;
    if (!s || !s.active || state.screen !== 'game') return;
    const now = audio.getSongTime();
    const dt = clamp((frameTime - s.lastFrame) / 1000, 0, 0.06);
    s.lastFrame = frameTime;
    s.now = now;
    updateSession(s, now, dt);
    if (!s.active || state.session !== s) return;
    if (state.stage) {
      state.stage.update(dt, now, s);
      state.stage.render(now, s);
    }
    updateHud(s);
    state.raf = window.requestAnimationFrame(gameLoop);
  }

  function updateSession(s, now) {
    const chart = s.chart;
    const countInEnd = chart.countIn * chart.spb;
    if (now < countInEnd - 0.008) {
      const count = Math.max(1, Math.ceil((countInEnd - now) / chart.spb));
      if (count !== s.countShown) {
        s.countShown = count;
        showCountInNumber(count);
      }
    } else if (!s.countdownDone) {
      s.countdownDone = true;
      hideCountIn();
      showBigNote('起');
    }

    while (s.visualEventIndex < chart.visualEvents.length &&
           chart.visualEvents[s.visualEventIndex].time <= now) {
      const event = chart.visualEvents[s.visualEventIndex];
      if (state.stage) state.stage.onVisualEvent(event.type, now);
      s.visualEventIndex += 1;
    }

    for (const frog of s.frogs) {
      if (frog.state === 'pending' && now > frog.time + 0.3) {
        frog.state = 'escaped';
      }
    }

    const goodSec = chart.windows.good / 1000;
    const holdGrace = s.level.holdGrace || 0.17;
    for (const note of s.notes) {
      if (note.state === 'pending') {
        if (now > note.time + goodSec) {
          missNote(note, '错失这一拍');
        }
      } else if (note.state === 'holding') {
        if (now < note.endTime) {
          if (s.heldSources.size > 0) {
            note.lastHoldAlive = now;
          } else if (now - note.lastHoldAlive > holdGrace) {
            breakHold(note, now);
          }
        }
        if (note.state === 'holding' && now >= note.endTime) {
          completeHold(note, now);
        }
      }
    }

    updateTimingCue(s, now);

    if (now >= chart.duration - 0.08) {
      finishSession(s, now);
    }
  }

  function updateHud(s) {
    if (!s) return;
    const accuracy = calculateAccuracy(s);
    dom.hudScore.textContent = formatNumber(s.score);
    dom.hudCombo.textContent = String(s.combo);
    dom.hudAccuracy.textContent = formatPercent(accuracy);
    const ratio = clamp(s.now / s.chart.duration, 0, 1);
    dom.progressFill.style.width = (ratio * 100).toFixed(2) + '%';
    dom.progressMarker.style.left = 'calc(' + (ratio * 100).toFixed(2) + '% - 1.5px)';
    if (s.combo >= 3) {
      dom.comboBadge.classList.add('show');
      dom.comboBadgeNumber.textContent = String(s.combo);
    } else {
      dom.comboBadge.classList.remove('show');
    }
  }

  function calculateAccuracy(s) {
    if (!s) return 100;
    const denominator = s.stats.judgedNotes + s.stats.frogMistakes;
    if (denominator <= 0) return 100;
    return ((s.stats.perfect + s.stats.good * GOOD_CREDIT) / denominator) * 100;
  }

  function scoreFor(grade) {
    return grade === 'perfect' ? 1000 : 600;
  }

  function nearestPending(now, filter) {
    const s = state.session;
    if (!s) return null;
    const windowSec = s.chart.windows.good / 1000;
    let best = null;
    let bestDiff = Infinity;
    for (const note of s.notes) {
      if (note.state !== 'pending') continue;
      if (filter && !filter(note)) continue;
      const diff = now - note.time;
      const abs = Math.abs(diff);
      if (abs <= windowSec && abs < bestDiff) {
        best = note;
        bestDiff = abs;
      }
    }
    return best;
  }

  function gradeForDelta(deltaSeconds) {
    const milliseconds = Math.abs(deltaSeconds * 1000);
    if (milliseconds <= state.chart.windows.perfect) return 'perfect';
    return 'good';
  }

  function dispatchAction(action, eventTimestamp, source) {
    const s = state.session;
    if (!s || !s.active || state.starting || state.tutorialOpen) return;
    if (state.openModal) return;
    const now = audio.getSongTimeForInput(eventTimestamp);
    if (!Number.isFinite(now)) return;
    s.lastInputAt = now;
    const type = s.level.judgeType;
    if (type === 'tap') {
      const note = nearestPending(now, null);
      if (note) hitNote(note, now);
    } else if (type === 'lane' || type === 'alternate') {
      const lane = action === 'left' ? 'L' : 'R';
      if (type === 'lane' && checkFrogHit(s, now, lane)) return;
      const note = nearestPending(now, (item) => item.lane === lane);
      if (note) hitNote(note, now);
    } else if (type === 'hold') {
      if (s.activeHold) {
        s.activeHold.lastHoldAlive = now;
        return;
      }
      const note = nearestPending(now, (item) => item.duration > 0);
      if (note) startHold(note, now);
    } else if (type === 'direction') {
      const note = nearestPending(now, null);
      if (!note) return;
      if (note.dir !== action) {
        missNote(note, '错音 · 方向不对', '错音');
      } else {
        hitNote(note, now);
      }
    }
  }

  function hitNote(note, now) {
    const s = state.session;
    if (!s || note.result !== null) return;
    const delta = now - note.time;
    const grade = gradeForDelta(delta);
    const milliseconds = Math.round(delta * 1000);
    note.state = 'done';
    note.result = grade;
    note.deltaMs = milliseconds;
    s.stats[grade] += 1;
    s.stats.judgedNotes += 1;
    s.combo += 1;
    s.maxCombo = Math.max(s.maxCombo, s.combo);
    const comboBonus = Math.min(420, s.combo * 7);
    s.score += scoreFor(grade) + comboBonus;
    if (state.stage) {
      state.stage.time = now;
      state.stage.onHit(note, grade, now);
    }
    audio.playHit(s.level.id, grade);
    const sub = formatSigned(milliseconds) + (grade === 'perfect' ? ' · 正拍' : '');
    showJudgement(grade === 'perfect' ? 'Perfect' : 'Good', grade, sub);
    bumpCombo();
    if (grade === 'perfect' && s.combo > 0 && s.combo % 10 === 0) {
      flashStage();
      showBigNote(s.combo + ' 连击');
    }
    if (s.combo === 25 || s.combo === 50) {
      showBigNote('连击 · ' + s.combo);
    }
    vibrate(grade === 'perfect' ? 8 : 5);
    updateHud(s);
  }

  function missNote(note, reason, customLabel) {
    const s = state.session;
    if (!s || note.result !== null) return;
    note.state = 'done';
    note.result = 'miss';
    note.missReason = reason || '错过';
    s.stats.miss += 1;
    s.stats.judgedNotes += 1;
    s.combo = 0;
    if (s.activeHold === note) s.activeHold = null;
    if (state.stage) {
      state.stage.time = s.now;
      state.stage.onMiss(note);
    }
    audio.playMiss(s.level.id);
    showJudgement(customLabel || 'Miss', 'miss', reason || '错过');
    vibrate(18);
    updateHud(s);
  }

  function startHold(note, now) {
    const s = state.session;
    if (!s || note.result !== null) return;
    const delta = now - note.time;
    const grade = gradeForDelta(delta);
    const milliseconds = Math.round(delta * 1000);
    note.state = 'holding';
    note.headGrade = grade;
    note.headAwarded = true;
    note.lastHoldAlive = now;
    s.activeHold = note;
    s.combo += 1;
    s.maxCombo = Math.max(s.maxCombo, s.combo);
    s.score += scoreFor(grade) + Math.min(420, s.combo * 7);
    if (state.stage) {
      state.stage.time = now;
      state.stage.onHoldStart(note, grade);
    }
    audio.playHit(s.level.id, grade);
    showJudgement(grade === 'perfect' ? 'Perfect' : 'Good', grade,
      formatSigned(milliseconds) + ' · 按住');
    bumpCombo();
    vibrate(8);
    updateHud(s);
  }

  function completeHold(note, now) {
    const s = state.session;
    if (!s || note.state !== 'holding') return;
    const grade = note.headGrade || 'good';
    note.state = 'done';
    note.result = grade;
    s.stats[grade] += 1;
    s.stats.judgedNotes += 1;
    const holdBeats = Math.round((note.endTime - note.time) / s.chart.spb);
    s.score += 180 + holdBeats * 55;
    if (s.activeHold === note) s.activeHold = null;
    if (state.stage) {
      state.stage.time = now;
      state.stage.onHoldComplete(note);
    }
    audio.playHit(s.level.id, 'perfect');
    showBigNote('花灯穿环');
    flashStage();
    vibrate([10, 30, 10]);
    updateHud(s);
  }

  function breakHold(note) {
    const s = state.session;
    if (!s || note.state !== 'holding') return;
    note.state = 'done';
    note.result = 'miss';
    note.missReason = '半途松手';
    s.stats.miss += 1;
    s.stats.judgedNotes += 1;
    s.combo = 0;
    s.activeHold = null;
    if (state.stage) {
      state.stage.time = s.now;
      state.stage.onHoldBreak(note);
    }
    audio.playMiss(s.level.id);
    showJudgement('Miss', 'miss', '花灯散了');
    vibrate(25);
    updateHud(s);
  }

  function checkFrogHit(s, now, lane) {
    if (s.level.id !== 2) return false;
    const win = 0.15;
    let closest = null;
    let closestDiff = Infinity;
    for (const frog of s.frogs) {
      if (frog.state !== 'pending' || frog.lane !== lane) continue;
      const diff = Math.abs(now - frog.time);
      if (diff <= win && diff < closestDiff) {
        closest = frog;
        closestDiff = diff;
      }
    }
    if (!closest) return false;
    closest.state = 'triggered';
    s.stats.frogMistakes += 1;
    s.combo = 0;
    s.score = Math.max(0, s.score - 150);
    if (state.stage) {
      state.stage.time = now;
      state.stage.onFrogPenalty(closest);
    }
    audio.playFrog();
    audio.playMiss(s.level.id);
    showJudgement('Miss', 'miss', '惊了荷叶下的蛙');
    flashStage();
    vibrate([25, 30, 25]);
    updateHud(s);
    return true;
  }

  function showJudgement(label, type, sub) {
    const layer = dom.judgementLayer;
    if (!layer) return;
    layer.innerHTML = '';
    const el = document.createElement('div');
    el.className = 'judge-pop ' + (type || '') + ' play';
    const word = document.createElement('span');
    word.textContent = label;
    el.appendChild(word);
    if (sub) {
      const small = document.createElement('span');
      small.className = 'judge-sub';
      small.textContent = sub;
      el.appendChild(small);
    }
    layer.appendChild(el);
    const s = state.session;
    if (s) {
      window.clearTimeout(s.judgementTimer);
      s.judgementTimer = window.setTimeout(() => {
        if (el.parentNode === layer) el.remove();
      }, 560);
    }
  }

  function showBigNote(text) {
    const el = dom.stageBigNote;
    if (!el) return;
    el.classList.remove('show');
    void el.offsetWidth;
    el.textContent = text;
    el.classList.add('show');
    window.clearTimeout(state.flashTimer);
    state.flashTimer = window.setTimeout(() => el.classList.remove('show'), 1300);
  }

  function flashStage() {
    if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const el = dom.stageFlash;
    if (!el) return;
    el.classList.remove('flash');
    void el.offsetWidth;
    el.classList.add('flash');
    window.setTimeout(() => el.classList.remove('flash'), 300);
  }

  function bumpCombo() {
    dom.hudCombo.classList.remove('bump');
    void dom.hudCombo.offsetWidth;
    dom.hudCombo.classList.add('bump');
    window.setTimeout(() => dom.hudCombo.classList.remove('bump'), 260);
  }

  function vibrate(pattern) {
    if (navigator && typeof navigator.vibrate === 'function') {
      try { navigator.vibrate(pattern); } catch (error) { /* 忽略 */ }
    }
  }

  function finishSession(s, now) {
    if (!s || s.finished) return;
    s.finished = true;
    s.active = false;
    if (state.raf) {
      window.cancelAnimationFrame(state.raf);
      state.raf = 0;
    }
    hideCountIn();
    hideTimingCue();
    dom.comboBadge.classList.remove('show');
    clearHeldSources();

    // 收尾时补记尚未判定的音符，保证结算分母完整。
    for (const note of s.notes) {
      if (note.result === null) {
        note.state = 'done';
        note.result = 'miss';
        s.stats.miss += 1;
        s.stats.judgedNotes += 1;
      }
    }
    s.combo = 0;
    const totalNotes = s.notes.length;
    const denominator = totalNotes + s.stats.frogMistakes;
    const accuracy = denominator > 0
      ? ((s.stats.perfect + s.stats.good * GOOD_CREDIT) / denominator) * 100
      : 0;
    const missTotal = s.stats.miss + s.stats.frogMistakes;
    const gradeInfo = Tools.gradeFor(accuracy, missTotal);
    const level = s.level;
    const prev = state.progress[level.id];
    const firstClear = !prev;
    const newBest = !prev || s.score > prev.score;
    const nextLevel = getLevel(level.id + 1);
    const nextHadRecord = nextLevel ? !!state.progress[nextLevel.id] : false;
    const record = {
      score: s.score,
      accuracy: accuracy,
      grade: gradeInfo.grade,
      title: gradeInfo.title,
      bestCombo: s.maxCombo,
      completedAt: Date.now()
    };
    state.progress[level.id] = newBest ? record : Object.assign({}, prev);
    writeStorage(STORAGE_PROGRESS, state.progress);
    audio.stopSong();
    state.session = null;
    state.starting = false;
    state.startToken += 1;
    state.result = {
      level: level,
      score: s.score,
      accuracy: accuracy,
      gradeInfo: gradeInfo,
      stats: s.stats,
      newBest: newBest,
      firstClear: firstClear
    };
    dom.resultChapter.textContent = level.chapter + ' · ' + levelNumber(level) + ' · ' + level.title;
    dom.resultGrade.textContent = gradeInfo.grade;
    dom.resultGrade.className = 'result-grade tone-' + gradeInfo.tone;
    dom.resultHeading.textContent = gradeInfo.title;
    dom.resultSub.textContent = level.subtitle;
    dom.resultScore.textContent = formatNumber(s.score);
    dom.resultPerfect.textContent = String(s.stats.perfect);
    dom.resultGood.textContent = String(s.stats.good);
    dom.resultMiss.textContent = String(missTotal);
    dom.resultAccuracy.textContent = formatPercent(accuracy);
    dom.resultCombo.textContent = String(s.maxCombo);
    dom.resultCalibration.textContent = formatSigned(state.settings.calibrationMs);
    dom.resultNewBest.hidden = !newBest;
    dom.resultUnlock.hidden = true;
    dom.resultUnlock.textContent = '';
    if (firstClear && nextLevel && !nextHadRecord) {
      dom.resultUnlock.hidden = false;
      dom.resultUnlock.textContent = '下一时节「' + nextLevel.title + '」已解锁';
    } else if (firstClear && !nextLevel) {
      dom.resultUnlock.hidden = false;
      dom.resultUnlock.textContent = '五时节 · 全部点亮';
    }
    if (nextLevel) {
      dom.btnResultNext.hidden = false;
      dom.btnResultNext.textContent = '下一关 →';
      dom.btnResultNext.dataset.next = String(nextLevel.id);
      dom.btnResultNext.setAttribute('aria-label', '进入下一关 ' + nextLevel.title);
    } else {
      dom.btnResultNext.hidden = true;
      dom.btnResultNext.dataset.next = '';
    }
    spawnConfetti(gradeInfo.grade);
    showScreen('result');
    updateMenuProgress();
    announce('本关结束。评级 ' + gradeInfo.grade + '，' + gradeInfo.title + '，准确率 ' + formatPercent(accuracy) + '。');
    window.setTimeout(() => {
      if (state.screen === 'result') dom.btnResultRetry.focus({ preventScroll: true });
    }, 160);
  }

  function spawnConfetti(grade) {
    const container = dom.resultConfetti;
    if (!container) return;
    container.innerHTML = '';
    const count = grade === 'S' ? 34 : grade === 'A' ? 26 : grade === 'B' ? 18 : 10;
    const colors = ['#c8402f', '#24766b', '#d9a441', '#f4e6c6', '#e06550'];
    for (let i = 0; i < count; i += 1) {
      const piece = document.createElement('i');
      piece.className = 'confetti-piece';
      piece.style.left = (Math.random() * 100) + '%';
      piece.style.background = pick(colors);
      piece.style.setProperty('--fall-time', (3.2 + Math.random() * 3) + 's');
      piece.style.setProperty('--fall-delay', (Math.random() * 2.6) + 's');
      piece.style.setProperty('--drift', (rand(-90, 90)) + 'px');
      piece.style.transform = 'rotate(' + rand(0, 180) + 'deg)';
      container.appendChild(piece);
    }
  }

  function cleanupRound() {
    state.startToken += 1;
    if (state.raf) {
      window.cancelAnimationFrame(state.raf);
      state.raf = 0;
    }
    state.starting = false;
    if (state.session) {
      state.session.active = false;
      state.session = null;
    }
    if (audio.isPlaying) audio.stopSong();
    clearHeldSources();
    hideCountIn();
    hideTimingCue();
    dom.judgementLayer.innerHTML = '';
    dom.comboBadge.classList.remove('show');
    dom.body.classList.remove('is-playing');
  }

  function exitGameToSelect() {
    cleanupRound();
    dom.tutorialOverlay.hidden = true;
    state.tutorialOpen = false;
    state.stage = null;
    state.selected = null;
    state.chart = null;
    showScreen('select');
    showToast('已退出本关，成绩未记录。');
  }

  function retryLevel() {
    const level = (state.result && state.result.level) || state.selected;
    if (!level) return;
    ensureAudio(false);
    openLevel(level, { autoStart: true });
  }

  function nextLevelFromResult() {
    if (!state.result) return;
    const nextLevel = getLevel(state.result.level.id + 1);
    if (!nextLevel) return;
    ensureAudio(false);
    openLevel(nextLevel, { autoStart: false });
  }

  /* =========================================================
   * 输入：键盘 / 鼠标 / 触摸
   * ========================================================= */
  function getKeyboardAction(level, code) {
    if (!level) return null;
    const left = code === 'ArrowLeft' || code === 'KeyA';
    const right = code === 'ArrowRight' || code === 'KeyD';
    const up = code === 'ArrowUp' || code === 'KeyW';
    const down = code === 'ArrowDown' || code === 'KeyS';
    const accept = code === 'Space' || code === 'Enter' || left || right || up || down;
    if (level.judgeType === 'tap') return accept ? 'tap' : null;
    if (level.judgeType === 'hold') return accept ? 'hold' : null;
    if (level.judgeType === 'lane' || level.judgeType === 'alternate') {
      if (left) return 'left';
      if (right) return 'right';
      return null;
    }
    if (level.judgeType === 'direction') {
      if (up) return 'up';
      if (down) return 'down';
      if (left) return 'left';
      if (right) return 'right';
    }
    return null;
  }

  function directionFromPoint(clientX, clientY) {
    const rect = dom.stageFrame.getBoundingClientRect();
    const dx = clientX - (rect.left + rect.width / 2);
    const dy = clientY - (rect.top + rect.height / 2);
    if (Math.abs(dx) > Math.abs(dy)) return dx < 0 ? 'left' : 'right';
    return dy < 0 ? 'up' : 'down';
  }

  function handleStagePointerDown(event) {
    if (state.screen !== 'game' || state.openModal || state.tutorialOpen) return;
    const s = state.session;
    if (!s || !s.active || state.starting) return;
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    event.preventDefault();
    try { dom.stageFrame.setPointerCapture(event.pointerId); } catch (error) { /* 忽略 */ }
    if (s.level.judgeType === 'direction') {
      s.pointerGesture = {
        id: event.pointerId,
        x: event.clientX,
        y: event.clientY,
        timestamp: event.timeStamp
      };
      return;
    }
    let action = 'tap';
    if (s.level.judgeType === 'lane' || s.level.judgeType === 'alternate') {
      const rect = dom.stageFrame.getBoundingClientRect();
      action = event.clientX < rect.left + rect.width / 2 ? 'left' : 'right';
    }
    const source = 'stage:' + event.pointerId;
    if (s.level.judgeType === 'hold') addHoldSource(source);
    dispatchAction(action, event.timeStamp, source);
  }

  function handleGlobalPointerUp(event) {
    const s = state.session;
    if (s) {
      removeHoldSource('stage:' + event.pointerId);
      removeHoldSource('deck:' + event.pointerId);
      if (s.pointerGesture && s.pointerGesture.id === event.pointerId) {
        const gesture = s.pointerGesture;
        s.pointerGesture = null;
        if (state.screen === 'game' && !state.tutorialOpen && s.active) {
          const dx = event.clientX - gesture.x;
          const dy = event.clientY - gesture.y;
          let direction;
          if (Math.sqrt(dx * dx + dy * dy) >= 26) {
            if (Math.abs(dx) > Math.abs(dy)) direction = dx < 0 ? 'left' : 'right';
            else direction = dy < 0 ? 'up' : 'down';
          } else {
            direction = directionFromPoint(event.clientX, event.clientY);
          }
          dispatchAction(direction, event.timeStamp, 'stage-swipe');
        }
      }
    }
    $$('.pad.is-active').forEach((pad) => pad.classList.remove('is-active'));
  }

  function handlePointerCancel(event) {
    const s = state.session;
    if (s) {
      removeHoldSource('stage:' + event.pointerId);
      removeHoldSource('deck:' + event.pointerId);
      if (s.pointerGesture && s.pointerGesture.id === event.pointerId) s.pointerGesture = null;
    }
    $$('.pad.is-active').forEach((pad) => pad.classList.remove('is-active'));
  }

  function handleDeckPointerDown(event) {
    if (state.screen !== 'game' || state.openModal || state.tutorialOpen) return;
    const s = state.session;
    if (!s || !s.active || state.starting) return;
    const pad = event.target.closest('.pad');
    if (!pad || pad.disabled) return;
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    event.preventDefault();
    pad.classList.add('is-active');
    try { pad.setPointerCapture(event.pointerId); } catch (error) { /* 忽略 */ }
    const action = pad.dataset.action;
    const source = 'deck:' + event.pointerId;
    if (s.level.judgeType === 'hold' && action === 'hold') addHoldSource(source);
    dispatchAction(action, event.timeStamp, source);
  }

  function trapModalTab(event) {
    if (event.key !== 'Tab') return false;
    const overlay = state.openModal === 'calibration' ? dom.calibrationOverlay
      : state.openModal === 'help' ? dom.helpOverlay : null;
    if (!overlay) return false;
    const list = focusableIn(overlay);
    if (!list.length) return false;
    const first = list[0];
    const last = list[list.length - 1];
    const active = document.activeElement;
    if (!overlay.contains(active)) {
      event.preventDefault();
      first.focus();
      return true;
    }
    if (event.shiftKey && active === first) {
      event.preventDefault();
      last.focus();
      return true;
    }
    if (!event.shiftKey && active === last) {
      event.preventDefault();
      first.focus();
      return true;
    }
    return false;
  }

  function handleKeyDown(event) {
    if (event.defaultPrevented) return;
    if (event.ctrlKey || event.metaKey || event.altKey) return;

    if (event.key === 'Escape') {
      if (state.openModal === 'calibration') {
        event.preventDefault();
        closeCalibration(true);
        return;
      }
      if (state.openModal === 'help') {
        event.preventDefault();
        closeHelp(true);
        return;
      }
      if (state.screen === 'game') {
        event.preventDefault();
        exitGameToSelect();
        return;
      }
      if (state.screen === 'result') {
        event.preventDefault();
        showSelect();
        return;
      }
    }

    if (state.openModal) {
      if (trapModalTab(event)) return;
      if (state.openModal === 'calibration' && state.calibration.running &&
          (event.code === 'Space' || event.code === 'Enter')) {
        event.preventDefault();
        handleCalibrationTap(event.timeStamp);
        return;
      }
      return;
    }

    if (state.screen === 'game') {
      if (state.tutorialOpen) {
        return;
      }
      const s = state.session;
      if (!s || !s.active) return;
      const action = getKeyboardAction(s.level, event.code);
      if (!action) return;
      event.preventDefault();
      if (event.repeat) return;
      const source = 'key:' + event.code;
      if (s.level.judgeType === 'hold') addHoldSource(source);
      state.keyboardActionAt = performance.now();
      dispatchAction(action, event.timeStamp, source);
      return;
    }

    if (state.screen === 'result') {
      if (event.code === 'KeyR') {
        event.preventDefault();
        retryLevel();
      }
    }
  }

  function handleKeyUp(event) {
    if (!state.openModal) removeHoldSource('key:' + event.code);
  }

  function handleDeckKeyboardClick(event) {
    if (event.detail !== 0) return;
    const pad = event.target.closest('.pad');
    if (!pad || pad.disabled) return;
    if (state.openModal || state.screen !== 'game' || state.tutorialOpen) return;
    if (performance.now() - state.keyboardActionAt < 260) return;
    const s = state.session;
    if (!s || !s.active) return;
    dispatchAction(pad.dataset.action, event.timeStamp, 'keyboard-click');
  }

  /* =========================================================
   * 事件绑定与启动
   * ========================================================= */
  function bindEvents() {
    $('#btn-start').addEventListener('click', () => {
      ensureAudio(false).then(() => audio.playUIClick());
      showSelect();
    });
    $('#btn-back-menu').addEventListener('click', () => showScreen('menu'));
    $('#btn-calibrate').addEventListener('click', () => openCalibration());
    $('#btn-help').addEventListener('click', () => openHelp());

    $('#btn-sound-select').addEventListener('click', toggleSound);
    $('#btn-sound-game').addEventListener('click', toggleSound);

    $('#btn-reset-progress').addEventListener('click', () => {
      const ok = window.confirm('要清空五关节令的本地战绩与解锁进度吗？此操作无法撤销。');
      if (!ok) return;
      state.progress = {};
      writeStorage(STORAGE_PROGRESS, state.progress);
      renderLevelGrid();
      updateMenuProgress();
      showToast('进度已重置。');
    });

    dom.levelGrid.addEventListener('click', (event) => {
      const card = event.target.closest('.level-card');
      if (!card || card.disabled) return;
      const level = getLevel(Number(card.dataset.level));
      if (!level) return;
      if (!Tools.isUnlocked(level.id, state.progress)) return;
      ensureAudio(false).then(() => audio.playUIClick());
      openLevel(level, { autoStart: false });
    });

    $('#btn-tutorial-back').addEventListener('click', showSelect);
    $('#btn-tutorial-start').addEventListener('click', beginRound);

    $('#btn-quit').addEventListener('click', exitGameToSelect);

    $('#btn-result-select').addEventListener('click', showSelect);
    $('#btn-result-retry').addEventListener('click', retryLevel);
    $('#btn-result-next').addEventListener('click', nextLevelFromResult);

    $('#btn-calibration-close').addEventListener('click', () => closeCalibration(true));
    $('#btn-calibration-start').addEventListener('click', startCalibrationRun);
    $('#btn-calibration-save').addEventListener('click', saveCalibration);
    dom.calibrationRange.addEventListener('input', updateCalibrationLabels);
    dom.calibrationPad.addEventListener('pointerdown', (event) => {
      event.preventDefault();
      handleCalibrationTap(event.timeStamp);
    });
    dom.calibrationOverlay.addEventListener('click', (event) => {
      if (event.target === dom.calibrationOverlay) closeCalibration(true);
    });

    $('#btn-help-close').addEventListener('click', () => closeHelp(true));
    $('#btn-help-ok').addEventListener('click', () => closeHelp(true));
    dom.helpOverlay.addEventListener('click', (event) => {
      if (event.target === dom.helpOverlay) closeHelp(true);
    });

    dom.stageFrame.tabIndex = 0;
    dom.stageFrame.addEventListener('pointerdown', handleStagePointerDown);
    dom.touchDeck.addEventListener('pointerdown', handleDeckPointerDown);
    dom.touchDeck.addEventListener('click', handleDeckKeyboardClick);
    window.addEventListener('pointerup', handleGlobalPointerUp);
    window.addEventListener('pointercancel', handlePointerCancel);
    window.addEventListener('blur', clearHeldSources);
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) clearHeldSources();
    });

    document.addEventListener('keydown', handleKeyDown);
    document.addEventListener('keyup', handleKeyUp);

    let resizeFrame = 0;
    const onResize = () => {
      window.cancelAnimationFrame(resizeFrame);
      resizeFrame = window.requestAnimationFrame(() => {
        if (state.stage && state.screen === 'game') {
          state.stage.resize();
          if (!state.session || !state.session.active) {
            state.stage.renderPreview(performance.now() / 1000);
          }
        }
      });
    };
    window.addEventListener('resize', onResize);
    window.addEventListener('orientationchange', onResize);

    window.addEventListener('pagehide', () => {
      audio.stopSong();
    });

    let firstGestureDone = false;
    const firstGesture = () => {
      if (firstGestureDone) return;
      firstGestureDone = true;
      ensureAudio(false);
      document.removeEventListener('pointerdown', firstGesture, true);
      document.removeEventListener('keydown', firstGesture, true);
    };
    document.addEventListener('pointerdown', firstGesture, { capture: true, passive: true });
    document.addEventListener('keydown', firstGesture, { capture: true });
  }

  function init() {
    dom.stageFrame.tabIndex = 0;
    dom.calibrationRange.value = String(state.settings.calibrationMs);
    updateCalibrationLabels();
    updateSoundButtons();
    updateMenuProgress();
    if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      dom.body.classList.add('reduce-fx');
    }
    bindEvents();
    showScreen('menu');
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init, { once: true });
  } else {
    init();
  }




})();
