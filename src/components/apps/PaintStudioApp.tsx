import React, {useEffect, useRef, useState} from 'react';
import {Code2, Download, Eraser, Paintbrush, Play, Save, Undo2} from 'lucide-react';
import {renderSvgToCanvas, triggerDataUrlDownload} from '../../utils/canvasHelpers';

const PALETTE = [
  '#0F172A',
  '#475569',
  '#94A3B8',
  '#2563EB',
  '#0D9488',
  '#16A34A',
  '#D97706',
  '#DC2626',
  '#7C3AED',
  '#FFFFFF',
];

export interface PaintStudioAppProps {
  canvasRef: React.RefObject<HTMLCanvasElement | null>;
  activeColor: string;
  onChangeColor: (color: string) => void;
  brushSize: number;
  onChangeBrushSize: (size: number) => void;
  mode: 'canvas' | 'code';
  onChangeMode: (mode: 'canvas' | 'code') => void;
  svgCode: string;
  onChangeSvgCode: (code: string) => void;
  onSaveToFiles: (filename: string, dataUrl: string) => void;
  onClearRequest: () => void;
  onPushSnapshot: (dataUrl: string) => void;
  onUndo: () => void;
  canUndo: boolean;
  codeError: string | null;
  onSetCodeError: (err: string | null) => void;
}

