import React, {useRef} from 'react';
import {Maximize2, Minimize2, Minus, X} from 'lucide-react';
import type {DesktopWindowState} from '../types/agent';

interface DesktopWindowProps {
  win: DesktopWindowState;
  isActive: boolean;
  onFocus: () => void;
  onClose: () => void;
  onMinimize: () => void;
  onToggleMaximize: () => void;
  onMove: (x: number, y: number) => void;
  icon: React.ReactNode;
  children: React.ReactNode;
}

export const DesktopWindow: React.FC<DesktopWindowProps> = ({
  win,
  isActive,
  onFocus,
  onClose,
  onMinimize,
  onToggleMaximize,
  onMove,
  icon,
  children,
}) => {
  const dragRef = useRef<{startX: number; startY: number; origX: number; origY: number} | null>(null);

  if (!win.isOpen || win.isMinimized) return null;

  const handleTitlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (win.isMaximized) return;
    if ((e.target as HTMLElement).closest('button')) return;
    onFocus();
    dragRef.current = {
      startX: e.clientX,
      startY: e.clientY,
      origX: win.x,
      origY: win.y,
    };
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handleTitlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragRef.current) return;
    const dx = e.clientX - dragRef.current.startX;
    const dy = e.clientY - dragRef.current.startY;
    onMove(Math.max(8, dragRef.current.origX + dx), Math.max(8, dragRef.current.origY + dy));
  };

  const handleTitlePointerUp = () => {
    dragRef.current = null;
  };

  const frameStyle: React.CSSProperties = win.isMaximized
    ? {
        left: 12,
        top: 12,
        right: 12,
        bottom: 58,
        zIndex: win.zIndex,
      }
    : {
        left: win.x,
        top: win.y,
        width: win.width,
        height: win.height,
        maxWidth: 'calc(100% - 20px)',
        maxHeight: 'calc(100% - 64px)',
        zIndex: win.zIndex,
      };

  return (
    <div
      data-agent-window={win.id}
      onMouseDown={onFocus}
      style={frameStyle}
      className={`absolute flex flex-col overflow-hidden rounded-xl border bg-white transition-shadow ${
        isActive
          ? 'border-slate-300 shadow-[0_18px_40px_-14px_rgba(15,23,42,0.28)]'
          : 'border-slate-200/90 shadow-[0_8px_24px_-12px_rgba(15,23,42,0.16)]'
      }`}
    >
      {/* Title Bar */}
      <div
        onPointerDown={handleTitlePointerDown}
        onPointerMove={handleTitlePointerMove}
        onPointerUp={handleTitlePointerUp}
        onDoubleClick={onToggleMaximize}
        className={`flex h-9 select-none items-center justify-between border-b px-3 cursor-grab active:cursor-grabbing ${
          isActive ? 'border-slate-200 bg-white' : 'border-slate-100 bg-slate-50'
        }`}
      >
        <div className="flex min-w-0 items-center gap-2">
          <span className="text-slate-500 shrink-0">{icon}</span>
          <span className="truncate text-xs font-semibold text-slate-800">{win.title}</span>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={onMinimize}
            title="Minimize"
            aria-label="Minimize window"
            className="flex h-6 w-6 items-center justify-center rounded-md text-slate-500 hover:bg-slate-100 hover:text-slate-800 cursor-pointer"
          >
            <Minus className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={onToggleMaximize}
            title={win.isMaximized ? 'Restore' : 'Maximize'}
            aria-label={win.isMaximized ? 'Restore window' : 'Maximize window'}
            className="flex h-6 w-6 items-center justify-center rounded-md text-slate-500 hover:bg-slate-100 hover:text-slate-800 cursor-pointer"
          >
            {win.isMaximized ? <Minimize2 className="h-3 w-3" /> : <Maximize2 className="h-3 w-3" />}
          </button>
          <button
            type="button"
            onClick={onClose}
            title="Close"
            aria-label="Close window"
            className="flex h-6 w-6 items-center justify-center rounded-md text-slate-500 hover:bg-red-50 hover:text-red-600 cursor-pointer"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* Content */}
      <div className="min-h-0 flex-1 overflow-hidden">{children}</div>
    </div>
  );
};
