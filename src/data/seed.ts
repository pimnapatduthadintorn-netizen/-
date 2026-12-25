import {
  AppState,
  FieldMode,
  LicenseStatus,
  Product,
  ProductType,
  PubStatus,
  RequestStatus,
  RoleKey,
  ScanRecord,
  SessionUser,
} from '../types';

export const STORAGE_KEY = 'dl-proto-v1';

export const TYPES: Record<ProductType, string> = {
  med: 'เครื่องมือแพทย์',
  drug: 'ยา',
  narc: 'วัตถุเสพติด',
  food: 'อาหาร',
  cos: 'เครื่องสำอาง',
  haz: 'วัตถุอันตราย',
  herb: 'ผลิตภัณฑ์สมุนไพร',
};

export const TYPES_EN: Record<ProductType, string> = {
  med: 'Medical device',
  drug: 'Drug',
  narc: 'Controlled substance',
  food: 'Food',
  cos: 'Cosmetic',
  haz: 'Hazardous substance',
  herb: 'Herbal product',
};

export const PUB: Record<PubStatus, [string, 'neutral' | 'warn' | 'ok' | 'bad']> = {
  draft: ['ยังไม่เผยแพร่', 'neutral'],
  pending: ['รอผลการพิจารณา', 'warn'],
  published: ['เผยแพร่แล้ว', 'ok'],
  suspended: ['ระงับเผยแพร่', 'bad'],
};

export const LIC: Record<LicenseStatus, [string, string, 'ok' | 'bad']> = {
  active: ['อนุญาต', 'Approved', 'ok'],
  suspended: ['พักใช้', 'Suspended', 'bad'],
  expired: ['หมดอายุ', 'Expired', 'bad'],
  revoked: ['เพิกถอน', 'Revoked', 'bad'],
};

export const RQ: Record<RequestStatus, [string, 'warn' | 'ok' | 'bad']> = {
  pending: ['รอพิจารณา', 'warn'],
  approved: ['อนุมัติ', 'ok'],
  returned: ['ส่งกลับแก้ไข', 'warn'],
  rejected: ['ไม่อนุมัติ', 'bad'],
};

export const MODE: Record<FieldMode, string> = {
  locked: 'จากทะเบียน (แก้ผ่าน e-Submission)',
  review: 'ต้องให้เจ้าหน้าที่พิจารณา',
  instant: 'ปรับปรุงได้ทันที',
};

export const MODE_SHORT: Record<FieldMode, string> = {
  locked: 'จากทะเบียน',
  review: 'ต้องพิจารณา',
  instant: 'แก้ได้ทันที',
};

export const ROLE_LABELS: Record<RoleKey, string> = {
  op: 'ผู้ประกอบการ',
  of: 'เจ้าหน้าที่',
  ad: 'ผู้ดูแลระบบ',
};

export const USERS: Record<RoleKey, SessionUser[]> = {
  op: [
    { id: 'op1', name: 'บจก. ตัวอย่างเฮลท์ (เจ้าของใบอนุญาต)' },
    { id: 'ag1', name: 'คุณตัวแทน ทดสอบ (ผู้รับมอบอำนาจ)' },
  ],
  of: [{ id: 'of1', name: 'เจ้าหน้าที่พิจารณา (สมมติ)' }],
  ad: [{ id: 'ad1', name: 'ผู้ดูแลระบบ (สมมติ)' }],
};

export interface TorItem {
  code: string;
  summary: string;
  status: string;
  tone: 'ok' | 'warn' | 'bad';
  route: string;
}

