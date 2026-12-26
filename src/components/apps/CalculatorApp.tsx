import React from 'react';
import {evaluateExpression} from '../../utils/safeMath';

interface CalculatorAppProps {
  expression: string;
  result: string;
  history: {expr: string; res: string}[];
  onPressKey: (key: string) => void;
}

const KEYS = [
  ['C', '(', ')', '÷'],
  ['7', '8', '9', '×'],
  ['4', '5', '6', '−'],
  ['1', '2', '3', '+'],
  ['0', '.', '⌫', '='],
];

export const CalculatorApp: React.FC<CalculatorAppProps> = ({
  expression,
  result,
  history,
  onPressKey,
}) => {
  const preview = expression ? evaluateExpression(expression) : null;

  return (
    <div className="flex h-full flex-col bg-slate-50 p-3">
      <div className="mb-3 rounded-xl border border-slate-200 bg-white px-4 py-3 text-right">
        <div
          data-agent-target="calc-expression"
          className="min-h-[20px] truncate font-mono text-xs text-slate-500 tabular-nums"
        >
          {expression || '0'}
        </div>
        <div
          data-agent-target="calc-display"
          className="mt-1 truncate font-mono text-3xl font-semibold tracking-tight text-slate-900 tabular-nums"
        >
          {result || (preview !== null ? String(preview) : expression || '0')}
        </div>
      </div>

      <div className="grid grid-cols-4 gap-2">
        {KEYS.flat().map((key) => {
          const isEquals = key === '=';
          const isOp = ['÷', '×', '−', '+'].includes(key);
          const isClear = key === 'C';
          return (
            <button
              key={key}
              type="button"
              data-agent-target={`calc-key-${key}`}
              onClick={() => onPressKey(key)}
              className={`h-11 rounded-lg text-sm font-semibold transition-all active:scale-95 cursor-pointer tabular-nums ${
                isEquals
                  ? 'bg-[#2563EB] text-white hover:bg-[#1D4ED8]'
                  : isOp
                    ? 'border border-slate-200 bg-slate-100 text-slate-900 hover:bg-slate-200'
                    : isClear
                      ? 'border border-red-200 bg-red-50 text-red-700 hover:bg-red-100'
                      : 'border border-slate-200 bg-white text-slate-900 hover:bg-slate-50'
              }`}
            >
              {key}
            </button>
          );
        })}
      </div>

      <div className="mt-3 flex-1 overflow-y-auto border-t border-slate-200 pt-2">
        <div className="text-[11px] font-medium text-slate-500 mb-1.5">Recent Calculations</div>
        {history.length === 0 ? (
          <div className="text-xs text-slate-400">No calculations yet.</div>
        ) : (
          <div className="space-y-1">
            {history.map((item, idx) => (
              <div
                key={`${item.expr}-${idx}`}
                className="flex items-center justify-between rounded-md bg-white px-2.5 py-1 text-xs font-mono border border-slate-100 tabular-nums"
              >
                <span className="text-slate-500 truncate mr-2">{item.expr}</span>
                <span className="font-semibold text-slate-900 shrink-0">= {item.res}</span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
