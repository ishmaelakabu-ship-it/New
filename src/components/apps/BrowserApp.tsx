import React from 'react';
import {CheckCircle2, Globe, Search} from 'lucide-react';

export interface BrowserFormState {
  name: string;
  email: string;
  priority: string;
  description: string;
  submitted: boolean;
}

interface BrowserAppProps {
  url: string;
  onChangeUrl: (url: string) => void;
  form: BrowserFormState;
  onChangeForm: (patch: Partial<BrowserFormState>) => void;
  directoryQuery: string;
  onChangeDirectoryQuery: (q: string) => void;
}

const DIRECTORY_ITEMS = [
  {title: 'Invoice Template', category: 'Finance', note: 'Ready-to-fill billing sheet for client work.'},
  {title: 'Design Brief Form', category: 'Product', note: 'Collects project scope, timeline, and assets.'},
  {title: 'Bug Report Sheet', category: 'Engineering', note: 'Captures reproduction steps and severity.'},
  {title: 'Weekly Status Digest', category: 'Operations', note: 'Summary template for team updates.'},
  {title: 'README Onboarding Pack', category: 'Documentation', note: 'Starter guide format for DeskPilot learning.'},
];

export const BrowserApp: React.FC<BrowserAppProps> = ({
  url,
  onChangeUrl,
  form,
  onChangeForm,
  directoryQuery,
  onChangeDirectoryQuery,
}) => {
  const filteredDir = DIRECTORY_ITEMS.filter(
    (item) =>
      item.title.toLowerCase().includes(directoryQuery.toLowerCase()) ||
      item.category.toLowerCase().includes(directoryQuery.toLowerCase())
  );

  return (
    <div className="flex h-full flex-col bg-white">
      {/* Address Bar */}
      <div className="flex items-center gap-2 border-b border-slate-200 bg-slate-50 px-3 py-2">
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => onChangeUrl('desk://form')}
            className={`rounded-md px-2 py-1 text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer ${
              url === 'desk://form' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Form
          </button>
          <button
            type="button"
            onClick={() => onChangeUrl('desk://directory')}
            className={`rounded-md px-2 py-1 text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer ${
              url === 'desk://directory' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Directory
          </button>
          <button
            type="button"
            onClick={() => onChangeUrl('desk://guide')}
            className={`rounded-md px-2 py-1 text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer ${
              url === 'desk://guide' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Guide
          </button>
        </div>

        <div className="flex min-w-0 flex-1 items-center gap-2 rounded-md border border-slate-200 bg-white px-2.5 py-1">
          <Globe className="h-3.5 w-3.5 text-slate-400 shrink-0" />
          <input
            type="text"
            data-agent-target="browser-url"
            value={url}
            onChange={(e) => onChangeUrl(e.target.value)}
            className="w-full min-w-0 bg-transparent font-mono text-xs text-slate-700 focus:outline-none"
          />
        </div>
      </div>

      {/* Viewport */}
      <div className="flex-1 overflow-y-auto p-5">
        {url === 'desk://form' && (
          <div className="mx-auto max-w-md">
            <h3 className="text-base font-semibold text-slate-900">Project Request Form</h3>
            <p className="mt-1 text-xs text-slate-500">
              Ask DeskPilot to fill and submit this form automatically using natural language.
            </p>

            {form.submitted ? (
              <div className="mt-5 rounded-xl border border-emerald-200 bg-emerald-50 p-4">
                <div className="flex items-center gap-2 text-sm font-semibold text-emerald-900">
                  <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                  Request submitted
                </div>
                <p className="mt-1.5 text-xs text-emerald-800 leading-relaxed">
                  Saved for <strong>{form.name || 'Unnamed requester'}</strong> ({form.email || 'no email'}) · Priority:{' '}
                  {form.priority}.
                </p>
                <button
                  type="button"
                  onClick={() => onChangeForm({submitted: false})}
                  className="mt-3 rounded-lg border border-emerald-300 bg-white px-3 py-1.5 text-xs font-medium text-emerald-900 hover:bg-emerald-50 cursor-pointer"
                >
                  Edit Form
                </button>
              </div>
            ) : (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  onChangeForm({submitted: true});
                }}
                className="mt-4 space-y-3"
              >
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Full Name</label>
                  <input
                    type="text"
                    data-agent-target="browser-field-name"
                    value={form.name}
                    onChange={(e) => onChangeForm({name: e.target.value})}
                    placeholder="Alex Rivera"
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900 focus:border-[#2563EB] focus:outline-none"
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">Email</label>
                    <input
                      type="email"
                      data-agent-target="browser-field-email"
                      value={form.email}
                      onChange={(e) => onChangeForm({email: e.target.value})}
                      placeholder="alex@example.com"
                      className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900 focus:border-[#2563EB] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">Priority</label>
                    <select
                      data-agent-target="browser-field-priority"
                      value={form.priority}
                      onChange={(e) => onChangeForm({priority: e.target.value})}
                      className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#2563EB] focus:outline-none"
                    >
                      <option value="Low">Low</option>
                      <option value="Normal">Normal</option>
                      <option value="High">High</option>
                    </select>
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Project Summary</label>
                  <textarea
                    rows={3}
                    data-agent-target="browser-field-description"
                    value={form.description}
                    onChange={(e) => onChangeForm({description: e.target.value})}
                    placeholder="Describe the task you want completed..."
                    className="w-full resize-none rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900 focus:border-[#2563EB] focus:outline-none"
                  />
                </div>
                <button
                  type="submit"
                  data-agent-target="browser-submit"
                  className="w-full rounded-lg bg-[#2563EB] py-2 text-sm font-medium text-white hover:bg-[#1D4ED8] cursor-pointer"
                >
                  Submit Request
                </button>
              </form>
            )}
          </div>
        )}

        {url === 'desk://directory' && (
          <div className="mx-auto max-w-lg">
            <h3 className="text-base font-semibold text-slate-900">Workspace Directory</h3>
            <div className="relative mt-3">
              <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
              <input
                type="text"
                data-agent-target="browser-search"
                value={directoryQuery}
                onChange={(e) => onChangeDirectoryQuery(e.target.value)}
                placeholder="Search templates and tools..."
                className="w-full rounded-lg border border-slate-200 pl-9 pr-3 py-2 text-sm text-slate-900 focus:border-[#2563EB] focus:outline-none"
              />
            </div>
            <div className="mt-4 divide-y divide-slate-100 rounded-lg border border-slate-200">
              {filteredDir.length === 0 ? (
                <div className="p-4 text-xs text-slate-500">No matching items found.</div>
              ) : (
                filteredDir.map((item) => (
                  <div key={item.title} className="px-4 py-3">
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="text-sm font-medium text-slate-900">{item.title}</span>
                      <span className="text-xs text-slate-500">{item.category}</span>
                    </div>
                    <p className="mt-0.5 text-xs text-slate-600">{item.note}</p>
                  </div>
                ))
              )}
            </div>
          </div>
        )}

        {url === 'desk://guide' && (
          <div className="mx-auto max-w-lg space-y-3">
            <h3 className="text-base font-semibold text-slate-900">Browser Automation Guide</h3>
            <p className="text-sm leading-relaxed text-slate-600">
              DeskPilot mirrors how visual desktop agents operate web pages: opening the browser, moving the cursor to
              inputs, typing values, and clicking submit.
            </p>
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-4 text-xs text-slate-700 space-y-1.5">
              <p>Try asking:</p>
              <p className="font-mono text-slate-900">&ldquo;Open Browser and fill out the task form for a landing page refresh&rdquo;</p>
              <p className="font-mono text-slate-900">&ldquo;Search the Browser directory for Invoice&rdquo;</p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
