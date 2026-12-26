import React, {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {
  BookOpen,
  Calculator,
  Camera,
  CheckCircle2,
  Code2,
  FolderOpen,
  Globe,
  Loader2,
  Mic,
  MicOff,
  NotebookPen,
  Paintbrush,
  Play,
  Send,
  Square,
  Volume2,
  VolumeX,
  X,
  XCircle,
} from 'lucide-react';
import {AgentCursor} from './components/AgentCursor';
import {AppsKnowledgeView} from './components/AppsKnowledgeView';
import {BrainsSettingsView} from './components/BrainsSettingsView';
import {BrowserApp, type BrowserFormState} from './components/apps/BrowserApp';
import {CalculatorApp} from './components/apps/CalculatorApp';
import {FilesApp} from './components/apps/FilesApp';
import {NotesApp} from './components/apps/NotesApp';
import {PaintStudioApp} from './components/apps/PaintStudioApp';
import {ReadmeReaderApp} from './components/apps/ReadmeReaderApp';
import {DesktopWindow} from './components/DesktopWindow';
import {HistoryView} from './components/HistoryView';
import {InstallDesktopView} from './components/InstallDesktopView';
import {OfflineBanner} from './components/OfflineBanner';
import {PermissionPromptModal} from './components/PermissionPromptModal';
import {PWAInstallButton} from './components/PWAInstallButton';
import {DEFAULT_APPS, INITIAL_FILES} from './data/defaultApps';
import type {
  ActionPermissions,
  ActiveTab,
  AgentPlanResponse,
  AgentStep,
  AppDefinition,
  AppId,
  BrainConfig,
  CursorSpeed,
  CursorState,
  DesktopWindowState,
  DrawMode,
  DrawStroke,
  ExecutionLogItem,
  LearnedReadmeResponse,
  LearnedScreenResponse,
  McpServerConfig,
  PendingApproval,
  PermissionActionKey,
  PermissionPolicy,
  TaskHistoryEntry,
  VirtualFile,
} from './types/agent';
import {formatBytesLabel, renderSvgToCanvas} from './utils/canvasHelpers';
import {callLocalBrainPlan, captureBridgeScreenshot, searchLocalPcFiles} from './utils/localBrain';
import {evaluateExpression} from './utils/safeMath';
import {captureRealScreenFrame, captureVirtualDesktopScreenshot} from './utils/screenCapture';

const WALLPAPER_URL = '/src/assets/images/desktop_wallpaper_1798269751166.jpg';

const STORAGE_KEYS = {
  apps: 'deskpilot.apps.v1',
  files: 'deskpilot.files.v1',
  history: 'deskpilot.history.v1',
  brain: 'deskpilot.brain.v1',
  mcp: 'deskpilot.mcp.v1',
  permissions: 'deskpilot.permissions.v1',
};

const DEFAULT_BRAIN: BrainConfig = {
  provider: 'google',
  googleModel: 'gemini-helium',
  thinkingLevel: 'low',
  customBaseUrl: 'https://api.openai.com/v1',
  customModel: 'gpt-4o',
  customSupportsVision: true,
  localBaseUrl: 'http://localhost:11434',
  localModel: 'llama3.2-vision',
  localApiFormat: 'ollama',
  localSupportsVision: true,
  sendScreenshot: true,
  verifyWithVision: false,
  maxLoopRounds: 2,
  confirmSensitiveActions: true,
  liveVoiceActWhileSpeaking: true,
};

const DEFAULT_PERMISSIONS: ActionPermissions = {
  send_email: 'ask',
  submit_form: 'ask',
  delete_file: 'ask',
  open_external_app: 'ask',
  web_research: 'allow',
  save_files: 'allow',
  search_files: 'ask',
  run_local_script: 'ask',
};

const DEFAULT_MCP_SERVERS: McpServerConfig[] = [
  {
    id: 'mcp-deskpilot-bridge',
    name: 'DeskPilot OS Bridge',
    url: 'http://localhost:8765/mcp',
    enabled: true,
    description: 'Local mouse, keyboard, screenshots, and app launcher exposed over MCP.',
    lastStatus: 'untested',
  },
];

const SPEED_MULT: Record<CursorSpeed, number> = {
  slow: 1.65,
  normal: 1,
  fast: 0.45,
};

const STARTER_PROMPTS = [
  'Open Paint and draw an elephant sitting',
  'Search my PC to see if I have the movie Iron Man',
  'Open Fruity Loops and create an Afrobeat',
  'Open Paint, write SVG code for a sunset mountain cabin, and paste it',
  'Draft an email to alex@example.com about tomorrow\'s meeting and send it',
  'Calculate 148 * 24 in Calculator',
  'Read the Paint Studio README and summarize it in Notes',
];

function createInitialWindows(): Record<string, DesktopWindowState> {
  return {
    paint: {
      id: 'paint',
      title: 'Paint Studio',
      isOpen: true,
      isMinimized: false,
      isMaximized: false,
      zIndex: 10,
      x: 112,
      y: 28,
      width: 680,
      height: 490,
    },
    notes: {
      id: 'notes',
      title: 'Notes',
      isOpen: false,
      isMinimized: false,
      isMaximized: false,
      zIndex: 8,
      x: 164,
      y: 58,
      width: 540,
      height: 420,
    },
    calculator: {
      id: 'calculator',
      title: 'Calculator',
      isOpen: false,
      isMinimized: false,
      isMaximized: false,
      zIndex: 8,
      x: 260,
      y: 64,
      width: 320,
      height: 440,
    },
    browser: {
      id: 'browser',
      title: 'Browser',
      isOpen: false,
      isMinimized: false,
      isMaximized: false,
      zIndex: 8,
      x: 132,
      y: 44,
      width: 640,
      height: 480,
    },
    files: {
      id: 'files',
      title: 'Files',
      isOpen: false,
      isMinimized: false,
      isMaximized: false,
      zIndex: 8,
      x: 150,
      y: 52,
      width: 620,
      height: 430,
    },
    readme: {
      id: 'readme',
      title: 'README Reader',
      isOpen: false,
      isMinimized: false,
      isMaximized: false,
      zIndex: 8,
      x: 140,
      y: 48,
      width: 640,
      height: 460,
    },
  };
}

function getAppIcon(id: AppId, className = 'h-4 w-4') {
  switch (id) {
    case 'paint':
      return <Paintbrush className={className} aria-hidden="true" />;
    case 'notes':
      return <NotebookPen className={className} aria-hidden="true" />;
    case 'calculator':
      return <Calculator className={className} aria-hidden="true" />;
    case 'browser':
      return <Globe className={className} aria-hidden="true" />;
    case 'files':
      return <FolderOpen className={className} aria-hidden="true" />;
    case 'readme':
      return <BookOpen className={className} aria-hidden="true" />;
    default:
      return <Code2 className={className} aria-hidden="true" />;
  }
}

interface SpeechRecognitionInstance {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onresult: ((e: {results: ArrayLike<ArrayLike<{transcript: string}>>}) => void) | null;
  onerror: ((e: {error: string}) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

export default function App() {
  const [activeTab, setActiveTab] = useState<ActiveTab>('workspace');
  const [command, setCommand] = useState('');
  const [drawMode, setDrawMode] = useState<DrawMode>('live');
  const [cursorSpeed, setCursorSpeed] = useState<CursorSpeed>('normal');
  const [voiceReply, setVoiceReply] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [voiceNotice, setVoiceNotice] = useState<string | null>(null);
  const [isRunning, setIsRunning] = useState(false);
  const [agentError, setAgentError] = useState<string | null>(null);
  const [lastReply, setLastReply] = useState<string | null>(null);
  const [logs, setLogs] = useState<ExecutionLogItem[]>([]);
  const [wallpaperFailed, setWallpaperFailed] = useState(false);
  const [clockText, setClockText] = useState('');

  // Persistent Data
  const [brain, setBrain] = useState<BrainConfig>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.brain);
      if (saved) return {...DEFAULT_BRAIN, ...(JSON.parse(saved) as Partial<BrainConfig>)};
    } catch {
      // ignore
    }
    return DEFAULT_BRAIN;
  });
  // Custom third-party cloud API key stays strictly in React memory (never persisted)
  const [customApiKey, setCustomApiKey] = useState('');
  const [mcpServers, setMcpServers] = useState<McpServerConfig[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.mcp);
      if (saved) return JSON.parse(saved) as McpServerConfig[];
    } catch {
      // ignore
    }
    return DEFAULT_MCP_SERVERS;
  });
  const [attachedScreenshot, setAttachedScreenshot] = useState<string | null>(null);
  const [bridgeConnected, setBridgeConnected] = useState(false);

  const [permissions, setPermissions] = useState<ActionPermissions>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.permissions);
      if (saved) return {...DEFAULT_PERMISSIONS, ...(JSON.parse(saved) as Partial<ActionPermissions>)};
    } catch {
      // ignore
    }
    return DEFAULT_PERMISSIONS;
  });
  const permissionsRef = useRef<ActionPermissions>(permissions);
  useEffect(() => {
    permissionsRef.current = permissions;
    try {
      localStorage.setItem(STORAGE_KEYS.permissions, JSON.stringify(permissions));
    } catch {
      // ignore
    }
  }, [permissions]);

  const [pendingApproval, setPendingApproval] = useState<PendingApproval | null>(null);
  const approvalResolverRef = useRef<((decision: 'allow' | 'always' | 'deny') => void) | null>(null);
  const liveVoiceOpenedRef = useRef<string | null>(null);

  const [apps, setApps] = useState<AppDefinition[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.apps);
      if (saved) {
        const custom = JSON.parse(saved) as AppDefinition[];
        const builtInIds = new Set(DEFAULT_APPS.map((a) => a.id));
        const customOnly = custom.filter((a) => !builtInIds.has(a.id));
        return [...DEFAULT_APPS, ...customOnly];
      }
    } catch {
      // ignore storage errors
    }
    return DEFAULT_APPS;
  });

  const [files, setFiles] = useState<VirtualFile[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.files);
      if (saved) return JSON.parse(saved) as VirtualFile[];
    } catch {
      // ignore
    }
    return INITIAL_FILES;
  });

  const [history, setHistory] = useState<TaskHistoryEntry[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.history);
      if (saved) return JSON.parse(saved) as TaskHistoryEntry[];
    } catch {
      // ignore
    }
    return [];
  });

  // Desktop Windows State
  const [windows, setWindows] = useState<Record<string, DesktopWindowState>>(createInitialWindows);
  const [activeAppId, setActiveAppId] = useState<AppId>('paint');
  const zCounterRef = useRef(15);

  // Paint Studio State
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [paintColor, setPaintColor] = useState('#0F172A');
  const [brushSize, setBrushSize] = useState(4);
  const [paintMode, setPaintMode] = useState<'canvas' | 'code'>('canvas');
  const [paintSvgCode, setPaintSvgCode] = useState('');
  const [paintUndoStack, setPaintUndoStack] = useState<string[]>([]);
  const [paintCodeError, setPaintCodeError] = useState<string | null>(null);

  // Notes State
  const [noteTitle, setNoteTitle] = useState('scratchpad.md');
  const [noteContent, setNoteContent] = useState('');

  // Calculator State
  const [calcExpr, setCalcExpr] = useState('');
  const [calcResult, setCalcResult] = useState('');
  const [calcHistory, setCalcHistory] = useState<{expr: string; res: string}[]>([]);
  const calcExprRef = useRef('');
  useEffect(() => {
    calcExprRef.current = calcExpr;
  }, [calcExpr]);

  // Browser State
  const [browserUrl, setBrowserUrl] = useState('desk://form');
  const [browserForm, setBrowserForm] = useState<BrowserFormState>({
    name: '',
    email: '',
    priority: 'Normal',
    description: '',
    submitted: false,
  });
  const [directoryQuery, setDirectoryQuery] = useState('');

  // README Reader State
  const [readerAppId, setReaderAppId] = useState<AppId>('paint');

  // Animated Agent Cursor
  const [cursor, setCursor] = useState<CursorState>({
    x: 0,
    y: 0,
    visible: false,
    clicking: false,
    drawing: false,
    label: '',
  });

  const stopRef = useRef(false);
  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);
  const desktopStageRef = useRef<HTMLDivElement | null>(null);

  // Save to localStorage
  useEffect(() => {
    try {
      const customOnly = apps.filter((a) => !a.isBuiltIn);
      localStorage.setItem(STORAGE_KEYS.apps, JSON.stringify(customOnly));
    } catch {
      // ignore quota
    }
  }, [apps]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.files, JSON.stringify(files));
    } catch {
      // ignore quota
    }
  }, [files]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.history, JSON.stringify(history));
    } catch {
      // ignore quota
    }
  }, [history]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.brain, JSON.stringify(brain));
    } catch {
      // ignore quota
    }
  }, [brain]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.mcp, JSON.stringify(mcpServers));
    } catch {
      // ignore quota
    }
  }, [mcpServers]);

  // Taskbar real clock
  useEffect(() => {
    const tick = () => {
      setClockText(
        new Date().toLocaleTimeString([], {hour: '2-digit', minute: '2-digit'})
      );
    };
    tick();
    const id = setInterval(tick, 15000);
    return () => clearInterval(id);
  }, []);

  const sleep = useCallback(
    (ms: number) =>
      new Promise<void>((resolve) => {
        setTimeout(resolve, Math.max(12, Math.round(ms * SPEED_MULT[cursorSpeed])));
      }),
    [cursorSpeed]
  );

  const openWindow = useCallback((appId: AppId) => {
    zCounterRef.current += 1;
    const z = zCounterRef.current;
    setActiveAppId(appId);
    setWindows((prev) => {
      const existing = prev[appId];
      if (!existing) return prev;
      return {
        ...prev,
        [appId]: {
          ...existing,
          isOpen: true,
          isMinimized: false,
          zIndex: z,
        },
      };
    });
  }, []);

  const focusWindow = useCallback((appId: AppId) => {
    zCounterRef.current += 1;
    const z = zCounterRef.current;
    setActiveAppId(appId);
    setWindows((prev) => {
      const existing = prev[appId];
      if (!existing) return prev;
      return {
        ...prev,
        [appId]: {...existing, zIndex: z, isMinimized: false},
      };
    });
  }, []);

  const closeWindow = useCallback((appId: AppId) => {
    setWindows((prev) => ({
      ...prev,
      [appId]: {...prev[appId], isOpen: false, isMaximized: false},
    }));
  }, []);

  const minimizeWindow = useCallback((appId: AppId) => {
    setWindows((prev) => ({
      ...prev,
      [appId]: {...prev[appId], isMinimized: true},
    }));
  }, []);

  const toggleMaximizeWindow = useCallback((appId: AppId) => {
    setWindows((prev) => ({
      ...prev,
      [appId]: {...prev[appId], isMaximized: !prev[appId].isMaximized},
    }));
  }, []);

  const moveWindow = useCallback((appId: AppId, x: number, y: number) => {
    setWindows((prev) => ({
      ...prev,
      [appId]: {...prev[appId], x, y},
    }));
  }, []);

  const handleSaveFile = useCallback((name: string, content: string, kind: VirtualFile['kind']) => {
    const entry: VirtualFile = {
      id: `file-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      name,
      kind,
      content,
      createdAt: new Date().toLocaleDateString(),
      sizeLabel: kind === 'image' ? 'PNG' : formatBytesLabel(content),
    };
    setFiles((prev) => [entry, ...prev]);
  }, []);

  const clearPaintCanvas = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    setPaintUndoStack((prev) => [...prev.slice(-10), canvas.toDataURL('image/png')]);
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
  }, []);

  const handlePaintUndo = useCallback(() => {
    setPaintUndoStack((prev) => {
      if (prev.length === 0) return prev;
      const last = prev[prev.length - 1];
      const canvas = canvasRef.current;
      if (canvas) {
        const img = new Image();
        img.onload = () => {
          const ctx = canvas.getContext('2d');
          if (ctx) {
            ctx.clearRect(0, 0, canvas.width, canvas.height);
            ctx.drawImage(img, 0, 0);
          }
        };
        img.src = last;
      }
      return prev.slice(0, -1);
    });
  }, []);

  const handleCalcPress = useCallback((key: string) => {
    if (key === 'C') {
      calcExprRef.current = '';
      setCalcExpr('');
      setCalcResult('');
      return;
    }
    if (key === '⌫') {
      const next = calcExprRef.current.slice(0, -1);
      calcExprRef.current = next;
      setCalcExpr(next);
      setCalcResult('');
      return;
    }
    if (key === '=') {
      const expr = calcExprRef.current;
      const val = evaluateExpression(expr);
      if (val !== null) {
        const resStr = String(val);
        setCalcResult(resStr);
        setCalcHistory((prev) => [{expr, res: resStr}, ...prev.slice(0, 12)]);
        calcExprRef.current = resStr;
      } else {
        setCalcResult('Error');
      }
      return;
    }
    const next = calcExprRef.current + key;
    calcExprRef.current = next;
    setCalcExpr(next);
    setCalcResult('');
  }, []);

  // Move cursor smoothly to a DOM element matched by data-agent-target
  const moveCursorToSelector = useCallback(
    async (selector: string, label: string, click = false): Promise<string | undefined> => {
      const el = document.querySelector(selector) as HTMLElement | null;
      if (!el) return undefined;
      const rect = el.getBoundingClientRect();
      const tx = Math.round(rect.left + rect.width / 2);
      const ty = Math.round(rect.top + rect.height / 2);
      setCursor({
        x: tx,
        y: ty,
        visible: true,
        clicking: false,
        drawing: false,
        label,
      });
      await sleep(420);
      if (click && !stopRef.current) {
        setCursor((c) => ({...c, clicking: true}));
        await sleep(220);
        setCursor((c) => ({...c, clicking: false}));
      }
      return `${tx}, ${ty}`;
    },
    [sleep]
  );

  // Draw vector strokes live while the animated cursor visibly traces each path
  const executeDrawStrokes = useCallback(
    async (strokes: DrawStroke[]) => {
      setPaintMode('canvas');
      await sleep(180);
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      // Start fresh white canvas
      setPaintUndoStack((prev) => [...prev.slice(-10), canvas.toDataURL('image/png')]);
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      const rect = canvas.getBoundingClientRect();
      const contentAspect = canvas.width / canvas.height;
      const rectAspect = rect.width / rect.height;
      let renderW = rect.width;
      let renderH = rect.height;
      let offsetX = rect.left;
      let offsetY = rect.top;
      if (rectAspect > contentAspect) {
        renderW = rect.height * contentAspect;
        offsetX += (rect.width - renderW) / 2;
      } else {
        renderH = rect.width / contentAspect;
        offsetY += (rect.height - renderH) / 2;
      }

      for (const stroke of strokes) {
        if (stopRef.current) break;
        const pts = stroke.points || [];
        if (pts.length < 2) continue;

        const firstX = (pts[0][0] / 100) * canvas.width;
        const firstY = (pts[0][1] / 100) * canvas.height;

        setCursor({
          x: Math.round(offsetX + (pts[0][0] / 100) * renderW),
          y: Math.round(offsetY + (pts[0][1] / 100) * renderH),
          visible: true,
          clicking: false,
          drawing: true,
          label: stroke.label || 'Drawing',
        });
        await sleep(160);

        // Animate segment by segment
        ctx.strokeStyle = stroke.color || '#0F172A';
        ctx.lineWidth = stroke.width || 3;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';

        for (let i = 1; i < pts.length; i++) {
          if (stopRef.current) break;
          const prevPt = pts[i - 1];
          const curPt = pts[i];
          const px1 = (prevPt[0] / 100) * canvas.width;
          const py1 = (prevPt[1] / 100) * canvas.height;
          const px2 = (curPt[0] / 100) * canvas.width;
          const py2 = (curPt[1] / 100) * canvas.height;

          ctx.beginPath();
          ctx.moveTo(px1, py1);
          ctx.lineTo(px2, py2);
          ctx.stroke();

          setCursor({
            x: Math.round(offsetX + (curPt[0] / 100) * renderW),
            y: Math.round(offsetY + (curPt[1] / 100) * renderH),
            visible: true,
            clicking: false,
            drawing: true,
            label: stroke.label || 'Drawing',
          });
          await sleep(42);
        }

        // Fill closed shape cleanly once outline is drawn
        if (stroke.fill && pts.length >= 3 && !stopRef.current) {
          ctx.beginPath();
          ctx.moveTo(firstX, firstY);
          for (let i = 1; i < pts.length; i++) {
            ctx.lineTo((pts[i][0] / 100) * canvas.width, (pts[i][1] / 100) * canvas.height);
          }
          if (stroke.close !== false) ctx.closePath();
          ctx.fillStyle = stroke.fill;
          ctx.fill();
          ctx.strokeStyle = stroke.color || '#0F172A';
          ctx.lineWidth = stroke.width || 3;
          ctx.stroke();
          await sleep(90);
        }
      }
    },
    [sleep]
  );

  const speakText = (text: string) => {
    if (!voiceReply || typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    try {
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(text);
      utter.rate = 1.04;
      window.speechSynthesis.speak(utter);
    } catch {
      // Speech synthesis may be unavailable
    }
  };

  const addLog = (entry: ExecutionLogItem) => {
    setLogs((prev) => [...prev, entry]);
  };

  const updateLog = (id: string, patch: Partial<ExecutionLogItem>) => {
    setLogs((prev) => prev.map((item) => (item.id === id ? {...item, ...patch} : item)));
  };

  const checkPermission = useCallback(async (req: PendingApproval): Promise<boolean> => {
    if (permissionsRef.current[req.key] === 'allow') {
      return true;
    }
    return new Promise<boolean>((resolve) => {
      approvalResolverRef.current = (decision) => {
        if (decision === 'always') {
          setPermissions((prev) => ({...prev, [req.key]: 'allow'}));
          resolve(true);
        } else if (decision === 'allow') {
          resolve(true);
        } else {
          resolve(false);
        }
      };
      setPendingApproval(req);
    });
  }, []);

  const handleApprovalDecision = (decision: 'allow' | 'always' | 'deny') => {
    setPendingApproval(null);
    const resolver = approvalResolverRef.current;
    approvalResolverRef.current = null;
    resolver?.(decision);
  };

  const snapDesktopRef = useRef<() => string | null>(() => null);

  const executeStep = useCallback(
    async (step: AgentStep): Promise<string | undefined> => {
      if (stopRef.current) return undefined;

      switch (step.type) {
        case 'open_app': {
          const targetId = (step.appId && windows[step.appId] ? step.appId : 'readme') as AppId;
          const coords = await moveCursorToSelector(
            `[data-agent-target="desktop-icon-${targetId}"]`,
            step.label,
            true
          );
          if (step.appId && !windows[step.appId]) {
            setReaderAppId(step.appId);
          }
          openWindow(targetId);
          await sleep(320);
          return coords;
        }

        case 'focus_app': {
          const targetId = step.appId && windows[step.appId] ? step.appId : activeAppId;
          openWindow(targetId);
          await sleep(220);
          return undefined;
        }

        case 'click': {
          if (step.target) {
            return await moveCursorToSelector(`[data-agent-target="${step.target}"]`, step.label, true);
          }
          await sleep(220);
          return undefined;
        }

        case 'draw_strokes': {
          openWindow('paint');
          await sleep(260);
          if (step.strokes && step.strokes.length > 0) {
            await executeDrawStrokes(step.strokes);
          }
          return 'Canvas';
        }

        case 'paste_draw_code': {
          openWindow('paint');
          await sleep(200);
          await moveCursorToSelector('[data-agent-target="paint-tab-code"]', 'Switch to Paste Code', true);
          setPaintMode('code');
          setPaintCodeError(null);
          await sleep(240);

          const code = step.svgCode || step.text || '';
          setPaintSvgCode('');
          await moveCursorToSelector('[data-agent-target="paint-code-editor"]', 'Pasting SVG code', false);

          // Visibly paste in crisp chunks so user sees the code being written/pasted
          const chunkSize = Math.max(18, Math.ceil(code.length / 18));
          for (let i = chunkSize; i <= code.length + chunkSize; i += chunkSize) {
            if (stopRef.current) break;
            setPaintSvgCode(code.slice(0, i));
            await sleep(45);
          }
          setPaintSvgCode(code);
          await sleep(280);

          const runCoords = await moveCursorToSelector(
            '[data-agent-target="paint-run-code"]',
            'Run on Canvas',
            true
          );

          const canvas = canvasRef.current;
          if (canvas && code.trim()) {
            try {
              setPaintUndoStack((prev) => [...prev.slice(-10), canvas.toDataURL('image/png')]);
              await renderSvgToCanvas(canvas, code, true);
              setPaintMode('canvas');
              await sleep(220);
            } catch (err) {
              setPaintCodeError(err instanceof Error ? err.message : 'Invalid SVG code.');
              throw err;
            }
          }
          return runCoords;
        }

        case 'type_text': {
          openWindow('notes');
          await sleep(220);
          if (step.filename) {
            setNoteTitle(step.filename);
          }
          const coords = await moveCursorToSelector('[data-agent-target="notes-editor"]', 'Typing in Notes', true);
          const content = step.text || '';
          setNoteContent('');
          const chunk = Math.max(3, Math.ceil(content.length / 36));
          for (let i = chunk; i <= content.length + chunk; i += chunk) {
            if (stopRef.current) break;
            setNoteContent(content.slice(0, i));
            await sleep(36);
          }
          setNoteContent(content);
          return coords;
        }

        case 'calculate': {
          openWindow('calculator');
          await sleep(260);
          await moveCursorToSelector('[data-agent-target="calc-key-C"]', 'Clear Calculator', true);
          handleCalcPress('C');

          const rawExpr = (step.expression || step.text || '')
            .replace(/\*/g, '×')
            .replace(/\//g, '÷')
            .replace(/-/g, '−')
            .replace(/\s+/g, '');

          let lastCoords: string | undefined;
          for (const ch of rawExpr) {
            if (stopRef.current) break;
            lastCoords = await moveCursorToSelector(
              `[data-agent-target="calc-key-${ch}"]`,
              `Click ${ch}`,
              true
            );
            handleCalcPress(ch);
            await sleep(90);
          }
          if (!stopRef.current) {
            lastCoords = await moveCursorToSelector('[data-agent-target="calc-key-="]', 'Equals (=)', true);
            handleCalcPress('=');
          }
          return lastCoords;
        }

        case 'navigate_browser': {
          openWindow('browser');
          await sleep(240);
          const url = step.url || 'desk://form';
          const coords = await moveCursorToSelector('[data-agent-target="browser-url"]', `Go to ${url}`, true);
          setBrowserUrl(url);
          if (step.fieldValues?.query) {
            setDirectoryQuery(step.fieldValues.query);
          }
          await sleep(240);
          return coords;
        }

        case 'fill_form': {
          openWindow('browser');
          setBrowserUrl('desk://form');
          await sleep(240);
          const vals = step.fieldValues || {};
          let lastCoords: string | undefined;

          if (vals.name) {
            lastCoords = await moveCursorToSelector('[data-agent-target="browser-field-name"]', 'Typing Name', true);
            setBrowserForm((prev) => ({...prev, name: vals.name || '', submitted: false}));
            await sleep(160);
          }
          if (vals.email) {
            lastCoords = await moveCursorToSelector('[data-agent-target="browser-field-email"]', 'Typing Email', true);
            setBrowserForm((prev) => ({...prev, email: vals.email || '', submitted: false}));
            await sleep(160);
          }
          if (vals.priority) {
            lastCoords = await moveCursorToSelector('[data-agent-target="browser-field-priority"]', 'Set Priority', true);
            setBrowserForm((prev) => ({...prev, priority: vals.priority || 'Normal', submitted: false}));
            await sleep(160);
          }
          if (vals.description) {
            lastCoords = await moveCursorToSelector('[data-agent-target="browser-field-description"]', 'Typing Summary', true);
            setBrowserForm((prev) => ({...prev, description: vals.description || '', submitted: false}));
            await sleep(180);
          }

          // Check submit_form permission gate!
          const allowed = await checkPermission({
            key: 'submit_form',
            title: 'Allow DeskPilot to submit this form?',
            description: 'The form fields are filled out. Allow DeskPilot to press Submit Request?',
            previewText: `Name: ${vals.name || ''}\nEmail: ${vals.email || ''}\nPriority: ${vals.priority || 'Normal'}\nSummary: ${vals.description || ''}`,
          });
          if (!allowed) {
            return lastCoords;
          }

          lastCoords = await moveCursorToSelector('[data-agent-target="browser-submit"]', 'Submit Request', true);
          setBrowserForm((prev) => ({...prev, submitted: true}));
          return lastCoords;
        }

        case 'send_email': {
          openWindow('notes');
          await sleep(200);
          const to = step.emailTo || 'recipient@example.com';
          const subj = step.emailSubject || 'Draft message';
          const body = step.text || '';
          setNoteTitle(`email-${to.split('@')[0]}.md`);
          const fullDraft = `To: ${to}\nSubject: ${subj}\n\n${body}`;
          setNoteContent(fullDraft);
          const coords = await moveCursorToSelector('[data-agent-target="notes-editor"]', 'Drafting email', true);
          await sleep(260);

          // Check send_email permission gate!
          const allowed = await checkPermission({
            key: 'send_email',
            title: 'Permission required: Send email',
            description: `DeskPilot prepared your email to ${to}. Send it now?`,
            previewText: fullDraft,
          });
          if (!allowed) {
            handleSaveFile(`draft-${Date.now().toString().slice(-4)}.md`, fullDraft, 'note');
            return coords;
          }
          handleSaveFile(`sent-${Date.now().toString().slice(-4)}.md`, `${fullDraft}\n\n[Approved & queued for sending]`, 'note');
          return coords;
        }

        case 'research_app': {
          const targetAppName = (step.appName || step.label || 'Unknown App').trim();
          const goal = step.detail || step.text || '';

          const allowed = await checkPermission({
            key: 'web_research',
            title: `Search the web to learn ${targetAppName}?`,
            description: `DeskPilot will look up how ${targetAppName} works so it can guide you or automate it.`,
          });
          if (!allowed) return undefined;

          // If local OS bridge is connected, also try tracing installation & local README!
          let localDiscoveryNote = '';
          if (bridgeConnected) {
            try {
              const discRes = await fetch(
                `http://localhost:8765/discover_app?name=${encodeURIComponent(targetAppName.split(' ')[0])}`
              );
              if (discRes.ok) {
                const disc = await discRes.json();
                if (Array.isArray(disc.matches) && disc.matches.length > 0) {
                  localDiscoveryNote = `\n\n## Local Installation Found\n${disc.matches.map((m: string) => `- ${m}`).join('\n')}`;
                }
                if (disc.readmePreview) {
                  localDiscoveryNote += `\n\n## Local README Excerpt (${disc.readmePath || 'README'})\n${disc.readmePreview.slice(0, 1500)}`;
                }
              }
            } catch {
              // ignore bridge errors during research
            }
          }

          const res = await fetch('/api/agent/research-app', {
            method: 'POST',
            headers: {'Content-Type': 'application/json'},
            body: JSON.stringify({
              appName: targetAppName,
              goal,
              googleModel: brain.googleModel,
            }),
          });
          const data = (await res.json()) as LearnedReadmeResponse & {error?: string};
          if (!res.ok) throw new Error(data.error || `Could not research ${targetAppName}.`);

          const slug = `web-${targetAppName.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 26)}`;
          const guideMarkdown = [
            `# ${targetAppName}`,
            '',
            data.summary,
            '',
            ...(data.guideSteps && data.guideSteps.length > 0
              ? [`## Step-by-Step Workflow${goal ? ` — ${goal}` : ''}`, ...data.guideSteps.map((s, i) => `${i + 1}. ${s}`), '']
              : []),
            ...(data.keyControls && data.keyControls.length > 0
              ? ['## Key Controls & Shortcuts', ...data.keyControls.map((c) => `- ${c}`), '']
              : []),
            ...(data.capabilities && data.capabilities.length > 0
              ? ['## Capabilities', ...data.capabilities.map((c) => `- ${c}`)]
              : []),
            localDiscoveryNote,
          ].join('\n');

          const newApp: AppDefinition = {
            id: slug,
            name: targetAppName,
            shortDesc: data.summary,
            category: data.category || 'Custom',
            isBuiltIn: false,
            launchCommand: data.launchCommand || targetAppName,
            readme: guideMarkdown,
            learned: true,
            learnedFrom: 'web',
            learnedSummary: data.summary,
            capabilities: data.capabilities || [],
            keyControls: data.keyControls || [],
            sampleCommands: data.sampleCommands || [],
            sources: data.sources || [],
            learnedAt: new Date().toLocaleDateString(),
          };

          setApps((prev) => {
            const idx = prev.findIndex((a) => a.id === slug);
            if (idx >= 0) {
              const copy = [...prev];
              copy[idx] = newApp;
              return copy;
            }
            return [...prev, newApp];
          });

          setReaderAppId(slug);
          openWindow('readme');
          await sleep(280);
          return undefined;
        }

        case 'learn_screen': {
          const img = attachedScreenshot || snapDesktopRef.current();
          if (!img) return undefined;
          const res = await fetch('/api/agent/learn-from-screen', {
            method: 'POST',
            headers: {'Content-Type': 'application/json'},
            body: JSON.stringify({
              screenshotDataUrl: img,
              goal: step.detail || step.label,
              appName: step.appName || '',
              googleModel: brain.googleModel,
            }),
          });
          const data = (await res.json()) as LearnedScreenResponse & {error?: string};
          if (!res.ok) throw new Error(data.error || 'Could not analyze screenshot.');

          const slug = `screen-${(data.appName || 'app').toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 26)}`;
          const newApp: AppDefinition = {
            id: slug,
            name: data.appName || 'Captured App',
            shortDesc: data.summary,
            category: 'Learned',
            isBuiltIn: false,
            launchCommand: data.appName || 'captured-app',
            readme: [
              `# ${data.appName || 'Captured App'} (Learned from Screenshot)`,
              '',
              data.summary,
              '',
              '## Detected Controls',
              ...data.controls.map((c) => `- ${c}`),
              '',
              '## Recommended Next Steps',
              ...data.nextSteps.map((s, i) => `${i + 1}. ${s}`),
            ].join('\n'),
            learned: true,
            learnedFrom: 'screenshot',
            learnedSummary: data.summary,
            capabilities: data.controls || [],
            keyControls: data.pins.map((p) => `${p.number}. ${p.label} — ${p.action}`),
            sampleCommands: [`Guide me inside ${data.appName || 'this app'}`],
            learnedAt: new Date().toLocaleDateString(),
            screenshotGuide: {
              imageDataUrl: img,
              taskGoal: step.detail || step.label,
              pins: data.pins || [],
            },
          };

          setApps((prev) => {
            const idx = prev.findIndex((a) => a.id === slug);
            if (idx >= 0) {
              const copy = [...prev];
              copy[idx] = newApp;
              return copy;
            }
            return [...prev, newApp];
          });
          setReaderAppId(slug);
          openWindow('readme');
          await sleep(280);
          return undefined;
        }

        case 'read_readme': {
          openWindow('readme');
          if (step.appId && apps.some((a) => a.id === step.appId)) {
            setReaderAppId(step.appId);
          }
          await sleep(420);
          return undefined;
        }

        case 'save_file': {
          const filename = step.filename || (activeAppId === 'paint' ? `artwork-${Date.now().toString().slice(-4)}.png` : noteTitle || 'note.md');
          const allowed = await checkPermission({
            key: 'save_files',
            title: 'Save file to Workspace Files?',
            description: `Save ${filename} to your local workspace storage.`,
          });
          if (!allowed) return undefined;

          if (filename.toLowerCase().endsWith('.png') && canvasRef.current) {
            const coords = await moveCursorToSelector('[data-agent-target="paint-save"]', 'Save PNG to Files', true);
            handleSaveFile(filename, canvasRef.current.toDataURL('image/png'), 'image');
            return coords;
          }
          const coords = await moveCursorToSelector('[data-agent-target="notes-save"]', 'Save to Files', true);
          handleSaveFile(filename, noteContent, 'note');
          return coords;
        }

        case 'search_pc': {
          const searchQuery = (step.query || step.text || '').trim();
          if (!searchQuery) return undefined;
          const exts = step.fileExtensions && step.fileExtensions.length > 0 ? step.fileExtensions : undefined;

          const allowed = await checkPermission({
            key: 'search_files',
            title: `Search your PC for "${searchQuery}"?`,
            description: 'DeskPilot will perform a read-only search inside your Videos, Movies, Downloads, Desktop, Documents, Music, and Pictures folders using the local bridge.',
            previewText: `Query: ${searchQuery}${exts ? `\nFile types: ${exts.join(', ')}` : ''}`,
          });
          if (!allowed) return undefined;

          openWindow('notes');
          const slug = searchQuery.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 24) || 'files';
          setNoteTitle(`pc-search-${slug}.md`);
          await sleep(180);

          const formatSize = (bytes: number) => {
            if (bytes >= 1024 ** 3) return `${(bytes / 1024 ** 3).toFixed(2)} GB`;
            if (bytes >= 1024 ** 2) return `${(bytes / 1024 ** 2).toFixed(1)} MB`;
            if (bytes >= 1024) return `${(bytes / 1024).toFixed(0)} KB`;
            return `${bytes} B`;
          };

          try {
            const data = await searchLocalPcFiles(searchQuery, exts, 'http://localhost:8765');
            setBridgeConnected(true);
            if (data.matches.length === 0) {
              setNoteContent([
                `# PC Search: "${searchQuery}"`,
                '',
                'No matching files were found.',
                '',
                '## Folders Checked',
                ...(data.searchedRoots.length > 0
                  ? data.searchedRoots.map((r) => `- ${r}`)
                  : ['- No standard user folders were found.']),
                ...(exts ? ['', `Filtered by extensions: ${exts.join(', ')}`] : []),
                '',
                'Tip: If your file is on an external drive or a custom folder, let me know or check File Explorer / Finder directly.',
              ].join('\n'));
            } else {
              setNoteContent([
                `# PC Search: "${searchQuery}"`,
                '',
                `Found **${data.matches.length}** matching file${data.matches.length === 1 ? '' : 's'}${data.truncated ? ' (showing first matches)' : ''}:`,
                '',
                ...data.matches.map(
                  (m, i) =>
                    `${i + 1}. **${m.name}** (${formatSize(m.sizeBytes)}${m.modified ? ` · ${m.modified}` : ''})\n   - Location: \`${m.path}\``
                ),
                '',
                '## Folders Checked',
                ...data.searchedRoots.map((r) => `- ${r}`),
              ].join('\n'));
            }
          } catch {
            setNoteContent([
              `# PC Search Needs the Local Bridge`,
              '',
              `To search your computer for **"${searchQuery}"**, DeskPilot needs the small local Python bridge running on your PC (browsers are not allowed to scan your personal folders directly).`,
              '',
              '## Quick 4-Step Setup',
              '1. Open the **Install** tab at the top of DeskPilot.',
              '2. Download **agent_bridge.py** and **requirements.txt** into one folder on your PC.',
              '3. Open a terminal in that folder and run:',
              '   pip install -r requirements.txt',
              '   python agent_bridge.py',
              '4. Come back here and run your command again (e.g., *"Search my PC to see if I have the movie Iron Man"*).',
              '',
              'The search is strictly read-only and only checks Videos, Movies, Downloads, Desktop, Documents, Music, and Pictures.',
            ].join('\n'));
          }
          await sleep(220);
          return undefined;
        }

        default:
          await sleep(200);
          return undefined;
      }
    },
    [
      activeAppId,
      apps,
      attachedScreenshot,
      brain.googleModel,
      bridgeConnected,
      checkPermission,
      executeDrawStrokes,
      handleCalcPress,
      handleSaveFile,
      moveCursorToSelector,
      noteContent,
      noteTitle,
      openWindow,
      sleep,
      windows,
    ]
  );

  const activeBrainLabel = useMemo(() => {
    if (brain.provider === 'local') {
      return `Local · ${brain.localModel || 'Unset'}`;
    }
    if (brain.provider === 'custom_cloud') {
      return `Custom · ${brain.customModel || 'Cloud API'}`;
    }
    const labelMap: Record<string, string> = {
      'gemini-helium': 'Gemini Helium',
      'gemini-4-hydrogen': 'Gemini 4 Hydrogen',
      'gemini-3.5-flash-lite': 'Gemini 3.5 Flash Lite',
    };
    return labelMap[brain.googleModel] || 'Gemini Helium';
  }, [brain]);

  const handleCaptureScreen = async () => {
    setVoiceNotice(null);
    try {
      if (bridgeConnected) {
        const frame = await captureBridgeScreenshot('http://localhost:8765');
        setAttachedScreenshot(frame);
        return;
      }
      const frame = await captureRealScreenFrame();
      setAttachedScreenshot(frame);
    } catch (err) {
      setVoiceNotice(
        err instanceof Error
          ? err.message
          : 'Screen capture cancelled or unavailable.'
      );
    }
  };

  const snapDesktop = useCallback((): string | null => {
    try {
      const stageRect = desktopStageRef.current?.getBoundingClientRect();
      return captureVirtualDesktopScreenshot({
        windows,
        activeAppId,
        paintCanvas: canvasRef.current,
        noteTitle,
        noteContent,
        calcExpr,
        calcResult,
        browserUrl,
        browserName: browserForm.name,
        stageWidth: stageRect?.width || 960,
        stageHeight: stageRect?.height || 580,
      });
    } catch {
      return null;
    }
  }, [activeAppId, browserForm.name, browserUrl, calcExpr, calcResult, noteContent, noteTitle, windows]);

  useEffect(() => {
    snapDesktopRef.current = snapDesktop;
  }, [snapDesktop]);

  const handleLearnAttachedScreenshot = useCallback(async () => {
    if (!attachedScreenshot || isRunning) return;
    setActiveTab('workspace');
    setAgentError(null);
    setLastReply(null);
    stopRef.current = false;
    setIsRunning(true);
    const stepId = `learn-ui-${Date.now()}`;
    const goal = command.trim() || 'Identify the key controls and next steps in this app.';
    addLog({
      id: stepId,
      label: 'Learning app from screenshot',
      detail: 'Mapping visible controls and target pins',
      status: 'running',
      timestamp: new Date().toLocaleTimeString([], {hour: '2-digit', minute: '2-digit', second: '2-digit'}),
    });
    try {
      await executeStep({
        id: stepId,
        type: 'learn_screen',
        label: 'Learn app from screenshot',
        detail: goal,
      });
      updateLog(stepId, {status: 'done', detail: 'Saved visual guide to README Reader'});
      setLastReply('Analyzed your screenshot and opened its visual guide with numbered target pins in README Reader.');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Could not analyze screenshot.';
      updateLog(stepId, {status: 'error', detail: msg});
      setAgentError(msg);
    } finally {
      setIsRunning(false);
    }
  }, [attachedScreenshot, command, executeStep, isRunning]);

  const requestPlanFromBrain = useCallback(
    async (
      trimmedCommand: string,
      mode: DrawMode,
      screenshotDataUrl: string | null,
      followUpNote?: string
    ): Promise<AgentPlanResponse> => {
      const learnedPayload = apps.map((a) => ({
        id: a.id,
        name: a.name,
        shortDesc: a.learnedSummary || a.shortDesc,
        capabilities: a.capabilities,
        keyControls: a.keyControls,
      }));
      const openAppsList = Object.values(windows)
        .filter((w) => w.isOpen && !w.isMinimized)
        .map((w) => w.id);

      if (brain.provider === 'local') {
        return await callLocalBrainPlan({
          command: trimmedCommand,
          drawMode: mode,
          brain,
          learnedApps: learnedPayload,
          openApps: openAppsList,
          activeApp: activeAppId,
          screenshotDataUrl,
          followUpNote,
        });
      }

      const res = await fetch('/api/agent/plan', {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({
          command: trimmedCommand,
          drawMode: mode,
          screenshotDataUrl,
          followUpNote,
          brain: {
            provider: brain.provider,
            googleModel: brain.googleModel,
            thinkingLevel: brain.thinkingLevel,
            customBaseUrl: brain.customBaseUrl,
            customModel: brain.customModel,
            customSupportsVision: brain.customSupportsVision,
            customApiKey: brain.provider === 'custom_cloud' ? customApiKey : undefined,
          },
          currentState: {
            openApps: openAppsList,
            activeApp: activeAppId,
          },
          learnedApps: learnedPayload,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Could not plan this task.');
      }
      return data as AgentPlanResponse;
    },
    [activeAppId, apps, brain, customApiKey, windows]
  );

  const runAgentCommand = useCallback(
    async (rawCommand: string, overrideMode?: DrawMode) => {
      const trimmed = rawCommand.trim();
      if (!trimmed || isRunning) return;

      const mode = overrideMode || drawMode;
      if (overrideMode) setDrawMode(overrideMode);
      setActiveTab('workspace');
      setCommand(trimmed);
      setAgentError(null);
      setLastReply(null);
      setLogs([]);
      stopRef.current = false;
      setIsRunning(true);

      const startTime = Date.now();
      const snapshotToSend =
        attachedScreenshot || (brain.sendScreenshot ? snapDesktop() : null);

      const planLogId = `plan-${startTime}`;
      addLog({
        id: planLogId,
        label: `Thinking with ${activeBrainLabel}`,
        detail: snapshotToSend ? 'Inspecting screenshot' : 'Planning actions',
        status: 'running',
        timestamp: new Date().toLocaleTimeString([], {hour: '2-digit', minute: '2-digit', second: '2-digit'}),
      });

      let totalStepsExecuted = 0;

      try {
        const plan = await requestPlanFromBrain(trimmed, mode, snapshotToSend);
        updateLog(planLogId, {
          status: 'done',
          detail: `${plan.steps.length} actions ready`,
        });

        for (const step of plan.steps) {
          if (stopRef.current) break;
          const stepId = `step-${step.id}-${Math.random().toString(36).slice(2, 5)}`;
          addLog({
            id: stepId,
            label: step.label,
            detail: step.detail,
            status: 'running',
            timestamp: new Date().toLocaleTimeString([], {hour: '2-digit', minute: '2-digit', second: '2-digit'}),
          });

          try {
            const coords = await executeStep(step);
            totalStepsExecuted += 1;
            updateLog(stepId, {
              status: stopRef.current ? 'error' : 'done',
              coords,
            });
          } catch (stepErr) {
            updateLog(stepId, {
              status: 'error',
              detail: stepErr instanceof Error ? stepErr.message : 'Action failed',
            });
            throw stepErr;
          }
        }

        let finalReply = plan.reply;

        // Optional Vision Verification Pass (takes a fresh screenshot after acting!)
        if (!stopRef.current && brain.verifyWithVision && totalStepsExecuted > 0) {
          const verifyId = `verify-${Date.now()}`;
          addLog({
            id: verifyId,
            label: 'Checking screenshot result',
            detail: activeBrainLabel,
            status: 'running',
            timestamp: new Date().toLocaleTimeString([], {hour: '2-digit', minute: '2-digit', second: '2-digit'}),
          });
          await sleep(320);
          const afterShot = bridgeConnected
            ? await captureBridgeScreenshot('http://localhost:8765').catch(() => snapDesktop())
            : snapDesktop();

          try {
            const checkPlan = await requestPlanFromBrain(
              trimmed,
              mode,
              afterShot,
              'Review this post-action screenshot. If the task is visibly complete, set done:true, needsFollowUp:false, and steps:[]. Otherwise emit only the missing fix steps.'
            );
            if (checkPlan.steps && checkPlan.steps.length > 0 && !checkPlan.done) {
              updateLog(verifyId, {
                status: 'done',
                detail: `Running ${checkPlan.steps.length} follow-up fix step(s)`,
              });
              for (const step of checkPlan.steps) {
                if (stopRef.current) break;
                const fixId = `fix-${step.id}-${Math.random().toString(36).slice(2, 5)}`;
                addLog({
                  id: fixId,
                  label: step.label,
                  detail: step.detail,
                  status: 'running',
                  timestamp: new Date().toLocaleTimeString([], {hour: '2-digit', minute: '2-digit', second: '2-digit'}),
                });
                const coords = await executeStep(step);
                totalStepsExecuted += 1;
                updateLog(fixId, {status: 'done', coords});
              }
              if (checkPlan.reply) finalReply = checkPlan.reply;
            } else {
              updateLog(verifyId, {
                status: 'done',
                detail: 'Verified on screen',
              });
              if (checkPlan.reply) finalReply = checkPlan.reply;
            }
          } catch {
            updateLog(verifyId, {
              status: 'done',
              detail: 'Skipped verification',
            });
          }
        }

        const status = stopRef.current ? 'stopped' : 'completed';
        const replyText = stopRef.current ? 'Stopped before finishing.' : finalReply;
        setLastReply(replyText);
        if (!stopRef.current) speakText(replyText);

        setHistory((prev) => [
          {
            id: `hist-${Date.now()}`,
            command: trimmed,
            mode,
            brainLabel: activeBrainLabel,
            usedScreenshot: Boolean(snapshotToSend),
            reply: replyText,
            stepsCount: totalStepsExecuted,
            durationMs: Date.now() - startTime,
            status,
            createdAt: new Date().toLocaleString(),
          },
          ...prev.slice(0, 49),
        ]);
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Something went wrong.';
        setAgentError(msg);
        updateLog(planLogId, {status: 'error', detail: msg});
        setHistory((prev) => [
          {
            id: `hist-${Date.now()}`,
            command: trimmed,
            mode,
            brainLabel: activeBrainLabel,
            usedScreenshot: Boolean(snapshotToSend),
            reply: msg,
            stepsCount: totalStepsExecuted,
            durationMs: Date.now() - startTime,
            status: 'error',
            createdAt: new Date().toLocaleString(),
          },
          ...prev.slice(0, 49),
        ]);
      } finally {
        setIsRunning(false);
        setTimeout(() => {
          setCursor((c) => ({...c, visible: false, clicking: false, drawing: false, label: ''}));
        }, 1200);
      }
    },
    [
      activeBrainLabel,
      attachedScreenshot,
      brain.sendScreenshot,
      brain.verifyWithVision,
      bridgeConnected,
      drawMode,
      executeStep,
      isRunning,
      requestPlanFromBrain,
      sleep,
      snapDesktop,
      voiceReply,
    ]
  );

  const handleStop = () => {
    stopRef.current = true;
    setCursor((c) => ({...c, visible: false, drawing: false, clicking: false, label: ''}));
  };

  const toggleVoiceListen = () => {
    setVoiceNotice(null);
    if (isListening && recognitionRef.current) {
      recognitionRef.current.stop();
      setIsListening(false);
      liveVoiceOpenedRef.current = null;
      return;
    }

    const SpeechRec =
      (window as unknown as {SpeechRecognition?: new () => SpeechRecognitionInstance}).SpeechRecognition ||
      (window as unknown as {webkitSpeechRecognition?: new () => SpeechRecognitionInstance}).webkitSpeechRecognition;

    if (!SpeechRec) {
      setVoiceNotice('Voice dictation is not supported in this browser. Try Chrome or Edge, or type your command.');
      return;
    }

    const rec = new SpeechRec();
    rec.continuous = Boolean(brain.liveVoiceActWhileSpeaking);
    rec.interimResults = true;
    rec.lang = 'en-US';
    recognitionRef.current = rec;
    liveVoiceOpenedRef.current = null;

    rec.onresult = (event) => {
      let transcript = '';
      for (let i = 0; i < event.results.length; i++) {
        transcript += event.results[i][0].transcript;
      }
      setCommand(transcript);

      // Instant "Act While I Speak" — open apps and type live BEFORE user finishes speaking!
      if (brain.liveVoiceActWhileSpeaking) {
        const lower = transcript.toLowerCase();
        const openTriggers: [RegExp, AppId][] = [
          [/\b(open|launch|start)\s+(paint|draw|drawing)\b/, 'paint'],
          [/\b(open|launch|start)\s+(notepad|notes|editor)\b/, 'notes'],
          [/\b(open|launch|start)\s+(calculator|calc)\b/, 'calculator'],
          [/\b(open|launch|start)\s+(browser|web|chrome)\b/, 'browser'],
          [/\b(open|launch|start)\s+(files|explorer|folder)\b/, 'files'],
          [/\b(open|launch|start)\s+(readme|docs|guide)\b/, 'readme'],
        ];
        for (const [pattern, appId] of openTriggers) {
          if (pattern.test(lower) && liveVoiceOpenedRef.current !== appId) {
            liveVoiceOpenedRef.current = appId;
            openWindow(appId);
            setActiveTab('workspace');
            break;
          }
        }

        // Stream dictated text straight into Notes as the user speaks!
        const writeMatch = transcript.match(/\b(?:write|type|say)\s+([\s\S]+)$/i);
        if (writeMatch && (liveVoiceOpenedRef.current === 'notes' || /\b(notepad|notes)\b/i.test(lower))) {
          openWindow('notes');
          liveVoiceOpenedRef.current = 'notes';
          setNoteContent(writeMatch[1]);
        }
      }
    };

    rec.onerror = (event) => {
      setIsListening(false);
      liveVoiceOpenedRef.current = null;
      if (event.error === 'not-allowed') {
        setVoiceNotice('Microphone permission was denied. Allow mic access in your browser settings.');
      } else if (event.error !== 'no-speech' && event.error !== 'aborted') {
        setVoiceNotice(`Voice error: ${event.error}`);
      }
    };

    rec.onend = () => {
      setIsListening(false);
    };

    try {
      rec.start();
      setIsListening(true);
    } catch {
      setIsListening(false);
    }
  };

  const openWindowsList = useMemo(
    () => Object.values(windows).filter((w) => w.isOpen),
    [windows]
  );

  const desktopIcons: {id: AppId; label: string}[] = [
    {id: 'paint', label: 'Paint'},
    {id: 'notes', label: 'Notes'},
    {id: 'calculator', label: 'Calculator'},
    {id: 'browser', label: 'Browser'},
    {id: 'files', label: 'Files'},
    {id: 'readme', label: 'READMEs'},
  ];

  const handleLoadSvgIntoPaint = async (svg: string) => {
    setPaintSvgCode(svg);
    setPaintMode('code');
    openWindow('paint');
    setActiveTab('workspace');
    setTimeout(async () => {
      if (canvasRef.current) {
        try {
          await renderSvgToCanvas(canvasRef.current, svg, true);
          setPaintMode('canvas');
        } catch (err) {
          setPaintCodeError(err instanceof Error ? err.message : 'Unable to load SVG.');
        }
      }
    }, 120);
  };

  return (
    <div className="flex h-screen w-full flex-col overflow-hidden bg-[#F4F5F7] text-[#111827]">
      {/* Strict 3-Zone Top Bar */}
      <header className="flex h-14 shrink-0 items-center justify-between gap-8 border-b border-slate-200 bg-white px-5">
        <button
          type="button"
          onClick={() => setActiveTab('workspace')}
          className="text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0 cursor-pointer"
        >
          DeskPilot
        </button>

        <nav className="flex items-center gap-6 text-sm font-medium text-slate-600">
          {([
            ['workspace', 'Workspace'],
            ['apps', 'Apps'],
            ['brains', 'Brains'],
            ['history', 'History'],
            ['install', 'Install'],
          ] as [ActiveTab, string][]).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setActiveTab(id)}
              className={`border-b-2 py-4 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                activeTab === id
                  ? 'border-[#2563EB] text-slate-900'
                  : 'border-transparent text-slate-500 hover:text-slate-900'
              }`}
            >
              {label}
            </button>
          ))}
        </nav>

        <div className="flex items-center gap-3 shrink-0">
          <PWAInstallButton onOpenInstallHub={() => setActiveTab('install')} />
        </div>
      </header>

      {/* Main Content */}
      <main className="min-h-0 flex-1 overflow-hidden">
        {activeTab === 'workspace' && (
          <div className="flex h-full flex-col lg:flex-row">
            {/* Left Command & Action Panel */}
            <aside className="flex w-full shrink-0 flex-col border-b border-slate-200 bg-white lg:w-[372px] lg:border-b-0 lg:border-r">
              <div className="border-b border-slate-100 p-4 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <label htmlFor="deskpilot-command" className="text-xs font-semibold text-slate-800">
                    Ask DeskPilot
                  </label>
                  <button
                    type="button"
                    onClick={() => setActiveTab('brains')}
                    className="truncate text-[11px] font-medium text-slate-500 hover:text-[#2563EB] transition-colors cursor-pointer"
                    title="Switch AI brain or vision settings"
                  >
                    {activeBrainLabel}{brain.sendScreenshot ? ' · Vision' : ''}
                  </button>
                </div>

                <div>
                  <textarea
                    id="deskpilot-command"
                    rows={3}
                    value={command}
                    onChange={(e) => setCommand(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && !e.shiftKey) {
                        e.preventDefault();
                        runAgentCommand(command);
                      }
                    }}
                    placeholder="Type or speak a task... e.g., Open Paint and draw an elephant sitting"
                    className="w-full resize-none rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm leading-relaxed text-slate-900 placeholder:text-slate-400 focus:border-[#2563EB] focus:bg-white focus:outline-none"
                  />
                </div>

                {/* Attached Real Screen Screenshot Preview */}
                {attachedScreenshot && (
                  <div className="flex items-center gap-2.5 rounded-lg border border-slate-200 bg-slate-50 p-2">
                    <img
                      src={attachedScreenshot}
                      alt="Attached screenshot"
                      className="h-10 w-16 rounded object-cover border border-slate-200 shrink-0"
                    />
                    <div className="min-w-0 flex-1 text-[11px] text-slate-600">
                      <div className="font-medium text-slate-900">Screen attached</div>
                      <div>Sent with your next command</div>
                    </div>
                    <button
                      type="button"
                      disabled={isRunning}
                      onClick={handleLearnAttachedScreenshot}
                      className="rounded-md border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-medium text-[#2563EB] hover:bg-blue-50 disabled:opacity-50 whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      Learn UI
                    </button>
                    <button
                      type="button"
                      onClick={() => setAttachedScreenshot(null)}
                      aria-label="Remove screenshot"
                      className="rounded-md p-1 text-slate-400 hover:bg-slate-200/70 hover:text-slate-700 cursor-pointer"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>
                )}

                {/* Drawing Mode & Action Buttons */}
                <div className="flex items-center justify-between gap-2">
                  <div className="inline-flex rounded-lg bg-slate-100 p-0.5">
                    <button
                      type="button"
                      onClick={() => setDrawMode('live')}
                      className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        drawMode === 'live' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      Draw Live
                    </button>
                    <button
                      type="button"
                      onClick={() => setDrawMode('code')}
                      className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        drawMode === 'code' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      Paste Code
                    </button>
                  </div>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={handleCaptureScreen}
                      title={bridgeConnected ? 'Capture real OS screenshot' : 'Capture a screen or window'}
                      aria-label="Capture screen"
                      className={`inline-flex h-9 w-9 items-center justify-center rounded-lg border transition-colors cursor-pointer ${
                        attachedScreenshot
                          ? 'border-[#2563EB]/50 bg-blue-50 text-[#2563EB]'
                          : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                      }`}
                    >
                      <Camera className="h-4 w-4" />
                    </button>

                    <button
                      type="button"
                      onClick={toggleVoiceListen}
                      title={isListening ? 'Stop listening' : 'Speak command'}
                      aria-label={isListening ? 'Stop listening' : 'Speak command'}
                      className={`inline-flex h-9 w-9 items-center justify-center rounded-lg border transition-colors cursor-pointer ${
                        isListening
                          ? 'border-red-300 bg-red-50 text-red-600'
                          : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                      }`}
                    >
                      {isListening ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
                    </button>

                    {isRunning ? (
                      <button
                        type="button"
                        onClick={handleStop}
                        className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-red-600 px-3.5 text-xs font-medium text-white hover:bg-red-700 whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        <Square className="h-3.5 w-3.5 fill-current" />
                        Stop
                      </button>
                    ) : (
                      <button
                        type="button"
                        disabled={!command.trim()}
                        onClick={() => runAgentCommand(command)}
                        className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#2563EB] px-4 text-xs font-medium text-white hover:bg-[#1D4ED8] disabled:opacity-40 whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        <Send className="h-3.5 w-3.5" />
                        Run
                      </button>
                    )}
                  </div>
                </div>

                {voiceNotice && (
                  <p className="text-xs text-amber-700 leading-snug">{voiceNotice}</p>
                )}
              </div>

              {/* Action Feed / Quick Prompts */}
              <div className="min-h-0 flex-1 overflow-y-auto p-4 space-y-4">
                {agentError && (
                  <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2.5 text-xs text-red-700 leading-relaxed">
                    {agentError}
                  </div>
                )}

                {lastReply && !isRunning && (
                  <div className="rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs leading-relaxed text-slate-800">
                    {lastReply}
                  </div>
                )}

                {logs.length > 0 ? (
                  <div>
                    <div className="mb-2 text-xs font-semibold text-slate-700">Task Steps</div>
                    <ol className="space-y-1.5">
                      {logs.map((item) => (
                        <li
                          key={item.id}
                          className="flex items-start gap-2.5 rounded-lg border border-slate-100 bg-slate-50/70 px-3 py-2"
                        >
                          <div className="mt-0.5 shrink-0">
                            {item.status === 'running' ? (
                              <Loader2 className="h-3.5 w-3.5 animate-spin text-[#2563EB]" />
                            ) : item.status === 'done' ? (
                              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                            ) : (
                              <XCircle className="h-3.5 w-3.5 text-red-500" />
                            )}
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="text-xs font-medium text-slate-900 leading-snug">
                              {item.label}
                            </div>
                            {(item.detail || item.coords) && (
                              <div className="mt-0.5 flex items-center gap-2 text-[11px] text-slate-500 font-mono tabular-nums">
                                {item.coords && <span>({item.coords})</span>}
                                {item.detail && <span className="truncate font-sans">{item.detail}</span>}
                              </div>
                            )}
                          </div>
                        </li>
                      ))}
                    </ol>
                  </div>
                ) : (
                  <div>
                    <div className="mb-2 text-xs font-semibold text-slate-700">Try a task</div>
                    <div className="space-y-1.5">
                      {STARTER_PROMPTS.map((prompt) => (
                        <button
                          key={prompt}
                          type="button"
                          onClick={() => runAgentCommand(prompt)}
                          className="flex w-full items-center justify-between gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-left text-xs text-slate-700 transition-colors hover:border-[#2563EB]/40 hover:bg-blue-50/30 hover:text-slate-900 cursor-pointer"
                        >
                          <span className="leading-snug">{prompt}</span>
                          <Play className="h-3 w-3 shrink-0 text-[#2563EB]" />
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {/* Controls Footer */}
              <div className="flex items-center justify-between gap-3 border-t border-slate-200 bg-slate-50/70 px-4 py-2.5 text-xs">
                <button
                  type="button"
                  onClick={() => setVoiceReply((v) => !v)}
                  className="inline-flex items-center gap-1.5 font-medium text-slate-700 hover:text-slate-900 cursor-pointer"
                >
                  {voiceReply ? (
                    <Volume2 className="h-3.5 w-3.5 text-[#2563EB]" />
                  ) : (
                    <VolumeX className="h-3.5 w-3.5 text-slate-400" />
                  )}
                  Voice reply: {voiceReply ? 'On' : 'Off'}
                </button>

                <label className="flex items-center gap-1.5 text-slate-600">
                  <span>Speed</span>
                  <select
                    value={cursorSpeed}
                    onChange={(e) => setCursorSpeed(e.target.value as CursorSpeed)}
                    className="rounded-md border border-slate-200 bg-white px-2 py-0.5 text-xs text-slate-800 focus:border-[#2563EB] focus:outline-none"
                  >
                    <option value="slow">Slow</option>
                    <option value="normal">Normal</option>
                    <option value="fast">Fast</option>
                  </select>
                </label>
              </div>
            </aside>

            {/* Right Interactive Virtual Desktop Stage */}
            <section
              ref={desktopStageRef}
              className="relative min-h-[520px] flex-1 overflow-hidden bg-gradient-to-br from-[#CBD5E1] via-[#E2E8F0] to-[#F1F5F9]"
            >
              {!wallpaperFailed && (
                <img
                  src={WALLPAPER_URL}
                  alt="Desktop background"
                  referrerPolicy="no-referrer"
                  onError={() => setWallpaperFailed(true)}
                  className="pointer-events-none absolute inset-0 h-full w-full object-cover select-none"
                />
              )}

              {/* Desktop Icons */}
              <div className="relative z-[1] flex w-24 flex-col gap-3 p-3.5">
                {desktopIcons.map((icon) => (
                  <button
                    key={icon.id}
                    type="button"
                    data-agent-target={`desktop-icon-${icon.id}`}
                    onClick={() => openWindow(icon.id)}
                    className="group flex flex-col items-center gap-1.5 rounded-lg p-2 text-center transition-colors hover:bg-white/45 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] cursor-pointer"
                  >
                    <span className="flex h-11 w-11 items-center justify-center rounded-xl border border-white/70 bg-white/85 text-slate-800 shadow-xs backdrop-blur-xs transition-transform group-hover:-translate-y-0.5">
                      {getAppIcon(icon.id, 'h-5 w-5')}
                    </span>
                    <span className="text-[11px] font-semibold text-slate-900 drop-shadow-[0_1px_1px_rgba(255,255,255,0.85)]">
                      {icon.label}
                    </span>
                  </button>
                ))}
              </div>

              {/* Desktop Windows */}
              <DesktopWindow
                win={windows.paint}
                isActive={activeAppId === 'paint'}
                onFocus={() => focusWindow('paint')}
                onClose={() => closeWindow('paint')}
                onMinimize={() => minimizeWindow('paint')}
                onToggleMaximize={() => toggleMaximizeWindow('paint')}
                onMove={(x, y) => moveWindow('paint', x, y)}
                icon={getAppIcon('paint')}
              >
                <PaintStudioApp
                  canvasRef={canvasRef}
                  activeColor={paintColor}
                  onChangeColor={setPaintColor}
                  brushSize={brushSize}
                  onChangeBrushSize={setBrushSize}
                  mode={paintMode}
                  onChangeMode={setPaintMode}
                  svgCode={paintSvgCode}
                  onChangeSvgCode={setPaintSvgCode}
                  onSaveToFiles={(name, dataUrl) => handleSaveFile(name, dataUrl, 'image')}
                  onClearRequest={clearPaintCanvas}
                  onPushSnapshot={(snap) => setPaintUndoStack((p) => [...p.slice(-10), snap])}
                  onUndo={handlePaintUndo}
                  canUndo={paintUndoStack.length > 0}
                  codeError={paintCodeError}
                  onSetCodeError={setPaintCodeError}
                />
              </DesktopWindow>

              <DesktopWindow
                win={windows.notes}
                isActive={activeAppId === 'notes'}
                onFocus={() => focusWindow('notes')}
                onClose={() => closeWindow('notes')}
                onMinimize={() => minimizeWindow('notes')}
                onToggleMaximize={() => toggleMaximizeWindow('notes')}
                onMove={(x, y) => moveWindow('notes', x, y)}
                icon={getAppIcon('notes')}
              >
                <NotesApp
                  title={noteTitle}
                  content={noteContent}
                  onChangeTitle={setNoteTitle}
                  onChangeContent={setNoteContent}
                  onSaveToFiles={(name, text) => handleSaveFile(name, text, 'note')}
                />
              </DesktopWindow>

              <DesktopWindow
                win={windows.calculator}
                isActive={activeAppId === 'calculator'}
                onFocus={() => focusWindow('calculator')}
                onClose={() => closeWindow('calculator')}
                onMinimize={() => minimizeWindow('calculator')}
                onToggleMaximize={() => toggleMaximizeWindow('calculator')}
                onMove={(x, y) => moveWindow('calculator', x, y)}
                icon={getAppIcon('calculator')}
              >
                <CalculatorApp
                  expression={calcExpr}
                  result={calcResult}
                  history={calcHistory}
                  onPressKey={handleCalcPress}
                />
              </DesktopWindow>

              <DesktopWindow
                win={windows.browser}
                isActive={activeAppId === 'browser'}
                onFocus={() => focusWindow('browser')}
                onClose={() => closeWindow('browser')}
                onMinimize={() => minimizeWindow('browser')}
                onToggleMaximize={() => toggleMaximizeWindow('browser')}
                onMove={(x, y) => moveWindow('browser', x, y)}
                icon={getAppIcon('browser')}
              >
                <BrowserApp
                  url={browserUrl}
                  onChangeUrl={setBrowserUrl}
                  form={browserForm}
                  onChangeForm={(patch) => setBrowserForm((prev) => ({...prev, ...patch}))}
                  directoryQuery={directoryQuery}
                  onChangeDirectoryQuery={setDirectoryQuery}
                />
              </DesktopWindow>

              <DesktopWindow
                win={windows.files}
                isActive={activeAppId === 'files'}
                onFocus={() => focusWindow('files')}
                onClose={() => closeWindow('files')}
                onMinimize={() => minimizeWindow('files')}
                onToggleMaximize={() => toggleMaximizeWindow('files')}
                onMove={(x, y) => moveWindow('files', x, y)}
                icon={getAppIcon('files')}
              >
                <FilesApp
                  files={files}
                  onDeleteFile={async (id) => {
                    const target = files.find((f) => f.id === id);
                    const allowed = await checkPermission({
                      key: 'delete_file',
                      title: `Delete "${target?.name || 'this file'}"?`,
                      description: 'This removes the saved item from your workspace files.',
                    });
                    if (!allowed) return;
                    setFiles((prev) => prev.filter((f) => f.id !== id));
                  }}
                  onLoadSvgIntoPaint={handleLoadSvgIntoPaint}
                />
              </DesktopWindow>

              <DesktopWindow
                win={windows.readme}
                isActive={activeAppId === 'readme'}
                onFocus={() => focusWindow('readme')}
                onClose={() => closeWindow('readme')}
                onMinimize={() => minimizeWindow('readme')}
                onToggleMaximize={() => toggleMaximizeWindow('readme')}
                onMove={(x, y) => moveWindow('readme', x, y)}
                icon={getAppIcon('readme')}
              >
                <ReadmeReaderApp
                  apps={apps}
                  selectedAppId={readerAppId}
                  onSelectApp={setReaderAppId}
                  onRunSample={(cmd) => runAgentCommand(cmd)}
                />
              </DesktopWindow>

              {/* Desktop Stage Taskbar */}
              <div className="absolute bottom-0 left-0 right-0 z-40 flex h-11 items-center justify-between border-t border-white/60 bg-white/80 px-3 backdrop-blur-md">
                <div className="flex items-center gap-1.5 overflow-x-auto">
                  {openWindowsList.length === 0 ? (
                    <span className="px-2 text-xs text-slate-500">Click any desktop icon or ask DeskPilot to open an app.</span>
                  ) : (
                    openWindowsList.map((w) => (
                      <button
                        key={w.id}
                        type="button"
                        onClick={() => (activeAppId === w.id && !w.isMinimized ? minimizeWindow(w.id) : openWindow(w.id))}
                        className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                          activeAppId === w.id && !w.isMinimized
                            ? 'bg-slate-900 text-white'
                            : 'bg-white/70 text-slate-700 hover:bg-white'
                        }`}
                      >
                        {getAppIcon(w.id, 'h-3.5 w-3.5')}
                        {w.title}
                      </button>
                    ))
                  )}
                </div>
                <div className="pl-3 font-mono text-xs font-medium text-slate-700 tabular-nums shrink-0">
                  {clockText}
                </div>
              </div>
            </section>
          </div>
        )}

        {activeTab === 'apps' && (
          <div className="h-full overflow-y-auto">
            <AppsKnowledgeView
              apps={apps}
              onAddOrUpdateApp={(updated) =>
                setApps((prev) => {
                  const idx = prev.findIndex((a) => a.id === updated.id);
                  if (idx >= 0) {
                    const copy = [...prev];
                    copy[idx] = updated;
                    return copy;
                  }
                  return [...prev, updated];
                })
              }
              onDeleteCustomApp={async (id) => {
                const target = apps.find((a) => a.id === id);
                const allowed = await checkPermission({
                  key: 'delete_file',
                  title: `Remove "${target?.name || 'this app'}"?`,
                  description: 'This deletes the learned app profile and README notes from your library.',
                });
                if (!allowed) return;
                setApps((prev) => prev.filter((a) => a.id !== id));
              }}
              onRunCommand={(cmd) => runAgentCommand(cmd)}
              onOpenInDesktop={(id) => {
                openWindow(id);
                setActiveTab('workspace');
              }}
            />
          </div>
        )}

        {activeTab === 'brains' && (
          <div className="h-full overflow-y-auto">
            <BrainsSettingsView
              brain={brain}
              customApiKey={customApiKey}
              onChangeBrain={(patch) => setBrain((prev) => ({...prev, ...patch}))}
              onChangeCustomApiKey={setCustomApiKey}
              permissions={permissions}
              onChangePermission={(key: PermissionActionKey, policy: PermissionPolicy) =>
                setPermissions((prev) => ({...prev, [key]: policy}))
              }
              mcpServers={mcpServers}
              onChangeMcpServers={setMcpServers}
              onOpenInstall={() => setActiveTab('install')}
              onBackToWorkspace={() => setActiveTab('workspace')}
            />
          </div>
        )}

        {activeTab === 'history' && (
          <div className="h-full overflow-y-auto">
            <HistoryView
              history={history}
              onRunAgain={(cmd, mode) => runAgentCommand(cmd, mode)}
              onDelete={(id) => setHistory((prev) => prev.filter((h) => h.id !== id))}
              onClearAll={() => setHistory([])}
            />
          </div>
        )}

        {activeTab === 'install' && (
          <div className="h-full overflow-y-auto">
            <InstallDesktopView
              onBackToWorkspace={() => setActiveTab('workspace')}
              onBridgeConnected={() => setBridgeConnected(true)}
            />
          </div>
        )}
      </main>

      <PermissionPromptModal
        approval={pendingApproval}
        onAllowOnce={() => handleApprovalDecision('allow')}
        onAlwaysAllow={() => handleApprovalDecision('always')}
        onDeny={() => handleApprovalDecision('deny')}
      />
      <AgentCursor cursor={cursor} />
      <OfflineBanner />
    </div>
  );
}
