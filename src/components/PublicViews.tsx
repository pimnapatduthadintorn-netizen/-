import React, { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  Camera,
  CheckCircle2,
  FileText,
  Languages,
  MapPin,
  Search,
  Type,
  Upload,
} from 'lucide-react';
import { AppState, DocAttachment, Lang, Product } from '../types';
import { LIC, TYPES, TYPES_EN } from '../data/seed';
import { StatusLabel } from './UiPrimitives';

interface BarcodeDetectorLike {
  detect(source: ImageBitmapSource): Promise<Array<{ rawValue: string }>>;
}

declare global {
  interface Window {
    BarcodeDetector?: new (opts: { formats: string[] }) => BarcodeDetectorLike;
  }
}

function ProductCard({ product, onOpen }: { product: Product; onOpen: (id: string) => void }) {
  const lic = LIC[product.license.status];
  return (
    <a
      href={`#/p/${product.id}`}
      onClick={(e) => {
        e.preventDefault();
        onOpen(product.id);
      }}
      className="group block rounded-xl bg-white border border-line p-5 hover:border-fda-primary transition-colors"
    >
      <div className="text-[12px] text-muted">
        {TYPES[product.type]}
      </div>
      <h3 className="mt-1.5 text-[16px] font-semibold text-ink group-hover:text-fda-primary transition-colors">
        {product.label.name?.th}
      </h3>
      <div className="mt-1 text-[13px] text-muted tabular-nums">
        {product.reg}
      </div>
      <div className="mt-3 pt-3 border-t border-line/70 flex items-center justify-between gap-2">
        <StatusLabel text={lic[0]} tone={lic[2]} />
        <span className="text-[12px] font-mono text-muted truncate">{product.id}</span>
      </div>
    </a>
  );
}

