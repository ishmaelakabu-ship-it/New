import React from 'react';
import type {CursorState} from '../types/agent';

interface AgentCursorProps {
  cursor: CursorState;
}

export const AgentCursor: React.FC<AgentCursorProps> = ({cursor}) => {
  if (!cursor.visible) return null;

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed left-0 top-0 z-[100]"
      style={{
        transform: `translate3d(${cursor.x}px, ${cursor.y}px, 0)`,
        transition: cursor.drawing
          ? 'transform 45ms linear'
          : 'transform 380ms cubic-bezier(0.22, 1, 0.36, 1)',
      }}
    >
      {/* Click Ripple */}
      {cursor.clicking && (
        <span className="animate-cursor-ripple absolute left-0 top-0 h-8 w-8 rounded-full border-2 border-[#2563EB] bg-[#2563EB]/20" />
      )}

      {/* Pointer Glyph */}
      <svg
        width="24"
        height="24"
        viewBox="0 0 24 24"
        fill="none"
        className="drop-shadow-[0_2px_6px_rgba(15,23,42,0.35)]"
      >
        <path
          d="M4 3L19.5 11.2L11.7 13.4L8.6 20.8L4 3Z"
          fill={cursor.drawing ? '#0F172A' : '#2563EB'}
          stroke="#FFFFFF"
          strokeWidth="1.8"
          strokeLinejoin="round"
        />
      </svg>

      {/* Live Action Label */}
      {cursor.label && (
        <div className="absolute left-5 top-5 max-w-[220px] truncate rounded-md border border-slate-700/80 bg-[#0F172A]/95 px-2.5 py-1 text-[11px] font-medium text-white shadow-lg backdrop-blur-xs">
          {cursor.label}
        </div>
      )}
    </div>
  );
};
