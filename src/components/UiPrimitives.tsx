import React, { useEffect } from 'react';
import { AlertTriangle, CheckCircle2, X, XCircle } from 'lucide-react';
import { FilterState } from '../types';
import { TYPES } from '../data/seed';

export type Tone = 'ok' | 'warn' | 'bad' | 'neutral';

const TONE_TEXT: Record<Tone, string> = {
  ok: 'text-ok',
  warn: 'text-warn',
  bad: 'text-bad',
  neutral: 'text-muted',
};

export function StatusLabel({ text, tone = 'neutral' }: { text: string; tone?: Tone }) {
  const Icon =
    tone === 'ok' ? CheckCircle2 : tone === 'bad' ? XCircle : tone === 'warn' ? AlertTriangle : null;
  return (
    <span className={`inline-flex items-center gap-1.5 text-[13px] font-medium whitespace-nowrap ${TONE_TEXT[tone]}`}>
      {Icon && <Icon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />}
      <span>{text}</span>
    </span>
  );
}

export function Modal({
  open,
  title,
  onClose,
  children,
  maxWidth = 'max-w-2xl',
}: {
  open: boolean;
  title: string;
  onClose: () => void;
  children: React.ReactNode;
  maxWidth?: string;
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4"
      role="dialog"
      aria-modal="true"
      aria-label={title}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className={`w-full ${maxWidth} max-h-[90vh] flex flex-col rounded-xl bg-white border border-line shadow-xl`}>
        <div className="flex items-center justify-between gap-4 border-b border-line px-5 py-4">
          <h2 className="text-[17px] font-semibold text-ink">{title}</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="ปิดหน้าต่าง"
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-muted hover:bg-fda-soft hover:text-fda-primary transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
        <div className="overflow-y-auto px-5 py-4">{children}</div>
        <div className="flex justify-end border-t border-line px-5 py-3">
          <button
            type="button"
            onClick={onClose}
            className="inline-flex items-center justify-center rounded-lg border border-fda-primary bg-white px-4 py-2 text-sm font-semibold text-fda-primary hover:bg-fda-soft transition-colors whitespace-nowrap"
          >
            ปิด
          </button>
        </div>
      </div>
    </div>
  );
}

export function Toast({ message }: { message: string | null }) {
  if (!message) return null;
  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-5 left-1/2 z-[60] -translate-x-1/2 max-w-[92vw] rounded-lg bg-fda-dark px-5 py-2.5 text-sm font-medium text-white shadow-lg"
    >
      {message}
    </div>
  );
}

export function KpiStrip({ items }: { items: Array<[string, number | string]> }) {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-5">
      {items.map(([label, value]) => (
        <div
          key={label}
          className="rounded-xl bg-white border border-line px-5 py-4"
        >
          <div className="text-[13px] text-muted">{label}</div>
          <div className="mt-1 text-[28px] leading-tight font-bold text-fda-primary tabular-nums">
            {value}
          </div>
        </div>
      ))}
    </div>
  );
}

export function BarList({
  entries,
  empty = 'ไม่มีข้อมูล',
}: {
  entries: Array<[string, number]>;
  empty?: string;
}) {
  if (!entries.length) {
    return <p className="text-sm text-muted">{empty}</p>;
  }
  const max = Math.max(1, ...entries.map(([, v]) => v));
  return (
    <div className="space-y-3">
      {entries.map(([label, value]) => (
        <div key={label} className="space-y-1">
          <div className="flex items-baseline justify-between gap-3 text-sm">
            <span className="text-ink truncate">{label}</span>
            <span className="font-semibold text-fda-primary tabular-nums shrink-0">{value}</span>
          </div>
          <div className="h-2.5 w-full rounded bg-fda-soft overflow-hidden">
            <div
              className="h-full rounded bg-fda-primary transition-[width] duration-200"
              style={{ width: `${Math.max(2, Math.round((value / max) * 100))}%` }}
            />
          </div>
        </div>
      ))}
    </div>
  );
}

