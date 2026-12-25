import qrcode from 'qrcode-generator';
import { AppSettings, DocAttachment, FilterState, Product } from '../types';

export function formatThaiDateTime(iso: string, locale: 'th' | 'en' = 'th'): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleString(locale === 'th' ? 'th-TH' : 'en-GB', {
    dateStyle: 'medium',
    timeStyle: 'short',
  });
}

export function getBaseUrl(settings: AppSettings): string {
  if (settings.base) return settings.base.replace(/\/$/, '') + '/';
  if (typeof window !== 'undefined' && window.location.protocol.startsWith('http')) {
    return window.location.href.split('#')[0];
  }
  return 'https://label.example.invalid/';
}

export function getQrUrl(product: Product, settings: AppSettings): string {
  return `${getBaseUrl(settings)}#/p/${product.id}`;
}

export function escapeXml(v: string): string {
  return String(v ?? '').replace(/[&<>"']/g, (c) => {
    switch (c) {
      case '&':
        return '&amp;';
      case '<':
        return '&lt;';
      case '>':
        return '&gt;';
      case '"':
        return '&quot;';
      case "'":
        return '&#39;';
      default:
        return c;
    }
  });
}

export function buildQrSvg(product: Product, settings: AppSettings): string {
  const qr = qrcode(0, 'M');
  qr.addData(getQrUrl(product, settings));
  qr.make();
  const n = qr.getModuleCount();
  const u = 8;
  const m = 4 * u;
  const s = n * u + m * 2;
  const W = s + 44;
  let d = '';
  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) {
      if (qr.isDark(r, c)) {
        d += `M${m + c * u} ${m + r * u}h${u}v${u}h-${u}z`;
      }
    }
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${s}" width="${W * 2}" height="${s * 2}"><rect width="${W}" height="${s}" fill="#fff"/><path d="${d}" fill="#000"/><text transform="translate(${s + 20} ${s / 2}) rotate(-90)" text-anchor="middle" font-family="monospace" font-size="20" fill="#000">${escapeXml(product.id)}</text></svg>`;
}

export function triggerDownload(filename: string, blob: Blob): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function downloadQr(
  product: Product,
  settings: AppSettings,
  fmt: 'svg' | 'png' | 'jpg'
): void {
  const svg = buildQrSvg(product, settings);
  if (fmt === 'svg') {
    triggerDownload(`${product.id}.svg`, new Blob([svg], { type: 'image/svg+xml' }));
    return;
  }
  const img = new Image();
  img.onload = () => {
    const canvas = document.createElement('canvas');
    canvas.width = img.width * 2;
    canvas.height = img.height * 2;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    canvas.toBlob(
      (blob) => {
        if (blob) triggerDownload(`${product.id}.${fmt}`, blob);
      },
      fmt === 'png' ? 'image/png' : 'image/jpeg',
      0.95
    );
  };
  img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

export function exportCsv(filename: string, rows: Array<Array<string | number | undefined>>): void {
  const escapeCell = (v: string | number | undefined) => {
    let s = String(v ?? '');
    if (/^[=+\-@\t\r]/.test(s)) s = "'" + s;
    return `"${s.replace(/"/g, '""')}"`;
  };
  const body = '\ufeff' + rows.map((r) => r.map(escapeCell).join(',')).join('\r\n');
  triggerDownload(filename, new Blob([body], { type: 'text/csv;charset=utf-8' }));
}

export function resolveDocUrl(doc: DocAttachment): { url: string; revoke: boolean } {
  if (doc.url) return { url: doc.url, revoke: false };
  if (doc.data) {
    const bin = atob(doc.data);
    const bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0));
    return {
      url: URL.createObjectURL(new Blob([bytes], { type: 'application/pdf' })),
      revoke: true,
    };
  }
  return { url: '/assets/leaflet-th.pdf', revoke: false };
}

export function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('อ่านไฟล์ไม่สำเร็จ'));
    reader.readAsDataURL(file);
  });
}

export function matchFilter(
  product: Product,
  filter: FilterState,
  status: string,
  at?: string
): boolean {
  const q = filter.q.trim().toLowerCase();
  if (
    q &&
    !(
      product.id +
      ' ' +
      product.reg +
      ' ' +
      (product.label.name?.th || '') +
      ' ' +
      (product.label.name?.en || '')
    )
      .toLowerCase()
      .includes(q)
  ) {
    return false;
  }
  if (filter.type && product.type !== filter.type) return false;
  if (filter.st && status !== filter.st) return false;
  if (at) {
    const day = new Date(at).toLocaleDateString('sv');
    if (filter.from && day < filter.from) return false;
    if (filter.to && day > filter.to) return false;
  }
  return true;
}

export function countBy<T>(items: T[], getKey: (item: T) => string): Array<[string, number]> {
  const map = new Map<string, number>();
  for (const item of items) {
    const k = getKey(item);
    map.set(k, (map.get(k) || 0) + 1);
  }
  return Array.from(map.entries());
}
