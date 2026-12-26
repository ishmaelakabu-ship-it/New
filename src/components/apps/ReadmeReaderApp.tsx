import React from 'react';
import {ExternalLink, Play} from 'lucide-react';
import type {AppDefinition, AppId} from '../../types/agent';

interface ReadmeReaderAppProps {
  apps: AppDefinition[];
  selectedAppId: AppId;
  onSelectApp: (id: AppId) => void;
  onRunSample: (command: string) => void;
}

export const ReadmeReaderApp: React.FC<ReadmeReaderAppProps> = ({
  apps,
  selectedAppId,
  onSelectApp,
  onRunSample,
}) => {
  const active = apps.find((a) => a.id === selectedAppId) || apps[0];

  return (
    <div className="flex h-full bg-white">
      <div className="w-44 border-r border-slate-200 bg-slate-50/70 overflow-y-auto shrink-0">
        <div className="border-b border-slate-200 px-3 py-2 text-xs font-medium text-slate-600">
          App Guides ({apps.length})
        </div>
        <div className="divide-y divide-slate-100">
          {apps.map((app) => (
            <button
              key={app.id}
              type="button"
              onClick={() => onSelectApp(app.id)}
              className={`block w-full px-3 py-2.5 text-left text-xs transition-colors cursor-pointer ${
                active?.id === app.id
                  ? 'bg-white font-semibold text-[#2563EB]'
                  : 'font-medium text-slate-600 hover:bg-white/60 hover:text-slate-900'
              }`}
            >
              <div className="truncate">{app.name}</div>
              {app.learnedFrom === 'web' && (
                <div className="text-[10px] font-normal text-slate-400">Learned from web</div>
              )}
              {app.learnedFrom === 'screenshot' && (
                <div className="text-[10px] font-normal text-slate-400">Learned from screen</div>
              )}
            </button>
          ))}
        </div>
      </div>

      {active && (
        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          <div>
            <div className="text-xs text-slate-500">
              {active.category} ·{' '}
              {active.learnedFrom === 'web'
                ? 'Learned from web search'
                : active.learnedFrom === 'screenshot'
                  ? 'Learned visually from screenshot'
                  : active.learned
                    ? 'Learned by DeskPilot'
                    : 'Not yet learned'}
            </div>
            <h3 className="mt-1 text-base font-semibold text-slate-900">{active.name}</h3>
            {active.learnedSummary && (
              <p className="mt-1.5 text-xs leading-relaxed text-slate-600">{active.learnedSummary}</p>
            )}
          </div>

          {/* Visual Screenshot Click-Map when DeskPilot learned from a screenshot */}
          {active.screenshotGuide && (
            <div className="space-y-2.5">
              <div className="text-xs font-semibold text-slate-800">
                Visual Action Map · {active.screenshotGuide.taskGoal}
              </div>
              <div className="relative overflow-hidden rounded-lg border border-slate-200 bg-slate-100">
                <img
                  src={active.screenshotGuide.imageDataUrl}
                  alt={`${active.name} analyzed screenshot`}
                  className="block w-full h-auto"
                />
                {active.screenshotGuide.pins.map((pin) => (
                  <div
                    key={`${pin.number}-${pin.label}`}
                    title={`${pin.number}. ${pin.label} — ${pin.action}`}
                    style={{
                      left: `${Math.max(4, Math.min(96, pin.x))}%`,
                      top: `${Math.max(6, Math.min(94, pin.y))}%`,
                    }}
                    className="absolute -translate-x-1/2 -translate-y-1/2 flex h-6 w-6 items-center justify-center rounded-full border-2 border-white bg-[#2563EB] text-[11px] font-bold text-white shadow-md"
                  >
                    {pin.number}
                  </div>
                ))}
              </div>
              <ol className="space-y-1 text-xs text-slate-700">
                {active.screenshotGuide.pins.map((pin) => (
                  <li key={`leg-${pin.number}`} className="flex gap-2">
                    <span className="font-mono font-semibold text-[#2563EB] tabular-nums">{pin.number}.</span>
                    <span>
                      <strong>{pin.label}:</strong> {pin.action}
                    </span>
                  </li>
                ))}
              </ol>
            </div>
          )}

          {active.sources && active.sources.length > 0 && (
            <div>
              <div className="text-xs font-semibold text-slate-800 mb-1.5">Web Sources Learned From</div>
              <div className="space-y-1">
                {active.sources.map((src) => (
                  <a
                    key={src.url}
                    href={src.url}
                    target="_blank"
                    rel="noreferrer"
                    className="flex items-center gap-1.5 text-xs text-[#2563EB] hover:underline truncate"
                  >
                    <ExternalLink className="h-3 w-3 shrink-0" />
                    <span className="truncate">{src.title || src.url}</span>
                  </a>
                ))}
              </div>
            </div>
          )}

          {active.sampleCommands.length > 0 && (
            <div>
              <div className="text-xs font-semibold text-slate-800 mb-2">Try a Learned Command</div>
              <div className="space-y-1.5">
                {active.sampleCommands.map((cmd) => (
                  <button
                    key={cmd}
                    type="button"
                    onClick={() => onRunSample(cmd)}
                    className="flex w-full items-center justify-between gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-left text-xs text-slate-800 hover:border-[#2563EB]/40 hover:bg-blue-50/40 transition-colors cursor-pointer"
                  >
                    <span className="truncate">{cmd}</span>
                    <Play className="h-3.5 w-3.5 text-[#2563EB] shrink-0" />
                  </button>
                ))}
              </div>
            </div>
          )}

          <div>
            <div className="text-xs font-semibold text-slate-800 mb-2">Guide & README.md</div>
            <pre className="whitespace-pre-wrap rounded-lg border border-slate-200 bg-slate-50 p-3.5 font-mono text-[11.5px] leading-relaxed text-slate-700">
              {active.readme}
            </pre>
          </div>
        </div>
      )}
    </div>
  );
};