export function HomeView({
  state,
  onNavigate,
  onToast,
}: {
  state: AppState;
  onNavigate: (hash: string) => void;
  onToast: (msg: string) => void;
}) {
  const [query, setQuery] = useState('');
  const [searchResults, setSearchResults] = useState<Product[] | null>(null);
  const [camActive, setCamActive] = useState(false);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const timerRef = useRef<number | null>(null);

  const publishedProducts = state.products.filter((p) => p.ver > 0);

  const stopCamera = () => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setCamActive(false);
  };

  useEffect(() => {
    return () => stopCamera();
  }, []);

  const openCode = (raw: string) => {
    const v = String(raw).trim();
    if (!v) return;
    if (v.includes('#/p/')) {
      const id = v.split('#/p/')[1].split(/[?#]/)[0];
      onNavigate(`/p/${encodeURIComponent(id)}`);
      return;
    }
    const found = state.products.find(
      (p) => p.id === v.toUpperCase() || p.reg === v
    );
    onNavigate(`/p/${encodeURIComponent(found ? found.id : v)}`);
  };

  const handleFind = (e?: React.FormEvent) => {
    e?.preventDefault();
    const v = query.trim();
    if (!v) {
      onToast('พิมพ์ชื่อ รหัส หรือเลขทะเบียน');
      return;
    }
    if (
      v.includes('#/p/') ||
      state.products.some((p) => p.id === v.toUpperCase() || p.reg === v)
    ) {
      openCode(v);
      return;
    }
    const q = v.toLowerCase();
    const hits = state.products.filter(
      (p) =>
        p.ver > 0 &&
        `${p.id} ${p.reg} ${p.label.name?.th || ''} ${p.label.name?.en || ''}`
          .toLowerCase()
          .includes(q)
    );
    setSearchResults(hits);
  };

  const handleCamera = async () => {
    if (camActive) {
      stopCamera();
      return;
    }
    if (!window.BarcodeDetector) {
      onToast('เบราว์เซอร์นี้ไม่รองรับ ให้ใช้กล้องมือถือสแกน หรือกรอกรหัส');
      return;
    }
    try {
      stopCamera();
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment' },
      });
      streamRef.current = stream;
      setCamActive(true);
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }
      const detector = new window.BarcodeDetector({ formats: ['qr_code'] });
      const loop = async () => {
        if (!streamRef.current || !videoRef.current) return;
        try {
          const codes = await detector.detect(videoRef.current);
          if (codes.length) {
            stopCamera();
            openCode(codes[0].rawValue);
            return;
          }
        } catch {
          // ignore frame detection error
        }
        timerRef.current = window.setTimeout(loop, 300);
      };
      loop();
    } catch {
      stopCamera();
      onToast('เปิดกล้องไม่ได้');
    }
  };

  const handleQrFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!window.BarcodeDetector) {
      onToast('เบราว์เซอร์นี้อ่านรูป QR ไม่ได้');
      return;
    }
    try {
      const bitmap = await createImageBitmap(file);
      const detector = new window.BarcodeDetector({ formats: ['qr_code'] });
      const codes = await detector.detect(bitmap);
      if (codes.length) openCode(codes[0].rawValue);
      else onToast('ไม่พบ QR ในรูป');
    } catch {
      onToast('อ่านรูปไม่ได้');
    }
  };

  return (
    <div className="space-y-8">
      <section className="rounded-2xl bg-gradient-to-b from-fda-primary to-fda-dark px-6 py-10 sm:py-12 text-center text-white">
        <h1 className="text-[28px] sm:text-[34px] font-bold tracking-tight text-balance">
          ตรวจสอบฉลากดิจิทัล
        </h1>
        <p className="mt-2 text-[15px] text-white/85 max-w-xl mx-auto">
          ค้นหาด้วยชื่อผลิตภัณฑ์ รหัส หรือเลขทะเบียน หรือสแกน QR Code บนบรรจุภัณฑ์
        </p>
        <form
          onSubmit={handleFind}
          className="mt-6 flex flex-col sm:flex-row gap-2.5 max-w-2xl mx-auto"
        >
          <div className="relative flex-1 min-w-0">
            <Search
              className="w-4 h-4 text-muted absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              id="code"
              type="text"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                if (!e.target.value.trim()) setSearchResults(null);
              }}
              aria-label="ชื่อ รหัส หรือเลขทะเบียน"
              placeholder={`เช่น ยาเม็ด หรือ ${state.products[0]?.id || ''}`}
              className="w-full h-12 rounded-lg bg-white pl-10 pr-4 text-[15px] text-ink placeholder:text-muted/70 border-0 shadow-sm"
            />
          </div>
          <button
            type="submit"
            className="h-12 shrink-0 rounded-lg bg-white px-6 text-[15px] font-semibold text-fda-primary hover:bg-fda-soft transition-colors whitespace-nowrap"
          >
            ค้นหา
          </button>
        </form>
      </section>

      {searchResults !== null && (
        <section aria-live="polite" className="space-y-3">
          <div className="flex items-center justify-between gap-4">
            <h2 className="text-[18px] font-semibold text-ink">
              ผลการค้นหา ({searchResults.length})
            </h2>
            <button
              type="button"
              onClick={() => {
                setQuery('');
                setSearchResults(null);
              }}
              className="text-sm font-medium text-fda-primary hover:underline"
            >
              ล้างผลค้นหา
            </button>
          </div>
          {searchResults.length ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {searchResults.map((p) => (
                <ProductCard
                  key={p.id}
                  product={p}
                  onOpen={(id) => onNavigate(`/p/${id}`)}
                />
              ))}
            </div>
          ) : (
            <div className="rounded-xl bg-white border border-line p-6 text-sm text-muted">
              ไม่พบฉลากที่ค้นหา
            </div>
          )}
        </section>
      )}

      <section className="space-y-3">
        <div className="flex items-baseline justify-between gap-4">
          <h2 className="text-[18px] font-semibold text-ink">ฉลากผลิตภัณฑ์</h2>
          <span className="text-[13px] text-muted tabular-nums">
            เผยแพร่ {publishedProducts.length} รายการ
          </span>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {publishedProducts.map((p) => (
            <ProductCard
              key={p.id}
              product={p}
              onOpen={(id) => onNavigate(`/p/${id}`)}
            />
          ))}
        </div>
      </section>

      <section className="space-y-3">
        <h2 className="text-[18px] font-semibold text-ink">สแกน QR Code</h2>
        <div className="rounded-xl bg-white border border-line p-5">
          <p className="text-sm text-muted">
            ใช้กล้อง หรือเลือกรูปภาพ QR Code (รองรับในเบราว์เซอร์ที่มี BarcodeDetector เช่น Chrome บน Android)
          </p>
          <div className="mt-4 flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={handleCamera}
              className="inline-flex h-11 items-center gap-2 rounded-lg bg-fda-primary px-5 text-sm font-semibold text-white hover:bg-fda-dark transition-colors whitespace-nowrap"
            >
              <Camera className="w-4 h-4" />
              {camActive ? 'ปิดกล้อง' : 'เปิดกล้อง'}
            </button>
            <label className="inline-flex h-11 cursor-pointer items-center gap-2 rounded-lg border border-fda-primary bg-white px-5 text-sm font-semibold text-fda-primary hover:bg-fda-soft transition-colors whitespace-nowrap">
              <Upload className="w-4 h-4" />
              เลือกรูป QR
              <input
                type="file"
                accept="image/*"
                onChange={handleQrFile}
                className="sr-only"
              />
            </label>
          </div>
          <video
            ref={videoRef}
            playsInline
            muted
            className={`mt-4 w-full max-w-lg rounded-lg border border-line bg-slate-900 ${
              camActive ? 'block' : 'hidden'
            }`}
          />
        </div>
      </section>
    </div>
  );
}

