import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import path from 'path';
import {fileURLToPath} from 'url';
import {GoogleGenAI} from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const DEFAULT_GOOGLE_MODEL = 'gemini-helium';
const ALLOWED_GOOGLE_MODELS = new Set([
  'gemini-helium',
  'gemini-4-hydrogen',
  'gemini-3.5-flash-lite',
]);
const ALLOWED_THINKING_LEVELS = new Set(['minimal', 'low', 'medium', 'high']);

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: {headers: {'User-Agent': 'aistudio-build'}},
});

const app = express();
app.use(express.json({limit: '6mb'}));

function getFriendlyGeminiError(err: unknown): {status: number; message: string} {
  const raw = err instanceof Error ? err.message : String(err);
  if (raw.includes('API_KEY_INVALID') || raw.includes('PERMISSION_DENIED') || raw.includes('403')) {
    return {
      status: 401,
      message: 'Please check your GEMINI_API_KEY in Settings > Secrets.',
    };
  }
  if (raw.includes('RESOURCE_EXHAUSTED') || raw.includes('429')) {
    return {
      status: 429,
      message: 'Gemini API rate limit or quota reached. Please wait a moment and try again.',
    };
  }
  if (!process.env.GEMINI_API_KEY) {
    return {
      status: 500,
      message: 'GEMINI_API_KEY is not configured. Please add it in Settings > Secrets.',
    };
  }
  return {
    status: 500,
    message: raw || 'Unable to reach Gemini right now.',
  };
}

function validateExternalHttpsUrl(rawUrl: string): URL {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl.trim());
  } catch {
    throw new Error('Please enter a valid HTTPS API endpoint URL.');
  }

  if (parsed.protocol !== 'https:') {
    throw new Error('Custom cloud AI endpoints must use https://. For local models (Ollama/LM Studio), switch to Local AI mode.');
  }

  const host = parsed.hostname.toLowerCase();
  const isBlockedHost =
    host === 'localhost' ||
    host === '0.0.0.0' ||
    host === '127.0.0.1' ||
    host === '::1' ||
    host === '[::1]' ||
    host.endsWith('.local') ||
    host.endsWith('.internal') ||
    /^127\./.test(host) ||
    /^10\./.test(host) ||
    /^169\.254\./.test(host) ||
    /^192\.168\./.test(host) ||
    /^172\.(1[6-9]|2\d|3[01])\./.test(host) ||
    host.startsWith('fc') ||
    host.startsWith('fd') ||
    host.startsWith('fe80');

  if (isBlockedHost) {
    throw new Error('Private or localhost addresses cannot be called through the cloud proxy. Use Local AI mode instead.');
  }

  return parsed;
}

function parseScreenshotDataUrl(raw?: unknown): {mimeType: string; base64: string; fullUrl: string} | null {
  if (typeof raw !== 'string' || !raw.trim()) return null;
  if (raw.length > 4_200_000) return null;
  const match = raw.match(/^data:(image\/(?:png|jpeg|webp));base64,([A-Za-z0-9+/=]+)$/);
  if (!match) return null;
  return {
    mimeType: match[1],
    base64: match[2],
    fullUrl: raw,
  };
}

function extractJsonObject(raw: string): Record<string, unknown> {
  const trimmed = raw.trim();
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fenced ? fenced[1].trim() : trimmed;
  const firstBrace = candidate.indexOf('{');
  const lastBrace = candidate.lastIndexOf('}');
  const jsonStr =
    firstBrace >= 0 && lastBrace > firstBrace
      ? candidate.slice(firstBrace, lastBrace + 1)
      : candidate;
  return JSON.parse(jsonStr);
}

app.get('/api/health', (_req, res) => {
  res.json({ok: true});
});

