import * as THREE from 'three';

export function createOakWoodTexture(
  variant: 'plank' | 'furniture',
  maxAnisotropy: number
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  // Warm light Scandinavian oak base
  ctx.fillStyle = variant === 'plank' ? '#D6B38C' : '#CFA97E';
  ctx.fillRect(0, 0, 512, 512);

  if (variant === 'plank') {
    const plankRows = 8;
    const rowHeight = 512 / plankRows;

    for (let r = 0; r < plankRows; r++) {
      const y = r * rowHeight;
      const toneShift = ((r * 37) % 18) - 9;
      const baseR = 212 + toneShift;
      const baseG = 176 + Math.round(toneShift * 0.85);
      const baseB = 136 + Math.round(toneShift * 0.7);
      ctx.fillStyle = `rgb(${baseR}, ${baseG}, ${baseB})`;
      ctx.fillRect(0, y, 512, rowHeight);

      // Fine wood grain lines
      for (let g = 0; g < 18; g++) {
        const gy = y + (g / 18) * rowHeight + Math.sin(g * 1.7) * 1.5;
        ctx.strokeStyle =
          g % 3 === 0 ? 'rgba(135, 92, 55, 0.14)' : 'rgba(248, 226, 198, 0.12)';
        ctx.lineWidth = 1 + (g % 2) * 0.5;
        ctx.beginPath();
        ctx.moveTo(0, gy);
        ctx.bezierCurveTo(
          170,
          gy + Math.sin(r + g) * 2.5,
          340,
          gy - Math.cos(r + g) * 2.5,
          512,
          gy
        );
        ctx.stroke();
      }

      // Plank horizontal seam
      ctx.fillStyle = 'rgba(110, 74, 44, 0.28)';
      ctx.fillRect(0, y, 512, 1.5);

      // Staggered vertical plank joints
      const jointOffset = ((r * 173 + 90) % 420) + 40;
      ctx.fillRect(jointOffset, y, 1.5, rowHeight);
    }
  } else {
    // Smooth furniture grain
    for (let i = 0; i < 90; i++) {
      const y = (i / 90) * 512;
      ctx.strokeStyle =
        i % 4 === 0 ? 'rgba(128, 86, 50, 0.13)' : 'rgba(244, 222, 194, 0.10)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.bezierCurveTo(160, y + 3, 350, y - 3, 512, y);
      ctx.stroke();
    }
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  if (variant === 'plank') {
    texture.repeat.set(2, 2);
  }
  texture.anisotropy = maxAnisotropy;
  return texture;
}

export function createPlasterWallTexture(
  maxAnisotropy: number
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#E4DDD3';
  ctx.fillRect(0, 0, 256, 256);

  // Subtle mineral plaster grain
  for (let i = 0; i < 1600; i++) {
    const x = (i * 73) % 256;
    const y = (i * 137) % 256;
    ctx.fillStyle =
      i % 2 === 0 ? 'rgba(180, 166, 150, 0.08)' : 'rgba(255, 250, 244, 0.08)';
    ctx.fillRect(x, y, 2, 2);
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(3, 3);
  texture.anisotropy = maxAnisotropy;
  return texture;
}

export function createAirMistTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createRadialGradient(32, 32, 2, 32, 32, 30);
  grad.addColorStop(0, 'rgba(205, 240, 255, 0.85)');
  grad.addColorStop(0.45, 'rgba(165, 225, 255, 0.35)');
  grad.addColorStop(1, 'rgba(165, 225, 255, 0)');

  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 64, 64);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

export function createContactShadowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createRadialGradient(128, 128, 30, 128, 128, 126);
  grad.addColorStop(0, 'rgba(0, 0, 0, 0.52)');
  grad.addColorStop(0.65, 'rgba(0, 0, 0, 0.22)');
  grad.addColorStop(1, 'rgba(0, 0, 0, 0)');

  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

export function createComputerScreenTexture(
  maxAnisotropy: number
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 640;
  const ctx = canvas.getContext('2d')!;

  // Rich dark-navy & slate desktop wallpaper gradient
  const bgGrad = ctx.createLinearGradient(0, 0, 1024, 640);
  bgGrad.addColorStop(0, '#09111F');
  bgGrad.addColorStop(0.55, '#132744');
  bgGrad.addColorStop(1, '#1A1E2E');
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, 1024, 640);

  // Soft ambient glow halo behind NUGI centerpiece
  const centerGlow = ctx.createRadialGradient(512, 310, 30, 512, 310, 380);
  centerGlow.addColorStop(0, 'rgba(56, 189, 248, 0.34)');
  centerGlow.addColorStop(0.5, 'rgba(230, 177, 122, 0.14)');
  centerGlow.addColorStop(1, 'rgba(9, 17, 31, 0)');
  ctx.fillStyle = centerGlow;
  ctx.fillRect(0, 0, 1024, 640);

  // Subtle decorative grid lines
  ctx.strokeStyle = 'rgba(148, 197, 255, 0.06)';
  ctx.lineWidth = 1;
  for (let x = 64; x < 1024; x += 64) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, 640);
    ctx.stroke();
  }
  for (let y = 64; y < 640; y += 64) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(1024, y);
    ctx.stroke();
  }

  // Top minimalist OS bar
  ctx.fillStyle = 'rgba(7, 12, 22, 0.72)';
  ctx.fillRect(0, 0, 1024, 48);
  ctx.fillStyle = 'rgba(148, 197, 255, 0.18)';
  ctx.fillRect(0, 47, 1024, 1);

  ctx.fillStyle = '#CBD5E1';
  ctx.font = '600 18px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('WORKSTATION · SMART HOME', 28, 24);

  // Online badge top right
  ctx.fillStyle = '#38BDF8';
  ctx.beginPath();
  ctx.arc(902, 24, 6, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#E2E8F0';
  ctx.font = '600 17px "JetBrains Mono", monospace';
  ctx.textAlign = 'right';
  ctx.fillText('ONLINE', 996, 24);

  // Centerpiece card
  const cardX = 132;
  const cardY = 128;
  const cardW = 760;
  const cardH = 368;
  ctx.fillStyle = 'rgba(10, 18, 34, 0.68)';
  ctx.strokeStyle = 'rgba(125, 211, 252, 0.45)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.roundRect(cardX, cardY, cardW, cardH, 28);
  ctx.fill();
  ctx.stroke();

  // Accent top bar inside window card
  const barGrad = ctx.createLinearGradient(cardX, cardY, cardX + cardW, cardY);
  barGrad.addColorStop(0, '#38BDF8');
  barGrad.addColorStop(0.5, '#FAF3E8');
  barGrad.addColorStop(1, '#E6B17A');
  ctx.fillStyle = barGrad;
  ctx.fillRect(cardX + 48, cardY + 34, cardW - 96, 4);

  // Main Name Display: NUGI
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.shadowColor = 'rgba(56, 189, 248, 0.78)';
  ctx.shadowBlur = 32;
  ctx.fillStyle = '#FAF3E8';
  ctx.font = '800 198px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillText('NUGI', 512, 304);
  ctx.restore();

  // Subtitle below NUGI
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#93C5FD';
  ctx.font = '600 24px "JetBrains Mono", monospace';
  ctx.fillText('SELAMAT DATANG · SISTEM AKTIF', 512, 434);

  // Minimalist bottom dock
  ctx.fillStyle = 'rgba(15, 25, 45, 0.85)';
  ctx.strokeStyle = 'rgba(148, 197, 255, 0.25)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.roundRect(352, 548, 320, 56, 16);
  ctx.fill();
  ctx.stroke();

  const dockColors = ['#38BDF8', '#E6B17A', '#34D399', '#F472B6', '#A78BFA'];
  dockColors.forEach((col, idx) => {
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.roundRect(384 + idx * 54, 561, 32, 30, 8);
    ctx.fill();
  });

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = maxAnisotropy;
  return texture;
}

