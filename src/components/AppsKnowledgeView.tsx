import React, {useRef, useState} from 'react';
import {BookOpen, Loader2, Play, Plus, Trash2, Upload} from 'lucide-react';
import type {AppDefinition, LearnedReadmeResponse} from '../types/agent';

interface AppsKnowledgeViewProps {
  apps: AppDefinition[];
  onAddOrUpdateApp: (app: AppDefinition) => void;
  onDeleteCustomApp: (id: string) => void;
  onRunCommand: (command: string) => void;
  onOpenInDesktop: (id: string) => void;
}

export const AppsKnowledgeView: React.FC<AppsKnowledgeViewProps> = ({
  apps,
  onAddOrUpdateApp,
  onDeleteCustomApp,
  onRunCommand,
  onOpenInDesktop,
}) => {
  const [selectedId, setSelectedId] = useState<string>(apps[0]?.id || 'paint');
  const [showAddForm, setShowAddForm] = useState(false);
  const [newName, setNewName] = useState('');
  const [newReadme, setNewReadme] = useState('');
  const [isLearning, setIsLearning] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const selected = apps.find((a) => a.id === selectedId) || apps[0] || null;

  const handleUploadFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    setNewReadme(text);
    if (!newName.trim()) {
      setNewName(file.name.replace(/\.(md|txt|markdown)$/i, '').replace(/[-_]/g, ' '));
    }
    e.target.value = '';
  };

  const learnFromReadme = async (appName: string, readmeText: string, existing?: AppDefinition) => {
    setError(null);
    setIsLearning(true);
    try {
      const res = await fetch('/api/agent/learn-readme', {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({appName, readmeText}),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Could not analyze README.');
      }
      const learned = data as LearnedReadmeResponse;
      const slug = existing?.id || `custom-${appName.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 24)}-${Date.now().toString().slice(-3)}`;

      const updated: AppDefinition = {
        id: slug,
        name: appName.trim(),
        shortDesc: learned.summary,
        category: learned.category || 'Custom',
        isBuiltIn: existing?.isBuiltIn ?? false,
        launchCommand: learned.launchCommand || appName.toLowerCase(),
        readme: readmeText,
        learned: true,
        learnedSummary: learned.summary,
        capabilities: learned.capabilities || [],
        keyControls: learned.keyControls || [],
        sampleCommands: learned.sampleCommands || [],
        learnedAt: new Date().toLocaleDateString(),
      };

      onAddOrUpdateApp(updated);
      setSelectedId(updated.id);
      setShowAddForm(false);
      setNewName('');
      setNewReadme('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to learn from README.');
    } finally {
      setIsLearning(false);
    }
  };

  return (
    <div className="mx-auto flex h-full w-full max-w-[1280px] flex-col px-6 py-6">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-200 pb-5">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-slate-900">Apps & README Knowledge</h1>
          <p className="mt-1 text-sm text-slate-600">
            Register any app by uploading or pasting its README. DeskPilot reads it with AI to learn its controls and workflows.
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            setShowAddForm((prev) => !prev);
            setError(null);
          }}
          className="inline-flex items-center gap-1.5 rounded-lg bg-[#2563EB] px-4 py-2 text-sm font-medium text-white hover:bg-[#1D4ED8] whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          Add App README
        </button>
      </div>

      {showAddForm && (
        <div className="mt-5 rounded-xl border border-slate-200 bg-white p-5">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
            <h2 className="text-sm font-semibold text-slate-900">Teach DeskPilot a New App</h2>
            <div>
              <input
                ref={fileInputRef}
                type="file"
                accept=".md,.txt,.markdown"
                onChange={handleUploadFile}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 cursor-pointer"
              >
                <Upload className="h-3.5 w-3.5" />
                Upload README.md
              </button>
            </div>
          </div>

          <div className="space-y-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">App Name</label>
              <input
                type="text"
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="e.g., Blender, Figma, LibreOffice Calc, or my CLI tool"
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900 focus:border-[#2563EB] focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">README Content</label>
              <textarea
                rows={6}
                value={newReadme}
                onChange={(e) => setNewReadme(e.target.value)}
                placeholder="Paste the app's README.md or instructions here..."
                className="w-full rounded-lg border border-slate-200 bg-slate-50 p-3 font-mono text-xs leading-relaxed text-slate-800 focus:border-[#2563EB] focus:bg-white focus:outline-none"
              />
            </div>
            {error && (
              <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
                {error}
              </div>
            )}
            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowAddForm(false)}
                className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={isLearning || !newName.trim() || !newReadme.trim()}
                onClick={() => learnFromReadme(newName, newReadme)}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#0F172A] px-4 py-2 text-xs font-medium text-white hover:bg-[#1E293B] disabled:opacity-50 cursor-pointer"
              >
                {isLearning && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                {isLearning ? 'Reading README...' : 'Learn from README'}
              </button>
            </div>
          </div>
        </div>
      )}

      <div className="mt-6 grid min-h-0 flex-1 grid-cols-1 gap-6 lg:grid-cols-[300px_1fr]">
        {/* App List */}
        <div className="overflow-y-auto rounded-xl border border-slate-200 bg-white divide-y divide-slate-100">
          {apps.map((app) => (
            <button
              key={app.id}
              type="button"
              onClick={() => setSelectedId(app.id)}
              className={`block w-full px-4 py-3.5 text-left transition-colors cursor-pointer ${
                selected?.id === app.id ? 'bg-blue-50/60' : 'hover:bg-slate-50'
              }`}
            >
              <div className="flex items-baseline justify-between gap-2">
                <span
                  className={`truncate text-sm font-semibold ${
                    selected?.id === app.id ? 'text-[#2563EB]' : 'text-slate-900'
                  }`}
                >
                  {app.name}
                </span>
                <span className="text-[11px] text-slate-500 shrink-0">{app.category}</span>
              </div>
              <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-slate-600">{app.shortDesc}</p>
            </button>
          ))}
        </div>

        {/* Selected Detail */}
        {selected && (
          <div className="overflow-y-auto rounded-xl border border-slate-200 bg-white p-6 space-y-6">
            <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-100 pb-5">
              <div className="min-w-0 flex-1">
                <div className="text-xs text-slate-500">
                  {selected.category} · {selected.isBuiltIn ? 'Built-in workspace app' : 'Custom learned app'}
                  {selected.learnedAt ? ` · Learned ${selected.learnedAt}` : ''}
                </div>
                <h2 className="mt-1 text-lg font-semibold text-slate-900">{selected.name}</h2>
                <p className="mt-1.5 text-sm leading-relaxed text-slate-600 max-w-2xl">
                  {selected.learnedSummary || selected.shortDesc}
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                {selected.isBuiltIn && (
                  <button
                    type="button"
                    onClick={() => onOpenInDesktop(selected.id)}
                    className="rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-800 hover:bg-slate-50 cursor-pointer"
                  >
                    Open App
                  </button>
                )}
                <button
                  type="button"
                  disabled={isLearning}
                  onClick={() => learnFromReadme(selected.name, selected.readme, selected)}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-medium text-white hover:bg-slate-800 disabled:opacity-50 cursor-pointer"
                >
                  <BookOpen className="h-3.5 w-3.5" />
                  {isLearning ? 'Analyzing...' : 'Re-read README'}
                </button>
                {!selected.isBuiltIn && (
                  <button
                    type="button"
                    onClick={() => onDeleteCustomApp(selected.id)}
                    aria-label="Remove custom app"
                    className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 text-slate-500 hover:border-red-200 hover:bg-red-50 hover:text-red-600 cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            </div>

            {error && (
              <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
                {error}
              </div>
            )}

            <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
              <div>
                <h3 className="text-xs font-semibold text-slate-900 mb-2">Learned Capabilities</h3>
                <ul className="space-y-1.5 text-sm text-slate-600">
                  {selected.capabilities.map((cap, idx) => (
                    <li key={idx} className="leading-relaxed">
                      {idx + 1}. {cap}
                    </li>
                  ))}
                </ul>
              </div>
              <div>
                <h3 className="text-xs font-semibold text-slate-900 mb-2">Key Controls & Launch</h3>
                <p className="mb-2 rounded-md bg-slate-50 px-3 py-2 font-mono text-xs text-slate-700 border border-slate-100">
                  {selected.launchCommand}
                </p>
                <ul className="space-y-1.5 text-xs text-slate-600">
                  {selected.keyControls.map((ctrl, idx) => (
                    <li key={idx} className="leading-relaxed">
                      {ctrl}
                    </li>
                  ))}
                </ul>
              </div>
            </div>

            {selected.sampleCommands.length > 0 && (
              <div>
                <h3 className="text-xs font-semibold text-slate-900 mb-2">Sample Commands</h3>
                <div className="grid grid-cols-1 gap-2 md:grid-cols-3">
                  {selected.sampleCommands.map((cmd) => (
                    <button
                      key={cmd}
                      type="button"
                      onClick={() => onRunCommand(cmd)}
                      className="flex flex-col justify-between gap-2 rounded-lg border border-slate-200 bg-slate-50 p-3 text-left text-xs text-slate-800 hover:border-[#2563EB]/40 hover:bg-blue-50/40 transition-colors cursor-pointer"
                    >
                      <span className="leading-relaxed">{cmd}</span>
                      <span className="inline-flex items-center gap-1 font-medium text-[#2563EB]">
                        <Play className="h-3 w-3" /> Run task
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div>
              <h3 className="text-xs font-semibold text-slate-900 mb-2">Source README.md</h3>
              <pre className="max-h-72 overflow-y-auto whitespace-pre-wrap rounded-lg border border-slate-200 bg-slate-50 p-4 font-mono text-xs leading-relaxed text-slate-700">
                {selected.readme}
              </pre>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
