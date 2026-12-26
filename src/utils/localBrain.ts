import type {AgentPlanResponse, BrainConfig, BridgeHealthInfo, DrawMode, PcSearchResponse} from '../types/agent';

export function buildPlannerSystemPrompt(
  drawMode: DrawMode,
  learnedApps: {id: string; name: string; shortDesc: string; capabilities: string[]}[],
  hasScreenshot: boolean
): string {
  const catalog = learnedApps
    .map(
      (a) =>
        `- id="${a.id}", name="${a.name}": ${a.shortDesc || ''} | Capabilities: ${(a.capabilities || []).join('; ')}`
    )
    .join('\n');

  return `You are DeskPilot, an intelligent desktop automation agent.
You take natural language commands${hasScreenshot ? ' and inspect the attached screenshot' : ''}, then output strictly valid JSON (no markdown fences) with this exact shape:
{
  "summary": "short plan title",
  "reply": "1-2 friendly plain-English sentences describing what you did",
  "done": true,
  "needsFollowUp": false,
  "followUpReason": "",
  "steps": [
    {
      "id": "step-1",
      "type": "open_app | focus_app | click | draw_strokes | paste_draw_code | type_text | calculate | read_readme | save_file | navigate_browser | fill_form | search_pc",
      "appId": "paint | notes | calculator | browser | files | readme",
      "target": "optional data-agent-target",
      "label": "short human-friendly step label",
      "detail": "optional short detail",
      "text": "optional note text",
      "query": "optional PC file search query like iron man",
      "fileExtensions": [".mp4", ".mkv", ".avi"],
      "filename": "optional filename",
      "url": "optional desk://form | desk://directory | desk://guide",
      "expression": "optional math expression like 148 * 24",
      "fieldValues": { "name": "", "email": "", "priority": "Normal", "description": "", "query": "" },
      "svgCode": "optional self-contained <svg>...</svg>",
      "strokes": [
        { "label": "part name", "color": "#334155", "width": 3, "fill": "#94A3B8", "close": true, "points": [[30,50],[40,40]] }
      ]
    }
  ]
}

Available built-in apps:
- "paint" (Paint Studio): live brush drawing (draw_strokes in normalized 0..100 coords) AND SVG code paste (paste_draw_code).
- "notes" (Notes): text/Markdown editor (type_text, save_file).
- "calculator" (Calculator): clickable keypad (calculate).
- "browser" (Browser): sandboxed web pages desk://form, desk://directory, desk://guide (navigate_browser, fill_form).
- "files" (Files): saved drawings, notes, code, READMEs.
- "readme" (README Reader): opens app README documentation (read_readme).

Registered apps:
${catalog}

Preferred draw mode: "${drawMode}".
When drawing in Paint:
- Open "paint" first.
- In "live" mode, output 6-14 expressive strokes in 0..100 coordinates centered around x:20..80, y:15..88 with fills for body shapes and clear outlines.
- In "code" mode (or if user asks to paste code), emit paste_draw_code with valid self-contained <svg viewBox="0 0 640 420" xmlns="http://www.w3.org/2000/svg">...</svg> (no scripts).
Return ONLY valid JSON.`;
}

function extractJsonObject(raw: string): AgentPlanResponse {
  const trimmed = raw.trim();
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fenced ? fenced[1].trim() : trimmed;
  const firstBrace = candidate.indexOf('{');
  const lastBrace = candidate.lastIndexOf('}');
  const jsonStr =
    firstBrace >= 0 && lastBrace > firstBrace
      ? candidate.slice(firstBrace, lastBrace + 1)
      : candidate;
  const parsed = JSON.parse(jsonStr);
  if (!parsed || !Array.isArray(parsed.steps)) {
    throw new Error('The AI model returned JSON without a valid "steps" array.');
  }
  return parsed as AgentPlanResponse;
}

export async function discoverLocalModels(
  baseUrl: string,
  format: 'openai' | 'ollama'
): Promise<string[]> {
  const clean = baseUrl.trim().replace(/\/+$/, '');
  if (!clean) throw new Error('Enter a local model endpoint URL first.');

  const url = format === 'ollama' ? `${clean}/api/tags` : `${clean}/models`;
  const res = await fetch(url, {method: 'GET'});
  if (!res.ok) {
    throw new Error(`Could not reach ${url} (HTTP ${res.status}).`);
  }
  const data = await res.json();
  if (format === 'ollama' && Array.isArray(data.models)) {
    return data.models.map((m: {name?: string}) => m.name || '').filter(Boolean);
  }
  if (Array.isArray(data.data)) {
    return data.data.map((m: {id?: string}) => m.id || '').filter(Boolean);
  }
  return [];
}

