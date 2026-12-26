import type {AppDefinition, VirtualFile} from '../types/agent';

export const DEFAULT_APPS: AppDefinition[] = [
  {
    id: 'paint',
    name: 'Paint Studio',
    shortDesc: 'Freehand drawing canvas with live brush strokes and SVG code paste.',
    category: 'Creative',
    isBuiltIn: true,
    launchCommand: 'mspaint (Windows) / open -a Paintbrush (macOS)',
    learned: true,
    learnedSummary:
      'Supports two drawing workflows: live pointer sketching stroke-by-stroke across the HTML5 canvas, or pasting SVG vector markup into the Code panel and rendering it immediately.',
    capabilities: [
      'Draw multi-layer vector strokes live with an animated cursor',
      'Pick brush color and stroke thickness',
      'Paste SVG markup in Code mode and run it directly onto the canvas',
      'Clear canvas, undo last action, and save PNG artwork to Files',
    ],
    keyControls: [
      'Clear button — wipes the canvas back to white',
      'Color swatches — switches active brush color',
      'Code Paste tab — opens the SVG editor and Run button',
      'Save button — exports the canvas into Files and downloads PNG',
    ],
    sampleCommands: [
      'Open Paint and draw an elephant sitting',
      'Open Paint, write SVG code for a cozy mountain cabin at sunset, and paste it',
      'Draw a smiling golden sun over blue ocean waves in Paint',
    ],
    readme: `# Paint Studio

Paint Studio is a desktop sketching canvas designed for both human drawing and automated agent artwork.

## Features
- **Live Canvas Drawing**: Smooth freehand brush and filled polygon rendering with customizable colors and stroke widths.
- **Code Paste Runner**: Switch to the **Code** tab to paste raw SVG markup (or let DeskPilot generate it) and click **Run on Canvas** to paint it onto the canvas.
- **Color Palette**: Choose ink, cobalt, slate, emerald, amber, terracotta, plum, or eraser white.
- **Save & Export**: Click **Save** to store a PNG copy in the virtual **Files** app or download it directly to your computer.

## Agent Tips
- Use **Draw Live** mode to watch the cursor physically sketch every stroke in sequence.
- Use **Paste Code** mode to have the agent generate SVG artwork code, paste it into the editor, and execute it.`,
  },
  {
    id: 'notes',
    name: 'Notes',
    shortDesc: 'Plain text and Markdown scratchpad for drafting, checklists, and scripts.',
    category: 'Productivity',
    isBuiltIn: true,
    launchCommand: 'notepad (Windows) / open -a TextEdit (macOS)',
    learned: true,
    learnedSummary:
      'A lightweight document editor where the agent can draft notes, write checklists, generate code snippets, and save files to the virtual Files explorer.',
    capabilities: [
      'Create and edit plain text or Markdown documents',
      'Type text character-by-character visibly on screen',
      'Set document title and save to Files',
      'Copy document text to clipboard',
    ],
    keyControls: [
      'Title input — sets document filename',
      'Editor body — main text area for live typing',
      'Save button — writes the note into Files',
      'Clear button — starts a blank document',
    ],
    sampleCommands: [
      'Open Notes and write a short weekend grocery checklist',
      'Read the Paint Studio README and summarize its modes in Notes',
      'Write a simple Python hello-world script in Notes and save it',
    ],
    readme: `# Notes

Notes is a fast desktop scratchpad for writing documentation, checklists, drafts, and code snippets.

## How to Use
- Enter a title at the top of the window to name your document.
- Type directly inside the editor canvas.
- Click **Save to Files** to persist the document in the Files app.
- Click **Clear** to start fresh.

## Automation Shortcuts
- Agents can open Notes, type formatted Markdown checklists or code line-by-line, and save the finished document to Files.`,
  },
  {
    id: 'calculator',
    name: 'Calculator',
    shortDesc: 'Standard arithmetic desktop calculator with clickable keypad.',
    category: 'Utilities',
    isBuiltIn: true,
    launchCommand: 'calc (Windows) / open -a Calculator (macOS)',
    learned: true,
    learnedSummary:
      'Evaluates arithmetic expressions by physically clicking each digit and operator key on the keypad and showing the running expression tape.',
    capabilities: [
      'Click digits 0-9, decimal point, and +, -, ×, ÷ operators',
      'Evaluate expressions with =',
      'Keep a small history tape of recent calculations',
      'Clear display with C',
    ],
    keyControls: [
      'Digit buttons 0–9 and decimal point',
      'Operator keys (+, -, ×, ÷)',
      'Equals button (=) — computes final answer',
      'Clear button (C) — resets current input',
    ],
    sampleCommands: [
      'Calculate 148 * 24 in Calculator',
      'Open Calculator and divide 1250 by 8',
      'Compute 395 + 612 - 140 in Calculator',
    ],
    readme: `# Calculator

Standard desktop calculator with clickable buttons and a calculation history log.

## Controls
- **Digits (0–9)** and **Decimal (.)**: Enter numbers.
- **Operators (+, −, ×, ÷)**: Chain arithmetic operations.
- **Equals (=)**: Evaluates the expression and adds it to the tape.
- **Clear (C)**: Clears the active display.

## Automation
Ask DeskPilot to compute any arithmetic expression and watch the cursor press each button in sequence.`,
  },
  {
    id: 'browser',
    name: 'Browser',
    shortDesc: 'Built-in web workspace for navigating mock pages and filling forms.',
    category: 'Web',
    isBuiltIn: true,
    launchCommand: 'start chrome (Windows) / open -a "Google Chrome" (macOS)',
    learned: true,
    learnedSummary:
      'Provides a safe sandboxed web canvas with a task submission form, local directory search, and project documentation view so the agent can fill forms and click buttons like Skyvern.',
    capabilities: [
      'Navigate between sandboxed pages (Task Form, Directory, Docs)',
      'Fill text inputs, dropdowns, and checkboxes automatically',
      'Submit forms and show confirmation receipts',
    ],
    keyControls: [
      'Address bar — switch pages by URL',
      'Form fields — name, email, category, and message',
      'Submit button — records the submission in the page',
    ],
    sampleCommands: [
      'Open Browser and fill out the task form for a website redesign request',
      'Navigate to the Browser directory page and search for Invoice',
    ],
    readme: `# Browser

A sandboxed desktop browser workspace modeled for visual form filling and navigation tasks.

## Built-in Pages
- **desk://form** — Project Request Form (Name, Email, Priority, Description).
- **desk://directory** — Searchable workspace directory of tools and templates.
- **desk://guide** — Quick overview of DeskPilot web automation steps.

## Automation
Ask DeskPilot to open the browser, fill out a form with details, or look up items in the directory.`,
  },
  {
    id: 'files',
    name: 'Files',
    shortDesc: 'Desktop file explorer holding saved artwork, notes, and READMEs.',
    category: 'System',
    isBuiltIn: true,
    launchCommand: 'explorer (Windows) / open ~ (macOS)',
    learned: true,
    learnedSummary:
      'Displays all saved Paint Studio images, Notes documents, code snippets, and READMEs stored inside your local workspace.',
    capabilities: [
      'Browse saved drawings, notes, code files, and READMEs',
      'Preview images and text documents inline',
      'Download any file to your real computer',
      'Delete unneeded files',
    ],
    keyControls: [
      'File rows — click to preview',
      'Download button — saves the file to your OS Downloads folder',
      'Delete button — removes item from workspace storage',
    ],
    sampleCommands: [
      'Open Files to inspect my saved drawings',
      'Open Paint, draw a cute cat, and save it to Files',
    ],
    readme: `# Files

Files is the central explorer for everything created or saved in DeskPilot.

## Supported Types
- **PNG Artwork**: Saved directly from Paint Studio.
- **Markdown Notes**: Saved from Notes.
- **Code Snippets**: SVG or automation scripts.
- **READMEs**: Uploaded app guides used by DeskPilot to learn new tools.

All files stay stored locally in your browser via localStorage and can be downloaded to your computer anytime.`,
  },
  {
    id: 'readme',
    name: 'README Reader',
    shortDesc: 'Quick viewer for inspecting app documentation and learned agent actions.',
    category: 'System',
    isBuiltIn: true,
    launchCommand: 'code README.md',
    learned: true,
    learnedSummary:
      'Lets DeskPilot visibly open and inspect documentation inside the desktop stage before summarizing or acting on an app.',
    capabilities: [
      'Open any installed app README on the virtual desktop',
      'Highlight extracted controls and sample prompts',
      'Jump straight to running a learned task',
    ],
    keyControls: [
      'App selector list — choose which README to read',
      'Run Sample button — executes a learned command',
    ],
    sampleCommands: [
      'Read the Paint Studio README so I know how code paste works',
      'Open the README Reader and inspect Calculator instructions',
    ],
    readme: `# README Reader

The README Reader displays the raw documentation and extracted capabilities of every app registered in DeskPilot.

When you add a new custom app with a README in the **Apps** tab, DeskPilot reads it with AI to learn what the app does, its main controls, and how to automate it.`,
  },
];

