import React, { useState } from 'react';
import { Download } from 'lucide-react';
import {
  AppState,
  DocAttachment,
  FieldMode,
  FilterState,
  ProductType,
  RoleKey,
  SessionUser,
} from '../types';
import {
  MODE,
  PUB,
  ROLE_LABELS,
  TOR_ITEMS,
  TYPES,
  USERS,
  nowIso,
} from '../data/seed';
import { exportCsv, formatThaiDateTime, getBaseUrl } from '../utils/qr';
import { DataTable, FilterBar, StatusLabel } from './UiPrimitives';
import { ProductPublishTable, RequestReviewView } from './OfficerViews';

export function LoginCard({
  role,
  onLogin,
}: {
  role: RoleKey;
  onLogin: (role: RoleKey, user: SessionUser) => void;
}) {
  const accounts = USERS[role];
  const [selectedId, setSelectedId] = useState(accounts[0].id);

  const handleSubmit = () => {
    const account = accounts.find((u) => u.id === selectedId) || accounts[0];
    onLogin(role, account);
  };

  return (
    <div className="max-w-md mx-auto rounded-xl bg-white border border-line p-6 space-y-4 mt-4">
      <div>
        <h1 className="text-[20px] font-bold text-fda-primary">
          เข้าสู่ระบบ (จำลอง) · {ROLE_LABELS[role]}
        </h1>
        <p className="text-sm text-muted mt-1">
          เลือกบัญชีทดสอบเพื่อทดลองใช้งานบทบาทนี้
        </p>
      </div>
      <label className="block">
        <span className="block text-[13px] font-medium text-muted mb-1">บัญชีทดสอบ</span>
        <select
          value={selectedId}
          onChange={(e) => setSelectedId(e.target.value)}
          className="w-full h-11 rounded-lg border border-line bg-white px-3 text-sm text-ink"
        >
          {accounts.map((u) => (
            <option key={u.id} value={u.id}>
              {u.name}
            </option>
          ))}
        </select>
      </label>
      <div className="flex flex-wrap gap-2 pt-1">
        <button
          type="button"
          onClick={handleSubmit}
          className="h-11 flex-1 rounded-lg bg-fda-primary px-4 text-sm font-semibold text-white hover:bg-fda-dark transition-colors whitespace-nowrap"
        >
          เข้าสู่ระบบด้วย ThaID
        </button>
        <button
          type="button"
          onClick={handleSubmit}
          className="h-11 rounded-lg border border-fda-primary bg-white px-4 text-sm font-semibold text-fda-primary hover:bg-fda-soft transition-colors whitespace-nowrap"
        >
          Digital ID
        </button>
      </div>
      <p className="text-xs text-muted">
        ไม่มีการเชื่อมต่อหรือเก็บข้อมูลยืนยันตัวตนจริง
      </p>
    </div>
  );
}