export const PaintStudioApp: React.FC<PaintStudioAppProps> = ({
  canvasRef,
  activeColor,
  onChangeColor,
  brushSize,
  onChangeBrushSize,
  mode,
  onChangeMode,
  svgCode,
  onChangeSvgCode,
  onSaveToFiles,
  onClearRequest,
  onPushSnapshot,
  onUndo,
  canUndo,
  codeError,
  onSetCodeError,
}) => {
  const isDrawingRef = useRef(false);
  const lastPointRef = useRef<{x: number; y: number} | null>(null);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    // Initialize white canvas only if completely empty/transparent
    const sample = ctx.getImageData(0, 0, 1, 1).data;
    if (sample[3] === 0) {
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
    }
  }, [canvasRef]);

  const getCanvasCoords = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current!;
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * canvas.width,
      y: ((e.clientY - rect.top) / rect.height) * canvas.height,
    };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    onPushSnapshot(canvas.toDataURL('image/png'));
    isDrawingRef.current = true;
    const pt = getCanvasCoords(e);
    lastPointRef.current = pt;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.beginPath();
    ctx.fillStyle = activeColor;
    ctx.arc(pt.x, pt.y, brushSize / 2, 0, Math.PI * 2);
    ctx.fill();
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isDrawingRef.current || !lastPointRef.current) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const pt = getCanvasCoords(e);
    ctx.beginPath();
    ctx.strokeStyle = activeColor;
    ctx.lineWidth = brushSize;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.moveTo(lastPointRef.current.x, lastPointRef.current.y);
    ctx.lineTo(pt.x, pt.y);
    ctx.stroke();
    lastPointRef.current = pt;
  };

  const handlePointerUp = () => {
    isDrawingRef.current = false;
    lastPointRef.current = null;
  };

  const handleRunSvg = async () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    onSetCodeError(null);
    try {
      onPushSnapshot(canvas.toDataURL('image/png'));
      await renderSvgToCanvas(canvas, svgCode, true);
      onChangeMode('canvas');
    } catch (err) {
      onSetCodeError(err instanceof Error ? err.message : 'Unable to render SVG code.');
    }
  };

  const handleSave = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const name = `drawing-${Date.now().toString().slice(-4)}.png`;
    onSaveToFiles(name, canvas.toDataURL('image/png'));
    setSavedNotice(`Saved ${name}`);
    setTimeout(() => setSavedNotice(null), 2200);
  };

  const handleDownload = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    triggerDataUrlDownload('deskpilot-drawing.png', canvas.toDataURL('image/png'));
  };

  return (
    <div className="flex h-full flex-col bg-slate-50">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-white px-3 py-2">
        <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-0.5">
          <button
            type="button"
            data-agent-target="paint-tab-canvas"
            onClick={() => onChangeMode('canvas')}
            className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              mode === 'canvas' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Paintbrush className="h-3.5 w-3.5" aria-hidden="true" />
            Canvas
          </button>
          <button
            type="button"
            data-agent-target="paint-tab-code"
            onClick={() => onChangeMode('code')}
            className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              mode === 'code' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Code2 className="h-3.5 w-3.5" aria-hidden="true" />
            Paste Code
          </button>
        </div>

        <div className="flex items-center gap-1.5">
          {savedNotice && (
            <span className="text-xs font-medium text-emerald-700 mr-1">{savedNotice}</span>
          )}
          <button
            type="button"
            data-agent-target="paint-undo"
            onClick={onUndo}
            disabled={!canUndo}
            title="Undo"
            className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 disabled:opacity-40 cursor-pointer"
          >
            <Undo2 className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            data-agent-target="paint-clear"
            onClick={onClearRequest}
            title="Clear canvas"
            className="inline-flex h-7 items-center gap-1 rounded-md border border-slate-200 bg-white px-2 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Eraser className="h-3.5 w-3.5" aria-hidden="true" />
            Clear
          </button>
          <button
            type="button"
            data-agent-target="paint-save"
            onClick={handleSave}
            className="inline-flex h-7 items-center gap-1 rounded-md bg-slate-900 px-2.5 text-xs font-medium text-white hover:bg-slate-800 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Save className="h-3.5 w-3.5" aria-hidden="true" />
            Save
          </button>
          <button
            type="button"
            onClick={handleDownload}
            title="Download PNG"
            className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 cursor-pointer"
          >
            <Download className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* Color & Brush Bar */}
      {mode === 'canvas' && (
        <div className="flex items-center justify-between gap-3 border-b border-slate-200 bg-white/80 px-3 py-1.5">
          <div className="flex items-center gap-1.5">
            {PALETTE.map((hex) => (
              <button
                key={hex}
                type="button"
                data-agent-target={`paint-color-${hex}`}
                onClick={() => onChangeColor(hex)}
                aria-label={`Color ${hex}`}
                className={`h-5 w-5 rounded-full border transition-transform cursor-pointer ${
                  activeColor === hex
                    ? 'scale-110 border-[#2563EB] ring-2 ring-[#2563EB]/30'
                    : 'border-slate-300 hover:scale-105'
                }`}
                style={{backgroundColor: hex}}
              />
            ))}
          </div>
          <label className="flex items-center gap-2 text-xs text-slate-600">
            <span>Size</span>
            <input
              type="range"
              min={1}
              max={18}
              value={brushSize}
              onChange={(e) => onChangeBrushSize(Number(e.target.value))}
              className="w-20 accent-[#2563EB]"
            />
            <span className="w-5 text-right font-mono tabular-nums text-slate-800">{brushSize}</span>
          </label>
        </div>
      )}

      {/* Body */}
      <div className="relative flex-1 overflow-hidden p-3">
        {/* Always mount canvas so agent can render onto it even right after switching tabs */}
        <div
          className={`flex h-full w-full items-center justify-center rounded-lg border border-slate-200 bg-white shadow-inner overflow-hidden ${
            mode === 'code' ? 'hidden' : ''
          }`}
        >
          <canvas
            ref={canvasRef}
            width={640}
            height={420}
            data-agent-target="paint-canvas"
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerUp}
            className="h-full w-full object-contain touch-none cursor-crosshair bg-white"
          />
        </div>

        {mode === 'code' && (
          <div className="flex h-full flex-col gap-2">
            <div className="flex items-center justify-between">
              <p className="text-xs text-slate-600">
                Paste SVG artwork markup here or let DeskPilot write it, then run it on the canvas.
              </p>
              <button
                type="button"
                data-agent-target="paint-run-code"
                onClick={handleRunSvg}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#2563EB] px-3 py-1.5 text-xs font-medium text-white hover:bg-[#1D4ED8] whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Play className="h-3.5 w-3.5" aria-hidden="true" />
                Run on Canvas
              </button>
            </div>
            {codeError && (
              <div className="rounded-md border border-red-200 bg-red-50 px-3 py-1.5 text-xs text-red-700">
                {codeError}
              </div>
            )}
            <textarea
              data-agent-target="paint-code-editor"
              value={svgCode}
              onChange={(e) => onChangeSvgCode(e.target.value)}
              spellCheck={false}
              placeholder="<svg viewBox=&quot;0 0 640 420&quot; xmlns=&quot;http://www.w3.org/2000/svg&quot;>...</svg>"
              className="flex-1 resize-none rounded-lg border border-slate-200 bg-slate-900 p-3 font-mono text-xs leading-relaxed text-slate-100 focus:border-[#2563EB] focus:outline-none"
            />
          </div>
        )}
      </div>
    </div>
  );
};
