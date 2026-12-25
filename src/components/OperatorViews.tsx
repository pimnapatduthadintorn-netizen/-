import React, { useEffect, useMemo, useState } from 'react';
import { Download, ExternalLink, RefreshCw } from 'lucide-react';
import {
  AppState,
  DelegationScope,
  LocalizedText,
  Product,
  RequestAttachment,
  SessionUser,
} from '../types';
import {
  LIC,
  MODE,
  MODE_SHORT,
  PUB,
  RQ,
  TYPES,
  USERS,
  nowIso,
  todayStr,
} from '../data/seed';
import {
  buildQrSvg,
  countBy,
  downloadQr,
  exportCsv,
  formatThaiDateTime,
  getQrUrl,
  readFileAsDataUrl,
} from '../utils/qr';
import { BarList, DataTable, KpiStrip, StatusLabel } from './UiPrimitives';

function LabelEditor({
  product,
  state,
  user,
  onSave,
  onDirtyChange,
  onToast,
  onBack,
}: {
  product: Product;
  state: AppState;
  user: SessionUser;
  onSave: (
    productId: string,
    instant: Record<string, LocalizedText>,
    review: Record<string, LocalizedText>,
    files: RequestAttachment[],
    isFirst: boolean
  ) => void;
  onDirtyChange: (dirty: boolean) => void;
  onToast: (msg: string) => void;
  onBack: () => void;
}) {
  const pend = state.requests.find((r) => r.pid === product.id && r.status === 'pending');

  const [values, setValues] = useState<Record<string, LocalizedText>>(() => {
    const init: Record<string, LocalizedText> = {};
    for (const f of state.fields) {
      init[f.k] = {
        th: product.label[f.k]?.th || '',
        en: product.label[f.k]?.en || '',
      };
    }
    return init;
  });
  const [imgFile, setImgFile] = useState<File | null>(null);
  const [pdfFile, setPdfFile] = useState<File | null>(null);
  const [pdfLang, setPdfLang] = useState<'th' | 'en'>('th');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    return () => onDirtyChange(false);
  }, [onDirtyChange]);

  const handleField = (k: string, l: 'th' | 'en', val: string) => {
    onDirtyChange(true);
    setValues((prev) => ({
      ...prev,
      [k]: { ...prev[k], [l]: val },
    }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const editableFields = state.fields.filter(
      (f) => !(f.mode === 'locked' || (f.mode === 'review' && pend))
    );
    for (const f of editableFields) {
      const v = values[f.k];
      if (!v?.th.trim() || !v?.en.trim()) {
        onToast('กรอกข้อมูลให้ครบทั้งไทยและอังกฤษ');
        return;
      }
    }
    if (
      (imgFile && imgFile.size > 512000) ||
      (pdfFile && pdfFile.size > 512000)
    ) {
      onToast('ไฟล์ใหญ่เกิน 500KB');
      return;
    }
    if (imgFile && !/^image\/(png|jpeg)$/.test(imgFile.type)) {
      onToast('ชนิดไฟล์รูปภาพต้องเป็น PNG หรือ JPEG');
      return;
    }
    if (pdfFile && pdfFile.type !== 'application/pdf') {
      onToast('ชนิดไฟล์เอกสารต้องเป็น PDF');
      return;
    }

    const instant: Record<string, LocalizedText> = {};
    const review: Record<string, LocalizedText> = {};
    for (const f of editableFields) {
      const next = { th: values[f.k].th.trim(), en: values[f.k].en.trim() };
      const old = product.label[f.k] || { th: '', en: '' };
      if (old.th === next.th && old.en === next.en) continue;
      if (f.mode === 'instant') instant[f.k] = next;
      else review[f.k] = next;
    }

    setSubmitting(true);
    try {
      const files: RequestAttachment[] = [];
      if (imgFile) {
        const data = await readFileAsDataUrl(imgFile);
        files.push({ type: 'img', data });
      }
      if (pdfFile) {
        const dataUrl = await readFileAsDataUrl(pdfFile);
        files.push({
          type: 'pdf',
          name: pdfFile.name,
          lang: pdfLang,
          data: dataUrl.split(',')[1],
        });
      }
      const isFirst = !product.ver && !pend;
      if (
        (Object.keys(review).length || files.length || isFirst) &&
        !state.types[product.type]
      ) {
        onToast('ประเภทนี้ปิดรับคำขอ');
        return;
      }
      onDirtyChange(false);
      onSave(product.id, instant, review, files, isFirst);
      void user;
    } catch {
      onToast('อ่านไฟล์ไม่สำเร็จ');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <button
            type="button"
            onClick={onBack}
            className="text-sm font-medium text-fda-primary hover:underline mb-1"
          >
            ← กลับรายการผลิตภัณฑ์
          </button>
          <h1 className="text-[24px] font-bold text-fda-primary">
            บันทึกฉลาก: {product.label.name?.th}
          </h1>
        </div>
      </div>

      {pend && (
        <div className="rounded-xl bg-warn-bg text-warn px-5 py-3.5 text-sm font-medium">
          มีคำขอ {pend.id} รอพิจารณา: ช่องที่ต้องพิจารณาถูกล็อกจนกว่าจะทราบผล
        </div>
      )}

      {state.fields.map((f) => {
        const disabled = f.mode === 'locked' || (f.mode === 'review' && !!pend);
        const tone = f.mode === 'instant' ? 'ok' : f.mode === 'review' ? 'warn' : 'neutral';
        return (
          <div key={f.k} className="rounded-xl bg-white border border-line p-5">
            <div className="flex flex-wrap items-baseline justify-between gap-2 mb-3">
              <h2 className="text-[16px] font-semibold text-ink">{f.th}</h2>
              <StatusLabel text={MODE[f.mode] || MODE_SHORT[f.mode]} tone={tone} />
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <label className="block">
                <span className="block text-[13px] font-medium text-muted mb-1">ไทย</span>
                <textarea
                  value={values[f.k]?.th || ''}
                  onChange={(e) => handleField(f.k, 'th', e.target.value)}
                  maxLength={2000}
                  disabled={disabled}
                  rows={3}
                  className="w-full rounded-lg border border-line bg-white px-3 py-2 text-sm text-ink disabled:bg-canvas disabled:text-muted"
                />
              </label>
              <label className="block">
                <span className="block text-[13px] font-medium text-muted mb-1">English</span>
                <textarea
                  value={values[f.k]?.en || ''}
                  onChange={(e) => handleField(f.k, 'en', e.target.value)}
                  maxLength={2000}
                  disabled={disabled}
                  rows={3}
                  className="w-full rounded-lg border border-line bg-white px-3 py-2 text-sm text-ink disabled:bg-canvas disabled:text-muted"
                />
              </label>
            </div>
          </div>
        );
      })}

      <div className="rounded-xl bg-white border border-line p-5 space-y-3">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="text-[16px] font-semibold text-ink">รูปภาพและเอกสาร</h2>
          <StatusLabel text="ต้องพิจารณา" tone="warn" />
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <label className="block">
            <span className="block text-[13px] font-medium text-muted mb-1">
              รูปผลิตภัณฑ์ (PNG/JPG ≤500KB)
            </span>
            <input
              type="file"
              accept="image/png,image/jpeg"
              disabled={!!pend}
              onChange={(e) => {
                onDirtyChange(true);
                setImgFile(e.target.files?.[0] || null);
              }}
              className="w-full rounded-lg border border-line bg-white px-2.5 py-2 text-sm"
            />
          </label>
          <label className="block">
            <span className="block text-[13px] font-medium text-muted mb-1">
              เอกสาร PDF (≤500KB)
            </span>
            <input
              type="file"
              accept="application/pdf"
              disabled={!!pend}
              onChange={(e) => {
                onDirtyChange(true);
                setPdfFile(e.target.files?.[0] || null);
              }}
              className="w-full rounded-lg border border-line bg-white px-2.5 py-2 text-sm"
            />
          </label>
          <label className="block">
            <span className="block text-[13px] font-medium text-muted mb-1">ภาษาเอกสาร</span>
            <select
              value={pdfLang}
              onChange={(e) => setPdfLang(e.target.value as 'th' | 'en')}
              disabled={!!pend}
              className="w-full h-10 rounded-lg border border-line bg-white px-3 text-sm"
            >
              <option value="th">ไทย</option>
              <option value="en">English</option>
            </select>
          </label>
        </div>
      </div>

      <div className="flex flex-wrap gap-3">
        <button
          type="submit"
          disabled={submitting}
          className="h-11 rounded-lg bg-fda-primary px-6 text-sm font-semibold text-white hover:bg-fda-dark disabled:opacity-50 transition-colors"
        >
          {submitting ? 'กำลังบันทึก...' : 'บันทึก / ส่งพิจารณา'}
        </button>
        <button
          type="button"
          onClick={onBack}
          className="h-11 rounded-lg border border-fda-primary bg-white px-5 text-sm font-semibold text-fda-primary hover:bg-fda-soft transition-colors"
        >
          ยกเลิก
        </button>
      </div>
    </form>
  );
}

export function OperatorView({
  tab,
  arg,
  state,
  user,
  can,
  onNavigate,
  onUpdateState,
  onLog,
  onToast,
  onShowModal,
  onDirtyChange,
}: {
  tab: string;
  arg?: string;
  state: AppState;
  user: SessionUser;
  can: (p: Product | undefined, act: DelegationScope) => boolean;
  onNavigate: (hash: string) => void;
  onUpdateState: (updater: (prev: AppState) => AppState) => void;
  onLog: (action: string, detail?: string) => void;
  onToast: (msg: string) => void;
  onShowModal: (title: string, content: React.ReactNode) => void;
  onDirtyChange: (dirty: boolean) => void;
}) {
  const myProducts = useMemo(
    () => state.products.filter((p) => can(p, 'view')),
    [state.products, can]
  );

  const [delPid, setDelPid] = useState(myProducts[0]?.id || '');
  const [delUntil, setDelUntil] = useState('2027-12-31');
  const [delScopes, setDelScopes] = useState<DelegationScope[]>(['view', 'edit', 'qr']);

  if (tab === 'edit' && arg) {
    const product = state.products.find((p) => p.id === arg);
    if (!product || !can(product, 'edit') || product.license.status !== 'active') {
      return (
        <div className="rounded-xl bg-white border border-line p-6 text-sm text-muted">
          ไม่มีสิทธิ์แก้ไขผลิตภัณฑ์นี้
        </div>
      );
    }
    return (
      <LabelEditor
        product={product}
        state={state}
        user={user}
        onDirtyChange={onDirtyChange}
        onToast={onToast}
        onBack={() => onNavigate('/op/products')}
        onSave={(pid, instant, review, files, isFirst) => {
          onUpdateState((prev) => {
            const products = prev.products.map((p) => {
              if (p.id !== pid) return p;
              const updated = { ...p, label: { ...p.label }, history: [...p.history] };
              if (Object.keys(instant).length) {
                Object.assign(updated.label, instant);
                if (updated.ver) {
                  updated.history.push({ ver: updated.ver, at: nowIso() });
                  updated.ver += 1;
                }
              }
              if ((Object.keys(review).length || files.length || isFirst) && !updated.ver) {
                updated.pub = 'pending';
              }
              return updated;
            });
            const requests = [...prev.requests];
            let createdId = '';
            if (Object.keys(review).length || files.length || isFirst) {
              createdId = `RQ-${String(requests.length + 1).padStart(4, '0')}`;
              requests.unshift({
                id: createdId,
                pid,
                by: user.id,
                at: nowIso(),
                status: 'pending',
                note: '',
                changes: review,
                files,
              });
            }
            const audit = [...prev.audit];
            if (Object.keys(instant).length) {
              audit.unshift({
                at: nowIso(),
                user: user.name,
                action: 'ปรับปรุงทันที',
                detail: `${pid}: ${Object.keys(instant).join(',')}`,
              });
            }
            if (createdId) {
              audit.unshift({
                at: nowIso(),
                user: user.name,
                action: 'ส่งคำขอพิจารณา',
                detail: `${createdId} ${pid}`,
              });
              onToast(`ส่งคำขอ ${createdId} แล้ว`);
            } else {
              onToast(Object.keys(instant).length ? 'บันทึกแล้ว' : 'ไม่มีการเปลี่ยนแปลง');
            }
            return { ...prev, products, requests, audit };
          });
          onNavigate('/op/products');
        }}
      />
    );
  }

  if (tab === 'qr') {
    const qrList = myProducts.filter((p) => p.qr);
    return (
      <div className="space-y-5">
        <h1 className="text-[24px] font-bold text-fda-primary">คิวอาร์โค้ดของฉัน</h1>
        {qrList.length ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {qrList.map((p) => {
              const svg = buildQrSvg(p, state.settings);
              const svgDataUrl = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
              const disabled = !can(p, 'qr') || p.license.status !== 'active';
              return (
                <div key={p.id} className="rounded-xl bg-white border border-line p-5 space-y-3">
                  <div>
                    <h2 className="text-[16px] font-semibold text-ink">{p.label.name?.th}</h2>
                    <div className="text-[12px] text-muted">{TYPES[p.type]} · {p.reg}</div>
                  </div>
                  <div className="bg-white border border-line rounded-lg p-2 flex justify-center">
                    <img
                      src={svgDataUrl}
                      alt={`QR Code ${p.id}`}
                      className="w-full max-w-[240px] h-auto"
                    />
                  </div>
                  <p className="text-[12px] font-mono text-muted break-all">
                    {getQrUrl(p, state.settings)}
                  </p>
                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    {(['svg', 'png', 'jpg'] as const).map((fmt) => (
                      <button
                        key={fmt}
                        type="button"
                        disabled={disabled}
                        onClick={() => {
                          if (disabled) {
                            onToast('ไม่มีสิทธิ์ หรือใบอนุญาตไม่อยู่ในสถานะอนุญาต');
                            return;
                          }
                          downloadQr(p, state.settings, fmt);
                          onLog('ดาวน์โหลด QR', `${p.id} ${fmt}`);
                        }}
                        className="inline-flex h-9 items-center gap-1 rounded-lg border border-fda-primary bg-white px-3 text-xs font-semibold text-fda-primary hover:bg-fda-soft disabled:opacity-40 transition-colors"
                      >
                        <Download className="w-3.5 h-3.5" />
                        {fmt.toUpperCase()}
                      </button>
                    ))}
                    <a
                      href={`#/p/${p.id}`}
                      onClick={(e) => {
                        e.preventDefault();
                        onNavigate(`/p/${p.id}`);
                      }}
                      className="inline-flex h-9 items-center gap-1 px-2 text-sm font-medium text-fda-primary hover:underline"
                    >
                      เปิดฉลาก
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="rounded-xl bg-white border border-line p-6 text-sm text-muted">
            ยังไม่มี QR
          </div>
        )}
      </div>
    );
  }

  if (tab === 'requests') {
    const reqs = state.requests.filter((r) =>
      can(state.products.find((p) => p.id === r.pid), 'view')
    );
    return (
      <div className="space-y-5">
        <h1 className="text-[24px] font-bold text-fda-primary">คำขอของฉัน</h1>
        <div className="rounded-xl bg-white border border-line p-5">
          <DataTable
            headers={['เลขคำขอ', 'ผลิตภัณฑ์', 'ยื่นเมื่อ', 'สถานะ', 'ความเห็นเจ้าหน้าที่']}
            rows={reqs.map((r) => {
              const p = state.products.find((x) => x.id === r.pid);
              const rq = RQ[r.status];
              return [
                <span className="font-mono text-[13px]">{r.id}</span>,
                p?.label.name?.th || r.pid,
                <span className="tabular-nums text-[13px]">{formatThaiDateTime(r.at)}</span>,
                <StatusLabel text={rq[0]} tone={rq[1]} />,
                r.note || '-',
              ];
            })}
          />
        </div>
      </div>
    );
  }

  if (tab === 'delegate') {
    const isOwner = user.id === 'op1';
    const visibleDelegations = state.delegations.filter(
      (d) => isOwner || d.agent === user.id
    );
    const toggleScope = (s: DelegationScope) => {
      if (s === 'view') return;
      setDelScopes((prev) =>
        prev.includes(s) ? prev.filter((x) => x !== s) : [...prev, s]
      );
    };
    return (
      <div className="space-y-5">
        <h1 className="text-[24px] font-bold text-fda-primary">การมอบอำนาจ</h1>
        {isOwner && (
          <div className="rounded-xl bg-white border border-line p-5 space-y-4">
            <h2 className="text-[16px] font-semibold text-ink">
              มอบอำนาจใหม่ให้ {USERS.op[1].name}
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <label className="block">
                <span className="block text-[13px] font-medium text-muted mb-1">ผลิตภัณฑ์</span>
                <select
                  value={delPid || myProducts[0]?.id || ''}
                  onChange={(e) => setDelPid(e.target.value)}
                  className="w-full h-10 rounded-lg border border-line bg-white px-3 text-sm"
                >
                  {myProducts.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.label.name?.th}
                    </option>
                  ))}
                </select>
              </label>
              <label className="block">
                <span className="block text-[13px] font-medium text-muted mb-1">สิ้นสุด</span>
                <input
                  type="date"
                  value={delUntil}
                  min={todayStr()}
                  onChange={(e) => setDelUntil(e.target.value)}
                  className="w-full h-10 rounded-lg border border-line bg-white px-3 text-sm tabular-nums"
                />
              </label>
            </div>
            <div className="flex flex-wrap gap-5 text-sm text-ink">
              <label className="inline-flex items-center gap-2 text-muted">
                <input type="checkbox" checked disabled className="h-4 w-4 accent-fda-primary" />
                ดูข้อมูล
              </label>
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={delScopes.includes('edit')}
                  onChange={() => toggleScope('edit')}
                  className="h-4 w-4 accent-fda-primary"
                />
                แก้ไขฉลาก
              </label>
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={delScopes.includes('qr')}
                  onChange={() => toggleScope('qr')}
                  className="h-4 w-4 accent-fda-primary"
                />
                จัดการ QR
              </label>
            </div>
            <button
              type="button"
              onClick={() => {
                const pid = delPid || myProducts[0]?.id || '';
                if (!pid || !delUntil || delUntil < todayStr()) {
                  onToast('ตรวจสอบผลิตภัณฑ์และวันสิ้นสุด');
                  return;
                }
                onUpdateState((prev) => ({
                  ...prev,
                  delegations: [
                    ...prev.delegations,
                    {
                      id: Date.now(),
                      agent: 'ag1',
                      pids: [pid],
                      scope: [...delScopes],
                      until: delUntil,
                      active: true,
                    },
                  ],
                  audit: [
                    { at: nowIso(), user: user.name, action: 'มอบอำนาจ', detail: pid },
                    ...prev.audit,
                  ],
                }));
                onToast('บันทึกการมอบอำนาจแล้ว');
              }}
              className="h-10 rounded-lg bg-fda-primary px-5 text-sm font-semibold text-white hover:bg-fda-dark transition-colors"
            >
              บันทึกการมอบอำนาจ
            </button>
          </div>
        )}
        <div className="rounded-xl bg-white border border-line p-5">
          <DataTable
            headers={['ผู้รับ', 'ผลิตภัณฑ์', 'ขอบเขต', 'ถึง', 'สถานะ', '']}
            rows={visibleDelegations.map((d) => {
              const expired = d.until < todayStr();
              const statusText = !d.active ? 'ยกเลิก' : expired ? 'หมดอายุ' : 'ใช้งาน';
              const tone = !d.active || expired ? 'bad' : 'ok';
              return [
                USERS.op[1].name,
                d.pids
                  .map((id) => state.products.find((p) => p.id === id)?.label.name?.th || id)
                  .join(', '),
                <span className="font-mono text-[13px]">{d.scope.join(', ')}</span>,
                <span className="tabular-nums text-[13px]">{d.until}</span>,
                <StatusLabel text={statusText} tone={tone} />,
                isOwner && d.active ? (
                  <button
                    type="button"
                    onClick={() => {
                      onUpdateState((prev) => ({
                        ...prev,
                        delegations: prev.delegations.map((x) =>
                          x.id === d.id ? { ...x, active: false } : x
                        ),
                        audit: [
                          {
                            at: nowIso(),
                            user: user.name,
                            action: 'ยกเลิกมอบอำนาจ',
                            detail: String(d.id),
                          },
                          ...prev.audit,
                        ],
                      }));
                    }}
                    className="h-9 rounded-lg bg-bad px-3.5 text-xs font-semibold text-white hover:brightness-110 transition-colors"
                  >
                    ยกเลิก
                  </button>
                ) : null,
              ];
            })}
          />
        </div>
      </div>
    );
  }

  if (tab === 'stats') {
    const ids = new Set(myProducts.map((p) => p.id));
    const scans = state.scans.filter((s) => ids.has(s.pid));
    const last7d = scans.filter((s) => Date.now() - new Date(s.at).getTime() < 6048e5).length;
    const withGps = scans.filter((s) => s.lat !== undefined).length;
    return (
      <div className="space-y-5">
        <h1 className="text-[24px] font-bold text-fda-primary">สถิติการสแกน</h1>
        <KpiStrip
          items={[
            ['สแกนทั้งหมด', scans.length],
            ['7 วันล่าสุด', last7d],
            ['มีพิกัด', withGps],
          ]}
        />
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="rounded-xl bg-white border border-line p-5">
            <h2 className="text-[16px] font-semibold text-ink mb-4">ตามผลิตภัณฑ์</h2>
            <BarList
              entries={countBy(
                scans,
                (s) => state.products.find((p) => p.id === s.pid)?.label.name?.th || s.pid
              )}
            />
          </div>
          <div className="rounded-xl bg-white border border-line p-5">
            <h2 className="text-[16px] font-semibold text-ink mb-4">ตามพื้นที่</h2>
            <BarList entries={countBy(scans, (s) => s.province)} />
          </div>
        </div>
        <div className="rounded-xl bg-white border border-line p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-[16px] font-semibold text-ink">ล่าสุด</h2>
            <button
              type="button"
              onClick={() => {
                exportCsv('scans.csv', [
                  ['time', 'code', 'province', 'lat', 'lng'],
                  ...scans.map((s) => [s.at, s.pid, s.province, s.lat, s.lng]),
                ]);
                onLog('ส่งออกรายงาน', 'scans.csv');
              }}
              className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-fda-primary bg-white px-4 text-sm font-semibold text-fda-primary hover:bg-fda-soft transition-colors"
            >
              <Download className="w-4 h-4" />
              ส่งออก CSV
            </button>
          </div>
          <DataTable
            headers={['เวลา', 'ผลิตภัณฑ์', 'พื้นที่', 'พิกัด']}
            rows={scans.slice(0, 15).map((s) => [
              <span className="tabular-nums text-[13px]">{formatThaiDateTime(s.at)}</span>,
              state.products.find((p) => p.id === s.pid)?.label.name?.th || s.pid,
              s.province,
              <span className="font-mono text-[13px] tabular-nums">
                {s.lat !== undefined && s.lng !== undefined ? `${s.lat}, ${s.lng}` : '-'}
              </span>,
            ])}
          />
        </div>
      </div>
    );
  }

  // Default: products
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-[24px] font-bold text-fda-primary">ผลิตภัณฑ์ของฉัน</h1>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => {
              onLog('ดึงข้อมูล e-Submission (จำลอง)');
              onToast(`ข้อมูลเป็นปัจจุบัน ${myProducts.length} รายการ`);
            }}
            className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-fda-primary bg-white px-4 text-sm font-semibold text-fda-primary hover:bg-fda-soft transition-colors whitespace-nowrap"
          >
            <RefreshCw className="w-4 h-4" />
            ดึงข้อมูลจาก e-Submission (จำลอง)
          </button>
          <button
            type="button"
            onClick={() =>
              onShowModal(
                'ยื่นคำขอใหม่',
                <p className="text-sm text-ink">
                  ระบบจริงจะส่งต่อไปยัง e-Submission พร้อมข้อมูลผู้ประกอบการ (ต้นแบบนี้ไม่เชื่อมต่อระบบจริง)
                </p>
              )
            }
            className="inline-flex h-10 items-center rounded-lg border border-fda-primary bg-white px-4 text-sm font-semibold text-fda-primary hover:bg-fda-soft transition-colors whitespace-nowrap"
          >
            ยื่นคำขอใหม่
          </button>
        </div>
      </div>
      <div className="rounded-xl bg-white border border-line p-5">
        <DataTable
          headers={['ผลิตภัณฑ์', 'ประเภท', 'ใบอนุญาต', 'ฉลาก', 'การทำงาน']}
          empty="ไม่มีผลิตภัณฑ์ที่ได้รับสิทธิ์"
          rows={myProducts.map((p) => {
            const lic = LIC[p.license.status];
            const pub = PUB[p.pub];
            const canEdit = can(p, 'edit') && p.license.status === 'active';
            const canQr = can(p, 'qr') && p.license.status === 'active';
            return [
              <div>
                <div className="font-semibold text-ink">{p.label.name?.th}</div>
                <div className="text-[12px] text-muted font-mono">{p.id}</div>
                <div className="text-[12px] text-muted tabular-nums">{p.reg}</div>
              </div>,
              TYPES[p.type],
              <StatusLabel text={lic[0]} tone={lic[2]} />,
              <StatusLabel text={pub[0]} tone={pub[1]} />,
              <div className="flex flex-wrap gap-1.5">
                <button
                  type="button"
                  disabled={!canEdit}
                  onClick={() => onNavigate(`/op/edit/${p.id}`)}
                  className="h-9 rounded-lg bg-fda-primary px-3 text-xs font-semibold text-white hover:bg-fda-dark disabled:opacity-40 whitespace-nowrap"
                >
                  บันทึกฉลาก
                </button>
                <button
                  type="button"
                  disabled={!canQr}
                  onClick={() => {
                    if (!canQr) return;
                    if (!p.qr) {
                      onUpdateState((prev) => ({
                        ...prev,
                        products: prev.products.map((x) =>
                          x.id === p.id ? { ...x, qr: true } : x
                        ),
                        audit: [
                          { at: nowIso(), user: user.name, action: 'สร้าง QR', detail: p.id },
                          ...prev.audit,
                        ],
                      }));
                    }
                    onNavigate('/op/qr');
                  }}
                  className="h-9 rounded-lg border border-fda-primary bg-white px-3 text-xs font-semibold text-fda-primary hover:bg-fda-soft disabled:opacity-40 whitespace-nowrap"
                >
                  {p.qr ? 'ดู QR' : 'สร้าง QR'}
                </button>
                <button
                  type="button"
                  onClick={() =>
                    onShowModal(
                      'ข้อมูลใบอนุญาต (จำลอง)',
                      <div className="space-y-2 text-sm">
                        <div className="font-semibold text-ink text-base">{p.label.name?.th}</div>
                        <div className="text-muted tabular-nums">เลขทะเบียน: {p.reg}</div>
                        <div className="flex items-center gap-3 pt-1">
                          <StatusLabel text={lic[0]} tone={lic[2]} />
                          <span className="text-muted tabular-nums">
                            หมดอายุ {p.license.expiry}
                          </span>
                        </div>
                      </div>
                    )
                  }
                  className="h-9 rounded-lg border border-fda-primary bg-white px-3 text-xs font-semibold text-fda-primary hover:bg-fda-soft whitespace-nowrap"
                >
                  ใบอนุญาต
                </button>
                <button
                  type="button"
                  disabled={!can(p, 'edit')}
                  onClick={() => {
                    onLog('เปิดลิงก์คำขอแก้ไข', p.id);
                    onShowModal(
                      'ยื่นคำขอแก้ไขทะเบียน',
                      <p className="text-sm text-ink">
                        ส่งต่อ e-Submission พร้อมรหัส <b className="font-mono">{p.id}</b> (จำลอง)
                      </p>
                    );
                  }}
                  className="h-9 rounded-lg border border-fda-primary bg-white px-3 text-xs font-semibold text-fda-primary hover:bg-fda-soft disabled:opacity-40 whitespace-nowrap"
                >
                  ยื่นแก้ไขทะเบียน
                </button>
              </div>,
            ];
          })}
        />
      </div>
    </div>
  );
}
