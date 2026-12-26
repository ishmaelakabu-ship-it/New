import React, {useState} from 'react';
import {Code2, Download, FileImage, FileText, Trash2} from 'lucide-react';
import type {VirtualFile} from '../../types/agent';
import {triggerDataUrlDownload, triggerTextDownload} from '../../utils/canvasHelpers';

interface FilesAppProps {
  files: VirtualFile[];
  onDeleteFile: (id: string) => void;
  onLoadSvgIntoPaint: (svgCode: string) => void;
}

export const FilesApp: React.FC<FilesAppProps> = ({files, onDeleteFile, onLoadSvgIntoPaint}) => {
  const [selectedId, setSelectedId] = useState<string>(files[0]?.id || '');
  const selected = files.find((f) => f.id === selectedId) || files[0] || null;

  const handleDownload = (file: VirtualFile) => {
    if (file.kind === 'image') {
      triggerDataUrlDownload(file.name, file.content);
    } else {
      triggerTextDownload(file.name, file.content);
    }
  };

  return (
    <div className="flex h-full bg-white">
      <div className="w-52 border-r border-slate-200 bg-slate-50/70 overflow-y-auto shrink-0">
        <div className="border-b border-slate-200 px-3 py-2 text-xs font-medium text-slate-600">
          Workspace Files ({files.length})
        </div>
        {files.length === 0 ? (
          <div className="p-3 text-xs text-slate-400">No files saved yet.</div>
        ) : (
          <div className="divide-y divide-slate-100">
            {files.map((file) => (
              <button
                key={file.id}
                type="button"
                onClick={() => setSelectedId(file.id)}
                className={`flex w-full items-center gap-2 px-3 py-2.5 text-left transition-colors cursor-pointer ${
                  selected?.id === file.id ? 'bg-white text-slate-900' : 'text-slate-600 hover:bg-white/60'
                }`}
              >
                {file.kind === 'image' ? (
                  <FileImage className="h-4 w-4 text-[#2563EB] shrink-0" />
                ) : file.kind === 'code' ? (
                  <Code2 className="h-4 w-4 text-slate-700 shrink-0" />
                ) : (
                  <FileText className="h-4 w-4 text-slate-500 shrink-0" />
                )}
                <div className="min-w-0 flex-1">
                  <div className="truncate text-xs font-medium">{file.name}</div>
                  <div className="text-[11px] text-slate-400 tabular-nums">{file.sizeLabel}</div>
                </div>
              </button>
            ))}
          </div>
        )}
      </div>

      <div className="flex min-w-0 flex-1 flex-col">
        {!selected ? (
          <div className="flex flex-1 items-center justify-center text-xs text-slate-400">
            Select a file to preview.
          </div>
        ) : (
          <>
            <div className="flex items-center justify-between gap-2 border-b border-slate-200 px-4 py-2">
              <div className="min-w-0">
                <div className="truncate text-sm font-medium text-slate-900">{selected.name}</div>
                <div className="text-[11px] text-slate-500 tabular-nums">
                  {selected.createdAt} · {selected.sizeLabel}
                </div>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                {selected.kind === 'code' && selected.content.includes('<svg') && (
                  <button
                    type="button"
                    onClick={() => onLoadSvgIntoPaint(selected.content)}
                    className="rounded-md bg-[#2563EB] px-2.5 py-1 text-xs font-medium text-white hover:bg-[#1D4ED8] whitespace-nowrap cursor-pointer"
                  >
                    Open in Paint
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => handleDownload(selected)}
                  className="inline-flex h-7 items-center gap-1 rounded-md border border-slate-200 bg-white px-2 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap cursor-pointer"
                >
                  <Download className="h-3.5 w-3.5" />
                  Download
                </button>
                <button
                  type="button"
                  onClick={() => onDeleteFile(selected.id)}
                  className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-slate-200 bg-white text-slate-500 hover:border-red-200 hover:bg-red-50 hover:text-red-600 cursor-pointer"
                  aria-label="Delete file"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
            <div className="flex-1 overflow-auto p-4 bg-slate-50/40">
              {selected.kind === 'image' ? (
                <div className="flex h-full items-center justify-center rounded-lg border border-slate-200 bg-white p-2">
                  <img
                    src={selected.content}
                    alt={selected.name}
                    className="max-h-full max-w-full object-contain"
                  />
                </div>
              ) : (
                <pre className="whitespace-pre-wrap font-mono text-xs leading-relaxed text-slate-800">
                  {selected.content}
                </pre>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
};