export function createAcrylicSignTexture(
  maxAnisotropy: number
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 480;
  const ctx = canvas.getContext('2d')!;

  ctx.clearRect(0, 0, 1024, 480);

  // Subtle translucent acrylic tint + diagonal specular reflection
  const glassGrad = ctx.createLinearGradient(0, 0, 1024, 480);
  glassGrad.addColorStop(0, 'rgba(224, 242, 254, 0.22)');
  glassGrad.addColorStop(0.45, 'rgba(255, 255, 255, 0.08)');
  glassGrad.addColorStop(0.6, 'rgba(255, 255, 255, 0.24)');
  glassGrad.addColorStop(1, 'rgba(186, 230, 253, 0.14)');
  ctx.fillStyle = glassGrad;
  ctx.beginPath();
  ctx.roundRect(10, 10, 1004, 460, 24);
  ctx.fill();

  // Frosted laser-cut outer & inner engraved border
  ctx.strokeStyle = 'rgba(240, 249, 255, 0.72)';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.roundRect(14, 14, 996, 452, 22);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(186, 230, 253, 0.45)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(34, 34, 956, 412, 14);
  ctx.stroke();

  // Subtle top & bottom engraved divider accents
  ctx.fillStyle = 'rgba(230, 177, 122, 0.75)';
  ctx.fillRect(362, 118, 300, 3);
  ctx.fillStyle = 'rgba(125, 211, 252, 0.75)';
  ctx.fillRect(362, 358, 300, 3);

  // Engraved "TNU XV" main lettering
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.shadowColor = 'rgba(125, 211, 252, 0.85)';
  ctx.shadowBlur = 18;
  ctx.fillStyle = '#FAF8F5';
  ctx.font = '800 162px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillText('TNU XV', 512, 242);
  ctx.restore();

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = maxAnisotropy;
  return texture;
}


