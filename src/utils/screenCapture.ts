import type {AppId, DesktopWindowState} from '../types/agent';

export interface VirtualSnapshotContext {
  windows: Record<string, DesktopWindowState>;
  activeAppId: AppId;
  paintCanvas: HTMLCanvasElement | null;
  noteTitle: string;
  noteContent: string;
  calcExpr: string;
  calcResult: string;
  browserUrl: string;
  browserName: string;
  stageWidth: number;
  stageHeight: number;
}

/**
 * Generates a crisp PNG screenshot of the virtual desktop layout (including
 * actual live Paint canvas artwork, open windows, and visible content) so
 * vision-enabled AI brains can literally "see" what is on screen.
 */
export function captureVirtualDesktopScreenshot(ctxInfo: VirtualSnapshotContext): string {
  const outW = 960;
  const outH = 580;
  const c = document.createElement('canvas');
  c.width = outW;
  c.height = outH;
  const ctx = c.getContext('2d');
  if (!ctx) return '';

  const sx = outW / Math.max(ctxInfo.stageWidth || 960, 400);
  const sy = outH / Math.max(ctxInfo.stageHeight || 580, 300);

  // Subtle architectural backdrop
  const grad = ctx.createLinearGradient(0, 0, outW, outH);
  grad.addColorStop(0, '#CBD5E1');
  grad.addColorStop(0.55, '#E2E8F0');
  grad.addColorStop(1, '#F1F5F9');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, outW, outH);

  // Left icon strip labels
  const icons = ['Paint', 'Notes', 'Calculator', 'Browser', 'Files', 'READMEs'];
  ctx.font = '600 11px sans-serif';
  ctx.textAlign = 'center';
  icons.forEach((label, idx) => {
    const iy = 24 + idx * 72;
    ctx.fillStyle = 'rgba(255,255,255,0.88)';
    roundRect(ctx, 20, iy, 40, 40, 10);
    ctx.fill();
    ctx.strokeStyle = 'rgba(15,23,42,0.12)';
    ctx.stroke();
    ctx.fillStyle = '#0F172A';
    ctx.fillText(label, 40, iy + 54);
  });

  // Draw open windows ordered by zIndex
  const openWins = Object.values(ctxInfo.windows)
    .filter((w) => w.isOpen && !w.isMinimized)
    .sort((a, b) => a.zIndex - b.zIndex);

  for (const w of openWins) {
    const wx = w.isMaximized ? 12 : Math.max(8, Math.min(outW - 180, w.x * sx));
    const wy = w.isMaximized ? 12 : Math.max(8, Math.min(outH - 120, w.y * sy));
    const ww = w.isMaximized ? outW - 24 : Math.max(180, Math.min(outW - wx - 8, w.width * sx));
    const wh = w.isMaximized ? outH - 60 : Math.max(140, Math.min(outH - wy - 44, w.height * sy));

    ctx.save();
    ctx.fillStyle = '#FFFFFF';
    ctx.shadowColor = 'rgba(15,23,42,0.22)';
    ctx.shadowBlur = w.id === ctxInfo.activeAppId ? 20 : 8;
    roundRect(ctx, wx, wy, ww, wh, 10);
    ctx.fill();
    ctx.restore();

    ctx.strokeStyle = w.id === ctxInfo.activeAppId ? '#2563EB' : '#CBD5E1';
    ctx.lineWidth = w.id === ctxInfo.activeAppId ? 2 : 1;
    roundRect(ctx, wx, wy, ww, wh, 10);
    ctx.stroke();

    // Title bar
    ctx.fillStyle = '#F8FAFC';
    ctx.fillRect(wx + 1, wy + 1, ww - 2, 28);
    ctx.fillStyle = '#0F172A';
    ctx.font = '600 12px sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(w.title, wx + 12, wy + 19);

    // Body content preview per app
    if (w.id === 'paint' && ctxInfo.paintCanvas) {
      try {
        ctx.drawImage(ctxInfo.paintCanvas, wx + 10, wy + 38, ww - 20, wh - 48);
        ctx.strokeStyle = '#E2E8F0';
        ctx.lineWidth = 1;
        ctx.strokeRect(wx + 10, wy + 38, ww - 20, wh - 48);
      } catch {
        // ignore tainted canvas
      }
    } else if (w.id === 'notes') {
      ctx.fillStyle = '#475569';
      ctx.font = '600 11px monospace';
      ctx.fillText(ctxInfo.noteTitle || 'scratchpad.md', wx + 12, wy + 48);
      ctx.fillStyle = '#1E293B';
      ctx.font = '400 11px monospace';
      const lines = (ctxInfo.noteContent || '(empty)').split('\n').slice(0, 12);
      lines.forEach((line, i) => {
        ctx.fillText(line.slice(0, 56), wx + 12, wy + 68 + i * 16);
      });
    } else if (w.id === 'calculator') {
      ctx.fillStyle = '#F1F5F9';
      roundRect(ctx, wx + 14, wy + 40, ww - 28, 52, 8);
      ctx.fill();
      ctx.fillStyle = '#0F172A';
      ctx.font = '700 22px monospace';
      ctx.textAlign = 'right';
      ctx.fillText(ctxInfo.calcResult || ctxInfo.calcExpr || '0', wx + ww - 22, wy + 74);
      ctx.textAlign = 'left';
    } else if (w.id === 'browser') {
      ctx.fillStyle = '#F1F5F9';
      ctx.fillRect(wx + 10, wy + 36, ww - 20, 24);
      ctx.fillStyle = '#334155';
      ctx.font = '500 11px monospace';
      ctx.fillText(ctxInfo.browserUrl, wx + 18, wy + 52);
      ctx.fillStyle = '#0F172A';
      ctx.font = '600 13px sans-serif';
      ctx.fillText(
        ctxInfo.browserName ? `Requester: ${ctxInfo.browserName}` : 'Sandbox Browser Page',
        wx + 16,
        wy + 88
      );
    } else {
      ctx.fillStyle = '#64748B';
      ctx.font = '400 12px sans-serif';
      ctx.fillText(`${w.title} open`, wx + 14, wy + 56);
    }
  }

  // Taskbar
  ctx.fillStyle = 'rgba(255,255,255,0.88)';
  ctx.fillRect(0, outH - 36, outW, 36);
  ctx.strokeStyle = '#CBD5E1';
  ctx.beginPath();
  ctx.moveTo(0, outH - 36);
  ctx.lineTo(outW, outH - 36);
  ctx.stroke();

  return c.toDataURL('image/png');
}

/**
 * Captures a single real screenshot from the user's screen or chosen app window
 * using the browser's built-in Screen Capture API (with explicit user permission).
 */
export async function captureRealScreenFrame(): Promise<string> {
  if (!navigator.mediaDevices?.getDisplayMedia) {
    throw new Error('Screen capture is not supported in this browser.');
  }

  const stream = await navigator.mediaDevices.getDisplayMedia({
    video: {cursor: 'always'} as MediaTrackConstraints,
    audio: false,
  });

  try {
    const video = document.createElement('video');
    video.srcObject = stream;
    video.muted = true;
    await video.play();
    await new Promise((r) => setTimeout(r, 180));

    const maxW = 1280;
    const vw = video.videoWidth || 1280;
    const vh = video.videoHeight || 720;
    const scale = Math.min(1, maxW / vw);

    const canvas = document.createElement('canvas');
    canvas.width = Math.round(vw * scale);
    canvas.height = Math.round(vh * scale);
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Unable to read screen frame.');
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);

    return canvas.toDataURL('image/jpeg', 0.78);
  } finally {
    stream.getTracks().forEach((track) => track.stop());
  }
}

function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}
