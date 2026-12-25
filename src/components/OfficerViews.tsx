import React, { useEffect, useState } from 'react';
import { Download, FileText } from 'lucide-react';
import {
  AppState,
  DocAttachment,
  FilterState,
  LabelRequest,
  LicenseStatus,
  Product,
  RequestStatus,
  RoleKey,
  SessionUser,
} from '../types';
import { LIC, PUB, RQ, TYPES, USERS, nowIso } from '../data/seed';
import { countBy, exportCsv, formatThaiDateTime, matchFilter } from '../utils/qr';
import { BarList, DataTable, FilterBar, KpiStrip, StatusLabel } from './UiPrimitives';

export function RequestReviewView({
  requestId,
  state,
  role,
  user,
  onOpenPdf,
  onDecide,
  onBack,
  onToast,
}: {
  requestId: string;
  state: AppState;
  role: RoleKey;
  user: SessionUser;
  onOpenPdf: (doc: DocAttachment) => void;
  onDecide: (reqId: string, result: RequestStatus, note: string) => void;
  onBack: () => void;
  onToast: (msg: string) => void;
}) {
  const req: LabelRequest | undefined = state.requests.find((r) => r.id === requestId);
  const product: Product | undefined = req
    ? state.products.find((p) => p.id === req.pid)
    : undefined;

  const checklist = product ? state.checklists[product.type] : [];
  const [checked, setChecked] = useState<boolean[]>(() =>
    checklist.map(() => req?.status === 'approved')
  );
  const [note, setNote] = useState(req?.note || '');

  useEffect(() => {
    setChecked(checklist.map(() => req?.status === 'approved'));
    setNote(req?.note || '');
  }, [requestId, req?.status, req?.note, checklist.length]);

  if (!req || !product) {
    return (
      <div className="rounded-xl bg-white border border-line p-6 text-sm text-muted">
        ไม่พบคำขอ
      </div>
    );
  }

  const isOpen = req.status === 'pending' && role === 'of';
  const lic = LIC[product.license.status];
  const rq = RQ[req.status];
  const docs: DocAttachment[] = [
    ...product.docs,
    ...req.files.filter((f): f is DocAttachment & { type: 'pdf' } => f.type === 'pdf'),
  ];
  const img = req.files.find((f) => f.type === 'img');

  const handleDecide = (result: RequestStatus) => {
    if (!isOpen) return;
    if (result === 'approved') {
      if (checked.some((c) => !c)) {
        onToast('ตรวจ checklist ให้ครบก่อนอนุมัติ');
        return;
      }
      if (product.license.status !== 'active') {
        onToast('ใบอนุญาตไม่อยู่ในสถานะอนุญาต');
        return;
      }
    } else if (!note.trim()) {
      onToast('ระบุเหตุผลในช่องความเห็น');
      return;
    }
    onDecide(req.id, result, note.trim());
    void user;
  };

  return (
    <div className="space-y-5">
      <div>
        <button
          type="button"
          onClick={onBack}
          className="text-sm font-medium text-fda-primary hover:underline mb-1"
        >
          ← กลับ
        </button>
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="text-[24px] font-bold text-fda-primary">
            {req.id} · {product.label.name?.th}
          </h1>
          <StatusLabel text={rq[0]} tone={rq[1]} />
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="rounded-xl bg-white border border-line p-5 space-y-4">
          <div className="space-y-1 text-sm">
            <h2 className="text-[16px] font-semibold text-ink mb-2">ข้อมูลอ้างอิงจากระบบอนุมัติ</h2>
            <div>
              <span className="text-muted">รหัส:</span>{' '}
              <span className="font-mono">{product.id}</span>
            </div>
            <div>
              <span className="text-muted">ทะเบียน:</span>{' '}
              <span className="tabular-nums">{product.reg}</span>
            </div>
            <div>
              <span className="text-muted">ประเภท:</span> {TYPES[product.type]}
            </div>
            <div className="flex items-center gap-2 pt-0.5">
              <span className="text-muted">สถานะ:</span>
              <StatusLabel text={lic[0]} tone={lic[2]} />
            </div>
          </div>

          <div className="pt-3 border-t border-line space-y-2">
            <h2 className="text-[16px] font-semibold text-ink">เอกสาร / รูปภาพ</h2>
            <div className="flex flex-wrap gap-2">
              {docs.map((doc, idx) => (
                <button
                  key={`${doc.name}-${idx}`}
                  type="button"
                  onClick={() => onOpenPdf(doc)}
                  className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-fda-primary bg-white px-3.5 text-xs font-semibold text-fda-primary hover:bg-fda-soft transition-colors"
                >
                  <FileText className="w-3.5 h-3.5" />
                  {doc.name}
                </button>
              ))}
              {!docs.length && <span className="text-sm text-muted">ไม่มีเอกสาร</span>}
            </div>
            {img && img.type === 'img' && (
              <img
                src={img.data}
                alt="รูปที่ขอเปลี่ยน"
                className="mt-2 max-h-52 rounded-lg border border-line object-contain"
              />
            )}
          </div>
        </div>

        <div className="rounded-xl bg-white border border-line p-5 label-diff">
          <h2 className="text-[16px] font-semibold text-ink mb-3">เปรียบเทียบการแก้ไข</h2>
          <DataTable
            headers={['หัวข้อ', 'เดิม → ใหม่']}
            empty="เปลี่ยนเฉพาะไฟล์แนบ"
            rows={Object.entries(req.changes).map(([k, val]) => {
              const before = (req.before || product.label)[k] || { th: '', en: '' };
              const label = state.fields.find((f) => f.k === k)?.th || k;
              const diffLines = (['th', 'en'] as const).filter(
                (l) => before[l] !== val[l]
              );
              return [
                <span className="font-medium">{label}</span>,
                <div className="space-y-2 text-[13px]">
                  {diffLines.map((l) => (
                    <div key={l}>
                      <span className="font-mono text-muted mr-1">{l.toUpperCase()}:</span>
                      <del>{before[l]}</del>
                      <br />
                      <ins>{val[l]}</ins>
                    </div>
                  ))}
                </div>,
              ];
            })}
          />
        </div>
      </div>

      <div className="rounded-xl bg-white border border-line p-5 space-y-4">
        <h2 className="text-[16px] font-semibold text-ink">
          Checklist: {TYPES[product.type]}
        </h2>
        <div className="space-y-2">
          {checklist.map((item, i) => (
            <label key={`${item}-${i}`} className="flex items-start gap-2.5 text-sm text-ink cursor-pointer">
              <input
                type="checkbox"
                disabled={!isOpen}
                checked={!!checked[i]}
                onChange={(e) => {
                  const next = [...checked];
                  next[i] = e.target.checked;
                  setChecked(next);
                }}
                className="mt-1 h-4 w-4 accent-fda-primary"
              />
              <span>{item}</span>
            </label>
          ))}
        </div>
        <label className="block">
          <span className="block text-[13px] font-medium text-muted mb-1">ความเห็น</span>
          <textarea
            value={note}
            disabled={!isOpen}
            onChange={(e) => setNote(e.target.value)}
            rows={3}
            className="w-full rounded-lg border border-line bg-white px-3 py-2 text-sm text-ink disabled:bg-canvas disabled:text-muted"
          />
        </label>
        {isOpen && (
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => handleDecide('approved')}
              className="h-10 rounded-lg bg-fda-primary px-5 text-sm font-semibold text-white hover:bg-fda-dark transition-colors"
            >
              อนุมัติและเผยแพร่
            </button>
            <button
              type="button"
              onClick={() => handleDecide('returned')}
              className="h-10 rounded-lg border border-fda-primary bg-white px-5 text-sm font-semibold text-fda-primary hover:bg-fda-soft transition-colors"
            >
              ส่งกลับแก้ไข
            </button>
            <button
              type="button"
              onClick={() => handleDecide('rejected')}
              className="h-10 rounded-lg bg-bad px-5 text-sm font-semibold text-white hover:brightness-110 transition-colors"
            >
              ไม่อนุมัติ
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

export function ProductPublishTable({
  state,
  filter,
  onSuspend,
  onResume,
}: {
  state: AppState;
  filter: FilterState;
  onSuspend: (id: string) => void;
  onResume: (id: string) => void;
}) {
  const rows = state.products.filter((p) => matchFilter(p, filter, p.pub));
  return (
    <DataTable
      headers={['ผลิตภัณฑ์', 'ประเภท', 'ใบอนุญาต', 'การเผยแพร่', '']}
      rows={rows.map((p) => {
        const lic = LIC[p.license.status];
        const pub = PUB[p.pub];
        return [
          <div>
            <div className="font-semibold text-ink">{p.label.name?.th}</div>
            <div className="text-[12px] text-muted font-mono">{p.id}</div>
          </div>,
          TYPES[p.type],
          <StatusLabel text={lic[0]} tone={lic[2]} />,
          <StatusLabel text={pub[0]} tone={pub[1]} />,
          p.pub === 'published' ? (
            <button
              type="button"
              onClick={() => onSuspend(p.id)}
              className="h-9 rounded-lg bg-bad px-3.5 text-xs font-semibold text-white hover:brightness-110 whitespace-nowrap"
            >
              ระงับ
            </button>
          ) : p.pub === 'suspended' && p.ver > 0 ? (
            <button
              type="button"
              disabled={p.license.status !== 'active'}
              onClick={() => onResume(p.id)}
              className="h-9 rounded-lg bg-fda-primary px-3.5 text-xs font-semibold text-white hover:bg-fda-dark disabled:opacity-40 whitespace-nowrap"
            >
              เผยแพร่อีกครั้ง
            </button>
          ) : null,
        ];
      })}
    />
  );
}

export function OfficerView({
  tab,
  arg,
  state,
  user,
  filter,
  onFilterChange,
  onFilterClear,
  onNavigate,
  onUpdateState,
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
  onOpenPdf: (doc: DocAttachment) => void;
  onLog: (action: string, detail?: string) => void;
  onToast: (msg: string) => void;
}) {
  const handleSuspend = (id: string) => {
    onUpdateState((prev) => ({
      ...prev,
      products: prev.products.map((p) => (p.id === id ? { ...p, pub: 'suspended' } : p)),
      audit: [
        { at: nowIso(), user: user.name, action: 'ระงับเผยแพร่', detail: id },
        ...prev.audit,
      ],
    }));
  };

  const handleResume = (id: string) => {
    onUpdateState((prev) => {
      const target = prev.products.find((p) => p.id === id);
      if (!target || target.license.status !== 'active') return prev;
      return {
        ...prev,
        products: prev.products.map((p) => (p.id === id ? { ...p, pub: 'published' } : p)),
        audit: [
          { at: nowIso(), user: user.name, action: 'เผยแพร่อีกครั้ง', detail: id },
          ...prev.audit,
        ],
      };
    });
  };

  if (tab === 'review' && arg) {
    return (
      <RequestReviewView
        requestId={arg}
        state={state}
        role="of"
        user={user}
        onOpenPdf={onOpenPdf}
        onToast={onToast}
        onBack={() => onNavigate('/of/queue')}
        onDecide={(rid, result, note) => {
          onUpdateState((prev) => {
            const req = prev.requests.find((r) => r.id === rid);
            if (!req || req.status !== 'pending') return prev;
            const products = prev.products.map((p) => {
              if (p.id !== req.pid) return p;
              if (result === 'approved') {
                const updatedDocs = [...p.docs];
                let updatedImage = p.image;
                for (const f of req.files) {
                  if (f.type === 'img') {
                    updatedImage = f.data;
                  } else {
                    const filtered = updatedDocs.filter((d) => d.lang !== f.lang);
                    updatedDocs.length = 0;
                    updatedDocs.push(...filtered, f);
                  }
                }
                return {
                  ...p,
                  image: updatedImage,
                  docs: updatedDocs,
                  label: { ...p.label, ...req.changes },
                  history: [...p.history, { ver: p.ver, at: nowIso() }],
                  ver: p.ver + 1,
                  pub: p.pub !== 'suspended' ? ('published' as const) : p.pub,
                };
              }
              return p.pub === 'pending' ? { ...p, pub: 'draft' as const } : p;
            });
            const beforeProduct = prev.products.find((p) => p.id === req.pid);
            const requests = prev.requests.map((r) =>
              r.id === rid
                ? {
                    ...r,
                    status: result,
                    note,
                    before:
                      result === 'approved' && beforeProduct
                        ? JSON.parse(JSON.stringify(beforeProduct.label))
                        : r.before,
                  }
                : r
            );
            return {
              ...prev,
              products,
              requests,
              audit: [
                {
                  at: nowIso(),
                  user: user.name,
                  action: `พิจารณา: ${RQ[result][0]}`,
                  detail: `${rid} ${note}`.trim(),
                },
                ...prev.audit,
              ],
            };
          });
          onNavigate('/of/queue');
        }}
      />
    );
  }

  if (tab === 'products') {
    return (
      <div className="space-y-5">
        <h1 className="text-[24px] font-bold text-fda-primary">ผลิตภัณฑ์และสถานะ</h1>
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
            onSuspend={handleSuspend}
            onResume={handleResume}
          />
        </div>
      </div>
    );
  }

  if (tab === 'approval') {
    return (
      <div className="space-y-5">
        <div>
          <h1 className="text-[24px] font-bold text-fda-primary">
            ระบบอนุมัติ อนุญาต (จำลอง SKYNET)
          </h1>
          <p className="text-sm text-muted mt-1">
            จำลองหน้ารายละเอียดผลิตภัณฑ์ที่มีเมนูลิงก์มาฉลากดิจิทัล พร้อมส่งข้อมูลอ้างอิง
          </p>
        </div>
        <div className="rounded-xl bg-white border border-line p-5 space-y-3">
          <DataTable
            headers={['รหัส', 'เลขทะเบียน', 'ประเภท', 'สถานะอนุญาต', '']}
            rows={state.products.map((p) => [
              <span className="font-mono text-[13px]">{p.id}</span>,
              <span className="tabular-nums">{p.reg}</span>,
              TYPES[p.type],
              <select
                value={p.license.status}
                onChange={(e) => {
                  const status = e.target.value as LicenseStatus;
                  onUpdateState((prev) => ({
                    ...prev,
                    products: prev.products.map((x) =>
                      x.id === p.id
                        ? { ...x, license: { ...x.license, status } }
                        : x
                    ),
                    audit: [
                      {
                        at: nowIso(),
                        user: user.name,
                        action: 'สถานะอนุญาตเปลี่ยน (จำลอง)',
                        detail: `${p.id} ${status}`,
                      },
                      ...prev.audit,
                    ],
                  }));
                }}
                className="h-9 rounded-lg border border-line bg-white px-2.5 text-sm"
              >
                {Object.entries(LIC).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v[0]}
                  </option>
                ))}
              </select>,
              <button
                type="button"
                onClick={() => {
                  onLog('เปิดจากระบบอนุมัติ', `${p.id} ${p.reg} ${p.type} ${p.license.status}`);
                  const r = state.requests.find((x) => x.pid === p.id);
                  if (r) onNavigate(`/of/review/${r.id}`);
                  else onNavigate(`/p/${p.id}`);
                }}
                className="h-9 rounded-lg border border-fda-primary bg-white px-3.5 text-xs font-semibold text-fda-primary hover:bg-fda-soft whitespace-nowrap"
              >
                เปิดฉลากดิจิทัล
              </button>,
            ])}
          />
          <p className="text-xs text-muted pt-1">
            เปลี่ยนสถานะที่นี่ หน้าประชาชนจะแสดงผลตามทันที
          </p>
        </div>
      </div>
    );
  }

  if (tab === 'report') {
    const ps = state.products.filter((p) => matchFilter(p, filter, p.pub) && p.qr);
    const ids = new Set(ps.map((p) => p.id));
    const scans = state.scans.filter((s) => {
      const p = state.products.find((x) => x.id === s.pid);
      return p && ids.has(s.pid) && matchFilter(p, filter, p.pub, s.at);
    });
    const reqCount = state.requests.filter((r) => {
      const p = state.products.find((x) => x.id === r.pid);
      return p && matchFilter(p, filter, p.pub, r.at);
    }).length;
    const opNames = new Set(USERS.op.map((u) => u.name));
    const opAudit = state.audit.filter((a) => opNames.has(a.user));

    return (
      <div className="space-y-5">
        <h1 className="text-[24px] font-bold text-fda-primary">รายงาน</h1>
        <FilterBar
          filter={filter}
          statusOptions={PUB}
          onChange={onFilterChange}
          onClear={onFilterClear}
        />
        <p className="text-xs text-muted -mt-2">ช่วงเวลาใช้กับการสแกนและคำขอ</p>
        <KpiStrip
          items={[
            ['ฉลากดิจิทัล', ps.length],
            ['การสแกน', scans.length],
            ['คำขอในช่วง', reqCount],
          ]}
        />
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="rounded-xl bg-white border border-line p-5">
            <h2 className="text-[16px] font-semibold text-ink mb-4">แยกตามประเภท</h2>
            <BarList entries={countBy(ps, (p) => TYPES[p.type])} />
          </div>
          <div className="rounded-xl bg-white border border-line p-5">
            <h2 className="text-[16px] font-semibold text-ink mb-4">แยกตามสถานะ</h2>
            <BarList entries={countBy(ps, (p) => PUB[p.pub][0])} />
          </div>
          <div className="rounded-xl bg-white border border-line p-5">
            <h2 className="text-[16px] font-semibold text-ink mb-4">การใช้งานของผู้ประกอบการ</h2>
            <BarList entries={countBy(opAudit, (a) => a.action)} />
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => {
              exportCsv('summary.csv', [
                ['รหัส', 'ชื่อ', 'ประเภท', 'สถานะใบอนุญาต', 'สถานะเผยแพร่', 'สแกน'],
                ...ps.map((p) => [
                  p.id,
                  p.label.name?.th,
                  TYPES[p.type],
                  LIC[p.license.status][0],
                  PUB[p.pub][0],
                  state.scans.filter(
                    (s) => s.pid === p.id && matchFilter(p, filter, p.pub, s.at)
                  ).length,
                ]),
              ]);
              onLog('ส่งออกรายงาน', 'summary.csv');
            }}
            className="inline-flex h-10 items-center gap-1.5 rounded-lg bg-fda-primary px-4 text-sm font-semibold text-white hover:bg-fda-dark transition-colors"
          >
            <Download className="w-4 h-4" />
            ส่งออกสรุป CSV (เปิดด้วย Excel)
          </button>
          <button
            type="button"
            onClick={() => {
              const filteredAudit = opAudit.filter((a) => {
                const day = new Date(a.at).toLocaleDateString('sv');
                if (filter.from && day < filter.from) return false;
                if (filter.to && day > filter.to) return false;
                return true;
              });
              exportCsv('usage.csv', [
                ['เวลา', 'ผู้ใช้', 'การกระทำ', 'รายละเอียด'],
                ...filteredAudit.map((a) => [a.at, a.user, a.action, a.detail]),
              ]);
              onLog('ส่งออกรายงาน', 'usage.csv');
            }}
            className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-fda-primary bg-white px-4 text-sm font-semibold text-fda-primary hover:bg-fda-soft transition-colors"
          >
            <Download className="w-4 h-4" />
            ส่งออกการใช้งาน CSV
          </button>
        </div>
      </div>
    );
  }

  // Default: queue
  const filteredReqs = state.requests.filter((r) => {
    const p = state.products.find((x) => x.id === r.pid);
    return p && matchFilter(p, filter, r.status, r.at);
  });

  return (
    <div className="space-y-5">
      <h1 className="text-[24px] font-bold text-fda-primary">คำขอพิจารณาฉลากดิจิทัล</h1>
      <FilterBar
        filter={filter}
        statusOptions={RQ}
        onChange={onFilterChange}
        onClear={onFilterClear}
      />
      <div className="rounded-xl bg-white border border-line p-5">
        <DataTable
          headers={['คำขอ', 'ผลิตภัณฑ์', 'ประเภท', 'ยื่นเมื่อ', 'สถานะ', '']}
          rows={filteredReqs.map((r) => {
            const p = state.products.find((x) => x.id === r.pid)!;
            const rq = RQ[r.status];
            return [
              <span className="font-mono text-[13px]">{r.id}</span>,
              p.label.name?.th,
              TYPES[p.type],
              <span className="tabular-nums text-[13px]">{formatThaiDateTime(r.at)}</span>,
              <StatusLabel text={rq[0]} tone={rq[1]} />,
              <button
                type="button"
                onClick={() => onNavigate(`/of/review/${r.id}`)}
                className="h-9 rounded-lg bg-fda-primary px-4 text-xs font-semibold text-white hover:bg-fda-dark whitespace-nowrap"
              >
                {r.status === 'pending' ? 'พิจารณา' : 'ดู'}
              </button>,
            ];
          })}
        />
      </div>
    </div>
  );
}
