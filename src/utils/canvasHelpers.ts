export function sanitizeSvgMarkup(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed.includes('<svg')) {
    throw new Error('Code must contain an <svg> element.');
  }
  const withoutScripts = trimmed
    .replace(/<script[\s\S]*?<\/script>/gi, '')
    .replace(/<foreignObject[\s\S]*?<\/foreignObject>/gi, '')
    .replace(/\son[a-z]+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, '')
    .replace(/javascript:/gi, '');

  if (!/xmlns\s*=/.test(withoutScripts)) {
    return withoutScripts.replace('<svg', '<svg xmlns="http://www.w3.org/2000/svg"');
  }
  return withoutScripts;
}

export async function renderSvgToCanvas(
  canvas: HTMLCanvasElement,
  rawSvg: string,
  clearFirst = true
): Promise<void> {
  const safeSvg = sanitizeSvgMarkup(rawSvg);
  const blob = new Blob([safeSvg], {type: 'image/svg+xml;charset=utf-8'});
  const url = URL.createObjectURL(blob);

  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const image = new Image();
      image.onload = () => resolve(image);
      image.onerror = () => reject(new Error('Could not parse SVG markup onto the canvas.'));
      image.src = url;
    });

    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas context unavailable.');

    if (clearFirst) {
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
    }

    const scale = Math.min(
      (canvas.width * 0.92) / (img.naturalWidth || canvas.width),
      (canvas.height * 0.92) / (img.naturalHeight || canvas.height)
    );
    const drawW = (img.naturalWidth || canvas.width) * scale;
    const drawH = (img.naturalHeight || canvas.height) * scale;
    const dx = (canvas.width - drawW) / 2;
    const dy = (canvas.height - drawH) / 2;

    ctx.drawImage(img, dx, dy, drawW, drawH);
  } finally {
    URL.revokeObjectURL(url);
  }
}

export function triggerTextDownload(filename: string, content: string, mime = 'text/plain') {
  const blob = new Blob([content], {type: mime});
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function triggerDataUrlDownload(filename: string, dataUrl: string) {
  const a = document.createElement('a');
  a.href = dataUrl;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
}

export function formatBytesLabel(text: string): string {
  const bytes = new Blob([text]).size;
  if (bytes < 1024) return `${bytes} B`;
  return `${(bytes / 1024).toFixed(1)} KB`;
}
