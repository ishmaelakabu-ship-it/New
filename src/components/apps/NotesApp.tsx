import React, {useState} from 'react';
import {Check, Copy, Eraser, Save} from 'lucide-react';

interface NotesAppProps {
  title: string;
  content: string;
  onChangeTitle: (t: string) => void;
  onChangeContent: (c: string) => void;
  onSaveToFiles: (filename: string, content: string) => void;
}

export const NotesApp: React.FC<NotesAppProps> = ({
  title,
  content,
  onChangeTitle,
  onChangeContent,
  onSaveToFiles,
}) => {
  const [copied, setCopied] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(content);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard blocked in restricted frames
    }
  };

  const handleSave = () => {
    const clean = title.trim() || 'note.md';
    const filename = clean.includes('.') ? clean : `${clean}.md`;
    onSaveToFiles(filename, content);
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 2000);
  };

  const words = content.trim() ? content.trim().split(/\s+/).length : 0;

  return (
    <div className="flex h-full flex-col bg-white">
      <div className="flex items-center justify-between gap-2 border-b border-slate-200 px-3 py-2">
        <input
          type="text"
          data-agent-target="notes-title"
          value={title}
          onChange={(e) => onChangeTitle(e.target.value)}
          placeholder="Untitled.md"
          className="min-w-0 flex-1 rounded-md border border-transparent bg-transparent px-2 py-1 text-sm font-medium text-slate-900 placeholder:text-slate-400 hover:border-slate-200 focus:border-[#2563EB] focus:bg-slate-50 focus:outline-none"
        />
        <div className="flex items-center gap-1.5 shrink-0">
          {savedNotice && <span className="text-xs font-medium text-emerald-700 mr-1">Saved</span>}
          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex h-7 items-center gap-1 rounded-md border border-slate-200 bg-white px-2 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0 cursor-pointer"
          >
            {copied ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
            {copied ? 'Copied' : 'Copy'}
          </button>
          <button
            type="button"
            data-agent-target="notes-clear"
            onClick={() => onChangeContent('')}
            className="inline-flex h-7 items-center gap-1 rounded-md border border-slate-200 bg-white px-2 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Eraser className="h-3.5 w-3.5" />
            Clear
          </button>
          <button
            type="button"
            data-agent-target="notes-save"
            onClick={handleSave}
            className="inline-flex h-7 items-center gap-1 rounded-md bg-slate-900 px-2.5 text-xs font-medium text-white hover:bg-slate-800 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Save className="h-3.5 w-3.5" />
            Save
          </button>
        </div>
      </div>

      <textarea
        data-agent-target="notes-editor"
        value={content}
        onChange={(e) => onChangeContent(e.target.value)}
        placeholder="Start typing notes, Markdown checklists, or scripts..."
        className="flex-1 resize-none bg-white p-4 font-mono text-[13px] leading-relaxed text-slate-800 placeholder:text-slate-400 focus:outline-none"
      />

      <div className="flex items-center justify-between border-t border-slate-100 bg-slate-50/70 px-4 py-1.5 text-[11px] text-slate-500">
        <span className="tabular-nums">{words} words · {content.length} chars</span>
        <span>Markdown / Plain Text</span>
      </div>
    </div>
  );
};
