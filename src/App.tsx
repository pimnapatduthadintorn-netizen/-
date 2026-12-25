import React, { useCallback, useEffect, useRef, useState } from 'react';
import { LogOut } from 'lucide-react';
import {
  AppState,
  DelegationScope,
  DocAttachment,
  FilterState,
  Lang,
  Product,
  RoleKey,
  SessionState,
  SessionUser,
} from './types';
import {
  STORAGE_KEY,
  createSeedState,
  loadState,
  nowIso,
  todayStr,
} from './data/seed';
import { resolveDocUrl } from './utils/qr';
import { Modal, Toast } from './components/UiPrimitives';
import { HomeView, LabelView } from './components/PublicViews';
import { OperatorView } from './components/OperatorViews';
import { OfficerView } from './components/OfficerViews';
import { AdminView, LoginCard } from './components/AdminViews';

const EMPTY_FILTER: FilterState = { q: '', type: '', st: '', from: '', to: '' };

const NAV_ITEMS: Array<[string, string]> = [
  ['home', 'ประชาชน'],
  ['op', 'ผู้ประกอบการ'],
  ['of', 'เจ้าหน้าที่'],
  ['ad', 'Admin'],
];

function parseHash(): [string, string | undefined, string | undefined] {
  const clean = window.location.hash.replace(/^#\/?/, '');
  const parts = clean ? clean.split('/') : ['home'];
  return [
    parts[0] || 'home',
    parts[1] ? decodeURIComponent(parts[1]) : undefined,
    parts[2] ? decodeURIComponent(parts[2]) : undefined,
  ];
}

export default function App() {
  const [state, setState] = useState<AppState>(() => loadState());
  const [route, setRoute] = useState<[string, string | undefined, string | undefined]>(() =>
    parseHash()
  );
  const [session, setSession] = useState<SessionState>({});
  const [lang, setLang] = useState<Lang>('th');
  const [bigText, setBigText] = useState(false);
  const [filter, setFilter] = useState<FilterState>(EMPTY_FILTER);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [modalState, setModalState] = useState<{
    open: boolean;
    title: string;
    content: React.ReactNode;
    maxWidth?: string;
    onCloseExtra?: () => void;
  }>({ open: false, title: '', content: null });

  const [adrProductId, setAdrProductId] = useState<string | null>(null);
  const [adrText, setAdrText] = useState('');
  const [resetOpen, setResetOpen] = useState(false);

  const dirtyRef = useRef(false);
  const lastScanRef = useRef('');
  const toastTimerRef = useRef<number | null>(null);
  const idleTimerRef = useRef<number | null>(null);
  const mainRef = useRef<HTMLElement | null>(null);

  const [section, subRoute, arg] = route;
  const activeRole: RoleKey | null =
    section === 'op' || section === 'of' || section === 'ad' ? section : null;

  const showToast = useCallback((msg: string) => {
    setToastMsg(msg);
    if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToastMsg(null), 2800);
  }, []);

  const persistState = useCallback(
    (next: AppState) => {
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      } catch {
        showToast('พื้นที่เก็บเต็ม: ข้อมูลจะหายเมื่อปิดหน้า');
      }
    },
    [showToast]
  );

  const updateState = useCallback(
    (updater: (prev: AppState) => AppState) => {
      setState((prev) => {
        const next = updater(prev);
        persistState(next);
        return next;
      });
    },
    [persistState]
  );

  const logAction = useCallback(
    (action: string, detail = '') => {
      const actor = session.user ? session.user.name : 'ประชาชน';
      updateState((prev) => ({
        ...prev,
        audit: [{ at: nowIso(), user: actor, action, detail }, ...prev.audit],
      }));
    },
    [session.user, updateState]
  );

  const navigate = useCallback((path: string) => {
    const target = path.startsWith('#') ? path : `#${path.startsWith('/') ? '' : '/'}${path}`;
    if (window.location.hash === target) {
      setRoute(parseHash());
    } else {
      window.location.hash = target;
    }
  }, []);

  const closeModal = useCallback(() => {
    setModalState((prev) => {
      prev.onCloseExtra?.();
      return { open: false, title: '', content: null };
    });
  }, []);

  // Hash routing listener
  useEffect(() => {
    const onHash = () => {
      setRoute(parseHash());
      closeModal();
      window.scrollTo(0, 0);
    };
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, [closeModal]);

  // Cross-tab storage sync
  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key === STORAGE_KEY && e.newValue) {
        try {
          setState(JSON.parse(e.newValue) as AppState);
          if (dirtyRef.current) {
            showToast('ข้อมูลถูกแก้จากอีกแท็บ ข้อความที่ยังไม่บันทึกยังอยู่');
          }
        } catch {
          // ignore invalid JSON
        }
      }
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, [showToast]);

  // Warn before unload if form is dirty
  useEffect(() => {
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      if (dirtyRef.current) e.preventDefault();
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, []);

  // Update page title dynamically
  useEffect(() => {
    const matched = NAV_ITEMS.find(
      ([k]) => section === k || (k === 'home' && section === 'p')
    );
    document.title = `${matched ? matched[1] + ' · ' : ''}ระบบฉลากดิจิทัล (ต้นแบบ)`;
  }, [section]);

  // Record a scan once when visiting a published, non-suspended label
  useEffect(() => {
    if (section !== 'p' || !subRoute) {
      lastScanRef.current = '';
      return;
    }
    if (lastScanRef.current === subRoute) return;
    const product = state.products.find((p) => p.id === subRoute);
    if (!product || !product.ver || product.pub === 'suspended') return;
    lastScanRef.current = subRoute;
    updateState((prev) => ({
      ...prev,
      scans: [{ pid: subRoute, at: nowIso(), province: 'ไม่ระบุ' }, ...prev.scans],
    }));
  }, [section, subRoute, state.products, updateState]);

  // Idle auto-logout
  useEffect(() => {
    const resetTimer = () => {
      if (idleTimerRef.current !== null) window.clearTimeout(idleTimerRef.current);
      if (!session.user) return;
      idleTimerRef.current = window.setTimeout(() => {
        const actor = session.user?.name || 'system';
        updateState((prev) => ({
          ...prev,
          audit: [
            { at: nowIso(), user: actor, action: 'ออกจากระบบอัตโนมัติ (idle)', detail: '' },
            ...prev.audit,
          ],
        }));
        setSession({});
        closeModal();
        showToast('ออกจากระบบเนื่องจากไม่มีการใช้งาน');
      }, state.settings.idle * 60_000);
    };
    resetTimer();
    const events = ['click', 'keydown', 'pointermove', 'touchstart', 'scroll'] as const;
    events.forEach((ev) => window.addEventListener(ev, resetTimer, { passive: true }));
    return () => {
      if (idleTimerRef.current !== null) window.clearTimeout(idleTimerRef.current);
      events.forEach((ev) => window.removeEventListener(ev, resetTimer));
    };
  }, [session.user, state.settings.idle, updateState, closeModal, showToast]);

  const can = useCallback(
    (p: Product | undefined, act: DelegationScope) => {
      const uid = session.user?.id;
      if (!p || !uid) return false;
      if (p.owner === uid) return true;
      const today = todayStr();
      return state.delegations.some(
        (d) =>
          d.agent === uid &&
          d.active &&
          d.until >= today &&
          d.pids.includes(p.id) &&
          d.scope.includes(act)
      );
    },
    [session.user?.id, state.delegations]
  );

  const isMenuAllowed = useCallback(
    (menuKey: string) => {
      if (!session.role) return false;
      return !(state.perms[session.role] || []).includes(menuKey);
    },
    [session.role, state.perms]
  );

  const handleLogin = useCallback(
    (role: RoleKey, user: SessionUser) => {
      const userRecord = state.users.find((u) => u.id === user.id);
      if (userRecord && !userRecord.active) {
        showToast('บัญชีถูกปิดใช้งาน');
        return;
      }
      setSession({ role, user });
      setFilter(EMPTY_FILTER);
      updateState((prev) => ({
        ...prev,
        audit: [{ at: nowIso(), user: user.name, action: 'เข้าสู่ระบบ', detail: '' }, ...prev.audit],
      }));
    },
    [state.users, showToast, updateState]
  );

  const handleLogout = useCallback(() => {
    logAction('ออกจากระบบ');
    setSession({});
  }, [logAction]);

  const handleOpenPdf = useCallback((doc: DocAttachment) => {
    const resolved = resolveDocUrl(doc);
    setModalState({
      open: true,
      title: doc.name,
      maxWidth: 'max-w-3xl',
      onCloseExtra: () => {
        if (resolved.revoke) URL.revokeObjectURL(resolved.url);
      },
      content: (
        <div className="space-y-3">
          <iframe
            src={resolved.url}
            title={doc.name}
            className="w-full h-[460px] rounded-lg border border-line bg-canvas"
          />
          <div>
            <a
              href={resolved.url}
              download={doc.name}
              className="inline-flex h-10 items-center rounded-lg border border-fda-primary bg-white px-4 text-sm font-semibold text-fda-primary hover:bg-fda-soft transition-colors"
            >
              ดาวน์โหลด / เปิดภายนอก
            </a>
          </div>
        </div>
      ),
    });
  }, []);

  const handleGpsConsent = useCallback(
    (productId: string) => {
      if (!navigator.geolocation) {
        showToast('อุปกรณ์ไม่รองรับ');
        return;
      }
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          const lat = Number(pos.coords.latitude.toFixed(2));
          const lng = Number(pos.coords.longitude.toFixed(2));
          updateState((prev) => {
            const idx = prev.scans.findIndex((s) => s.pid === productId);
            if (idx === -1) return prev;
            const scans = [...prev.scans];
            scans[idx] = { ...scans[idx], lat, lng };
            return { ...prev, scans };
          });
          showToast('ขอบคุณ บันทึกพิกัดแบบหยาบแล้ว');
        },
        () => showToast('ไม่ได้รับตำแหน่ง')
      );
    },
    [showToast, updateState]
  );

  const handleShowModal = useCallback((title: string, content: React.ReactNode) => {
    setModalState({ open: true, title, content });
  }, []);

  const setDirty = useCallback((d: boolean) => {
    dirtyRef.current = d;
  }, []);

  const roleMenus = activeRole
    ? Object.keys(state.menus)
        .filter((m) => m.startsWith(`${activeRole}.`) && isMenuAllowed(m))
        .map((m) => m.split('.')[1])
    : [];

  const aliasSub =
    subRoute === 'edit'
      ? 'products'
      : subRoute === 'review'
      ? 'queue'
      : subRoute === 'view'
      ? 'requests'
      : subRoute;
  const activeTab = aliasSub || roleMenus[0] || '';

  return (
    <div className="min-h-screen flex flex-col bg-canvas text-ink">
      <a
        href="#main"
        onClick={(e) => {
          e.preventDefault();
          mainRef.current?.focus();
        }}
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded-lg focus:bg-white focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-fda-primary focus:shadow-lg"
      >
        ข้ามไปเนื้อหา
      </a>

      <div className="bg-warn-bg text-warn text-center text-[12px] py-1 px-3 font-medium no-print">
        PROTOTYPE · ข้อมูลสมมติทั้งหมด · ไม่ใช่ระบบของหน่วยงานรัฐ และไม่เชื่อมต่อระบบจริง
      </div>

      <header className="bg-fda-primary text-white no-print">
        <div className="max-w-[1160px] mx-auto px-5 py-2.5 flex items-center justify-between gap-4 flex-wrap">
          <a
            href="#/home"
            onClick={(e) => {
              e.preventDefault();
              navigate('/home');
            }}
            className="flex items-center shrink-0 min-w-0 max-w-full"
          >
            <img
              src="/assets/fda-logo.png"
              alt="สำนักงานคณะกรรมการอาหารและยา Food and Drug Administration"
              className="block h-11 sm:h-12 w-auto max-w-full object-contain"
            />
          </a>
          <div className="text-[16px] sm:text-[18px] font-bold tracking-tight whitespace-nowrap shrink-0">
            ระบบฉลากดิจิทัล
          </div>
        </div>
      </header>

      <div className="sticky top-0 z-30 bg-white border-b border-line shadow-sm no-print">
        <nav
          aria-label="เมนูหลัก"
          className="max-w-[1160px] mx-auto px-5 flex items-center gap-2 sm:gap-5 overflow-x-auto"
        >
          {NAV_ITEMS.map(([key, label]) => {
            const isActive = section === key || (key === 'home' && section === 'p');
            return (
              <a
                key={key}
                href={`#/${key}`}
                aria-current={isActive ? 'page' : undefined}
                onClick={(e) => {
                  e.preventDefault();
                  navigate(`/${key}`);
                }}
                className={`whitespace-nowrap shrink-0 py-3 px-2.5 text-[14px] sm:text-[15px] border-b-[3px] transition-colors ${
                  isActive
                    ? 'border-fda-primary text-fda-primary font-bold'
                    : 'border-transparent text-muted font-medium hover:text-fda-primary'
                }`}
              >
                {label}
              </a>
            );
          })}
        </nav>
      </div>

      <main
        id="main"
        ref={mainRef}
        tabIndex={-1}
        className="flex-1 w-full max-w-[1160px] mx-auto px-5 py-6 sm:py-8 focus:outline-none"
      >
        {activeRole ? (
          session.role !== activeRole || !session.user ? (
            <LoginCard role={activeRole} onLogin={handleLogin} />
          ) : (
            <div className="space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-line no-print">
                <div className="flex items-center gap-1.5 overflow-x-auto py-0.5">
                  {roleMenus.map((m) => {
                    const isOn = m === activeTab;
                    return (
                      <a
                        key={m}
                        href={`#/${activeRole}/${m}`}
                        onClick={(e) => {
                          e.preventDefault();
                          navigate(`/${activeRole}/${m}`);
                        }}
                        className={`whitespace-nowrap shrink-0 rounded-lg px-3.5 py-2 text-sm font-medium transition-colors ${
                          isOn
                            ? 'bg-fda-primary text-white font-semibold'
                            : 'bg-white border border-line text-ink hover:border-fda-primary hover:text-fda-primary'
                        }`}
                      >
                        {state.menus[`${activeRole}.${m}`]}
                      </a>
                    );
                  })}
                </div>
                <div className="flex items-center gap-3 shrink-0">
                  <span className="text-xs sm:text-sm text-muted truncate max-w-[220px]">
                    {session.user.name}
                  </span>
                  <button
                    type="button"
                    onClick={handleLogout}
                    className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-fda-primary bg-white px-3.5 text-xs font-semibold text-fda-primary hover:bg-fda-soft transition-colors whitespace-nowrap"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                    ออกจากระบบ
                  </button>
                </div>
              </div>

              {!roleMenus.includes(activeTab) ? (
                <div className="rounded-xl bg-white border border-line p-6 text-sm text-muted">
                  ไม่มีสิทธิ์เข้าถึงเมนูนี้
                </div>
              ) : activeRole === 'op' ? (
                <OperatorView
                  tab={subRoute || activeTab}
                  arg={arg}
                  state={state}
                  user={session.user}
                  can={can}
                  onNavigate={navigate}
                  onUpdateState={updateState}
                  onLog={logAction}
                  onToast={showToast}
                  onShowModal={handleShowModal}
                  onDirtyChange={setDirty}
                />
              ) : activeRole === 'of' ? (
                <OfficerView
                  tab={subRoute || activeTab}
                  arg={arg}
                  state={state}
                  user={session.user}
                  filter={filter}
                  onFilterChange={(patch) => setFilter((f) => ({ ...f, ...patch }))}
                  onFilterClear={() => setFilter(EMPTY_FILTER)}
                  onNavigate={navigate}
                  onUpdateState={updateState}
                  onOpenPdf={handleOpenPdf}
                  onLog={logAction}
                  onToast={showToast}
                />
              ) : (
                <AdminView
                  tab={subRoute || activeTab}
                  arg={arg}
                  state={state}
                  user={session.user}
                  filter={filter}
                  onFilterChange={(patch) => setFilter((f) => ({ ...f, ...patch }))}
                  onFilterClear={() => setFilter(EMPTY_FILTER)}
                  onNavigate={navigate}
                  onUpdateState={updateState}
                  onResetConfirm={() => setResetOpen(true)}
                  onOpenPdf={handleOpenPdf}
                  onLog={logAction}
                  onToast={showToast}
                />
              )}
            </div>
          )
        ) : section === 'p' && subRoute ? (
          <LabelView
            productId={subRoute}
            state={state}
            lang={lang}
            bigText={bigText}
            onToggleLang={() => setLang((l) => (l === 'th' ? 'en' : 'th'))}
            onToggleBig={() => setBigText((b) => !b)}
            onOpenPdf={handleOpenPdf}
            onGpsConsent={handleGpsConsent}
            onReportSideEffect={(pid) => {
              setAdrProductId(pid);
              setAdrText('');
            }}
            onBack={() => navigate('/home')}
          />
        ) : (
          <HomeView state={state} onNavigate={navigate} onToast={showToast} />
        )}
      </main>

      <footer className="bg-fda-dark text-[#dce7f7] text-[13px] py-4 px-5 text-center no-print">
        ระบบฉลากดิจิทัลผลิตภัณฑ์สุขภาพ · ต้นแบบประกอบข้อเสนอ
      </footer>

      <Modal
        open={modalState.open}
        title={modalState.title}
        maxWidth={modalState.maxWidth}
        onClose={closeModal}
      >
        {modalState.content}
      </Modal>

      <Modal
        open={adrProductId !== null}
        title="แจ้งอาการไม่พึงประสงค์ (จำลอง)"
        onClose={() => setAdrProductId(null)}
        maxWidth="max-w-lg"
      >
        <div className="space-y-4">
          <p className="text-sm text-muted">
            ข้อมูลเก็บในเบราว์เซอร์นี้เท่านั้น ไม่ได้ส่งถึงหน่วยงานใด หากมีอาการรุนแรงให้พบแพทย์ทันที
          </p>
          <label className="block">
            <span className="block text-[13px] font-medium text-muted mb-1">อาการที่พบ</span>
            <textarea
              value={adrText}
              onChange={(e) => setAdrText(e.target.value)}
              maxLength={1000}
              rows={4}
              className="w-full rounded-lg border border-line bg-white px-3 py-2 text-sm text-ink"
            />
          </label>
          <button
            type="button"
            onClick={() => {
              const v = adrText.trim();
              if (!v) {
                showToast('กรอกอาการที่พบ');
                return;
              }
              logAction('แจ้งอาการ (จำลอง)', `${adrProductId}: ${v}`);
              setAdrProductId(null);
              showToast('บันทึกแล้ว (ไม่ได้ส่งถึงหน่วยงานจริง)');
            }}
            className="h-10 rounded-lg bg-fda-primary px-5 text-sm font-semibold text-white hover:bg-fda-dark transition-colors"
          >
            บันทึก
          </button>
        </div>
      </Modal>

      <Modal
        open={resetOpen}
        title="ยืนยันการรีเซ็ตข้อมูลสาธิต"
        onClose={() => setResetOpen(false)}
        maxWidth="max-w-md"
      >
        <div className="space-y-4">
          <p className="text-sm text-ink">
            ต้องการล้างข้อมูลสาธิตทั้งหมดและกลับไปเป็นข้อมูลเริ่มต้นใช่หรือไม่?
          </p>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => {
                const fresh = createSeedState();
                setState(fresh);
                persistState(fresh);
                setResetOpen(false);
                showToast('รีเซ็ตข้อมูลสาธิตแล้ว');
              }}
              className="h-10 rounded-lg bg-bad px-5 text-sm font-semibold text-white hover:brightness-110 transition-colors"
            >
              ล้างข้อมูลทั้งหมด
            </button>
            <button
              type="button"
              onClick={() => setResetOpen(false)}
              className="h-10 rounded-lg border border-line bg-white px-5 text-sm font-semibold text-ink hover:bg-canvas transition-colors"
            >
              ยกเลิก
            </button>
          </div>
        </div>
      </Modal>

      <Toast message={toastMsg} />
    </div>
  );
}
