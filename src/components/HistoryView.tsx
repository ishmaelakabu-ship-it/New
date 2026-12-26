import React from 'react';
import {Play, Trash2} from 'lucide-react';
import type {TaskHistoryEntry} from '../types/agent';

interface HistoryViewProps {
  history: TaskHistoryEntry[];
  onRunAgain: (command: string, mode: 'live' | 'code') => void;
  onDelete: (id: string) => void;
  onClearAll: () => void;
}

export const HistoryView: React.FC<HistoryViewProps> = ({
  history,
  onRunAgain,
  onDelete,
  onClearAll,
}) => {
  return (
    <div className="mx-auto flex h-full w-full max-w-[1280px] flex-col px-6 py-6">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-200 pb-5">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-slate-900">Task History</h1>
          <p className="mt-1 text-sm text-slate-600">
            Completed voice and typed tasks saved locally in your browser.
          </p>
        </div>
        {history.length > 0 && (
          <button
            type="button"
            onClick={onClearAll}
            className="rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
          >
            Clear History
          </button>
        )}
      </div>

      <div className="mt-6 flex-1 overflow-auto rounded-xl border border-slate-200 bg-white">
        {history.length === 0 ? (
          <div className="flex h-64 flex-col items-center justify-center p-6 text-center">
            <h2 className="text-sm font-semibold text-slate-800">No tasks recorded yet</h2>
            <p className="mt-1 text-xs text-slate-500 max-w-sm">
              Run a command in Workspace (such as &ldquo;Open Paint and draw an elephant sitting&rdquo;) and it will appear here so you can replay it anytime.
            </p>
          </div>
        ) : (
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-600">
                <th className="px-4 py-3">Command</th>
                <th className="px-4 py-3">Mode</th>
                <th className="px-4 py-3 text-right">Steps</th>
                <th className="px-4 py-3 text-right">Duration</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {history.map((entry) => (
                <tr key={entry.id} className="hover:bg-slate-50/70 transition-colors">
                  <td className="px-4 py-3">
                    <div className="font-medium text-slate-900">{entry.command}</div>
                    <div className="mt-0.5 text-xs text-slate-500 truncate max-w-md">
                      {entry.brainLabel ? `${entry.brainLabel}${entry.usedScreenshot ? ' · Vision' : ''} · ` : ''}
                      {entry.reply}
                    </div>
                  </td>
                  <td className="px-4 py-3 text-xs text-slate-600 whitespace-nowrap">
                    {entry.mode === 'code' ? 'Paste Code' : 'Live Draw'}
                  </td>
                  <td className="px-4 py-3 text-right font-mono text-xs text-slate-700 tabular-nums">
                    {entry.stepsCount}
                  </td>
                  <td className="px-4 py-3 text-right font-mono text-xs text-slate-700 tabular-nums whitespace-nowrap">
                    {(entry.durationMs / 1000).toFixed(1)}s
                  </td>
                  <td className="px-4 py-3 text-xs whitespace-nowrap">
                    <span
                      className={
                        entry.status === 'completed'
                          ? 'text-emerald-700 font-medium'
                          : entry.status === 'stopped'
                            ? 'text-amber-700 font-medium'
                            : 'text-red-700 font-medium'
                      }
                    >
                      {entry.status === 'completed'
                        ? 'Completed'
                        : entry.status === 'stopped'
                          ? 'Stopped'
                          : 'Error'}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-right whitespace-nowrap">
                    <div className="inline-flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => onRunAgain(entry.command, entry.mode)}
                        className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
                      >
                        <Play className="h-3 w-3" /> Replay
                      </button>
                      <button
                        type="button"
                        onClick={() => onDelete(entry.id)}
                        aria-label="Delete task"
                        className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-slate-200 bg-white text-slate-400 hover:border-red-200 hover:bg-red-50 hover:text-red-600 cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
};
