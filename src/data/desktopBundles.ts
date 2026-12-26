export const PYTHON_BRIDGE_SCRIPT = `#!/usr/bin/env python3
"""
DeskPilot Local OS Control Bridge + MCP Server
----------------------------------------------
Gives DeskPilot (or any MCP client like Claude Desktop / Cursor) real desktop
accessibility, screenshots, mouse clicks, keyboard shortcuts, drawing, and
app launching on Windows, macOS, or Linux.

Setup:
  pip install -r requirements.txt
  python agent_bridge.py

Endpoints:
  GET  /health         — OS, screen resolution, and permission status
  GET  /permissions    — Accessibility & Screen Recording guidance
  GET  /accessibility  — Active window title and screen context
  GET  /screenshot     — Captures real OS screenshot as base64 PNG
  GET  /discover_app   — Finds installed apps and local README files
  GET  /search_files   — Read-only search in user folders (Videos, Downloads, Desktop, Documents, Music, Pictures)
  POST /open           — Launches a native app (safe arg list, no shell=True)
  POST /click          — Moves mouse & clicks (or double-clicks) at x, y
  POST /drag           — Drags smoothly between points
  POST /scroll         — Scrolls vertically
  POST /type           — Types text
  POST /hotkey         — Presses shortcut keys like ["ctrl", "v"]
  POST /draw           — Draws normalized 0..100 strokes inside a canvas box
  POST /mcp            — MCP JSON-RPC 2.0 endpoint (initialize, tools/list, tools/call)

Safety:
  PyAutoGUI FAILSAFE is ON. Move your mouse to the top-left corner of your
  screen anytime to immediately stop any automated action.
"""

import io
import platform
import subprocess
import time
import base64
from flask import Flask, request, jsonify
from flask_cors import CORS
import pyautogui

pyautogui.FAILSAFE = True
pyautogui.PAUSE = 0.04

app = Flask(__name__)
CORS(app, origins=["*"])

OS_NAME = platform.system().lower()


def get_permission_status():
    """Best-effort OS accessibility and screen-recording readiness check."""
    accessibility = "ready"
    screen_recording = "ready"
    try:
        pyautogui.size()
    except Exception:
        accessibility = "needs_permission"
    try:
        test = pyautogui.screenshot(region=(0, 0, 10, 10))
        if test is None:
            screen_recording = "needs_permission"
    except Exception:
        screen_recording = "needs_permission"
    return accessibility, screen_recording


def get_active_window_title():
    try:
        if "darwin" in OS_NAME:
            out = subprocess.check_output(
                ["osascript", "-e", 'tell application "System Events" to get name of first application process whose frontmost is true'],
                stderr=subprocess.DEVNULL,
                text=True,
                timeout=2,
            )
            return out.strip()
        elif "windows" in OS_NAME:
            import ctypes
            hwnd = ctypes.windll.user32.GetForegroundWindow()
            length = ctypes.windll.user32.GetWindowTextLengthW(hwnd)
            buf = ctypes.create_unicode_buffer(length + 1)
            ctypes.windll.user32.GetWindowTextW(hwnd, buf, length + 1)
            return buf.value
    except Exception:
        pass
    return ""


def launch_native_app(app_name: str):
    key = app_name.lower().strip()
    if "windows" in OS_NAME:
        mapping = {
            "paint": ["mspaint"],
            "notes": ["notepad"],
            "notepad": ["notepad"],
            "calculator": ["calc"],
            "calc": ["calc"],
            "files": ["explorer"],
            "browser": ["explorer", "https://www.google.com"],
        }
        args = mapping.get(key)
        if not args:
            raise ValueError(f"Unsupported app alias: {app_name}. Add it to mapping inside agent_bridge.py.")
        subprocess.Popen(args)
    elif "darwin" in OS_NAME:
        mapping = {
            "paint": "Preview",
            "notes": "TextEdit",
            "notepad": "TextEdit",
            "calculator": "Calculator",
            "files": "Finder",
            "browser": "Safari",
        }
        target = mapping.get(key, app_name)
        subprocess.Popen(["open", "-a", target])
    else:
        mapping = {
            "paint": ["kolourpaint"],
            "notes": ["gedit"],
            "calculator": ["gnome-calculator"],
            "files": ["xdg-open", "."],
        }
        args = mapping.get(key)
        if not args:
            raise ValueError(f"Unsupported app alias: {app_name}. Add it to mapping inside agent_bridge.py.")
        subprocess.Popen(args)


def capture_screenshot_b64():
    img = pyautogui.screenshot()
    buf = io.BytesIO()
    img.save(buf, format="PNG")
    return "data:image/png;base64," + base64.b64encode(buf.getvalue()).decode("ascii")


MCP_TOOLS = [
    {
        "name": "take_screenshot",
        "description": "Capture a screenshot of the current desktop screen.",
        "inputSchema": {"type": "object", "properties": {}},
    },
    {
        "name": "open_app",
        "description": "Open a desktop application (paint, notes, calculator, files, browser).",
        "inputSchema": {
            "type": "object",
            "properties": {"app": {"type": "string"}},
            "required": ["app"],
        },
    },
    {
        "name": "click",
        "description": "Move the OS mouse cursor and click at (x, y).",
        "inputSchema": {
            "type": "object",
            "properties": {
                "x": {"type": "number"},
                "y": {"type": "number"},
                "double": {"type": "boolean"},
            },
            "required": ["x", "y"],
        },
    },
    {
        "name": "type_text",
        "description": "Type text into the currently focused window.",
        "inputSchema": {
            "type": "object",
            "properties": {"text": {"type": "string"}},
            "required": ["text"],
        },
    },
    {
        "name": "hotkey",
        "description": "Press a keyboard shortcut such as ['ctrl', 'v'] or ['command', 'space'].",
        "inputSchema": {
            "type": "object",
            "properties": {"keys": {"type": "array", "items": {"type": "string"}}},
            "required": ["keys"],
        },
    },
    {
        "name": "get_active_window",
        "description": "Return the currently focused application window title.",
        "inputSchema": {"type": "object", "properties": {}},
    },
    {
        "name": "search_files",
        "description": "Read-only filename search across Desktop, Downloads, Documents, Videos/Movies, Music, and Pictures.",
        "inputSchema": {
            "type": "object",
            "properties": {
                "query": {"type": "string"},
                "extensions": {"type": "array", "items": {"type": "string"}},
            },
            "required": ["query"],
        },
    },
]


@app.route("/health", methods=["GET"])
def health():
    w, h = pyautogui.size()
    acc, scr = get_permission_status()
    return jsonify({
        "ok": True,
        "os": platform.platform(),
        "screen": {"width": w, "height": h},
        "accessibility": acc,
        "screenRecording": scr,
        "activeWindow": get_active_window_title(),
        "mcpEndpoint": "http://localhost:8765/mcp",
    })


@app.route("/permissions", methods=["GET"])
def permissions():
    acc, scr = get_permission_status()
    return jsonify({
        "accessibility": acc,
        "screenRecording": scr,
        "instructions": {
            "macos": "System Settings -> Privacy & Security -> enable Accessibility and Screen Recording for Terminal / Python.",
            "windows": "No special toggle needed for standard apps. Run Terminal as Administrator only if automating elevated windows.",
            "linux": "Works best on X11. Install xdotool and scrot if needed.",
        },
    })


@app.route("/accessibility", methods=["GET"])
def accessibility_info():
    w, h = pyautogui.size()
    return jsonify({
        "activeWindow": get_active_window_title(),
        "screen": {"width": w, "height": h},
        "mousePosition": {"x": pyautogui.position().x, "y": pyautogui.position().y},
    })


@app.route("/discover_app", methods=["GET"])
def discover_app():
    """Safely searches standard OS install folders for an app and any local README."""
    import os
    query = str(request.args.get("name", "")).strip().lower()
    if not query or len(query) < 2:
        return jsonify({"error": "Provide ?name=appname"}), 400

    roots = []
    if "windows" in OS_NAME:
        for env_key in ("ProgramFiles", "ProgramFiles(x86)", "LOCALAPPDATA"):
            val = os.environ.get(env_key)
            if val and os.path.isdir(val):
                roots.append(val)
    elif "darwin" in OS_NAME:
        roots = ["/Applications", os.path.expanduser("~/Applications")]
    else:
        roots = ["/usr/share/applications", "/opt", os.path.expanduser("~/.local/share/applications")]

    matches = []
    readme_text = ""
    readme_path = ""

    for root in roots:
        try:
            for entry in os.listdir(root):
                if query in entry.lower():
                    full_path = os.path.join(root, entry)
                    matches.append(full_path)
                    # Shallow read-only scan for README / docs inside matched folder
                    if os.path.isdir(full_path) and not readme_text:
                        for sub in os.listdir(full_path):
                            low = sub.lower()
                            if (low.startswith("readme") or low.startswith("getting") or low.endswith(".md")) and os.path.isfile(os.path.join(full_path, sub)):
                                candidate = os.path.join(full_path, sub)
                                try:
                                    with open(candidate, "r", encoding="utf-8", errors="ignore") as f:
                                        readme_text = f.read(12000)
                                        readme_path = candidate
                                        break
                                except Exception:
                                    pass
                if len(matches) >= 8:
                    break
        except Exception:
            continue

    return jsonify({
        "ok": True,
        "query": query,
        "matches": matches,
        "readmePath": readme_path,
        "readmePreview": readme_text,
    })


def search_user_files(query: str, extensions=None, max_results: int = 30):
    """Read-only filename search inside standard personal folders with safe depth/time bounds."""
    import os
    from datetime import datetime

    clean_query = query.strip().lower()
    tokens = [t for t in clean_query.replace(".", " ").replace("_", " ").replace("-", " ").split() if t]
    if not tokens:
        return {"ok": True, "query": query, "searchedRoots": [], "matches": [], "truncated": False}

    ext_set = set()
    if extensions:
        for ext in extensions:
            e = str(ext).strip().lower()
            if e:
                ext_set.add(e if e.startswith(".") else "." + e)

    home = os.path.expanduser("~")
    candidate_names = [
        "Videos",
        "Movies",
        "Downloads",
        "Desktop",
        "Documents",
        "Music",
        "Pictures",
        os.path.join("OneDrive", "Videos"),
        os.path.join("OneDrive", "Desktop"),
        os.path.join("OneDrive", "Documents"),
        os.path.join("OneDrive", "Pictures"),
    ]
    roots = []
    seen_roots = set()
    for rel in candidate_names:
        full = os.path.join(home, rel)
        norm = os.path.normpath(full)
        if os.path.isdir(norm) and norm not in seen_roots:
            seen_roots.add(norm)
            roots.append(norm)

    skip_dirs = {
        "node_modules", ".git", "__pycache__", "venv", ".venv",
        "appdata", "library", "$recycle.bin", "system volume information",
    }
    max_depth = 5
    deadline = time.monotonic() + 8.0
    matches = []
    truncated = False

    def walk_dir(current_dir: str, depth: int):
        nonlocal truncated
        if depth > max_depth or len(matches) >= max_results or time.monotonic() > deadline:
            if len(matches) >= max_results or time.monotonic() > deadline:
                truncated = True
            return
        try:
            with os.scandir(current_dir) as it:
                for entry in it:
                    if len(matches) >= max_results or time.monotonic() > deadline:
                        truncated = True
                        return
                    name = entry.name
                    if name.startswith("."):
                        continue
                    try:
                        if entry.is_dir(follow_symlinks=False):
                            if name.lower() not in skip_dirs:
                                walk_dir(entry.path, depth + 1)
                        elif entry.is_file(follow_symlinks=False):
                            low_name = name.lower()
                            if ext_set:
                                _, file_ext = os.path.splitext(low_name)
                                if file_ext not in ext_set:
                                    continue
                            normalized_name = low_name.replace(".", " ").replace("_", " ").replace("-", " ")
                            if all(tok in normalized_name for tok in tokens):
                                stat = entry.stat(follow_symlinks=False)
                                matches.append({
                                    "name": name,
                                    "path": entry.path,
                                    "folder": os.path.dirname(entry.path),
                                    "sizeBytes": int(stat.st_size),
                                    "modified": datetime.fromtimestamp(stat.st_mtime).strftime("%Y-%m-%d %H:%M"),
                                })
                    except OSError:
                        continue
        except OSError:
            return

    for root in roots:
        walk_dir(root, 0)
        if len(matches) >= max_results or time.monotonic() > deadline:
            truncated = True
            break

    return {
        "ok": True,
        "query": query,
        "searchedRoots": roots,
        "matches": matches,
        "truncated": truncated,
    }


@app.route("/search_files", methods=["GET"])
def search_files_route():
    query = str(request.args.get("q", "")).strip()
    if len(query) < 2:
        return jsonify({"error": "Provide ?q=search terms (at least 2 characters)."}), 400
    ext_raw = str(request.args.get("ext", "")).strip()
    extensions = [e.strip() for e in ext_raw.split(",") if e.strip()] if ext_raw else None
    try:
        max_results = min(max(int(request.args.get("max", 30)), 1), 50)
    except ValueError:
        max_results = 30
    return jsonify(search_user_files(query, extensions=extensions, max_results=max_results))


@app.route("/open", methods=["POST"])
def open_app():
    data = request.get_json(force=True)
    name = str(data.get("app", "")).strip()
    if not name:
        return jsonify({"error": "Missing app name"}), 400
    try:
        launch_native_app(name)
        time.sleep(1.0)
        return jsonify({"ok": True, "opened": name})
    except Exception as exc:
        return jsonify({"error": str(exc)}), 400


@app.route("/click", methods=["POST"])
def click():
    data = request.get_json(force=True)
    x = int(data["x"])
    y = int(data["y"])
    pyautogui.moveTo(x, y, duration=0.3)
    if data.get("double"):
        pyautogui.doubleClick()
    else:
        pyautogui.click()
    return jsonify({"ok": True, "x": x, "y": y})


@app.route("/drag", methods=["POST"])
def drag():
    data = request.get_json(force=True)
    pyautogui.moveTo(int(data["x1"]), int(data["y1"]), duration=0.2)
    pyautogui.dragTo(int(data["x2"]), int(data["y2"]), duration=float(data.get("duration", 0.35)))
    return jsonify({"ok": True})


@app.route("/scroll", methods=["POST"])
def scroll():
    data = request.get_json(force=True)
    pyautogui.scroll(int(data.get("amount", -300)))
    return jsonify({"ok": True})


@app.route("/type", methods=["POST"])
def type_text():
    data = request.get_json(force=True)
    text = str(data.get("text", ""))
    pyautogui.write(text, interval=0.02)
    return jsonify({"ok": True, "length": len(text)})


@app.route("/hotkey", methods=["POST"])
def hotkey():
    data = request.get_json(force=True)
    keys = [str(k) for k in data.get("keys", [])]
    if not keys:
        return jsonify({"error": "Missing keys"}), 400
    pyautogui.hotkey(*keys)
    return jsonify({"ok": True, "keys": keys})


@app.route("/draw", methods=["POST"])
def draw_strokes():
    data = request.get_json(force=True)
    box = data.get("box", {"x": 320, "y": 240, "width": 560, "height": 380})
    strokes = data.get("strokes", [])
    bx, by, bw, bh = box["x"], box["y"], box["width"], box["height"]

    for stroke in strokes:
        pts = stroke.get("points", [])
        if len(pts) < 2:
            continue
        sx = bx + (pts[0][0] / 100.0) * bw
        sy = by + (pts[0][1] / 100.0) * bh
        pyautogui.moveTo(sx, sy, duration=0.16)
        pyautogui.mouseDown()
        for px, py in pts[1:]:
            nx = bx + (px / 100.0) * bw
            ny = by + (py / 100.0) * bh
            pyautogui.moveTo(nx, ny, duration=0.03)
        pyautogui.mouseUp()
    return jsonify({"ok": True, "strokesDrawn": len(strokes)})


@app.route("/screenshot", methods=["GET"])
def screenshot():
    return jsonify({"ok": True, "image": capture_screenshot_b64()})


@app.route("/mcp", methods=["POST"])
def mcp_endpoint():
    """Minimal MCP JSON-RPC 2.0 server exposing DeskPilot desktop tools."""
    payload = request.get_json(force=True)
    req_id = payload.get("id")
    method = payload.get("method", "")
    params = payload.get("params") or {}

    if method == "initialize":
        return jsonify({
            "jsonrpc": "2.0",
            "id": req_id,
            "result": {
                "protocolVersion": "2024-11-05",
                "capabilities": {"tools": {}},
                "serverInfo": {"name": "deskpilot-os-bridge", "version": "2.0.0"},
            },
        })

    if method == "tools/list":
        return jsonify({
            "jsonrpc": "2.0",
            "id": req_id,
            "result": {"tools": MCP_TOOLS},
        })

    if method == "tools/call":
        tool = params.get("name", "")
        args = params.get("arguments") or {}
        try:
            if tool == "take_screenshot":
                return jsonify({
                    "jsonrpc": "2.0",
                    "id": req_id,
                    "result": {"content": [{"type": "text", "text": capture_screenshot_b64()}]},
                })
            if tool == "open_app":
                launch_native_app(str(args.get("app", "")))
                return jsonify({
                    "jsonrpc": "2.0",
                    "id": req_id,
                    "result": {"content": [{"type": "text", "text": f"Opened {args.get('app')}"}]},
                })
            if tool == "click":
                pyautogui.moveTo(int(args["x"]), int(args["y"]), duration=0.25)
                pyautogui.doubleClick() if args.get("double") else pyautogui.click()
                return jsonify({
                    "jsonrpc": "2.0",
                    "id": req_id,
                    "result": {"content": [{"type": "text", "text": f"Clicked ({args['x']}, {args['y']})"}]},
                })
            if tool == "type_text":
                pyautogui.write(str(args.get("text", "")), interval=0.02)
                return jsonify({
                    "jsonrpc": "2.0",
                    "id": req_id,
                    "result": {"content": [{"type": "text", "text": "Typed text"}]},
                })
            if tool == "hotkey":
                pyautogui.hotkey(*[str(k) for k in args.get("keys", [])])
                return jsonify({
                    "jsonrpc": "2.0",
                    "id": req_id,
                    "result": {"content": [{"type": "text", "text": "Sent hotkey"}]},
                })
            if tool == "get_active_window":
                return jsonify({
                    "jsonrpc": "2.0",
                    "id": req_id,
                    "result": {"content": [{"type": "text", "text": get_active_window_title()}]},
                })
            if tool == "search_files":
                import json
                res = search_user_files(str(args.get("query", "")), extensions=args.get("extensions"))
                return jsonify({
                    "jsonrpc": "2.0",
                    "id": req_id,
                    "result": {"content": [{"type": "text", "text": json.dumps(res)}]},
                })
            return jsonify({"jsonrpc": "2.0", "id": req_id, "error": {"code": -32601, "message": f"Unknown tool: {tool}"}})
        except Exception as exc:
            return jsonify({"jsonrpc": "2.0", "id": req_id, "error": {"code": -32000, "message": str(exc)}})

    return jsonify({"jsonrpc": "2.0", "id": req_id, "error": {"code": -32601, "message": f"Unsupported method: {method}"}})


if __name__ == "__main__":
    print("DeskPilot Local OS Bridge + MCP Server running at http://localhost:8765")
    print("MCP Endpoint: http://localhost:8765/mcp")
    app.run(host="127.0.0.1", port=8765, debug=False)
`;

