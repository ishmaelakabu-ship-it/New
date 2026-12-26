import React, {useState} from 'react';
import {
  CheckCircle2,
  Cloud,
  Cpu,
  Eye,
  HardDrive,
  Loader2,
  Plug,
  Plus,
  RefreshCw,
  ShieldCheck,
  Trash2,
  XCircle,
} from 'lucide-react';
import type {
  ActionPermissions,
  BrainConfig,
  BrainProvider,
  GoogleModelId,
  McpServerConfig,
  PermissionActionKey,
  PermissionPolicy,
  ThinkingLevelOption,
} from '../types/agent';
import {discoverLocalModels, pingMcpServer} from '../utils/localBrain';

interface BrainsSettingsViewProps {
  brain: BrainConfig;
  customApiKey: string;
  onChangeBrain: (patch: Partial<BrainConfig>) => void;
  onChangeCustomApiKey: (key: string) => void;
  permissions: ActionPermissions;
  onChangePermission: (key: PermissionActionKey, policy: PermissionPolicy) => void;
  mcpServers: McpServerConfig[];
  onChangeMcpServers: (servers: McpServerConfig[]) => void;
  onOpenInstall: () => void;
  onBackToWorkspace: () => void;
}

const PERMISSION_ROWS: {key: PermissionActionKey; label: string; description: string}[] = [
  {
    key: 'send_email',
    label: 'Send emails & messages',
    description: 'Pauses right at the Send button so you can review recipient, subject, and text first.',
  },
  {
    key: 'submit_form',
    label: 'Submit web forms',
    description: 'Fills fields automatically, then pauses before pressing Submit.',
  },
  {
    key: 'delete_file',
    label: 'Delete files & clear saved work',
    description: 'Asks before removing saved drawings, notes, or custom app guides.',
  },
  {
    key: 'open_external_app',
    label: 'Launch apps on your real desktop',
    description: 'Controls whether DeskPilot asks before opening native apps via the local bridge.',
  },
  {
    key: 'run_local_script',
    label: 'Send clicks & hotkeys to your real OS',
    description: 'Controls real mouse/keyboard dispatch when connected to agent_bridge.py.',
  },
  {
    key: 'web_research',
    label: 'Search the web to learn unknown apps',
    description: 'Lets DeskPilot look up how apps like FL Studio, Blender, or Excel work automatically.',
  },
  {
    key: 'save_files',
    label: 'Save drawings & notes to Files',
    description: 'Stores newly created artwork and notes in your local Workspace Files.',
  },
  {
    key: 'search_files',
    label: 'Search files on your PC',
    description: 'Looks through Videos, Downloads, Desktop, Documents, Music, and Pictures via the local bridge (read-only).',
  },
];

const GOOGLE_MODELS: {id: GoogleModelId; name: string; note: string}[] = [
  {
    id: 'gemini-helium',
    name: 'Gemini Helium',
    note: 'Recommended · Fast multimodal reasoning, screenshots, and SVG drawing',
  },
  {
    id: 'gemini-4-hydrogen',
    name: 'Gemini 4 Hydrogen',
    note: 'Deeper reasoning capacity for complex multi-step workflows',
  },
  {
    id: 'gemini-3.5-flash-lite',
    name: 'Gemini 3.5 Flash Lite',
    note: 'Lightest and fastest for quick everyday desktop actions',
  },
];

const CLOUD_PRESETS = [
  {label: 'OpenAI', baseUrl: 'https://api.openai.com/v1', model: 'gpt-4o'},
  {label: 'OpenRouter', baseUrl: 'https://openrouter.ai/api/v1', model: 'anthropic/claude-3.5-sonnet'},
  {label: 'Groq', baseUrl: 'https://api.groq.com/openai/v1', model: 'llama-3.3-70b-versatile'},
  {label: 'Together', baseUrl: 'https://api.together.xyz/v1', model: 'meta-llama/Llama-3.3-70B-Instruct-Turbo'},
];