export const TOR_ITEMS: TorItem[] = [
  { code: '4.7.1(1-3)', summary: 'ดึงข้อมูลทะเบียน / ตรวจสิทธิ์ / แสดงเฉพาะของตน', status: 'จำลอง', tone: 'warn', route: 'op/products' },
  { code: '4.7.1(4)', summary: 'มอบอำนาจและขอบเขตสิทธิ์', status: 'ทำงานได้', tone: 'ok', route: 'op/delegate' },
  { code: '4.7.1(5-8)', summary: 'สร้าง QR, เลขกำกับข้างภาพ, SVG/PNG/JPG', status: 'ทำงานได้ (รหัสสมมติ)', tone: 'ok', route: 'op/qr' },
  { code: '4.7.1(9)', summary: 'สถิติสแกน GPS / เวลา', status: 'จำลอง', tone: 'warn', route: 'op/stats' },
  { code: '4.7.1(10-11)', summary: 'ลิงก์คำขอใหม่/แก้ไข และใบอนุญาต', status: 'จำลอง', tone: 'warn', route: 'op/products' },
  { code: '4.7.2(1-4)', summary: 'คิวคำขอ เอกสาร บันทึกผล Checklist ตามประเภท', status: 'ทำงานได้', tone: 'ok', route: 'of/queue' },
  { code: '4.7.2(5-7)', summary: 'ลิงก์จากระบบอนุมัติ ส่งข้อมูลอ้างอิง สถานะ', status: 'จำลอง', tone: 'warn', route: 'of/approval' },
  { code: '4.7.2(8-11)', summary: 'รายงาน ตัวกรอง ส่งออก CSV', status: 'ทำงานได้', tone: 'ok', route: 'of/report' },
  { code: '4.7.3(1-3,5-7)', summary: 'สแกน QR, Responsive, TH/EN, เปิด PDF', status: 'ทำงานได้ (กล้องขึ้นกับเบราว์เซอร์)', tone: 'ok', route: 'home' },
  { code: '4.7.3(4)', summary: 'สถานะอนุญาตแบบเรียลไทม์', status: 'จำลอง', tone: 'warn', route: 'of/approval' },
  { code: '4.7.3(8)', summary: 'รองรับการสแกนพร้อมกันจำนวนมาก', status: 'ยังไม่มี: ต้องออกแบบ cache/CDN และ load test', tone: 'bad', route: 'tor' },
  { code: '4.7.4', summary: 'Admin: ผู้ใช้ สิทธิ์ ประเภท หมวด เผยแพร่ ประวัติ ตั้งค่า', status: 'ทำงานได้', tone: 'ok', route: 'ad/users' },
  { code: '4.6.2, 4.6.8', summary: '.NET + IIS, MS SQL Server, GDCC', status: 'ยังไม่มี: เป็นงานระบบจริง', tone: 'bad', route: 'tor' },
  { code: '4.6.5', summary: 'Log และส่งออก', status: 'จำลอง (ฝั่งเบราว์เซอร์)', tone: 'warn', route: 'ad/log' },
  { code: '4.6.10', summary: 'Digital ID / ThaID / SKYNET, idle logout', status: 'Login จำลอง, idle logout ทำงานได้', tone: 'warn', route: 'op/products' },
  { code: '4.6.4, 4.6.6, 4.6.11-14', summary: 'HTTPS, PDPA, API, Git, VA/Pentest', status: 'ยังไม่มี (มีเพียง consent ตำแหน่ง)', tone: 'bad', route: 'tor' },
];

export const nowIso = () => new Date().toISOString();
export const todayStr = () => new Date().toLocaleDateString('sv');