app.post('/api/brain/test', async (req, res) => {
  try {
    const baseUrlRaw = String(req.body?.baseUrl || '').trim();
    const model = String(req.body?.model || '').trim();
    const apiKey = String(req.body?.apiKey || '').trim();

    if (!baseUrlRaw || !model) {
      res.status(400).json({error: 'Base URL and model name are required.'});
      return;
    }

    const baseUrl = validateExternalHttpsUrl(baseUrlRaw);
    const endpoint = `${baseUrl.toString().replace(/\/+$/, '')}/chat/completions`;

    const headers: Record<string, string> = {'Content-Type': 'application/json'};
    if (apiKey) headers.Authorization = `Bearer ${apiKey}`;

    const upstream = await fetch(endpoint, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        model,
        max_tokens: 16,
        messages: [{role: 'user', content: 'Reply with OK.'}],
      }),
      signal: AbortSignal.timeout(15000),
    });

    if (!upstream.ok) {
      const errText = await upstream.text().catch(() => '');
      res.status(502).json({
        error: `Provider returned HTTP ${upstream.status}. ${errText.slice(0, 180)}`,
      });
      return;
    }

    const data = await upstream.json();
    const reply = data?.choices?.[0]?.message?.content || 'Connected';
    res.json({ok: true, model, preview: String(reply).slice(0, 80)});
  } catch (err) {
    res.status(400).json({
      error: err instanceof Error ? err.message : 'Unable to reach custom cloud AI provider.',
    });
  }
});

app.post('/api/agent/learn-readme', async (req, res) => {
  try {
    const appName = String(req.body?.appName || '').trim();
    const readmeText = String(req.body?.readmeText || '').trim();
    const requestedModel = String(req.body?.googleModel || DEFAULT_GOOGLE_MODEL);
    const googleModel = ALLOWED_GOOGLE_MODELS.has(requestedModel)
      ? requestedModel
      : DEFAULT_GOOGLE_MODEL;

    if (!appName || !readmeText) {
      res.status(400).json({error: 'Both app name and README content are required.'});
      return;
    }

    const interaction = await ai.interactions.create({
      model: googleModel,
      store: false,
      system_instruction:
        'You analyze desktop application README documentation so an automation agent can learn how to operate the app. Be concise, accurate, and practical. Return strictly valid JSON matching the requested schema.',
      input: `App Name: ${appName}\n\nREADME.md:\n${readmeText.slice(0, 16000)}`,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            summary: {type: 'string'},
            category: {type: 'string'},
            launchCommand: {type: 'string'},
            capabilities: {type: 'array', items: {type: 'string'}},
            keyControls: {type: 'array', items: {type: 'string'}},
            sampleCommands: {type: 'array', items: {type: 'string'}},
          },
          required: ['summary', 'category', 'launchCommand', 'capabilities', 'keyControls', 'sampleCommands'],
        },
      },
    });

    const rawText = interaction.output_text?.trim();
    if (!rawText) {
      res.status(502).json({error: 'The model returned an empty response while reading the README.'});
      return;
    }

    const parsed = JSON.parse(rawText);
    res.json(parsed);
  } catch (err) {
    const {status, message} = getFriendlyGeminiError(err);
    console.error('learn-readme error:', err instanceof Error ? err.message : 'unknown');
    res.status(status).json({error: message});
  }
});

