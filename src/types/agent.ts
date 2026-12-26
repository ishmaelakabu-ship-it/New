export type BuiltInAppId = 'paint' | 'notes' | 'calculator' | 'files' | 'browser' | 'readme';

export type AppId = BuiltInAppId | string;

export type DrawMode = 'live' | 'code';

export type CursorSpeed = 'slow' | 'normal' | 'fast';

export type BrainProvider = 'google' | 'custom_cloud' | 'local';

export type GoogleModelId = 'gemini-helium' | 'gemini-4-hydrogen' | 'gemini-3.5-flash-lite';

export type ThinkingLevelOption = 'minimal' | 'low' | 'medium' | 'high';

export type PermissionPolicy = 'allow' | 'ask';

export type PermissionActionKey =
  | 'send_email'
  | 'submit_form'
  | 'delete_file'
  | 'open_external_app'
  | 'web_research'
  | 'save_files'
  | 'search_files'
  | 'run_local_script';

export type ActionPermissions = Record<PermissionActionKey, PermissionPolicy>;

export interface PendingApproval {
  key: PermissionActionKey;
  title: string;
  description: string;
  previewText?: string;
}

export interface LearnedSource {
  title?: string;
  url: string;
}

export interface VisualActionPin {
  number: number;
  label: string;
  action: string;
  x: number; // 0..100 %
  y: number; // 0..100 %
}

export interface BrainConfig {
  provider: BrainProvider;
  // Built-in Google AI (uses server-side GEMINI_API_KEY automatically)
  googleModel: GoogleModelId;
  thinkingLevel: ThinkingLevelOption;
  // Custom third-party cloud OpenAI-compatible API (key held in memory only!)
  customBaseUrl: string;
  customModel: string;
  customSupportsVision: boolean;
  // Local AI model (Ollama / LM Studio / llama.cpp / LocalAI)
  localBaseUrl: string;
  localModel: string;
  localApiFormat: 'openai' | 'ollama';
  localSupportsVision: boolean;
  // Autonomy & vision behavior
  sendScreenshot: boolean;
  verifyWithVision: boolean;
  maxLoopRounds: number;
  confirmSensitiveActions: boolean;
  // Live streaming voice mode
  liveVoiceActWhileSpeaking: boolean;
}

export interface McpServerConfig {
  id: string;
  name: string;
  url: string;
  enabled: boolean;
  description: string;
  toolsCount?: number;
  lastStatus?: 'untested' | 'ok' | 'error';
  lastMessage?: string;
}

export interface AppDefinition {
  id: AppId;
  name: string;
  shortDesc: string;
  category: string;
  isBuiltIn: boolean;
  launchCommand: string;
  readme: string;
  learned: boolean;
  learnedFrom?: 'builtin' | 'readme' | 'web' | 'screenshot';
  learnedSummary?: string;
  capabilities: string[];
  keyControls: string[];
  sampleCommands: string[];
  learnedAt?: string;
  sources?: LearnedSource[];
  screenshotGuide?: {
    imageDataUrl: string;
    taskGoal: string;
    pins: VisualActionPin[];
  };
}

export interface DrawStroke {
  label: string;
  color: string;
  width: number;
  fill?: string;
  close?: boolean;
  points: [number, number][]; // Normalized 0..100 coordinates on canvas
}

export interface AgentStep {
  id: string;
  type:
    | 'open_app'
    | 'focus_app'
    | 'click'
    | 'draw_strokes'
    | 'paste_draw_code'
    | 'type_text'
    | 'calculate'
    | 'read_readme'
    | 'save_file'
    | 'navigate_browser'
    | 'fill_form'
    | 'send_email'
    | 'research_app'
    | 'learn_screen'
    | 'search_pc';
  appId?: AppId;
  appName?: string;
  target?: string;
  label: string;
  detail?: string;
  text?: string;
  query?: string;
  fileExtensions?: string[];
  filename?: string;
  url?: string;
  emailTo?: string;
  emailSubject?: string;
  fieldValues?: Record<string, string>;
  expression?: string;
  strokes?: DrawStroke[];
  svgCode?: string;
  x?: number;
  y?: number;
}

export interface ExecutionLogItem {
  id: string;
  label: string;
  detail?: string;
  status: 'pending' | 'running' | 'done' | 'error';
  coords?: string;
  timestamp: string;
}

export interface AgentPlanResponse {
  summary: string;
  reply: string;
  done?: boolean;
  needsFollowUp?: boolean;
  followUpReason?: string;
  providerUsed?: string;
  modelUsed?: string;
  steps: AgentStep[];
}

export interface LearnedReadmeResponse {
  summary: string;
  category: string;
  launchCommand: string;
  capabilities: string[];
  keyControls: string[];
  sampleCommands: string[];
  sources?: LearnedSource[];
  guideSteps?: string[];
}

export interface LearnedScreenResponse {
  appName: string;
  summary: string;
  controls: string[];
  pins: VisualActionPin[];
  nextSteps: string[];
}

export interface DesktopWindowState {
  id: AppId;
  title: string;
  isOpen: boolean;
  isMinimized: boolean;
  isMaximized: boolean;
  zIndex: number;
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface VirtualFile {
  id: string;
  name: string;
  kind: 'image' | 'note' | 'code' | 'readme';
  content: string;
  createdAt: string;
  sizeLabel: string;
}

export interface TaskHistoryEntry {
  id: string;
  command: string;
  mode: DrawMode;
  brainLabel?: string;
  usedScreenshot?: boolean;
  reply: string;
  stepsCount: number;
  durationMs: number;
  status: 'completed' | 'stopped' | 'error';
  createdAt: string;
}

export type ActiveTab = 'workspace' | 'apps' | 'brains' | 'history' | 'install';

export interface CursorState {
  x: number;
  y: number;
  visible: boolean;
  clicking: boolean;
  drawing: boolean;
  label: string;
}

export interface BridgeHealthInfo {
  ok: boolean;
  os: string;
  screen: {width: number; height: number};
  accessibility?: string;
  screenRecording?: string;
  mcpEndpoint?: string;
  activeWindow?: string;
}

export interface PcSearchResult {
  name: string;
  path: string;
  folder: string;
  sizeBytes: number;
  modified?: string;
}

export interface PcSearchResponse {
  ok: boolean;
  query: string;
  searchedRoots: string[];
  matches: PcSearchResult[];
  truncated?: boolean;
}