export const ELECTRON_MAIN_JS = `// electron-main.js — Wraps DeskPilot as an installable native desktop app
const { app, BrowserWindow, shell, systemPreferences, desktopCapturer, ipcMain } = require('electron');
const path = require('path');

const APP_URL = process.env.DESKPILOT_URL || 'http://localhost:3000';

function createWindow() {
  const win = new BrowserWindow({
    width: 1440,
    height: 900,
    minWidth: 1024,
    minHeight: 680,
    title: 'DeskPilot',
    backgroundColor: '#F4F5F7',
    autoHideMenuBar: true,
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
    },
  });

  if (process.env.USE_LOCAL_DIST === 'true') {
    win.loadFile(path.join(__dirname, 'dist', 'index.html'));
  } else {
    win.loadURL(APP_URL);
  }

  win.webContents.setWindowOpenHandler(({ url }) => {
    shell.openExternal(url);
    return { action: 'deny' };
  });
}

// Optional IPC helpers for native screen capture & macOS permission status
ipcMain.handle('deskpilot:permissions', () => {
  if (process.platform === 'darwin') {
    return {
      accessibility: systemPreferences.isTrustedAccessibilityClient(false) ? 'ready' : 'needs_permission',
      screen: systemPreferences.getMediaAccessStatus('screen'),
    };
  }
  return { accessibility: 'ready', screen: 'ready' };
});

ipcMain.handle('deskpilot:capture', async () => {
  const sources = await desktopCapturer.getSources({
    types: ['screen'],
    thumbnailSize: { width: 1280, height: 720 },
  });
  return sources[0]?.thumbnail.toDataURL() || null;
});

app.whenReady().then(() => {
  createWindow();
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
`;

export const ELECTRON_PACKAGE_JSON = `{
  "name": "deskpilot-desktop",
  "version": "1.0.0",
  "description": "DeskPilot installable desktop application",
  "main": "electron-main.js",
  "scripts": {
    "start": "electron .",
    "dist:win": "electron-builder --win",
    "dist:mac": "electron-builder --mac",
    "dist:linux": "electron-builder --linux"
  },
  "devDependencies": {
    "electron": "^33.0.0",
    "electron-builder": "^25.1.8"
  },
  "build": {
    "appId": "com.deskpilot.desktop",
    "productName": "DeskPilot",
    "files": ["electron-main.js", "dist/**/*", "public/**/*"]
  }
}
`;

export const BRIDGE_REQUIREMENTS = `flask>=3.0.0
flask-cors>=4.0.0
pyautogui>=0.9.54
pillow>=10.0.0
`;

export const MCP_CLIENT_CONFIG = `{
  "mcpServers": {
    "deskpilot-desktop": {
      "url": "http://localhost:8765/mcp",
      "description": "Controls local mouse, keyboard, screenshots, and apps"
    }
  }
}
`;