app.post('/api/agent/research-app', async (req, res) => {
  try {
    const appName = String(req.body?.appName || '').trim();
    const goal = String(req.body?.goal || '').trim();
    const requestedModel = String(req.body?.googleModel || DEFAULT_GOOGLE_MODEL);
    const googleModel = ALLOWED_GOOGLE_MODELS.has(requestedModel)
      ? requestedModel
      : DEFAULT_GOOGLE_MODEL;

    if (!appName) {
      res.status(400).json({error: 'App name is required.'});
      return;
    }

    const prompt = `Search the web for how to use "${appName}"${goal ? ` specifically to accomplish: "${goal}"` : ''}.
Return ONLY a valid JSON object (no markdown fences) with these exact keys:
{
  "summary": "1-2 clear sentences describing what this app is and how to automate/operate it.",
  "category": "Single word like Music, Creative, Productivity, Development, Utilities, or Media.",
  "launchCommand": "Typical OS launch command or path hint on Windows/macOS (e.g. FL64.exe / open -a 'FL Studio').",
  "capabilities": ["4 to 6 concrete things the app can do"],
  "keyControls": ["4 to 7 key panels, menus, buttons, or keyboard shortcuts learned from docs"],
  "guideSteps": ["5 to 8 clear, actionable numbered steps tailored to the user goal (for example, exact BPM, Kick/Snare/Rimshot/Hi-hat/Shaker placements in Channel Rack if creating an Afrobeat in FL Studio)"],
  "sampleCommands": ["3 realistic natural language commands a user can ask DeskPilot for this app"]
}`;

    const interaction = await ai.interactions.create({
      model: googleModel,
      store: false,
      tools: [{type: 'google_search'}],
      input: prompt,
    });

    const rawText = interaction.output_text?.trim() || '';
    const sources: Array<{url: string; title?: string}> = [];
    const seenUrls = new Set<string>();
    for (const step of interaction.steps ?? []) {
      if (step.type === 'model_output') {
        for (const block of step.content ?? []) {
          if (block.type === 'text') {
            for (const ann of block.annotations ?? []) {
              if (ann.type === 'url_citation' && ann.url && !seenUrls.has(ann.url)) {
                seenUrls.add(ann.url);
                sources.push({url: ann.url, title: ann.title});
              }
            }
          }
        }
      }
    }

    let parsed: Record<string, unknown>;
    try {
      parsed = extractJsonObject(rawText);
    } catch {
      parsed = {
        summary: rawText.slice(0, 320) || `Learned workflow for ${appName}.`,
        category: 'Custom',
        launchCommand: appName,
        capabilities: [`Open and work inside ${appName}`],
        keyControls: [],
        guideSteps: rawText ? [rawText.slice(0, 600)] : [],
        sampleCommands: [`Open ${appName} and inspect the interface`],
      };
    }

    res.json({
      ...parsed,
      sources: sources.slice(0, 6),
    });
  } catch (err) {
    const {status, message} = getFriendlyGeminiError(err);
    console.error('research-app error:', err instanceof Error ? err.message : 'unknown');
    res.status(status).json({error: message});
  }
});

app.post('/api/agent/learn-from-screen', async (req, res) => {
  try {
    const screenshot = parseScreenshotDataUrl(req.body?.screenshotDataUrl);
    const goal = String(req.body?.goal || 'Identify key controls and explain how to operate this app.').trim();
    const appNameHint = String(req.body?.appName || '').trim();
    const requestedModel = String(req.body?.googleModel || DEFAULT_GOOGLE_MODEL);
    const googleModel = ALLOWED_GOOGLE_MODELS.has(requestedModel)
      ? requestedModel
      : DEFAULT_GOOGLE_MODEL;

    if (!screenshot) {
      res.status(400).json({error: 'A valid screenshot image is required to learn visually.'});
      return;
    }

    const interaction = await ai.interactions.create({
      model: googleModel,
      store: false,
      system_instruction:
        'You are a visual desktop automation teacher. Look closely at the attached screenshot of ANY application, identify the app and its UI controls, and return exact percentage coordinates (0..100 for x from left, y from top) for numbered action pins that accomplish the user goal.',
      input: [
        {
          type: 'image',
          mime_type: screenshot.mimeType,
          data: screenshot.base64,
        },
        {
          type: 'text',
          text: `${appNameHint ? `App name hint: ${appNameHint}\n` : ''}User goal: ${goal}\n\nLocate 3 to 7 concrete UI controls, buttons, or grid slots visible in the screenshot and return strictly valid JSON.`,
        },
      ],
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            appName: {type: 'string'},
            summary: {type: 'string'},
            controls: {type: 'array', items: {type: 'string'}},
            nextSteps: {type: 'array', items: {type: 'string'}},
            pins: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  number: {type: 'number'},
                  label: {type: 'string'},
                  action: {type: 'string'},
                  x: {type: 'number'},
                  y: {type: 'number'},
                },
                required: ['number', 'label', 'action', 'x', 'y'],
              },
            },
          },
          required: ['appName', 'summary', 'controls', 'pins', 'nextSteps'],
        },
      },
    });

    const rawText = interaction.output_text?.trim();
    if (!rawText) {
      res.status(502).json({error: 'Model returned an empty visual analysis.'});
      return;
    }
    res.json(JSON.parse(rawText));
  } catch (err) {
    const {status, message} = getFriendlyGeminiError(err);
    console.error('learn-from-screen error:', err instanceof Error ? err.message : 'unknown');
    res.status(status).json({error: message});
  }
});

