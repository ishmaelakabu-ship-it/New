import React from 'react';
import {ShieldAlert} from 'lucide-react';
import type {PendingApproval} from '../types/agent';

interface PermissionPromptModalProps {
  approval: PendingApproval | null;
  onAllowOnce: () => void;
  onAlwaysAllow: () => void;
  onDeny: () => void;
}

export const PermissionPromptModal: React.FC<PermissionPromptModalProps> = ({
  approval,
  onAllowOnce,
  onAlwaysAllow,
  onDeny,
}) => {
  if (!approval) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="approval-modal-title"
      className="fixed inset-0 z-[120] flex items-center justify-center bg-slate-900/45 p-4 backdrop-blur-[2px]"
    >
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl">
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-amber-200 bg-amber-50 text-amber-700">
            <ShieldAlert className="h-5 w-5" aria-hidden="true" />
          </div>
          <div className="min-w-0 flex-1">
            <h2 id="approval-modal-title" className="text-base font-semibold text-slate-900">
              {approval.title}
            </h2>
            <p className="mt-1 text-sm leading-relaxed text-slate-600">{approval.description}</p>
          </div>
        </div>

        {approval.previewText && (
          <pre className="mt-4 max-h-40 overflow-y-auto whitespace-pre-wrap rounded-lg border border-slate-200 bg-slate-50 p-3 font-mono text-xs leading-relaxed text-slate-700">
            {approval.previewText}
          </pre>
        )}

        <div className="mt-5 flex flex-col gap-2 sm:flex-row sm:justify-end">
          <button
            type="button"
            onClick={onDeny}
            className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
          >
            Deny & Stop
          </button>
          <button
            type="button"
            onClick={onAlwaysAllow}
            className="rounded-lg border border-slate-300 bg-slate-50 px-4 py-2 text-xs font-medium text-slate-800 hover:bg-slate-100 cursor-pointer"
          >
            Always Allow
          </button>
          <button
            type="button"
            onClick={onAllowOnce}
            className="rounded-lg bg-[#2563EB] px-4 py-2 text-xs font-medium text-white hover:bg-[#1D4ED8] cursor-pointer"
          >
            Allow Once
          </button>
        </div>
      </div>
    </div>
  );
};