export async function callLocalBrainPlan(params: {
  command: string;
  drawMode: DrawMode;
  brain: BrainConfig;
  learnedApps: {id: string; name: string; shortDesc: string; capabilities: string[]}[];
  openApps: string[];
  activeApp: string;
  screenshotDataUrl?: string | null;
  followUpNote?: string;
}): Promise<AgentPlanResponse> {
  const cleanBase = params.brain.localBaseUrl.trim().replace(/\/+$/, '');
  if (!cleanBase) {
    throw new Error('Local AI URL is missing. Configure it in the Brains tab.');
  }
  const model = params.brain.localModel.trim();
  if (!model) {
    throw new Error('Local AI model name is missing. Configure it in the Brains tab.');
  }

  const systemPrompt = buildPlannerSystemPrompt(
    params.drawMode,
    params.learnedApps,
    Boolean(params.screenshotDataUrl && params.brain.localSupportsVision)
  );

  const userText = [
    `Open windows: ${JSON.stringify(params.openApps)}`,
    `Active window: ${params.activeApp}`,
    `Preferred draw mode: ${params.drawMode}`,
    params.followUpNote ? `Verification check: ${params.followUpNote}` : '',
    `User command: ${params.command}`,
  ]
    .filter(Boolean)
    .join('\n');

  if (params.brain.localApiFormat === 'ollama') {
    const base64Image =
      params.screenshotDataUrl && params.brain.localSupportsVision
        ? params.screenshotDataUrl.split(',')[1]
        : undefined;

    const res = await fetch(`${cleanBase}/api/chat`, {
      method: 'POST',
      headers: {'Content-Type': 'application/json'},
      body: JSON.stringify({
        model,
        stream: false,
        format: 'json',
        messages: [
          {role: 'system', content: systemPrompt},
          {
            role: 'user',
            content: userText,
            ...(base64Image ? {images: [base64Image]} : {}),
          },
        ],
      }),
    });

    if (!res.ok) {
      throw new Error(`Ollama returned HTTP ${res.status}. Make sure Ollama is running and allows browser CORS (OLLAMA_ORIGINS=*).`);
    }
    const data = await res.json();
    const text = data?.message?.content || '';
    const parsed = extractJsonObject(text);
    return {...parsed, providerUsed: 'Local Ollama', modelUsed: model};
  }

  // OpenAI-compatible local server (LM Studio, llama.cpp, vLLM, LocalAI)
  const userContent =
    params.screenshotDataUrl && params.brain.localSupportsVision
      ? [
          {type: 'text', text: userText},
          {type: 'image_url', image_url: {url: params.screenshotDataUrl}},
        ]
      : userText;

  const res = await fetch(`${cleanBase}/chat/completions`, {
    method: 'POST',
    headers: {'Content-Type': 'application/json'},
    body: JSON.stringify({
      model,
      messages: [
        {role: 'system', content: systemPrompt},
        {role: 'user', content: userContent},
      ],
    }),
  });

  if (!res.ok) {
    throw new Error(`Local AI returned HTTP ${res.status}. Check CORS settings on your local server.`);
  }
  const data = await res.json();
  const content = data?.choices?.[0]?.message?.content;
  const text = typeof content === 'string' ? content : JSON.stringify(content || '');
  const parsed = extractJsonObject(text);
  return {...parsed, providerUsed: 'Local AI', modelUsed: model};
}

export async function checkLocalBridge(bridgeUrl = 'http://localhost:8765'): Promise<BridgeHealthInfo> {
  const clean = bridgeUrl.replace(/\/+$/, '');
  const res = await fetch(`${clean}/health`, {method: 'GET'});
  if (!res.ok) throw new Error(`Bridge returned HTTP ${res.status}`);
  return (await res.json()) as BridgeHealthInfo;
}

export async function captureBridgeScreenshot(bridgeUrl = 'http://localhost:8765'): Promise<string> {
  const clean = bridgeUrl.replace(/\/+$/, '');
  const res = await fetch(`${clean}/screenshot`, {method: 'GET'});
  const data = await res.json();
  if (!res.ok || !data.image) {
    throw new Error(data.error || 'Could not capture desktop screenshot from local bridge.');
  }
  return data.image as string;
}

export async function searchLocalPcFiles(
  query: string,
  extensions?: string[],
  bridgeUrl = 'http://localhost:8765'
): Promise<PcSearchResponse> {
  const clean = bridgeUrl.replace(/\/+$/, '');
  const params = new URLSearchParams({q: query});
  if (extensions && extensions.length > 0) {
    params.set('ext', extensions.join(','));
  }
  const res = await fetch(`${clean}/search_files?${params.toString()}`, {
    method: 'GET',
    signal: AbortSignal.timeout(12000),
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.error || `Bridge returned HTTP ${res.status}`);
  }
  return data as PcSearchResponse;
}

export async function pingMcpServer(url: string): Promise<{ok: boolean; toolsCount: number; message: string}> {
  const res = await fetch(url, {
    method: 'POST',
    headers: {'Content-Type': 'application/json'},
    body: JSON.stringify({
      jsonrpc: '2.0',
      id: 1,
      method: 'tools/list',
      params: {},
    }),
  });
  if (!res.ok) {
    throw new Error(`HTTP ${res.status}`);
  }
  const data = await res.json();
  const tools = data?.result?.tools;
  if (Array.isArray(tools)) {
    return {
      ok: true,
      toolsCount: tools.length,
      message: `Connected · ${tools.length} tools available`,
    };
  }
  return {ok: true, toolsCount: 0, message: 'Server responded'};
}