const LOCAL_PRESETS = [
  {label: 'Ollama', baseUrl: 'http://localhost:11434', format: 'ollama' as const, model: 'llama3.2-vision'},
  {label: 'LM Studio', baseUrl: 'http://localhost:1234/v1', format: 'openai' as const, model: 'qwen2.5-vl-7b-instruct'},
  {label: 'llama.cpp', baseUrl: 'http://localhost:8080/v1', format: 'openai' as const, model: 'local-model'},
  {label: 'LocalAI', baseUrl: 'http://localhost:8080/v1', format: 'openai' as const, model: 'gpt-4o'},
];

export const BrainsSettingsView: React.FC<BrainsSettingsViewProps> = ({
  brain,
  customApiKey,
  onChangeBrain,
  onChangeCustomApiKey,
  permissions,
  onChangePermission,
  mcpServers,
  onChangeMcpServers,
  onOpenInstall,
  onBackToWorkspace,
}) => {
  const [cloudTestState, setCloudTestState] = useState<'idle' | 'testing' | 'ok' | 'error'>('idle');
  const [cloudTestMsg, setCloudTestMsg] = useState('');

  const [localModels, setLocalModels] = useState<string[]>([]);
  const [localState, setLocalState] = useState<'idle' | 'loading' | 'ok' | 'error'>('idle');
  const [localMsg, setLocalMsg] = useState('');

  const [newMcpName, setNewMcpName] = useState('');
  const [newMcpUrl, setNewMcpUrl] = useState('http://localhost:8765/mcp');
  const [newMcpDesc, setNewMcpDesc] = useState('');
  const [testingMcpId, setTestingMcpId] = useState<string | null>(null);

  const testCustomCloud = async () => {
    setCloudTestState('testing');
    setCloudTestMsg('');
    try {
      const res = await fetch('/api/brain/test', {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({
          baseUrl: brain.customBaseUrl,
          model: brain.customModel,
          apiKey: customApiKey,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Connection failed.');
      setCloudTestState('ok');
      setCloudTestMsg(`Connected to ${data.model} (${data.preview})`);
    } catch (err) {
      setCloudTestState('error');
      setCloudTestMsg(err instanceof Error ? err.message : 'Unable to reach provider.');
    }
  };

  const detectLocal = async () => {
    setLocalState('loading');
    setLocalMsg('');
    try {
      const found = await discoverLocalModels(brain.localBaseUrl, brain.localApiFormat);
      setLocalModels(found);
      if (found.length > 0 && !found.includes(brain.localModel)) {
        onChangeBrain({localModel: found[0]});
      }
      setLocalState('ok');
      setLocalMsg(
        found.length > 0
          ? `Found ${found.length} local model${found.length === 1 ? '' : 's'}.`
          : 'Server responded, but no models are loaded yet.'
      );
    } catch (err) {
      setLocalState('error');
      setLocalMsg(
        err instanceof Error
          ? `${err.message} Check that your local server is running with browser CORS enabled.`
          : 'Could not reach local AI server.'
      );
    }
  };

  const handleAddMcp = () => {
    const url = newMcpUrl.trim();
    const name = newMcpName.trim();
    if (!url || !name) return;
    const entry: McpServerConfig = {
      id: `mcp-${Date.now()}`,
      name,
      url,
      enabled: true,
      description: newMcpDesc.trim() || 'External MCP tool server',
      lastStatus: 'untested',
    };
    onChangeMcpServers([...mcpServers, entry]);
    setNewMcpName('');
    setNewMcpDesc('');
  };

  const handlePingMcp = async (srv: McpServerConfig) => {
    setTestingMcpId(srv.id);
    try {
      const result = await pingMcpServer(srv.url);
      onChangeMcpServers(
        mcpServers.map((s) =>
          s.id === srv.id
            ? {
                ...s,
                toolsCount: result.toolsCount,
                lastStatus: 'ok',
                lastMessage: result.message,
              }
            : s
        )
      );
    } catch (err) {
      onChangeMcpServers(
        mcpServers.map((s) =>
          s.id === srv.id
            ? {
                ...s,
                lastStatus: 'error',
                lastMessage: err instanceof Error ? err.message : 'Unreachable',
              }
            : s
        )
      );
    } finally {
      setTestingMcpId(null);
    }
  };

  const providers: {id: BrainProvider; title: string; subtitle: string; icon: React.ReactNode}[] = [
    {
      id: 'google',
      title: 'Google AI (Built-in)',
      subtitle: 'Pick a Gemini model ready to run right away',
      icon: <Cloud className="h-4 w-4" aria-hidden="true" />,
    },
    {
      id: 'custom_cloud',
      title: 'Custom Cloud AI',
      subtitle: 'Connect OpenAI, OpenRouter, Groq, or another HTTPS API',
      icon: <Cpu className="h-4 w-4" aria-hidden="true" />,
    },
    {
      id: 'local',
      title: 'Local AI Model',
      subtitle: 'Use Ollama, LM Studio, or llama.cpp on your own machine',
      icon: <HardDrive className="h-4 w-4" aria-hidden="true" />,
    },
  ];

  return (
    <div className="mx-auto w-full max-w-[1160px] px-6 py-6 pb-16 space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-200 pb-5">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-slate-900">AI Brains & Tool Connections</h1>
          <p className="mt-1 text-sm text-slate-600 max-w-2xl">
            Choose which AI powers DeskPilot — Google AI, a custom cloud API, or a private model running locally on your computer. Connect screenshot vision and MCP tools so the agent can see and act intelligently.
          </p>
        </div>
        <button
          type="button"
          onClick={onBackToWorkspace}
          className="rounded-lg bg-[#0F172A] px-4 py-2 text-xs font-medium text-white hover:bg-[#1E293B] cursor-pointer whitespace-nowrap shrink-0"
        >
          Back to Workspace
        </button>
      </div>

      {/* Brain Selector Cards */}
      <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
        {providers.map((p) => {
          const active = brain.provider === p.id;
          return (
            <button
              key={p.id}
              type="button"
              onClick={() => onChangeBrain({provider: p.id})}
              className={`flex flex-col items-start rounded-xl border p-4 text-left transition-all cursor-pointer ${
                active
                  ? 'border-[#2563EB] bg-blue-50/50 ring-1 ring-[#2563EB]/20'
                  : 'border-slate-200 bg-white hover:border-slate-300'
              }`}
            >
              <div className="flex w-full items-center justify-between">
                <span className={active ? 'text-[#2563EB]' : 'text-slate-600'}>{p.icon}</span>
                <span
                  className={`text-[11px] font-semibold ${
                    active ? 'text-[#2563EB]' : 'text-slate-400'
                  }`}
                >
                  {active ? 'Active' : 'Select'}
                </span>
              </div>
              <div className="mt-3 text-sm font-semibold text-slate-900">{p.title}</div>
              <p className="mt-1 text-xs leading-relaxed text-slate-600">{p.subtitle}</p>
            </button>
          );
        })}
      </div>

      {/* Active Provider Configuration */}
      <section className="rounded-xl border border-slate-200 bg-white p-6 space-y-5">
        {brain.provider === 'google' && (
          <>
            <div>
              <h2 className="text-base font-semibold text-slate-900">Google AI Model</h2>
              <p className="mt-1 text-xs text-slate-600">
                Connected automatically through your workspace. Pick the model speed and reasoning depth that fits your task.
              </p>
            </div>

            <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
              {GOOGLE_MODELS.map((m) => {
                const selected = brain.googleModel === m.id;
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => onChangeBrain({googleModel: m.id})}
                    className={`rounded-lg border p-3.5 text-left transition-colors cursor-pointer ${
                      selected
                        ? 'border-[#2563EB] bg-blue-50/40'
                        : 'border-slate-200 bg-slate-50/50 hover:bg-slate-50'
                    }`}
                  >
                    <div className="text-sm font-semibold text-slate-900">{m.name}</div>
                    <p className="mt-1 text-xs leading-relaxed text-slate-600">{m.note}</p>
                  </button>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-4 border-t border-slate-100 pt-4">
              <div>
                <div className="text-xs font-semibold text-slate-800">Thinking Depth</div>
                <p className="text-xs text-slate-500">Higher depth helps with tricky multi-step desktop planning and detailed drawings.</p>
              </div>
              <div className="inline-flex rounded-lg bg-slate-100 p-0.5">
                {(['minimal', 'low', 'medium', 'high'] as ThinkingLevelOption[]).map((lvl) => (
                  <button
                    key={lvl}
                    type="button"
                    onClick={() => onChangeBrain({thinkingLevel: lvl})}
                    className={`rounded-md px-3 py-1.5 text-xs font-medium capitalize transition-colors cursor-pointer ${
                      brain.thinkingLevel === lvl
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {lvl}
                  </button>
                ))}
              </div>
            </div>
          </>
        )}

        {brain.provider === 'custom_cloud' && (
          <>
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 className="text-base font-semibold text-slate-900">Custom Cloud AI Provider</h2>
                <p className="mt-1 text-xs text-slate-600">
                  Connect any OpenAI-compatible HTTPS API to act as DeskPilot&apos;s brain. Requests pass through a verified HTTPS proxy and keys stay in session memory only (never saved to browser storage).
                </p>
              </div>
              <button
                type="button"
                onClick={testCustomCloud}
                disabled={cloudTestState === 'testing' || !brain.customBaseUrl.trim() || !brain.customModel.trim()}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-800 hover:bg-slate-50 disabled:opacity-50 cursor-pointer shrink-0"
              >
                {cloudTestState === 'testing' && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                Test Connection
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs text-slate-500">Quick presets:</span>
              {CLOUD_PRESETS.map((preset) => (
                <button
                  key={preset.label}
                  type="button"
                  onClick={() =>
                    onChangeBrain({
                      customBaseUrl: preset.baseUrl,
                      customModel: preset.model,
                      customSupportsVision: preset.label !== 'Groq',
                    })
                  }
                  className="rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100 cursor-pointer"
                >
                  {preset.label}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">HTTPS API Base URL</label>
                <input
                  type="url"
                  value={brain.customBaseUrl}
                  onChange={(e) => onChangeBrain({customBaseUrl: e.target.value})}
                  placeholder="https://api.openai.com/v1"
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 font-mono text-xs text-slate-900 focus:border-[#2563EB] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Model Name</label>
                <input
                  type="text"
                  value={brain.customModel}
                  onChange={(e) => onChangeBrain({customModel: e.target.value})}
                  placeholder="gpt-4o"
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 font-mono text-xs text-slate-900 focus:border-[#2563EB] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Provider Token (session memory only)
                </label>
                <input
                  type="password"
                  autoComplete="off"
                  value={customApiKey}
                  onChange={(e) => onChangeCustomApiKey(e.target.value)}
                  placeholder="Optional for open endpoints · cleared on refresh"
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 font-mono text-xs text-slate-900 focus:border-[#2563EB] focus:outline-none"
                />
              </div>
              <div className="flex items-end pb-1.5">
                <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={brain.customSupportsVision}
                    onChange={(e) => onChangeBrain({customSupportsVision: e.target.checked})}
                    className="h-4 w-4 rounded border-slate-300 accent-[#2563EB]"
                  />
                  Model supports screenshot / vision input
                </label>
              </div>
            </div>

            {cloudTestMsg && (
              <div
                className={`flex items-center gap-2 rounded-lg border px-3 py-2 text-xs ${
                  cloudTestState === 'ok'
                    ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                    : 'border-red-200 bg-red-50 text-red-700'
                }`}
              >
                {cloudTestState === 'ok' ? (
                  <CheckCircle2 className="h-4 w-4 shrink-0" />
                ) : (
                  <XCircle className="h-4 w-4 shrink-0" />
                )}
                <span>{cloudTestMsg}</span>
              </div>
            )}
          </>
        )}

        {brain.provider === 'local' && (
          <>
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 className="text-base font-semibold text-slate-900">Local AI Model (Private / Offline)</h2>
                <p className="mt-1 text-xs text-slate-600">
                  DeskPilot connects straight from your browser to your local server (Ollama, LM Studio, llama.cpp, or LocalAI) so your screenshots and commands stay on your own machine.
                </p>
              </div>
              <button
                type="button"
                onClick={detectLocal}
                disabled={localState === 'loading'}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#0F172A] px-3.5 py-2 text-xs font-medium text-white hover:bg-[#1E293B] disabled:opacity-50 cursor-pointer shrink-0"
              >
                {localState === 'loading' ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <RefreshCw className="h-3.5 w-3.5" />
                )}
                Detect Models
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs text-slate-500">Quick presets:</span>
              {LOCAL_PRESETS.map((preset) => (
                <button
                  key={preset.label}
                  type="button"
                  onClick={() =>
                    onChangeBrain({
                      localBaseUrl: preset.baseUrl,
                      localApiFormat: preset.format,
                      localModel: preset.model,
                      localSupportsVision: true,
                    })
                  }
                  className="rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100 cursor-pointer"
                >
                  {preset.label}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Local Server URL</label>
                <input
                  type="url"
                  value={brain.localBaseUrl}
                  onChange={(e) => onChangeBrain({localBaseUrl: e.target.value})}
                  placeholder="http://localhost:11434"
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 font-mono text-xs text-slate-900 focus:border-[#2563EB] focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">API Format</label>
                <select
                  value={brain.localApiFormat}
                  onChange={(e) =>
                    onChangeBrain({localApiFormat: e.target.value as 'openai' | 'ollama'})
                  }
                  className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 focus:border-[#2563EB] focus:outline-none"
                >
                  <option value="ollama">Ollama Native (/api/chat)</option>
                  <option value="openai">OpenAI-Compatible (/chat/completions)</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Model Name</label>
                {localModels.length > 0 ? (
                  <select
                    value={brain.localModel}
                    onChange={(e) => onChangeBrain({localModel: e.target.value})}
                    className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 font-mono text-xs text-slate-900 focus:border-[#2563EB] focus:outline-none"
                  >
                    {localModels.map((m) => (
                      <option key={m} value={m}>
                        {m}
                      </option>
                    ))}
                  </select>
                ) : (
                  <input
                    type="text"
                    value={brain.localModel}
                    onChange={(e) => onChangeBrain({localModel: e.target.value})}
                    placeholder="llama3.2-vision"
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 font-mono text-xs text-slate-900 focus:border-[#2563EB] focus:outline-none"
                  />
                )}
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3">
              <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={brain.localSupportsVision}
                  onChange={(e) => onChangeBrain({localSupportsVision: e.target.checked})}
                  className="h-4 w-4 rounded border-slate-300 accent-[#2563EB]"
                />
                Send screenshots to this local model (enable for vision models like llama3.2-vision or qwen2.5-vl)
              </label>
              <span className="text-[11px] font-mono text-slate-500">
                Tip: OLLAMA_ORIGINS=* ollama serve
              </span>
            </div>

            {localMsg && (
              <div
                className={`flex items-center gap-2 rounded-lg border px-3 py-2 text-xs ${
                  localState === 'ok'
                    ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                    : 'border-amber-200 bg-amber-50 text-amber-800'
                }`}
              >
                {localState === 'ok' ? (
                  <CheckCircle2 className="h-4 w-4 shrink-0" />
                ) : (
                  <XCircle className="h-4 w-4 shrink-0" />
                )}
                <span>{localMsg}</span>
              </div>
            )}
          </>
        )}
      </section>

      {/* Vision & Autonomy Loop */}
      <section className="rounded-xl border border-slate-200 bg-white p-6">
        <div className="flex items-center gap-2 mb-4">
          <Eye className="h-4 w-4 text-slate-700" aria-hidden="true" />
          <h2 className="text-base font-semibold text-slate-900">Screen Vision & Autonomy</h2>
        </div>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          <label className="flex items-start gap-2.5 rounded-lg border border-slate-200 bg-slate-50/50 p-3.5 cursor-pointer">
            <input
              type="checkbox"
              checked={brain.sendScreenshot}
              onChange={(e) => onChangeBrain({sendScreenshot: e.target.checked})}
              className="mt-0.5 h-4 w-4 rounded border-slate-300 accent-[#2563EB]"
            />
            <div>
              <div className="text-xs font-semibold text-slate-900">Send screenshot with every task</div>
              <p className="mt-0.5 text-xs text-slate-600 leading-relaxed">
                Captures the desktop state automatically so the AI sees open windows and canvas artwork before acting.
              </p>
            </div>
          </label>

          <label className="flex items-start gap-2.5 rounded-lg border border-slate-200 bg-slate-50/50 p-3.5 cursor-pointer">
            <input
              type="checkbox"
              checked={brain.verifyWithVision}
              onChange={(e) => onChangeBrain({verifyWithVision: e.target.checked})}
              className="mt-0.5 h-4 w-4 rounded border-slate-300 accent-[#2563EB]"
            />
            <div>
              <div className="text-xs font-semibold text-slate-900">Verify result after acting</div>
              <p className="mt-0.5 text-xs text-slate-600 leading-relaxed">
                Takes a follow-up screenshot after finishing steps and asks the AI brain if anything else needs to be fixed.
              </p>
            </div>
          </label>

          <label className="flex items-start gap-2.5 rounded-lg border border-slate-200 bg-slate-50/50 p-3.5 cursor-pointer">
            <input
              type="checkbox"
              checked={brain.liveVoiceActWhileSpeaking}
              onChange={(e) => onChangeBrain({liveVoiceActWhileSpeaking: e.target.checked})}
              className="mt-0.5 h-4 w-4 rounded border-slate-300 accent-[#2563EB]"
            />
            <div>
              <div className="text-xs font-semibold text-slate-900">Act while I speak (Live Voice)</div>
              <p className="mt-0.5 text-xs text-slate-600 leading-relaxed">
                Opens apps and starts typing into Notes instantly as your voice words stream in.
              </p>
            </div>
          </label>
        </div>
      </section>

      {/* Action Permissions Matrix */}
      <section className="rounded-xl border border-slate-200 bg-white p-6 space-y-4">
        <div>
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 text-slate-700" aria-hidden="true" />
            <h2 className="text-base font-semibold text-slate-900">Action Permissions</h2>
          </div>
          <p className="mt-1 text-xs text-slate-600 max-w-2xl">
            Choose what DeskPilot can do on its own versus what must pause and ask your permission first — for example, filling out an email or form automatically and asking before clicking Send.
          </p>
        </div>

        <div className="divide-y divide-slate-100 rounded-lg border border-slate-200">
          {PERMISSION_ROWS.map((row) => {
            const current = permissions[row.key];
            return (
              <div
                key={row.key}
                className="flex flex-wrap items-center justify-between gap-4 px-4 py-3"
              >
                <div className="min-w-0 flex-1">
                  <div className="text-sm font-medium text-slate-900">{row.label}</div>
                  <div className="mt-0.5 text-xs text-slate-500">{row.description}</div>
                </div>
                <div className="inline-flex rounded-lg bg-slate-100 p-0.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => onChangePermission(row.key, 'ask')}
                    className={`rounded-md px-3 py-1 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                      current === 'ask'
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Ask me first
                  </button>
                  <button
                    type="button"
                    onClick={() => onChangePermission(row.key, 'allow')}
                    className={`rounded-md px-3 py-1 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                      current === 'allow'
                        ? 'bg-white text-[#2563EB] shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Allow automatically
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* MCP Servers Registry */}
      <section className="rounded-xl border border-slate-200 bg-white p-6 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <Plug className="h-4 w-4 text-slate-700" aria-hidden="true" />
              <h2 className="text-base font-semibold text-slate-900">MCP Tool Servers</h2>
            </div>
            <p className="mt-1 text-xs text-slate-600 max-w-2xl">
              Register Model Context Protocol (MCP) endpoints so DeskPilot and external AI apps can share desktop actions (mouse, keyboard, screenshots, accessibility, and custom tools).
            </p>
          </div>
          <button
            type="button"
            onClick={onOpenInstall}
            className="text-xs font-medium text-[#2563EB] hover:underline cursor-pointer whitespace-nowrap shrink-0"
          >
            Download DeskPilot MCP Bridge →
          </button>
        </div>

        <div className="divide-y divide-slate-100 rounded-lg border border-slate-200">
          {mcpServers.map((srv) => (
            <div key={srv.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2.5">
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={srv.enabled}
                      onChange={() =>
                        onChangeMcpServers(
                          mcpServers.map((s) => (s.id === srv.id ? {...s, enabled: !s.enabled} : s))
                        )
                      }
                      className="h-4 w-4 rounded border-slate-300 accent-[#2563EB]"
                    />
                    <span className="text-sm font-medium text-slate-900">{srv.name}</span>
                  </label>
                  <span className="font-mono text-xs text-slate-500 truncate">{srv.url}</span>
                </div>
                <div className="mt-0.5 pl-6 text-xs text-slate-500">
                  {srv.description}
                  {srv.lastMessage && (
                    <span
                      className={`ml-2 font-medium ${
                        srv.lastStatus === 'ok' ? 'text-emerald-700' : 'text-amber-700'
                      }`}
                    >
                      · {srv.lastMessage}
                    </span>
                  )}
                </div>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => handlePingMcp(srv)}
                  disabled={testingMcpId === srv.id}
                  className="rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50 cursor-pointer"
                >
                  {testingMcpId === srv.id ? 'Checking...' : 'Check Tools'}
                </button>
                <button
                  type="button"
                  onClick={() => onChangeMcpServers(mcpServers.filter((s) => s.id !== srv.id))}
                  aria-label="Remove MCP server"
                  className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-slate-200 bg-white text-slate-400 hover:border-red-200 hover:bg-red-50 hover:text-red-600 cursor-pointer"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>

        <div className="grid grid-cols-1 gap-2.5 md:grid-cols-[1fr_1.4fr_1fr_auto] pt-1">
          <input
            type="text"
            value={newMcpName}
            onChange={(e) => setNewMcpName(e.target.value)}
            placeholder="Server name (e.g. Local Files MCP)"
            className="rounded-lg border border-slate-200 px-3 py-2 text-xs text-slate-900 focus:border-[#2563EB] focus:outline-none"
          />
          <input
            type="url"
            value={newMcpUrl}
            onChange={(e) => setNewMcpUrl(e.target.value)}
            placeholder="http://localhost:8765/mcp"
            className="rounded-lg border border-slate-200 px-3 py-2 font-mono text-xs text-slate-900 focus:border-[#2563EB] focus:outline-none"
          />
          <input
            type="text"
            value={newMcpDesc}
            onChange={(e) => setNewMcpDesc(e.target.value)}
            placeholder="Short description"
            className="rounded-lg border border-slate-200 px-3 py-2 text-xs text-slate-900 focus:border-[#2563EB] focus:outline-none"
          />
          <button
            type="button"
            disabled={!newMcpName.trim() || !newMcpUrl.trim()}
            onClick={handleAddMcp}
            className="inline-flex items-center justify-center gap-1 rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-medium text-white hover:bg-slate-800 disabled:opacity-40 cursor-pointer whitespace-nowrap"
          >
            <Plus className="h-3.5 w-3.5" /> Add
          </button>
        </div>
      </section>
    </div>
  );
};