app.post('/api/agent/plan', async (req, res) => {
  try {
    const command = String(req.body?.command || '').trim();
    const drawMode = req.body?.drawMode === 'code' ? 'code' : 'live';
    const learnedApps = Array.isArray(req.body?.learnedApps) ? req.body.learnedApps : [];
    const currentState = req.body?.currentState || {};
    const followUpNote = typeof req.body?.followUpNote === 'string' ? req.body.followUpNote.trim() : '';
    const screenshot = parseScreenshotDataUrl(req.body?.screenshotDataUrl);
    const brain = req.body?.brain || {};
    const provider = brain.provider === 'custom_cloud' ? 'custom_cloud' : 'google';

    if (!command) {
      res.status(400).json({error: 'Please enter or speak a command.'});
      return;
    }

    const appCatalog = learnedApps
      .map(
        (a: {id?: string; name?: string; shortDesc?: string; capabilities?: string[]}) =>
          `- id="${a.id}", name="${a.name}": ${a.shortDesc || ''} | Capabilities: ${(a.capabilities || []).join('; ')}`
      )
      .join('\n');

    const systemInstruction = `You are DeskPilot, an intelligent AI desktop automation agent operating an interactive desktop workspace${screenshot ? ' with visual screenshot inspection' : ''}.
You listen to natural language commands${screenshot ? ', look closely at the attached desktop screenshot,' : ''} and return a clear, executable JSON plan of real desktop actions.

Available built-in apps:
- "paint" (Paint Studio): HTML5 canvas with live brush drawing (draw_strokes) AND SVG code paste runner (paste_draw_code).
- "notes" (Notes): Text/Markdown editor (type_text, save_file).
- "calculator" (Calculator): Clickable arithmetic keypad (calculate with expression like "148 * 24").
- "browser" (Browser): Sandboxed workspace web browser with pages "desk://form", "desk://directory", "desk://guide". Supports navigate_browser and fill_form (fields: name, email, priority, description, query).
- "files" (Files): Virtual filesystem showing saved drawings, notes, code, and READMEs.
- "readme" (README Reader): Opens and inspects documentation, web-learned guides, and visual click maps for any app (read_readme with appId).

Additional powerful actions:
- "research_app": Use this WHENEVER the user mentions an external/unknown app NOT listed among the 6 built-in apps (e.g., "open Fruity Loops and create Afrobeat", "open FL Studio", "open Blender", "open Excel", "open Photoshop", etc.). Include appName (e.g. "FL Studio (Fruity Loops)") and detail (the user's goal inside that app, e.g. "Create an Afrobeat drum pattern with kick, rimshot, hi-hat, shaker, and BPM"). DeskPilot will automatically search the web (and local install README if bridge is connected) to learn that app, save it to Apps, and display the complete actionable guide!
- "learn_screen": Use this if the user attaches a screenshot of an unfamiliar app and asks you to learn how it works or point out where to click.
- "send_email": Use this when the user asks to write/draft AND send an email (e.g., "email alex@example.com about tomorrow's meeting"). Provide emailTo, emailSubject, and text (the email body). DeskPilot will draft it visibly AND pause right at the Send step to ask the user's permission if their Send Email permission is set to Ask me first!
- "search_pc": Use this WHENEVER the user asks to search their computer/PC/files/folders for a file, movie, video, song, photo, or document (e.g., "search on my pc and see if I have the movie Iron Man", "find my resume pdf"). Provide query (short search terms like "iron man") and optional fileExtensions (e.g., [".mp4",".mkv",".avi",".mov",".wmv",".m4v",".webm"] for movies/videos, [".mp3",".wav",".flac"] for music, [".pdf",".docx",".txt"] for documents). DeskPilot uses the local Python bridge (read-only) to scan Videos, Movies, Downloads, Desktop, Documents, Music, and Pictures.

All registered apps (including user-added apps learned from READMEs or web research):
${appCatalog}

Drawing instructions:
- Current preferred drawing mode: "${drawMode}".
- If the user asks to draw anything in Paint (e.g., "draw an elephant sitting", "draw a sailboat"):
  - Always include open_app "paint" first.
  - If drawMode is "live" (and user didn't explicitly ask to paste code): emit "draw_strokes" with 8 to 16 expressive, recognizable layered strokes using normalized 0..100 coordinates centered around x: 20..80, y: 15..88. Use clean fills for solid body shapes first, then details like ears, eyes, tusks, shadows, ground line, tail. Each stroke has label, color (hex), width (2-5), fill (optional hex), close (boolean), and points (array of [x, y] pairs, 6-24 points per smooth curve).
  - If drawMode is "code" OR the user asks to write/paste code in Paint: emit "paste_draw_code" with complete, valid, self-contained SVG markup (<svg viewBox="0 0 640 420" xmlns="http://www.w3.org/2000/svg">...</svg>). No scripts or external links.
- For verification / follow-up checks (when a "Verification check" message is supplied):
  - Inspect the screenshot carefully. If the requested task already looks clearly completed on screen, set "done": true, "needsFollowUp": false, and return "steps": [] with a brief confirmation reply.
  - Only emit additional steps if something visible is genuinely missing or wrong.
- For Calculator tasks: open_app "calculator", then calculate with expression (digits, spaces, +, -, *, /, (, ), .).
- For Notes tasks: open_app "notes", then type_text with content (and optional filename), plus save_file if requested.
- For Browser form tasks: open_app "browser", navigate_browser to "desk://form" (or "desk://directory" / "desk://guide"), and fill_form with fieldValues JSON.
- For README tasks: open_app "readme", read_readme with the relevant appId. If asked to summarize into Notes, add open_app "notes" and type_text.
- Keep step labels short, plain English, and human-friendly.
- Keep "reply" concise (1-2 friendly sentences).`;

    const userContext = [
      `Current open windows: ${JSON.stringify(currentState.openApps || [])}`,
      `Active window: ${currentState.activeApp || 'none'}`,
      `Preferred draw mode: ${drawMode}`,
      followUpNote ? `Verification check: ${followUpNote}` : '',
      `User command: ${command}`,
    ]
      .filter(Boolean)
      .join('\n');

    // Route 1: Custom third-party OpenAI-compatible Cloud AI (SSRF-hardened HTTPS proxy)
    if (provider === 'custom_cloud') {
      const baseUrlRaw = String(brain.customBaseUrl || '').trim();
      const customModel = String(brain.customModel || '').trim();
      const customApiKey = String(brain.customApiKey || '').trim();
      const supportsVision = Boolean(brain.customSupportsVision);

      if (!baseUrlRaw || !customModel) {
        res.status(400).json({error: 'Custom cloud AI Base URL and model name are required.'});
        return;
      }

      const validatedBase = validateExternalHttpsUrl(baseUrlRaw);
      const endpoint = `${validatedBase.toString().replace(/\/+$/, '')}/chat/completions`;

      const headers: Record<string, string> = {'Content-Type': 'application/json'};
      if (customApiKey) headers.Authorization = `Bearer ${customApiKey}`;

      const userContent =
        screenshot && supportsVision
          ? [
              {type: 'text', text: userContext},
              {type: 'image_url', image_url: {url: screenshot.fullUrl}},
            ]
          : userContext;

      const upstream = await fetch(endpoint, {
        method: 'POST',
        headers,
        body: JSON.stringify({
          model: customModel,
          messages: [
            {
              role: 'system',
              content:
                systemInstruction +
                '\n\nOutput strictly valid JSON object with keys: summary, reply, done, needsFollowUp, followUpReason, steps (array). No markdown fences.',
            },
            {role: 'user', content: userContent},
          ],
        }),
        signal: AbortSignal.timeout(45000),
      });

      if (!upstream.ok) {
        const errBody = await upstream.text().catch(() => '');
        res.status(502).json({
          error: `Custom AI provider returned HTTP ${upstream.status}. ${errBody.slice(0, 180)}`,
        });
        return;
      }

      const payload = await upstream.json();
      const rawContent = payload?.choices?.[0]?.message?.content;
      if (typeof rawContent !== 'string' || !rawContent.trim()) {
        res.status(502).json({error: 'Custom AI provider returned an empty response.'});
        return;
      }

      const parsed = extractJsonObject(rawContent);
      if (!Array.isArray(parsed.steps)) {
        res.status(502).json({error: 'Custom AI response did not include a valid steps list.'});
        return;
      }

      res.json({
        ...parsed,
        providerUsed: 'Custom Cloud AI',
        modelUsed: customModel,
      });
      return;
    }

    // Route 2: Built-in Google AI via Gemini Interactions API
    const requestedModel = String(brain.googleModel || DEFAULT_GOOGLE_MODEL);
    const googleModel = ALLOWED_GOOGLE_MODELS.has(requestedModel)
      ? requestedModel
      : DEFAULT_GOOGLE_MODEL;

    const requestedThinking = String(brain.thinkingLevel || 'low');
    let thinkingLevel = ALLOWED_THINKING_LEVELS.has(requestedThinking)
      ? requestedThinking
      : 'low';
    if (googleModel === 'gemini-4-hydrogen' && thinkingLevel === 'minimal') {
      thinkingLevel = 'low';
    }

    const inputPayload = screenshot
      ? [
          {
            type: 'image' as const,
            mime_type: screenshot.mimeType,
            data: screenshot.base64,
          },
          {
            type: 'text' as const,
            text: userContext,
          },
        ]
      : userContext;

    const interaction = await ai.interactions.create({
      model: googleModel,
      store: false,
      system_instruction: systemInstruction,
      input: inputPayload,
      generation_config: {
        thinking_level: thinkingLevel as 'minimal' | 'low' | 'medium' | 'high',
      },
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            summary: {type: 'string'},
            reply: {type: 'string'},
            done: {type: 'boolean'},
            needsFollowUp: {type: 'boolean'},
            followUpReason: {type: 'string'},
            steps: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  id: {type: 'string'},
                  type: {
                    type: 'string',
                    enum: [
                      'open_app',
                      'focus_app',
                      'click',
                      'draw_strokes',
                      'paste_draw_code',
                      'type_text',
                      'calculate',
                      'read_readme',
                      'save_file',
                      'navigate_browser',
                      'fill_form',
                      'send_email',
                      'research_app',
                      'learn_screen',
                      'search_pc',
                    ],
                  },
                  appId: {type: 'string'},
                  appName: {type: 'string'},
                  target: {type: 'string'},
                  label: {type: 'string'},
                  detail: {type: 'string'},
                  text: {type: 'string'},
                  query: {type: 'string'},
                  fileExtensions: {type: 'array', items: {type: 'string'}},
                  filename: {type: 'string'},
                  url: {type: 'string'},
                  emailTo: {type: 'string'},
                  emailSubject: {type: 'string'},
                  expression: {type: 'string'},
                  fieldValues: {
                    type: 'object',
                    properties: {
                      name: {type: 'string'},
                      email: {type: 'string'},
                      priority: {type: 'string'},
                      description: {type: 'string'},
                      query: {type: 'string'},
                    },
                  },
                  svgCode: {type: 'string'},
                  strokes: {
                    type: 'array',
                    items: {
                      type: 'object',
                      properties: {
                        label: {type: 'string'},
                        color: {type: 'string'},
                        width: {type: 'number'},
                        fill: {type: 'string'},
                        close: {type: 'boolean'},
                        points: {
                          type: 'array',
                          items: {
                            type: 'array',
                            items: {type: 'number'},
                          },
                        },
                      },
                      required: ['label', 'color', 'width', 'points'],
                    },
                  },
                },
                required: ['id', 'type', 'label'],
              },
            },
          },
          required: ['summary', 'reply', 'steps'],
        },
      },
    });

    const rawText = interaction.output_text?.trim();
    if (!rawText) {
      res.status(502).json({error: 'The AI planner returned an empty plan. Please try again.'});
      return;
    }

    const parsed = JSON.parse(rawText);
    res.json({
      ...parsed,
      providerUsed: 'Google AI',
      modelUsed: googleModel,
    });
  } catch (err) {
    const isValidation =
      err instanceof Error &&
      (err.message.includes('https://') || err.message.includes('Private or localhost'));
    if (isValidation) {
      res.status(400).json({error: err.message});
      return;
    }
    const {status, message} = getFriendlyGeminiError(err);
    console.error('agent/plan error:', err instanceof Error ? err.message : 'unknown');
    res.status(status).json({error: message});
  }
});