export function createSeedState(): AppState {
  const fields: AppState['fields'] = [
    { k: 'name', th: 'ชื่อผลิตภัณฑ์', en: 'Product name', mode: 'locked' },
    { k: 'ingredient', th: 'ส่วนประกอบสำคัญ', en: 'Active ingredients', mode: 'locked' },
    { k: 'indication', th: 'ข้อบ่งใช้ / สรรพคุณ', en: 'Indications', mode: 'review' },
    { k: 'usage', th: 'วิธีใช้', en: 'Directions', mode: 'review' },
    { k: 'warning', th: 'คำเตือน', en: 'Warnings', mode: 'review' },
    { k: 'storage', th: 'การเก็บรักษา', en: 'Storage', mode: 'instant' },
    { k: 'contact', th: 'ติดต่อผู้รับอนุญาต', en: 'Contact', mode: 'instant' },
  ];

  const mk = (
    i: number,
    type: ProductType,
    th: string,
    en: string,
    lic: LicenseStatus,
    pub: PubStatus,
    owner = 'op1'
  ): Product => ({
    id: `DEMO${type.toUpperCase()}${String(100000 + i * 7919)}`,
    reg: `ตย. ${i}-1-${1000 + i * 37}/69`,
    type,
    owner,
    license: { status: lic, expiry: lic === 'expired' ? '2026-06-30' : '2029-12-31' },
    pub,
    qr: pub !== 'draft',
    image: '',
    docs: [
      { name: 'เอกสารกำกับ (TH).pdf', lang: 'th', url: '/assets/leaflet-th.pdf' },
      { name: 'Leaflet (EN).pdf', lang: 'en', url: '/assets/leaflet-en.pdf' },
    ],
    ver: pub === 'draft' ? 0 : 1,
    history: [],
    label: {
      name: { th, en },
      ingredient: { th: 'สารสมมติ A 500 มก.', en: 'Sample substance A 500 mg' },
      indication: { th: 'ข้อความสรรพคุณตัวอย่าง', en: 'Sample indication text' },
      usage: { th: 'ใช้ตามคำแนะนำบนฉลาก', en: 'Use as directed on the label' },
      warning: {
        th: 'หากมีอาการผิดปกติให้หยุดใช้และปรึกษาผู้เชี่ยวชาญ',
        en: 'Stop use and seek advice if adverse effects occur',
      },
      storage: { th: 'เก็บที่อุณหภูมิไม่เกิน 30 °C', en: 'Store below 30 °C' },
      contact: { th: '02-000-0000', en: '+66 2 000 0000' },
    },
  });

  const products: Product[] = [
    mk(1, 'drug', 'ยาเม็ดตัวอย่าง 500', 'Sample Tablet 500', 'active', 'published'),
    mk(2, 'food', 'ผลิตภัณฑ์เสริมอาหารตัวอย่าง', 'Sample Food Supplement', 'active', 'published'),
    mk(3, 'cos', 'ครีมกันแดดตัวอย่าง', 'Sample Sunscreen', 'active', 'draft'),
    mk(4, 'med', 'เครื่องวัดความดันตัวอย่าง', 'Sample BP Monitor', 'active', 'pending'),
    mk(5, 'herb', 'ยาแคปซูลสมุนไพรตัวอย่าง', 'Sample Herbal Capsule', 'suspended', 'suspended'),
    mk(6, 'haz', 'สเปรย์กำจัดแมลงตัวอย่าง', 'Sample Insect Spray', 'expired', 'published'),
    mk(7, 'narc', 'วัตถุเสพติดตัวอย่าง', 'Sample Controlled Item', 'active', 'draft', 'other'),
    mk(8, 'food', 'เครื่องดื่มตัวอย่างของรายอื่น', 'Other Company Drink', 'active', 'published', 'other'),
  ];

  const scans: ScanRecord[] = [];
  const prov: Array<[string, number, number]> = [
    ['กรุงเทพฯ', 13.75, 100.5],
    ['เชียงใหม่', 18.79, 98.98],
    ['ขอนแก่น', 16.43, 102.83],
    ['สงขลา', 7.2, 100.59],
  ];
  for (let i = 0; i < 90; i++) {
    const p = products[[0, 0, 0, 1, 1, 5, 4][i % 7]];
    const v = prov[[0, 0, 1, 0, 2, 3][i % 6]];
    scans.push({
      pid: p.id,
      at: new Date(Date.now() - (i % 30) * 864e5 - (i * 36e5) / 3).toISOString(),
      province: v[0],
      lat: v[1],
      lng: v[2],
    });
  }

  const checklists = Object.fromEntries(
    (Object.keys(TYPES) as ProductType[]).map((t) => [
      t,
      [
        'ข้อมูลตรงกับทะเบียนที่ได้รับอนุญาต',
        'ข้อความไม่โฆษณาเกินจริง',
        'ภาษาไทยและอังกฤษสอดคล้องกัน',
        ...(t === 'drug' || t === 'narc' ? ['คำเตือนและข้อห้ามใช้ครบถ้วน'] : []),
        ...(t === 'med' ? ['คู่มือการใช้งานครบถ้วน'] : []),
      ],
    ])
  ) as Record<ProductType, string[]>;

  const types = Object.fromEntries(
    (Object.keys(TYPES) as ProductType[]).map((t) => [t, true])
  ) as Record<ProductType, boolean>;

  return {
    fields,
    products,
    scans,
    requests: [
      {
        id: 'RQ-0001',
        pid: products[3].id,
        by: 'op1',
        at: nowIso(),
        status: 'pending',
        note: '',
        changes: {
          usage: {
            th: 'วัดขณะนั่งพัก 5 นาที',
            en: 'Measure after resting for 5 minutes',
          },
        },
        files: [],
      },
    ],
    delegations: [
      {
        id: 1,
        agent: 'ag1',
        pids: [products[0].id, products[2].id],
        scope: ['view', 'edit', 'qr'],
        until: '2027-12-31',
        active: true,
      },
      {
        id: 2,
        agent: 'ag1',
        pids: [products[1].id],
        scope: ['view'],
        until: '2026-06-30',
        active: true,
      },
    ],
    users: [
      { id: 'op1', name: USERS.op[0].name, role: 'ผู้ประกอบการ', active: true },
      { id: 'ag1', name: USERS.op[1].name, role: 'ผู้รับมอบอำนาจ', active: true },
      { id: 'of1', name: USERS.of[0].name, role: 'เจ้าหน้าที่', active: true },
      { id: 'ad1', name: USERS.ad[0].name, role: 'ผู้ดูแลระบบ', active: true },
    ],
    menus: {
      'op.products': 'รายการผลิตภัณฑ์',
      'op.qr': 'คิวอาร์โค้ด',
      'op.requests': 'คำขอของฉัน',
      'op.delegate': 'มอบอำนาจ',
      'op.stats': 'สถิติการสแกน',
      'of.queue': 'คำขอพิจารณา',
      'of.products': 'ผลิตภัณฑ์/สถานะ',
      'of.approval': 'ระบบอนุมัติ (จำลอง)',
      'of.report': 'รายงาน',
      'ad.users': 'ผู้ใช้และสิทธิ์',
      'ad.master': 'ข้อมูลหลัก',
      'ad.publish': 'การเผยแพร่',
      'ad.requests': 'คำขอรอพิจารณา',
      'ad.log': 'ประวัติการดำเนินการ',
      'ad.settings': 'ตั้งค่า',
    },
    perms: {},
    checklists,
    types,
    audit: [{ at: nowIso(), user: 'system', action: 'เริ่มข้อมูลสาธิต', detail: '' }],
    settings: { idle: 15, base: '' },
  };
}

export function loadState(): AppState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return createSeedState();
    const parsed = JSON.parse(raw) as AppState;
    const validArrays = (
      ['products', 'requests', 'scans', 'users', 'fields', 'delegations', 'audit'] as const
    ).every((k) => Array.isArray(parsed[k]));
    if (!validArrays || !parsed.settings || !parsed.menus || !parsed.checklists || !parsed.types) {
      return createSeedState();
    }
    // Migrate legacy embedded base64 docs to lightweight public asset URLs when matching default names
    parsed.products = parsed.products.map((p) => ({
      ...p,
      docs: p.docs.map((d) => {
        if (!d.url && d.data && d.name === 'เอกสารกำกับ (TH).pdf') {
          return { name: d.name, lang: d.lang, url: '/assets/leaflet-th.pdf' };
        }
        if (!d.url && d.data && d.name === 'Leaflet (EN).pdf') {
          return { name: d.name, lang: d.lang, url: '/assets/leaflet-en.pdf' };
        }
        return d;
      }),
    }));
    return parsed;
  } catch {
    return createSeedState();
  }
}