export function LabelView({
  productId,
  state,
  lang,
  bigText,
  onToggleLang,
  onToggleBig,
  onOpenPdf,
  onGpsConsent,
  onReportSideEffect,
  onBack,
}: {
  productId: string;
  state: AppState;
  lang: Lang;
  bigText: boolean;
  onToggleLang: () => void;
  onToggleBig: () => void;
  onOpenPdf: (doc: DocAttachment) => void;
  onGpsConsent: (productId: string) => void;
  onReportSideEffect: (productId: string) => void;
  onBack: () => void;
}) {
  const product = state.products.find((p) => p.id === productId);
  const t = lang === 'th';

  const toolbar = (
    <div className="flex flex-wrap items-center justify-between gap-2 mb-4 no-print">
      <button
        type="button"
        onClick={onBack}
        className="text-sm font-medium text-fda-primary hover:underline"
      >
        ← {t ? 'กลับหน้าค้นหา' : 'Back to search'}
      </button>
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={onToggleLang}
          className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-fda-primary bg-white px-3.5 text-sm font-semibold text-fda-primary hover:bg-fda-soft transition-colors whitespace-nowrap"
        >
          <Languages className="w-4 h-4" />
          {t ? 'English' : 'ภาษาไทย'}
        </button>
        <button
          type="button"
          onClick={onToggleBig}
          className={`inline-flex h-10 items-center gap-1.5 rounded-lg border px-3.5 text-sm font-semibold transition-colors whitespace-nowrap ${
            bigText
              ? 'border-fda-primary bg-fda-primary text-white'
              : 'border-fda-primary bg-white text-fda-primary hover:bg-fda-soft'
          }`}
        >
          <Type className="w-4 h-4" />
          {t ? 'ขยายตัวอักษร' : 'Larger text'}
        </button>
      </div>
    </div>
  );

  if (!product || !product.ver) {
    return (
      <div className="max-w-xl mx-auto">
        {toolbar}
        <div className="rounded-xl bg-warn-bg text-warn px-5 py-4 font-semibold">
          {t ? 'ไม่พบฉลากดิจิทัลที่เผยแพร่' : 'No published digital label found'}
        </div>
      </div>
    );
  }

  if (product.pub === 'suspended') {
    const lic = LIC[product.license.status];
    return (
      <div className="max-w-xl mx-auto">
        {toolbar}
        <div className="rounded-xl bg-bad-bg text-bad px-5 py-4 space-y-1">
          <div className="font-bold flex items-center gap-2">
            <AlertTriangle className="w-5 h-5 shrink-0" />
            {t ? 'ระงับการเผยแพร่ฉลากนี้' : 'This label has been withdrawn'}
          </div>
          <div className="text-sm">
            {product.label.name?.[lang]} · {t ? 'สถานะใบอนุญาต' : 'License'}: {lic[t ? 0 : 1]}
          </div>
        </div>
      </div>
    );
  }

  const lic = LIC[product.license.status];
  const docs = product.docs.filter((d) => d.lang === lang);

  return (
    <div className={`max-w-xl mx-auto space-y-4 ${bigText ? 'text-[19px] leading-relaxed' : ''}`}>
      {toolbar}

      <div
        className={`rounded-xl px-5 py-4 ${
          lic[2] === 'ok' ? 'bg-ok-bg text-ok' : 'bg-bad-bg text-bad'
        }`}
      >
        <div className="font-bold flex items-center gap-2">
          {lic[2] === 'ok' ? (
            <CheckCircle2 className="w-5 h-5 shrink-0" />
          ) : (
            <AlertTriangle className="w-5 h-5 shrink-0" />
          )}
          <span>
            {t ? 'สถานะการอนุญาต' : 'License status'}: {lic[t ? 0 : 1]}
          </span>
        </div>
        <div className="mt-1 text-[13px] opacity-85 tabular-nums">
          {t ? 'ข้อมูล ณ' : 'As of'} {new Date().toLocaleString(t ? 'th-TH' : 'en-GB')} (
          {t ? 'จำลอง' : 'simulated'})
        </div>
      </div>

      <div className="rounded-xl bg-white border border-line p-5 space-y-2">
        {product.image && (
          <img
            src={product.image}
            alt={product.label.name?.[lang] || ''}
            className="mb-3 max-h-56 w-auto rounded-lg object-contain border border-line"
          />
        )}
        <div className="text-[13px] text-muted">
          {t ? TYPES[product.type] : TYPES_EN[product.type]} · {t ? 'เลขทะเบียน' : 'Reg. no.'}{' '}
          {product.reg}
        </div>
        <h1 className={`${bigText ? 'text-[28px]' : 'text-[24px]'} font-bold text-fda-primary`}>
          {product.label.name?.[lang]}
        </h1>
        <div className="text-[13px] text-muted font-mono tabular-nums">
          {product.id} · v{product.ver} · {t ? 'ใบอนุญาตหมดอายุ' : 'Expires'}{' '}
          {product.license.expiry}
        </div>
      </div>

      {state.fields
        .filter((f) => f.k !== 'name')
        .map((f) => (
          <div key={f.k} className="rounded-xl bg-white border border-line p-5">
            <h2 className="text-[15px] font-semibold text-fda-primary mb-1.5">{f[lang]}</h2>
            <p className="text-ink whitespace-pre-line">
              {product.label[f.k]?.[lang] || '-'}
            </p>
          </div>
        ))}

      <div className="rounded-xl bg-white border border-line p-5 space-y-3">
        <h2 className="text-[15px] font-semibold text-fda-primary">
          {t ? 'เอกสารกำกับผลิตภัณฑ์' : 'Documents'}
        </h2>
        {docs.length ? (
          <div className="flex flex-wrap gap-2">
            {docs.map((doc, idx) => (
              <button
                key={`${doc.name}-${idx}`}
                type="button"
                onClick={() => onOpenPdf(doc)}
                className="inline-flex h-10 items-center gap-2 rounded-lg border border-fda-primary bg-white px-4 text-sm font-semibold text-fda-primary hover:bg-fda-soft transition-colors"
              >
                <FileText className="w-4 h-4 shrink-0" />
                {doc.name}
              </button>
            ))}
          </div>
        ) : (
          <p className="text-sm text-muted">{t ? 'ไม่มีเอกสาร' : 'No documents'}</p>
        )}
      </div>

      <div className="rounded-xl bg-white border border-line p-5 space-y-3 no-print">
        <p className="text-sm text-muted">
          {t
            ? 'แบ่งปันตำแหน่งเพื่อสถิติการกำกับดูแล (ไม่บังคับ, ตาม PDPA) เก็บพิกัดแบบหยาบ'
            : 'Optionally share a coarse location for regulatory statistics (PDPA consent).'}
        </p>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => onGpsConsent(product.id)}
            className="inline-flex h-10 items-center gap-2 rounded-lg border border-fda-primary bg-white px-4 text-sm font-semibold text-fda-primary hover:bg-fda-soft transition-colors"
          >
            <MapPin className="w-4 h-4" />
            {t ? 'ยินยอมแบ่งปันตำแหน่ง' : 'I consent'}
          </button>
          <button
            type="button"
            onClick={() => onReportSideEffect(product.id)}
            className="inline-flex h-10 items-center gap-2 rounded-lg border border-bad bg-bad px-4 text-sm font-semibold text-white hover:brightness-110 transition-colors"
          >
            {t ? 'แจ้งอาการไม่พึงประสงค์' : 'Report a side effect'}
          </button>
        </div>
      </div>
    </div>
  );
}