export function AdminView({
  tab,
  arg,
  state,
  user,
  filter,
  onFilterChange,
  onFilterClear,
  onNavigate,
  onUpdateState,
  onResetConfirm,
  onOpenPdf,
  onLog,
  onToast,
}: {
  tab: string;
  arg?: string;
  state: AppState;
  user: SessionUser;
  filter: FilterState;
  onFilterChange: (patch: Partial<FilterState>) => void;
  onFilterClear: () => void;
  onNavigate: (hash: string) => void;
  onUpdateState: (updater: (prev: AppState) => AppState) => void;
  onResetConfirm: () => void;
  onOpenPdf: (doc: DocAttachment) => void;
  onLog: (action: string, detail?: string) => void;
  onToast: (msg: string) => void;
}) {
  const [idleInput, setIdleInput] = useState(String(state.settings.idle));
  const [baseInput, setBaseInput] = useState(state.settings.base);
  const [checkDrafts, setCheckDrafts] = useState<Record<ProductType, string>>(() => {
    const map = {} as Record<ProductType, string>;
    for (const k of Object.keys(TYPES) as ProductType[]) {
      map[k] = state.checklists[k].join('\n');
    }
    return map;
  });

  if (tab === 'view' && arg) {
    return (
      <RequestReviewView
        requestId={arg}
        state={state}
        role="ad"
        user={user}
        onOpenPdf={onOpenPdf}
        onToast={onToast}
        onBack={() => onNavigate('/ad/requests')}
        onDecide={() => {}}
      />
    );
  }

  if (tab === 'master') {
    return (
      <div className="space-y-5">
        <h1 className="text-[24px] font-bold text-fda-primary">ข้อมูลหลัก</h1>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="rounded-xl bg-white border border-line p-5 space-y-3">
            <h2 className="text-[16px] font-semibold text-ink">
              ประเภทผลิตภัณฑ์ (เปิดรับคำขอ)
            </h2>
            <div className="space-y-2">
              {(Object.entries(TYPES) as Array<[ProductType, string]>).map(([k, v]) => (
                <label key={k} className="flex items-center gap-2.5 text-sm text-ink cursor-pointer">
                  <input
                    type="checkbox"
                    checked={!!state.types[k]}
                    onChange={(e) => {
                      const checked = e.target.checked;
                      onUpdateState((prev) => ({
                        ...prev,
                        types: { ...prev.types, [k]: checked },
                        audit: [
                          {
                            at: nowIso(),
                            user: user.name,
                            action: 'แก้ประเภทผลิตภัณฑ์',
                            detail: k,
                          },
                          ...prev.audit,
                        ],
                      }));
                    }}
                    className="h-4 w-4 accent-fda-primary"
                  />
                  <span>{v}</span>
                </label>
              ))}
            </div>
          </div>
          <div className="rounded-xl bg-white border border-line p-5 space-y-3">
            <h2 className="text-[16px] font-semibold text-ink">
              หมวดข้อมูลฉลากและขอบเขตการแก้ไข
            </h2>
            <DataTable
              headers={['หมวด', 'วิธีแก้ไข']}
              rows={state.fields.map((f) => [
                f.th,
                <select
                  value={f.mode}
                  onChange={(e) => {
                    const mode = e.target.value as FieldMode;
                    onUpdateState((prev) => ({
                      ...prev,
                      fields: prev.fields.map((x) =>
                        x.k === f.k ? { ...x, mode } : x
                      ),
                      audit: [
                        {
                          at: nowIso(),
                          user: user.name,
                          action: 'แก้ขอบเขตการแก้ไข',
                          detail: `${f.k}=${mode}`,
                        },
                        ...prev.audit,
                      ],
                    }));
                  }}
                  className="h-9 w-full rounded-lg border border-line bg-white px-2.5 text-sm"
                >
                  {Object.entries(MODE).map(([k, label]) => (
                    <option key={k} value={k}>
                      {label}
                    </option>
                  ))}
                </select>,
              ])}
            />
          </div>
        </div>
        <div className="rounded-xl bg-white border border-line p-5 space-y-4">
          <h2 className="text-[16px] font-semibold text-ink">
            ขั้นตอนพิจารณาตามประเภท (บรรทัดละ 1 ข้อ)
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {(Object.keys(TYPES) as ProductType[]).map((t) => (
              <label key={t} className="block">
                <span className="block text-[13px] font-medium text-muted mb-1">{TYPES[t]}</span>
                <textarea
                  rows={4}
                  value={checkDrafts[t]}
                  onChange={(e) =>
                    setCheckDrafts((prev) => ({ ...prev, [t]: e.target.value }))
                  }
                  onBlur={() => {
                    const lines = checkDrafts[t]
                      .split('\n')
                      .map((x) => x.trim())
                      .filter(Boolean);
                    if (!lines.length) {
                      onToast('ต้องมีอย่างน้อย 1 ข้อ');
                      setCheckDrafts((prev) => ({
                        ...prev,
                        [t]: state.checklists[t].join('\n'),
                      }));
                      return;
                    }
                    if (lines.join('\n') === state.checklists[t].join('\n')) return;
                    onUpdateState((prev) => ({
                      ...prev,
                      checklists: { ...prev.checklists, [t]: lines },
                      audit: [
                        {
                          at: nowIso(),
                          user: user.name,
                          action: 'แก้ checklist',
                          detail: t,
                        },
                        ...prev.audit,
                      ],
                    }));
                    onToast('บันทึกแล้ว');
                  }}
                  className="w-full rounded-lg border border-line bg-white px-3 py-2 text-sm text-ink"
                />
              </label>
            ))}
          </div>
        </div>
      </div>
    );
  }

  if (tab === 'publish') {
    return (
      <div className="space-y-5">
        <h1 className="text-[24px] font-bold text-fda-primary">การเผยแพร่</h1>
        <FilterBar
          filter={filter}
          statusOptions={PUB}
          onChange={onFilterChange}
          onClear={onFilterClear}
        />
        <div className="rounded-xl bg-white border border-line p-5">
          <ProductPublishTable
            state={state}
            filter={filter}
            onSuspend={(id) =>
              onUpdateState((prev) => ({
                ...prev,
                products: prev.products.map((p) =>
                  p.id === id ? { ...p, pub: 'suspended' } : p
                ),
                audit: [
                  { at: nowIso(), user: user.name, action: 'ระงับเผยแพร่', detail: id },
                  ...prev.audit,
                ],
              }))
            }
            onResume={(id) =>
              onUpdateState((prev) => {
                const target = prev.products.find((p) => p.id === id);
                if (!target || target.license.status !== 'active') return prev;
                return {
                  ...prev,
                  products: prev.products.map((p) =>
                    p.id === id ? { ...p, pub: 'published' } : p
                  ),
                  audit: [
                    { at: nowIso(), user: user.name, action: 'เผยแพร่อีกครั้ง', detail: id },
                    ...prev.audit,
                  ],
                };
              })
            }
          />
        </div>
      </div>
    );
  }

  if (tab === 'requests') {
    const pending = state.requests.filter((r) => r.status === 'pending');
    return (
      <div className="space-y-5">
        <h1 className="text-[24px] font-bold text-fda-primary">คำขอที่รอพิจารณา</h1>
        <div className="rounded-xl bg-white border border-line p-5">
          <DataTable
            headers={['คำขอ', 'ผลิตภัณฑ์', 'ยื่นเมื่อ', '']}
            rows={pending.map((r) => [
              <span className="font-mono text-[13px]">{r.id}</span>,
              state.products.find((p) => p.id === r.pid)?.label.name?.th || r.pid,
              <span className="tabular-nums text-[13px]">{formatThaiDateTime(r.at)}</span>,
              <button
                type="button"
                onClick={() => onNavigate(`/ad/view/${r.id}`)}
                className="h-9 rounded-lg border border-fda-primary bg-white px-4 text-xs font-semibold text-fda-primary hover:bg-fda-soft"
              >
                ดู
              </button>,
            ])}
          />
        </div>
      </div>
    );
  }

  if (tab === 'log') {
    return (
      <div className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="text-[24px] font-bold text-fda-primary">ประวัติการดำเนินการ (Log)</h1>
          <button
            type="button"
            onClick={() => {
              exportCsv('audit-log.csv', [
                ['time', 'user', 'action', 'detail'],
                ...state.audit.map((a) => [a.at, a.user, a.action, a.detail]),
              ]);
              onLog('ส่งออกรายงาน', 'audit-log.csv');
            }}
            className="inline-flex h-10 items-center gap-1.5 rounded-lg bg-fda-primary px-4 text-sm font-semibold text-white hover:bg-fda-dark transition-colors"
          >
            <Download className="w-4 h-4" />
            ส่งออก CSV
          </button>
        </div>
        <p className="text-sm text-muted">
          Prototype เก็บในเบราว์เซอร์ ระบบจริงต้องเก็บฝั่ง server ตาม พ.ร.บ.คอมพิวเตอร์ (รวม IP และเวลาที่เชื่อถือได้)
        </p>
        <div className="rounded-xl bg-white border border-line p-5">
          <DataTable
            headers={['เวลา', 'ผู้ใช้', 'การกระทำ', 'รายละเอียด']}
            rows={state.audit.slice(0, 200).map((a) => [
              <span className="tabular-nums text-[13px] whitespace-nowrap">
                {formatThaiDateTime(a.at)}
              </span>,
              a.user,
              a.action,
              <span className="text-[13px] text-muted">{a.detail || '-'}</span>,
            ])}
          />
        </div>
      </div>
    );
  }

  if (tab === 'settings') {
    return (
      <div className="space-y-5">
        <h1 className="text-[24px] font-bold text-fda-primary">ตั้งค่าระบบ</h1>
        <div className="max-w-xl rounded-xl bg-white border border-line p-5 space-y-4">
          <label className="block">
            <span className="block text-[13px] font-medium text-muted mb-1">
              ออกจากระบบอัตโนมัติเมื่อไม่ใช้งาน (นาที)
            </span>
            <input
              type="number"
              min={1}
              max={120}
              value={idleInput}
              onChange={(e) => setIdleInput(e.target.value)}
              className="w-full h-10 rounded-lg border border-line bg-white px-3 text-sm tabular-nums"
            />
          </label>
          <label className="block">
            <span className="block text-[13px] font-medium text-muted mb-1">
              Base URL ใน QR (ใส่ URL ที่ host เว็บนี้ เพื่อให้มือถือสแกนแล้วเปิดได้)
            </span>
            <input
              type="text"
              value={baseInput}
              onChange={(e) => setBaseInput(e.target.value)}
              placeholder={getBaseUrl(state.settings)}
              className="w-full h-10 rounded-lg border border-line bg-white px-3 text-sm font-mono"
            />
          </label>
          <div className="flex flex-wrap gap-2 pt-2">
            <button
              type="button"
              onClick={() => {
                const n = Number(idleInput);
                const b = baseInput.trim();
                if (!(n >= 1 && n <= 120)) {
                  onToast('เวลา 1-120 นาที');
                  return;
                }
                if (b && !/^https?:\/\/[^#\s]+$/.test(b)) {
                  onToast('URL ต้องขึ้นต้น http(s) และไม่มี #');
                  return;
                }
                if (b.length > 300) {
                  onToast('URL ยาวเกินไป');
                  return;
                }
                onUpdateState((prev) => ({
                  ...prev,
                  settings: { idle: n, base: b },
                  audit: [
                    { at: nowIso(), user: user.name, action: 'แก้ไขการตั้งค่า', detail: '' },
                    ...prev.audit,
                  ],
                }));
                onToast('บันทึกแล้ว');
              }}
              className="h-10 rounded-lg bg-fda-primary px-5 text-sm font-semibold text-white hover:bg-fda-dark transition-colors"
            >
              บันทึก
            </button>
            <button
              type="button"
              onClick={onResetConfirm}
              className="h-10 rounded-lg bg-bad px-5 text-sm font-semibold text-white hover:brightness-110 transition-colors"
            >
              รีเซ็ตข้อมูลสาธิต
            </button>
          </div>
        </div>
      </div>
    );
  }

  // Default: users
  return (
    <div className="space-y-5">
      <h1 className="text-[24px] font-bold text-fda-primary">ผู้ใช้และสิทธิ์การเข้าถึง</h1>
      <div className="rounded-xl bg-white border border-line p-5">
        <DataTable
          headers={['ผู้ใช้', 'กลุ่มสิทธิ์', 'สถานะ', '']}
          rows={state.users.map((u) => [
            u.name,
            u.role,
            <StatusLabel text={u.active ? 'ใช้งาน' : 'ปิด'} tone={u.active ? 'ok' : 'bad'} />,
            u.id === 'ad1' ? null : (
              <button
                type="button"
                onClick={() =>
                  onUpdateState((prev) => ({
                    ...prev,
                    users: prev.users.map((x) =>
                      x.id === u.id ? { ...x, active: !x.active } : x
                    ),
                    audit: [
                      {
                        at: nowIso(),
                        user: user.name,
                        action: 'เปลี่ยนสถานะผู้ใช้',
                        detail: u.name,
                      },
                      ...prev.audit,
                    ],
                  }))
                }
                className="h-9 rounded-lg border border-fda-primary bg-white px-3.5 text-xs font-semibold text-fda-primary hover:bg-fda-soft whitespace-nowrap"
              >
                {u.active ? 'ปิดใช้งาน' : 'เปิดใช้งาน'}
              </button>
            ),
          ])}
        />
      </div>

      <div className="rounded-xl bg-white border border-line p-5 space-y-3">
        <h2 className="text-[16px] font-semibold text-ink">Authentication by Menu</h2>
        <DataTable
          headers={['เมนู', 'อนุญาต']}
          rows={Object.entries(state.menus).map(([m, label]) => {
            const roleKey = m.split('.')[0] as RoleKey;
            const isAllowed = !(state.perms[roleKey] || []).includes(m);
            return [
              `${ROLE_LABELS[roleKey]} › ${label}`,
              <input
                type="checkbox"
                checked={isAllowed}
                disabled={m === 'ad.users'}
                aria-label={`${ROLE_LABELS[roleKey]} ${label}`}
                onChange={(e) => {
                  const allow = e.target.checked;
                  onUpdateState((prev) => {
                    const set = new Set(prev.perms[roleKey] || []);
                    if (allow) set.delete(m);
                    else set.add(m);
                    return {
                      ...prev,
                      perms: { ...prev.perms, [roleKey]: Array.from(set) },
                      audit: [
                        {
                          at: nowIso(),
                          user: user.name,
                          action: 'แก้สิทธิ์เมนู',
                          detail: m,
                        },
                        ...prev.audit,
                      ],
                    };
                  });
                }}
                className="h-4 w-4 accent-fda-primary"
              />,
            ];
          })}
        />
      </div>
    </div>
  );
}

export function TorView({ onNavigate }: { onNavigate: (hash: string) => void }) {
  const walkthrough = [
    { step: '1. ผู้ประกอบการ → บันทึกฉลาก "ครีมกันแดดตัวอย่าง" → ส่งพิจารณา', route: '/op/products' },
    { step: '2. เจ้าหน้าที่ → คำขอ → ติ๊ก checklist → อนุมัติ', route: '/of/queue' },
    { step: '3. ผู้ประกอบการ → สร้าง QR → เปิดฉลาก (สลับ TH/EN, เปิด PDF)', route: '/op/qr' },
    { step: '4. เจ้าหน้าที่ → ระบบอนุมัติ → เปลี่ยนเป็น "พักใช้" → เปิดฉลากอีกครั้ง', route: '/of/approval' },
    { step: '5. Admin → Log → ส่งออก CSV', route: '/ad/log' },
  ];

  return (
    <div className="space-y-5">
      <h1 className="text-[24px] font-bold text-fda-primary">ตารางเทียบข้อกำหนด TOR</h1>
      <div className="rounded-xl bg-white border border-line p-5">
        <DataTable
          headers={['ข้อ', 'ข้อกำหนด (สรุป)', 'สถานะใน Prototype', 'หน้าจอ']}
          rows={TOR_ITEMS.map((t) => [
            <span className="font-mono text-[13px] whitespace-nowrap">{t.code}</span>,
            t.summary,
            <StatusLabel text={t.status} tone={t.tone} />,
            <a
              href={`#/${t.route}`}
              onClick={(e) => {
                e.preventDefault();
                onNavigate(`/${t.route}`);
              }}
              className="font-medium text-fda-primary hover:underline whitespace-nowrap"
            >
              เปิด
            </a>,
          ])}
        />
      </div>
      <div className="rounded-xl bg-white border border-line p-5 space-y-3">
        <h2 className="text-[16px] font-semibold text-ink">เส้นทางสาธิต</h2>
        <ol className="space-y-2.5 text-sm text-ink">
          {walkthrough.map((w) => (
            <li
              key={w.step}
              className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-line/60 last:border-b-0 last:pb-0"
            >
              <span>{w.step}</span>
              <button
                type="button"
                onClick={() => onNavigate(w.route)}
                className="text-xs font-semibold text-fda-primary hover:underline whitespace-nowrap"
              >
                ไปหน้านี้ →
              </button>
            </li>
          ))}
        </ol>
      </div>
    </div>
  );
}