export function FilterBar({
  filter,
  statusOptions,
  onChange,
  onClear,
}: {
  filter: FilterState;
  statusOptions: Record<string, [string, ...unknown[]]>;
  onChange: (patch: Partial<FilterState>) => void;
  onClear: () => void;
}) {
  return (
    <div className="mb-5 rounded-xl bg-white border border-line p-4">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3 items-end">
        <label className="block lg:col-span-2">
          <span className="block text-[13px] font-medium text-muted mb-1">ค้นหา</span>
          <input
            type="text"
            value={filter.q}
            onChange={(e) => onChange({ q: e.target.value })}
            placeholder="ชื่อ / รหัส / เลขทะเบียน"
            className="w-full h-10 rounded-lg border border-line bg-white px-3 text-sm text-ink placeholder:text-muted/60 focus:border-fda-primary"
          />
        </label>
        <label className="block">
          <span className="block text-[13px] font-medium text-muted mb-1">ประเภท</span>
          <select
            value={filter.type}
            onChange={(e) => onChange({ type: e.target.value })}
            className="w-full h-10 rounded-lg border border-line bg-white px-3 text-sm text-ink"
          >
            <option value="">ทั้งหมด</option>
            {Object.entries(TYPES).map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </select>
        </label>
        <label className="block">
          <span className="block text-[13px] font-medium text-muted mb-1">สถานะ</span>
          <select
            value={filter.st}
            onChange={(e) => onChange({ st: e.target.value })}
            className="w-full h-10 rounded-lg border border-line bg-white px-3 text-sm text-ink"
          >
            <option value="">ทั้งหมด</option>
            {Object.entries(statusOptions).map(([k, v]) => (
              <option key={k} value={k}>
                {v[0]}
              </option>
            ))}
          </select>
        </label>
        <label className="block">
          <span className="block text-[13px] font-medium text-muted mb-1">ตั้งแต่</span>
          <input
            type="date"
            value={filter.from}
            onChange={(e) => onChange({ from: e.target.value })}
            className="w-full h-10 rounded-lg border border-line bg-white px-3 text-sm text-ink tabular-nums"
          />
        </label>
        <div className="flex gap-2 items-end">
          <label className="block flex-1 min-w-0">
            <span className="block text-[13px] font-medium text-muted mb-1">ถึง</span>
            <input
              type="date"
              value={filter.to}
              onChange={(e) => onChange({ to: e.target.value })}
              className="w-full h-10 rounded-lg border border-line bg-white px-2.5 text-sm text-ink tabular-nums"
            />
          </label>
          <button
            type="button"
            onClick={onClear}
            className="h-10 shrink-0 rounded-lg border border-fda-primary bg-white px-3.5 text-sm font-semibold text-fda-primary hover:bg-fda-soft transition-colors whitespace-nowrap"
          >
            ล้าง
          </button>
        </div>
      </div>
    </div>
  );
}

export function DataTable({
  headers,
  rows,
  empty = 'ไม่มีข้อมูล',
}: {
  headers: string[];
  rows: React.ReactNode[][];
  empty?: string;
}) {
  if (!rows.length) {
    return <p className="text-sm text-muted py-4">{empty}</p>;
  }
  return (
    <div className="overflow-x-auto -mx-5 px-5">
      <table className="w-full border-collapse text-sm">
        <thead>
          <tr className="border-b border-line bg-fda-soft/80">
            {headers.map((h, idx) => (
              <th
                key={`${h}-${idx}`}
                className="px-3 py-2.5 text-left text-[12px] font-semibold text-muted whitespace-nowrap"
              >
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-line">
          {rows.map((cells, rIdx) => (
            <tr key={rIdx} className="hover:bg-fda-soft/30 transition-colors">
              {cells.map((cell, cIdx) => (
                <td key={cIdx} className="px-3 py-3 align-top text-ink">
                  {cell}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
