import React, {useState} from 'react';
import {Check, Copy, Download, Laptop, ShieldCheck, Terminal} from 'lucide-react';
import {
  BRIDGE_REQUIREMENTS,
  ELECTRON_MAIN_JS,
  ELECTRON_PACKAGE_JSON,
  MCP_CLIENT_CONFIG,
  PYTHON_BRIDGE_SCRIPT,
} from '../data/desktopBundles';
import type {BridgeHealthInfo} from '../types/agent';
import {triggerTextDownload} from '../utils/canvasHelpers';
import {checkLocalBridge} from '../utils/localBrain';
import {PWAInstallButton} from './PWAInstallButton';

interface InstallDesktopViewProps {
  onBackToWorkspace: () => void;
  onBridgeConnected?: (info: BridgeHealthInfo) => void;
}

export const InstallDesktopView: React.FC<InstallDesktopViewProps> = ({
  onBackToWorkspace,
  onBridgeConnected,
}) => {
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [bridgeState, setBridgeState] = useState<'idle' | 'checking' | 'connected' | 'offline'>('idle');
  const [bridgeInfo, setBridgeInfo] = useState<BridgeHealthInfo | null>(null);
  const [bridgeError, setBridgeError] = useState<string>('');

  const copyText = async (key: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 1800);
    } catch {
      // Clipboard API may be blocked in restricted iframes
    }
  };

  const testLocalBridge = async () => {
    setBridgeState('checking');
    setBridgeError('');
    try {
      const data = await checkLocalBridge('http://localhost:8765');
      if (data.ok) {
        setBridgeState('connected');
        setBridgeInfo(data);
        onBridgeConnected?.(data);
      } else {
        setBridgeState('offline');
      }
    } catch {
      setBridgeState('offline');
      setBridgeInfo(null);
      setBridgeError('Local bridge not detected on http://localhost:8765. Start agent_bridge.py first.');
    }
  };

  return (
    <div className="mx-auto w-full max-w-[1160px] px-6 py-6 pb-16 space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-200 pb-5">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-slate-900">Install DeskPilot on Your Desktop</h1>
          <p className="mt-1 text-sm text-slate-600 max-w-2xl">
            Install the app as a standalone desktop window, grant Accessibility & Screen Recording permissions through the local bridge, and expose your desktop over MCP to any cloud or local AI brain.
          </p>
        </div>
        <button
          type="button"
          onClick={onBackToWorkspace}
          className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
        >
          Back to Workspace
        </button>
      </div>

      {/* Path 1: Instant PWA Install */}
      <section className="rounded-xl border border-slate-200 bg-white p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="max-w-xl">
            <div className="text-xs font-medium text-[#2563EB]">Option 1 · Fastest (No coding required)</div>
            <h2 className="mt-1 text-lg font-semibold text-slate-900 flex items-center gap-2">
              <Laptop className="h-5 w-5 text-slate-700" aria-hidden="true" />
              Install as a Standalone Desktop App (PWA)
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-slate-600">
              Pin DeskPilot to your taskbar, Dock, or Applications folder in its own window without browser tabs. Works offline with cached UI assets, saved files, READMEs, and AI brain settings.
            </p>
          </div>
          <PWAInstallButton onOpenInstallHub={() => {}} variant="card" />
        </div>

        <div className="mt-5 grid grid-cols-1 gap-4 border-t border-slate-100 pt-5 md:grid-cols-3 text-xs text-slate-600 leading-relaxed">
          <div>
            <div className="font-semibold text-slate-900 mb-1">Google Chrome / Edge</div>
            Click the <strong>Install</strong> icon inside the right side of the address bar, or open the menu and select <strong>Install DeskPilot</strong>.
          </div>
          <div>
            <div className="font-semibold text-slate-900 mb-1">Safari (macOS Sonoma+)</div>
            Open <strong>File → Add to Dock…</strong> to pin DeskPilot as a standalone macOS application.
          </div>
          <div>
            <div className="font-semibold text-slate-900 mb-1">Local & Cloud Brains Included</div>
            Your installed app can connect to built-in Google AI, custom HTTPS cloud APIs, or local Ollama/LM Studio models.
          </div>
        </div>
      </section>

      {/* Path 2: Real OS Control Bridge + Accessibility + MCP */}
      <section className="rounded-xl border border-slate-200 bg-white p-6 space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="max-w-2xl">
            <div className="text-xs font-medium text-slate-500">Option 2 · Real Accessibility, Screenshots & MCP Server</div>
            <h2 className="mt-1 text-lg font-semibold text-slate-900 flex items-center gap-2">
              <Terminal className="h-5 w-5 text-slate-700" aria-hidden="true" />
              Local Desktop Bridge + MCP Server (Python)
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-slate-600">
              Run this lightweight bridge on Windows, macOS, or Linux to let DeskPilot take real OS screenshots, read the active window title, search your personal folders for files or movies via <code className="font-mono text-slate-800">/search_files</code>, locate installed apps and local <code className="font-mono text-slate-800">README</code> files via <code className="font-mono text-slate-800">/discover_app</code>, move your mouse, press hotkeys, draw strokes, and launch native apps. It also exposes an MCP endpoint at <code className="font-mono text-slate-800">http://localhost:8765/mcp</code> for any MCP-compatible AI client.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => triggerTextDownload('agent_bridge.py', PYTHON_BRIDGE_SCRIPT, 'text/x-python')}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#0F172A] px-3.5 py-2 text-xs font-medium text-white hover:bg-[#1E293B] cursor-pointer"
            >
              <Download className="h-3.5 w-3.5" />
              agent_bridge.py
            </button>
            <button
              type="button"
              onClick={() => triggerTextDownload('requirements.txt', BRIDGE_REQUIREMENTS)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              requirements.txt
            </button>
            <button
              type="button"
              onClick={() => triggerTextDownload('mcp-config.json', MCP_CLIENT_CONFIG, 'application/json')}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              mcp-config.json
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <div className="rounded-lg border border-slate-200 bg-slate-50 p-4">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-semibold text-slate-800">Start bridge + MCP server</span>
              <button
                type="button"
                onClick={() => copyText('py-cmd', 'pip install -r requirements.txt\npython agent_bridge.py')}
                className="inline-flex items-center gap-1 text-xs font-medium text-[#2563EB] hover:underline cursor-pointer"
              >
                {copiedKey === 'py-cmd' ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                {copiedKey === 'py-cmd' ? 'Copied' : 'Copy'}
              </button>
            </div>
            <pre className="font-mono text-xs leading-relaxed text-slate-800">
{`pip install -r requirements.txt
python agent_bridge.py`}
            </pre>
            <p className="mt-3 text-[11px] text-slate-500">
              PyAutoGUI failsafe is always on — slide your mouse into the top-left corner of your screen to abort immediately.
            </p>
          </div>

          <div className="flex flex-col justify-between rounded-lg border border-slate-200 bg-slate-50 p-4">
            <div>
              <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-800">
                <ShieldCheck className="h-4 w-4 text-slate-700" />
                Accessibility & Screen Permissions Check
              </div>
              <p className="mt-1 text-xs text-slate-600 leading-relaxed">
                Verify your bridge is running and check macOS/Windows/Linux accessibility and screen-recording readiness.
              </p>
              {bridgeState === 'connected' && bridgeInfo && (
                <div className="mt-2.5 space-y-1 text-xs text-emerald-800 font-medium">
                  <div>
                    Connected · {bridgeInfo.os} ({bridgeInfo.screen.width}×{bridgeInfo.screen.height})
                  </div>
                  <div className="text-[11px] text-slate-600 font-normal">
                    Accessibility: <strong className="text-slate-900">{bridgeInfo.accessibility || 'ready'}</strong> · Screen Recording:{' '}
                    <strong className="text-slate-900">{bridgeInfo.screenRecording || 'ready'}</strong>
                    {bridgeInfo.activeWindow ? ` · Front window: ${bridgeInfo.activeWindow}` : ''}
                  </div>
                </div>
              )}
              {bridgeError && <div className="mt-2.5 text-xs font-medium text-amber-700">{bridgeError}</div>}
            </div>
            <button
              type="button"
              onClick={testLocalBridge}
              disabled={bridgeState === 'checking'}
              className="mt-3 w-fit rounded-lg border border-slate-300 bg-white px-3.5 py-1.5 text-xs font-medium text-slate-800 hover:bg-slate-100 disabled:opacity-50 cursor-pointer"
            >
              {bridgeState === 'checking' ? 'Checking...' : 'Check Bridge & Permissions'}
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 border-t border-slate-100 pt-4 md:grid-cols-3 text-xs text-slate-600 leading-relaxed">
          <div>
            <div className="font-semibold text-slate-900 mb-1">macOS Permissions</div>
            Open <strong>System Settings → Privacy & Security</strong> and enable <strong>Accessibility</strong> and <strong>Screen Recording</strong> for Terminal or your installed DeskPilot app.
          </div>
          <div>
            <div className="font-semibold text-slate-900 mb-1">Windows Permissions</div>
            Standard apps work automatically. Launch Terminal as Administrator only if automating elevated system windows.
          </div>
          <div>
            <div className="font-semibold text-slate-900 mb-1">Linux Setup</div>
            Runs best under X11. Install <code className="font-mono">xdotool</code> and <code className="font-mono">scrot</code> if screenshots or typing need extra support.
          </div>
        </div>
      </section>

      {/* Path 3: Electron Native Installer */}
      <section className="rounded-xl border border-slate-200 bg-white p-6 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="max-w-2xl">
            <div className="text-xs font-medium text-slate-500">Option 3 · Shareable Installer (.exe / .dmg / .AppImage)</div>
            <h2 className="mt-1 text-lg font-semibold text-slate-900">Package as a Native Electron Desktop App</h2>
            <p className="mt-2 text-sm leading-relaxed text-slate-600">
              Includes IPC hooks for native screen capture and macOS Accessibility permission checks. Drop these into your exported folder and run Electron Builder.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => triggerTextDownload('electron-main.js', ELECTRON_MAIN_JS, 'text/javascript')}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-800 hover:bg-slate-50 cursor-pointer"
            >
              <Download className="h-3.5 w-3.5" />
              electron-main.js
            </button>
            <button
              type="button"
              onClick={() => triggerTextDownload('package.desktop.json', ELECTRON_PACKAGE_JSON, 'application/json')}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-800 hover:bg-slate-50 cursor-pointer"
            >
              <Download className="h-3.5 w-3.5" />
              package.desktop.json
            </button>
          </div>
        </div>

        <div className="rounded-lg border border-slate-200 bg-slate-50 p-4">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-semibold text-slate-800">Packaging commands</span>
            <button
              type="button"
              onClick={() =>
                copyText(
                  'elec-cmd',
                  'npm install --save-dev electron electron-builder\nnpm run build\nnpx electron-builder --win   # or --mac / --linux'
                )
              }
              className="inline-flex items-center gap-1 text-xs font-medium text-[#2563EB] hover:underline cursor-pointer"
            >
              {copiedKey === 'elec-cmd' ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
              {copiedKey === 'elec-cmd' ? 'Copied' : 'Copy'}
            </button>
          </div>
          <pre className="overflow-x-auto font-mono text-xs leading-relaxed text-slate-800">
{`npm install --save-dev electron electron-builder
npm run build
npx electron-builder --win   # or --mac / --linux`}
          </pre>
        </div>
      </section>
    </div>
  );
};
