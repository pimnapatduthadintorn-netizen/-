export type ProductType = 'med' | 'drug' | 'narc' | 'food' | 'cos' | 'haz' | 'herb';
export type PubStatus = 'draft' | 'pending' | 'published' | 'suspended';
export type LicenseStatus = 'active' | 'suspended' | 'expired' | 'revoked';
export type RequestStatus = 'pending' | 'approved' | 'returned' | 'rejected';
export type FieldMode = 'locked' | 'review' | 'instant';
export type RoleKey = 'op' | 'of' | 'ad';
export type Lang = 'th' | 'en';
export type DelegationScope = 'view' | 'edit' | 'qr';

export interface LocalizedText {
  th: string;
  en: string;
}

export interface LabelField {
  k: string;
  th: string;
  en: string;
  mode: FieldMode;
}

export interface DocAttachment {
  type?: 'pdf';
  name: string;
  lang: Lang;
  /** Static public path (e.g. /assets/leaflet-th.pdf) */
  url?: string;
  /** Base64 PDF payload (for user-uploaded documents) */
  data?: string;
}

export interface ImgAttachment {
  type: 'img';
  data: string;
}

export type RequestAttachment = (DocAttachment & { type: 'pdf' }) | ImgAttachment;

export interface ProductHistoryEntry {
  ver: number;
  at: string;
}

export interface Product {
  id: string;
  reg: string;
  type: ProductType;
  owner: string;
  license: {
    status: LicenseStatus;
    expiry: string;
  };
  pub: PubStatus;
  qr: boolean;
  image: string;
  docs: DocAttachment[];
  ver: number;
  history: ProductHistoryEntry[];
  label: Record<string, LocalizedText>;
}

export interface ScanRecord {
  pid: string;
  at: string;
  province: string;
  lat?: number;
  lng?: number;
}

export interface LabelRequest {
  id: string;
  pid: string;
  by: string;
  at: string;
  status: RequestStatus;
  note: string;
  changes: Record<string, LocalizedText>;
  before?: Record<string, LocalizedText>;
  files: RequestAttachment[];
}

export interface Delegation {
  id: number;
  agent: string;
  pids: string[];
  scope: DelegationScope[];
  until: string;
  active: boolean;
}

export interface UserAccount {
  id: string;
  name: string;
  role: string;
  active: boolean;
}

export interface AuditEntry {
  at: string;
  user: string;
  action: string;
  detail: string;
}

export interface AppSettings {
  idle: number;
  base: string;
}

export interface AppState {
  fields: LabelField[];
  products: Product[];
  scans: ScanRecord[];
  requests: LabelRequest[];
  delegations: Delegation[];
  users: UserAccount[];
  menus: Record<string, string>;
  perms: Record<string, string[]>;
  checklists: Record<ProductType, string[]>;
  types: Record<ProductType, boolean>;
  audit: AuditEntry[];
  settings: AppSettings;
}

export interface SessionUser {
  id: string;
  name: string;
}

export interface SessionState {
  role?: RoleKey;
  user?: SessionUser;
}

export interface FilterState {
  q: string;
  type: string;
  st: string;
  from: string;
  to: string;
}