async function startServer() {
  const isProd = process.env.NODE_ENV === 'production';

  if (!isProd) {
    const {createServer: createViteServer} = await import('vite');
    const enableHmr = process.env.ENABLE_HMR === 'true' && process.env.DISABLE_HMR !== 'true';
    if (!enableHmr) {
      const clientShim = `
const sheetsMap = new Map();
const linkSheetsMap = new Map();
if ("document" in globalThis) {
  document.querySelectorAll("style[data-vite-dev-id]").forEach((el) => {
    sheetsMap.set(el.getAttribute("data-vite-dev-id"), el);
  });
  document.querySelectorAll('link[rel="stylesheet"][data-vite-dev-id]').forEach((el) => {
    linkSheetsMap.set(el.getAttribute("data-vite-dev-id"), el);
  });
}
export function updateStyle(id, content) {
  if (linkSheetsMap.has(id)) return;
  let style = sheetsMap.get(id);
  if (!style) {
    style = document.createElement("style");
    style.setAttribute("type", "text/css");
    style.setAttribute("data-vite-dev-id", id);
    style.textContent = content;
    document.head.appendChild(style);
    sheetsMap.set(id, style);
  } else if (style.textContent !== content) {
    style.textContent = content;
  }
}
export function removeStyle(id) {
  if (linkSheetsMap.has(id)) {
    document.querySelectorAll('link[rel="stylesheet"][data-vite-dev-id="' + CSS.escape(id) + '"]').forEach((el) => el.remove());
    linkSheetsMap.delete(id);
  }
  const style = sheetsMap.get(id);
  if (style) {
    style.remove();
    sheetsMap.delete(id);
  }
}
export function createHotContext() {
  return {
    accept() {},
    acceptExports() {},
    dispose() {},
    prune() {},
    invalidate() {},
    on() {},
    off() {},
    send() {},
    data: {},
  };
}
export function injectQuery(url, queryToInject) {
  if (url[0] !== "." && url[0] !== "/") return url;
  const pathname = url.replace(/[?#].*$/, "");
  const { search, hash } = new URL(url, "http://vite.dev");
  return pathname + "?" + queryToInject + (search ? "&" + search.slice(1) : "") + (hash || "");
}
export class ErrorOverlay extends HTMLElement {
  close() {
    this.remove();
  }
}
`;
      app.get('/@vite/client', (_req, res) => {
        res.type('application/javascript').set('Cache-Control', 'no-store').send(clientShim);
      });
    }
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: enableHmr,
        ws: enableHmr ? undefined : false,
        watch: process.env.DISABLE_HMR === 'true' ? null : {},
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
      app.get('*', (req, res) => {
        if (req.path.startsWith('/api/')) {
          res.status(404).json({error: 'Not found'});
          return;
        }
        res.sendFile(path.join(distDir, 'index.html'));
      });
    }
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`DeskPilot server running on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