export const INITIAL_FILES: VirtualFile[] = [
  {
    id: 'file-welcome-note',
    name: 'getting-started.md',
    kind: 'note',
    content: `# Welcome to DeskPilot

Try asking DeskPilot in the command box on the left:
- "Open Paint and draw an elephant sitting"
- "Open Paint, write SVG code for a lighthouse, and paste it"
- "Calculate 148 * 24 in Calculator"
- "Read the Notes README and write a checklist"

Tip: Open the Install tab to install DeskPilot on your desktop or download the real OS mouse/app bridge script.`,
    createdAt: '2026-12-25',
    sizeLabel: '0.4 KB',
  },
  {
    id: 'file-elephant-svg',
    name: 'elephant-sketch.svg',
    kind: 'code',
    content: `<svg viewBox="0 0 600 400" xmlns="http://www.w3.org/2000/svg">
  <rect width="600" height="400" fill="#FFFFFF"/>
  <ellipse cx="300" cy="336" rx="140" ry="18" fill="#E2E8F0"/>
  <ellipse cx="290" cy="240" rx="88" ry="82" fill="#94A3B8" stroke="#334155" stroke-width="5"/>
  <ellipse cx="212" cy="168" rx="46" ry="56" fill="#94A3B8" stroke="#334155" stroke-width="5"/>
  <circle cx="272" cy="160" r="56" fill="#94A3B8" stroke="#334155" stroke-width="5"/>
  <path d="M312 162 C360 175 376 230 342 252 C328 260 318 248 326 236 C340 218 332 190 298 184" fill="#94A3B8" stroke="#334155" stroke-width="5" stroke-linecap="round"/>
  <circle cx="292" cy="148" r="6" fill="#0F172A"/>
  <rect x="242" y="294" width="38" height="44" rx="16" fill="#94A3B8" stroke="#334155" stroke-width="5"/>
  <rect x="298" y="294" width="38" height="44" rx="16" fill="#94A3B8" stroke="#334155" stroke-width="5"/>
</svg>`,
    createdAt: '2026-12-25',
    sizeLabel: '0.8 KB',
  },
];
