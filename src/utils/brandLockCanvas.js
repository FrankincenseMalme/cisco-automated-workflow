import { formatCohortDate, formatCurrency } from '../shared/seedData.js';

export function getCanvasDimensions(ratio) {
  switch (ratio) {
    case '1:1':
      return { width: 1080, height: 1080 };
    case '4:5':
      return { width: 1080, height: 1350 };
    case '9:16':
      return { width: 1080, height: 1920 };
    case '16:9':
      return { width: 1280, height: 720 };
    default:
      return { width: 1080, height: 1080 };
  }
}

function loadImage(src) {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

function drawCoverImage(ctx, img, dx, dy, dw, dh) {
  const imgRatio = img.width / img.height;
  const targetRatio = dw / dh;
  let sx = 0;
  let sy = 0;
  let sw = img.width;
  let sh = img.height;

  if (imgRatio > targetRatio) {
    sw = img.height * targetRatio;
    sx = (img.width - sw) / 2;
  } else {
    sh = img.width / targetRatio;
    sy = (img.height - sh) / 2;
  }

  ctx.drawImage(img, sx, sy, sw, sh, dx, dy, dw, dh);
}

function wrapText(ctx, text, maxWidth, maxLines) {
  const words = String(text || '').trim().split(/\s+/).filter(Boolean);
  const lines = [];
  let current = '';

  for (const word of words) {
    const test = current ? `${current} ${word}` : word;
    if (ctx.measureText(test).width > maxWidth && current) {
      lines.push(current);
      current = word;
      if (lines.length === maxLines - 1) break;
    } else {
      current = test;
    }
  }
  if (current) {
    const consumed = lines.join(' ').split(/\s+/).filter(Boolean).length;
    const rest = words.slice(consumed).join(' ');
    let last = rest || current;
    while (ctx.measureText(last).width > maxWidth && last.length > 4) {
      last = last.slice(0, -4) + '…';
    }
    lines.push(last);
  }
  return lines.slice(0, maxLines);
}

function roundRectPath(ctx, x, y, w, h, r) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function drawDeterministicLogo(ctx, brand, logoImg, x, y, height, darkOnLight) {
  if (logoImg) {
    const ratio = logoImg.width / Math.max(1, logoImg.height);
    const drawW = Math.min(height * ratio, 360);
    const drawH = drawW / ratio;
    ctx.drawImage(logoImg, x, y + (height - drawH) / 2, drawW, drawH);
    return;
  }

  const sq = height * 0.82;
  const sqY = y + (height - sq) / 2;
  ctx.fillStyle = brand.secondaryColor;
  roundRectPath(ctx, x, sqY, sq, sq, sq * 0.22);
  ctx.fill();

  ctx.strokeStyle = '#FFFFFF';
  ctx.lineWidth = Math.max(3, sq * 0.09);
  ctx.strokeRect(x + sq * 0.27, sqY + sq * 0.27, sq * 0.46, sq * 0.46);

  ctx.fillStyle = darkOnLight ? '#0F172A' : '#FFFFFF';
  ctx.font = `700 ${Math.round(height * 0.62)}px "Plus Jakarta Sans", sans-serif`;
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  ctx.fillText(brand.brandName, x + sq + height * 0.28, y + height / 2 + 1);
}

export async function renderBrandLockCanvas(opts) {
  const {
    canvas,
    backgroundSrc,
    brandProfile,
    product,
    headline,
    subheadline,
    ctaLabel,
    ratio,
    template,
  } = opts;

  const { width, height } = getCanvasDimensions(ratio);
  canvas.width = width;
  canvas.height = height;

  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  if (document.fonts && document.fonts.ready) {
    try {
      await document.fonts.ready;
    } catch {
      // Proceed cleanly
    }
  }

  const [bgImg, logoImg] = await Promise.all([
    loadImage(backgroundSrc),
    brandProfile.logoDataUrl ? loadImage(brandProfile.logoDataUrl) : Promise.resolve(null),
  ]);

  const pad = Math.round(Math.min(width, height) * 0.068);
  const priceStr = formatCurrency(product.price, product.currency);
  const dateStr = formatCohortDate(product.cohortDate);
  const scale = Math.min(width, height) / 1080;

  ctx.fillStyle = brandProfile.primaryColor;
  ctx.fillRect(0, 0, width, height);

  if (template === 'ledger_frame') {
    const isWide = ratio === '16:9';
    if (isWide) {
      const splitX = Math.round(width * 0.44);
      if (bgImg) drawCoverImage(ctx, bgImg, splitX, 0, width - splitX, height);
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, splitX, height);

      ctx.fillStyle = brandProfile.secondaryColor;
      ctx.fillRect(splitX - 6, 0, 6, height);

      drawDeterministicLogo(ctx, brandProfile, logoImg, pad, pad, Math.round(52 * scale), true);

      ctx.fillStyle = brandProfile.secondaryColor;
      ctx.font = `600 ${Math.round(22 * scale)}px "IBM Plex Mono", monospace`;
      ctx.textBaseline = 'top';
      ctx.fillText(`${product.name} · ${product.durationWeeks}W Cohort`, pad, pad + Math.round(86 * scale));

      ctx.fillStyle = '#0F172A';
      const headSize = Math.round(56 * scale);
      ctx.font = `700 ${headSize}px "Plus Jakarta Sans", sans-serif`;
      const headLines = wrapText(ctx, headline, splitX - pad * 2, 4);
      let cursorY = pad + Math.round(134 * scale);
      for (const line of headLines) {
        ctx.fillText(line, pad, cursorY);
        cursorY += headSize * 1.12;
      }

      ctx.fillStyle = '#475569';
      const subSize = Math.round(25 * scale);
      ctx.font = `400 ${subSize}px "DM Sans", sans-serif`;
      const subLines = wrapText(ctx, subheadline, splitX - pad * 2, 3);
      cursorY += Math.round(16 * scale);
      for (const line of subLines) {
        ctx.fillText(line, pad, cursorY);
        cursorY += subSize * 1.38;
      }

      ctx.fillStyle = '#0F172A';
      ctx.font = `600 ${Math.round(40 * scale)}px "IBM Plex Mono", monospace`;
      ctx.textBaseline = 'bottom';
      ctx.fillText(priceStr, pad, height - pad - Math.round(34 * scale));

      ctx.fillStyle = '#64748B';
      ctx.font = `500 ${Math.round(20 * scale)}px "DM Sans", sans-serif`;
      ctx.fillText(`Starts ${dateStr} · ${brandProfile.socialHandle}`, pad, height - pad);
    } else {
      const panelH = Math.round(height * 0.44);
      const photoH = height - panelH;
      if (bgImg) drawCoverImage(ctx, bgImg, 0, 0, width, photoH);

      const topScrim = ctx.createLinearGradient(0, 0, 0, Math.round(photoH * 0.42));
      topScrim.addColorStop(0, 'rgba(15,23,42,0.72)');
      topScrim.addColorStop(1, 'rgba(15,23,42,0)');
      ctx.fillStyle = topScrim;
      ctx.fillRect(0, 0, width, Math.round(photoH * 0.42));

      drawDeterministicLogo(ctx, brandProfile, logoImg, pad, pad, Math.round(56 * scale), false);

      ctx.fillStyle = '#FFFFFF';
      ctx.font = `600 ${Math.round(20 * scale)}px "IBM Plex Mono", monospace`;
      ctx.textAlign = 'right';
      ctx.textBaseline = 'middle';
      ctx.fillText(`${product.name} · ${product.category}`, width - pad, pad + Math.round(28 * scale));
      ctx.textAlign = 'left';

      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, photoH, width, panelH);

      ctx.fillStyle = brandProfile.secondaryColor;
      ctx.fillRect(0, photoH, width, Math.max(6, Math.round(8 * scale)));

      const headSize = Math.round((ratio === '9:16' ? 68 : 62) * scale);
      ctx.fillStyle = '#0F172A';
      ctx.font = `700 ${headSize}px "Plus Jakarta Sans", sans-serif`;
      ctx.textBaseline = 'top';
      const headLines = wrapText(ctx, headline, width - pad * 2, 2);
      let cursorY = photoH + pad * 0.85;
      for (const line of headLines) {
        ctx.fillText(line, pad, cursorY);
        cursorY += headSize * 1.1;
      }

      const subSize = Math.round(27 * scale);
      ctx.fillStyle = '#475569';
      ctx.font = `400 ${subSize}px "DM Sans", sans-serif`;
      const subLines = wrapText(ctx, subheadline, width - pad * 2, 3);
      cursorY += Math.round(16 * scale);
      for (const line of subLines) {
        ctx.fillText(line, pad, cursorY);
        cursorY += subSize * 1.38;
      }

      const ruleY = height - pad - Math.round(92 * scale);
      ctx.strokeStyle = '#E2E8F0';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(pad, ruleY);
      ctx.lineTo(width - pad, ruleY);
      ctx.stroke();

      ctx.fillStyle = '#0F172A';
      ctx.font = `600 ${Math.round(44 * scale)}px "IBM Plex Mono", monospace`;
      ctx.textBaseline = 'bottom';
      ctx.fillText(priceStr, pad, height - pad - Math.round(28 * scale));

      ctx.fillStyle = '#64748B';
      ctx.font = `500 ${Math.round(21 * scale)}px "DM Sans", sans-serif`;
      ctx.fillText(`Starts ${dateStr} · ${product.durationWeeks} weeks · ${brandProfile.socialHandle}`, pad, height - pad);

      const btnFont = Math.round(23 * scale);
      ctx.font = `600 ${btnFont}px "Plus Jakarta Sans", sans-serif`;
      const btnW = Math.max(210 * scale, ctx.measureText(ctaLabel).width + 54 * scale);
      const btnH = Math.round(62 * scale);
      const btnX = width - pad - btnW;
      const btnY = height - pad - btnH;
      ctx.fillStyle = brandProfile.secondaryColor;
      roundRectPath(ctx, btnX, btnY, btnW, btnH, 10 * scale);
      ctx.fill();
      ctx.fillStyle = '#FFFFFF';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(ctaLabel, btnX + btnW / 2, btnY + btnH / 2 + 1);
      ctx.textAlign = 'left';
    }
    return;
  }

  if (bgImg) {
    drawCoverImage(ctx, bgImg, 0, 0, width, height);
  }

  if (template === 'cohort_poster') {
    const grad = ctx.createLinearGradient(0, 0, 0, height);
    grad.addColorStop(0, `${brandProfile.primaryColor}CC`);
    grad.addColorStop(0.5, `${brandProfile.primaryColor}B8`);
    grad.addColorStop(1, `${brandProfile.primaryColor}F2`);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height);

    ctx.strokeStyle = 'rgba(255,255,255,0.28)';
    ctx.lineWidth = Math.max(2, Math.round(2 * scale));
    ctx.strokeRect(pad * 0.55, pad * 0.55, width - pad * 1.1, height - pad * 1.1);

    drawDeterministicLogo(ctx, brandProfile, logoImg, pad, pad, Math.round(58 * scale), false);

    ctx.fillStyle = '#FFFFFF';
    ctx.font = `600 ${Math.round(22 * scale)}px "IBM Plex Mono", monospace`;
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    ctx.fillText(`${product.name} · Cohort`, width - pad, pad + Math.round(29 * scale));
    ctx.textAlign = 'left';

    const centerY = height * (ratio === '16:9' ? 0.44 : 0.46);
    const headSize = Math.round((ratio === '16:9' ? 70 : ratio === '9:16' ? 84 : 76) * scale);
    ctx.fillStyle = '#FFFFFF';
    ctx.font = `700 ${headSize}px "Plus Jakarta Sans", sans-serif`;
    ctx.textBaseline = 'top';
    const headLines = wrapText(ctx, headline, width - pad * 2.2, 3);
    let yPtr = centerY - (headLines.length * headSize * 1.12) / 2;
    for (const line of headLines) {
      ctx.fillText(line, pad, yPtr);
      yPtr += headSize * 1.1;
    }

    const subSize = Math.round(29 * scale);
    ctx.fillStyle = 'rgba(241,245,249,0.92)';
    ctx.font = `400 ${subSize}px "DM Sans", sans-serif`;
    const subLines = wrapText(ctx, subheadline, width - pad * 2.5, 3);
    yPtr += Math.round(22 * scale);
    for (const line of subLines) {
      ctx.fillText(line, pad, yPtr);
      yPtr += subSize * 1.38;
    }

    const stripH = Math.round(118 * scale);
    const stripY = height - pad - stripH;
    ctx.fillStyle = brandProfile.secondaryColor;
    roundRectPath(ctx, pad, stripY, width - pad * 2, stripH, 14 * scale);
    ctx.fill();

    ctx.fillStyle = '#FFFFFF';
    ctx.font = `600 ${Math.round(46 * scale)}px "IBM Plex Mono", monospace`;
    ctx.textBaseline = 'middle';
    ctx.fillText(priceStr, pad + Math.round(34 * scale), stripY + stripH * 0.42);

    ctx.fillStyle = 'rgba(255,255,255,0.88)';
    ctx.font = `500 ${Math.round(21 * scale)}px "DM Sans", sans-serif`;
    ctx.fillText(
      `Starts ${dateStr} · ${product.durationWeeks} weeks · ${brandProfile.socialHandle}`,
      pad + Math.round(34 * scale),
      stripY + stripH * 0.74
    );

    ctx.textAlign = 'right';
    ctx.fillStyle = '#FFFFFF';
    ctx.font = `700 ${Math.round(24 * scale)}px "Plus Jakarta Sans", sans-serif`;
    ctx.fillText(`${ctaLabel} →`, width - pad - Math.round(34 * scale), stripY + stripH / 2);
    ctx.textAlign = 'left';
    return;
  }

  const scrim = ctx.createLinearGradient(0, 0, 0, height);
  scrim.addColorStop(0, 'rgba(15,23,42,0.68)');
  scrim.addColorStop(0.42, 'rgba(15,23,42,0.34)');
  scrim.addColorStop(0.7, 'rgba(15,23,42,0.86)');
  scrim.addColorStop(1, 'rgba(15,23,42,0.96)');
  ctx.fillStyle = scrim;
  ctx.fillRect(0, 0, width, height);

  ctx.fillStyle = brandProfile.secondaryColor;
  ctx.fillRect(0, 0, width, Math.max(6, Math.round(8 * scale)));

  drawDeterministicLogo(ctx, brandProfile, logoImg, pad, pad + Math.round(4 * scale), Math.round(58 * scale), false);

  ctx.fillStyle = 'rgba(255,255,255,0.9)';
  ctx.font = `600 ${Math.round(21 * scale)}px "IBM Plex Mono", monospace`;
  ctx.textAlign = 'right';
  ctx.textBaseline = 'middle';
  ctx.fillText(`${product.name} · ${product.durationWeeks} Weeks`, width - pad, pad + Math.round(33 * scale));
  ctx.textAlign = 'left';

  const footerH = Math.round(104 * scale);
  const footerY = height - pad - footerH;

  ctx.font = `600 ${Math.round(23 * scale)}px "Plus Jakarta Sans", sans-serif`;
  const btnW = Math.max(220 * scale, ctx.measureText(ctaLabel).width + 58 * scale);
  const btnH = Math.round(64 * scale);
  const btnX = width - pad - btnW;
  const btnY = height - pad - btnH;
  ctx.fillStyle = brandProfile.secondaryColor;
  roundRectPath(ctx, btnX, btnY, btnW, btnH, 10 * scale);
  ctx.fill();
  ctx.fillStyle = '#FFFFFF';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(ctaLabel, btnX + btnW / 2, btnY + btnH / 2 + 1);
  ctx.textAlign = 'left';

  ctx.fillStyle = '#FFFFFF';
  ctx.font = `600 ${Math.round(46 * scale)}px "IBM Plex Mono", monospace`;
  ctx.textBaseline = 'bottom';
  ctx.fillText(priceStr, pad, height - pad - Math.round(32 * scale));

  ctx.fillStyle = '#CBD5E1';
  ctx.font = `500 ${Math.round(21 * scale)}px "DM Sans", sans-serif`;
  ctx.fillText(`Starts ${dateStr} · ${brandProfile.socialHandle}`, pad, height - pad);

  ctx.strokeStyle = 'rgba(255,255,255,0.24)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(pad, footerY - Math.round(16 * scale));
  ctx.lineTo(width - pad, footerY - Math.round(16 * scale));
  ctx.stroke();

  const subSize = Math.round((ratio === '16:9' ? 26 : 29) * scale);
  ctx.fillStyle = '#E2E8F0';
  ctx.font = `400 ${subSize}px "DM Sans", sans-serif`;
  const subLines = wrapText(ctx, subheadline, width - pad * 2, ratio === '16:9' ? 2 : 3);
  let textBottomY = footerY - Math.round(42 * scale);
  for (let i = subLines.length - 1; i >= 0; i--) {
    ctx.fillText(subLines[i], pad, textBottomY);
    textBottomY -= subSize * 1.38;
  }

  const headSize = Math.round((ratio === '16:9' ? 62 : ratio === '9:16' ? 76 : 68) * scale);
  ctx.fillStyle = '#FFFFFF';
  ctx.font = `700 ${headSize}px "Plus Jakarta Sans", sans-serif`;
  const headLines = wrapText(ctx, headline, width - pad * 2, 3);
  textBottomY -= Math.round(18 * scale);
  for (let i = headLines.length - 1; i >= 0; i--) {
    ctx.fillText(headLines[i], pad, textBottomY);
    textBottomY -= headSize * 1.1;
  }
}
