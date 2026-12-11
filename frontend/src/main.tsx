import React, { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import { demoFetch } from '../../hosted-demo.mjs';
const durable = process.env.NEXT_PUBLIC_DURABLE_DESK === 'yes';
const request = durable ? fetch : demoFetch;
import { createPortal } from 'react-dom';
import { AnimatePresence, MotionConfig, motion, useReducedMotion, type HTMLMotionProps } from 'motion/react';
import { Activity, ArrowRight, ArrowUpRight, Box, CalendarDays, Check, CheckCheck, ChevronDown, CircleAlert, CircleCheck, Clock3, Flame, History, LayoutDashboard, Menu, MessageSquare, Package, PanelLeftClose, PanelLeftOpen, Plus, RefreshCw, Search, ShieldCheck, ShoppingBag, SlidersHorizontal, Target, Truck, Wallet, Warehouse, X, Zap, type LucideIcon } from 'lucide-react';
import { date, decisionStatus, deliveryCancelled, dispatchLimit, money, pickupBoard, planScenario, taskStatus, type Order, type Recovery, type State } from './domain';
import outlookData from './outlook.json';
import { GroupedBarChart, StackedBarChart, StackedColumnChart } from './charts';

type Page = 'overview' | 'recovery' | 'orders' | 'tasks' | 'inventory' | 'forecast' | 'history';
const pages: { id: Page; label: string; icon: LucideIcon; group: string }[] = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard, group: 'WORKSPACE' },
  { id: 'recovery', label: 'Recovery planner', icon: SlidersHorizontal, group: 'WORKSPACE' },
  { id: 'orders', label: 'Pickup commitments', icon: ShoppingBag, group: 'WORKSPACE' },
  { id: 'tasks', label: 'Team tasks', icon: CheckCheck, group: 'OPERATIONS' },
  { id: 'inventory', label: 'Stock & transfers', icon: Warehouse, group: 'OPERATIONS' },
  { id: 'forecast', label: 'Demand outlook', icon: Activity, group: 'INTELLIGENCE' },
  { id: 'history', label: 'Decision history', icon: History, group: 'INTELLIGENCE' },
];
const titles: Record<Page, [string, string]> = {
  overview: ['Operations overview', 'Pickup coverage, resources, and next actions.'],
  recovery: ['Recovery planner', 'Compare outcomes and protect the promises that matter.'],
  orders: ['Pickup commitments', 'See what is covered, what is at risk, and why.'],
  tasks: ['Team tasks', 'Complete source actions before shop receipts.'],
  inventory: ['Stock & transfers', 'Know what is available before you commit.'],
  forecast: ['Demand outlook', 'Explore grocery demand, stock, and projected shortages.'],
  history: ['Decision history', 'Review decisions and the work they created.'],
};
function currentPage(): Page { const id = location.hash.replace('#/', '').split('?')[0]; return pages.some(p => p.id === id) ? id as Page : 'overview'; }
const ease: [number, number, number, number] = [.22, 1, .36, 1];
const pageMotion = { hidden: {}, show: { transition: { staggerChildren: .025 } } };
const sectionMotion = { hidden: { opacity: 0, y: 8 }, show: { opacity: 1, y: 0, transition: { duration: .22, ease } } };
const reducedSectionMotion = { hidden: { opacity: 1, y: 0 }, show: { opacity: 1, y: 0 } };
function Button({ children, icon: Icon, variant = 'primary', ...props }: Omit<HTMLMotionProps<'button'>, 'children'> & { children: React.ReactNode; icon?: LucideIcon; variant?: string }) { const reduced = useReducedMotion(); return <motion.button className={`button ${variant}`} whileTap={reduced ? undefined : { scale: .985 }} transition={{ duration: .12 }} {...props}>{Icon && <Icon size={15} />}{children}</motion.button>; }
function Badge({ children, tone = 'muted' }: { children: React.ReactNode; tone?: string }) { return <span className={`badge ${tone}`}><i />{children}</span>; }
function Empty({ icon: Icon = Box, title, children }: { icon?: LucideIcon; title: string; children?: React.ReactNode }) { return <div className="empty"><span><Icon size={25} /></span><h3>{title}</h3><p>{children}</p></div>; }
function Panel({ title, eyebrow, action, children, className = '' }: { title?: string; eyebrow?: string; action?: React.ReactNode; children: React.ReactNode; className?: string }) { const reduced = useReducedMotion(); return <motion.section variants={reduced ? reducedSectionMotion : sectionMotion} className={`panel ${className}`}>{title && <div className="panel-heading"><div>{eyebrow && <span className="eyebrow">{eyebrow}</span>}<h2>{title}</h2></div>{action}</div>}{children}</motion.section>; }
function Metric({ label, value, note, icon: Icon, tone = 'lime', children }: { label: string; value: React.ReactNode; note: string; icon: LucideIcon; tone?: string; children?: React.ReactNode }) { const reduced = useReducedMotion(); return <motion.div variants={reduced ? reducedSectionMotion : sectionMotion} className="metric"><div className="metric-top"><span>{label}</span><Icon size={17} /></div><div className="metric-value">{value}</div><div className={`metric-note ${tone}`}>{note}</div>{children}</motion.div>; }
function Progress({ value, max, tone = 'lime' }: { value: number; max: number; tone?: string }) { return <div className={`progress ${tone}`} role="meter" aria-label="Resource usage" aria-valuenow={value} aria-valuemin={0} aria-valuemax={Math.max(max, value, 1)}><span style={{ width: `${Math.min(100, Math.max(0, value / (max || 1) * 100))}%` }} /></div>; }
function LineChart({ points, boundary, labels, height = 210 }: { points: { observed?: number; predicted?: number; secondary?: number }[]; boundary?: number; labels: string[]; height?: number }) {
  const gradient = useId();
  const chart = useRef<SVGSVGElement>(null), [width, setWidth] = useState(680);
  useEffect(() => {
    if (!chart.current) return;
    const observer = new ResizeObserver(([entry]) => setWidth(Math.max(280, entry.contentRect.width)));
    observer.observe(chart.current);
    return () => observer.disconnect();
  }, []);
  const W = width, H = height, L = 38, R = 12, T = 24, B = 28;
  const max = Math.max(1, ...points.flatMap(p => [p.observed || 0, p.predicted || 0, p.secondary || 0])) * 1.15;
  const x = (i: number) => L + i / Math.max(points.length - 1, 1) * (W - L - R), y = (v: number) => T + (1 - v / max) * (H - T - B);
  const lines = (key: 'observed' | 'predicted' | 'secondary') => points.flatMap((p, i) => p[key] == null ? [] : [`${x(i)},${y(p[key]!)}`]).join(' ');
  return <svg ref={chart} className="line-chart" style={{ height, width: '100%' }} viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Observed demand followed by the comparison forecast. Exact records are available in expandable source data and daily figures.">
    <defs>{(['observed', 'predicted', 'secondary'] as const).map(key => <linearGradient key={key} id={`${gradient}-${key}`} gradientUnits="userSpaceOnUse" x1={L} y1={T} x2={W - R} y2={T}><stop stopColor={`var(--chart-${key})`}/><stop offset="1" stopColor={`var(--chart-${key}-end)`}/></linearGradient>)}</defs>
    {boundary != null && <><rect x={x(boundary) - 4} y={T} width={W - R - x(boundary) + 4} height={H - T - B} fill="var(--forecast-shade)" opacity=".08"/><line x1={x(boundary) - 4} x2={x(boundary) - 4} y1={T} y2={H - B} stroke="var(--forecast-boundary)" strokeDasharray="3 5"/><text x={x(boundary) - 6} y="13" textAnchor="end">FORECAST →</text></>}
    {[0, 1, 2, 3, 4].map(n => <g key={n}><line x1={L} x2={W - R} y1={y(max * n / 4)} y2={y(max * n / 4)} className="chart-grid"/><text x={L - 9} y={y(max * n / 4) + 4} textAnchor="end">{Math.round(max * n / 4)}</text></g>)}
    {(['observed', 'predicted', 'secondary'] as const).map(key => <polyline key={key} points={lines(key)} fill="none" stroke={`url(#${gradient}-${key})`} strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" strokeDasharray={key === 'predicted' ? '5 5' : undefined}/>)}
    {points.length <= 21 && points.map((p, i) => <g key={i}>{(['observed', 'predicted', 'secondary'] as const).map(key => p[key] != null && <circle key={key} cx={x(i)} cy={y(p[key]!)} r="3" fill={`var(--chart-${key})`}><title>{labels[i]}: {p[key]!.toFixed(2)} units</title></circle>)}</g>)}
    {[...new Set([0, Math.floor((points.length - 1) / 3), Math.floor((points.length - 1) * 2 / 3), points.length - 1])].map(i => <text key={i} x={x(i)} y={H - 6} textAnchor={i === 0 ? 'start' : i === points.length - 1 ? 'end' : 'middle'}>{labels[i]}</text>)}
  </svg>;
}

interface Draft { budget: string; priority: string; etas: Record<string, string> }
const draftFor = (s: State): Draft => ({ budget: String(s.scenario.budget), priority: s.priority, etas: Object.fromEntries(s.scenario.quotes.map(q => [q.id, q.eta])) });
type Action = Record<string, unknown>;
interface Context { state: State; board: Order[]; recovery: Recovery | null; calculationError: string; busy: boolean; act: (action: Action) => Promise<boolean>; navigate: (page: Page) => void; name: (id: string) => string }

export default function App() {
  const [state, setState] = useState<State | null>(null), [error, setError] = useState(''), [loading, setLoading] = useState(true);
  const [page, setPage] = useState<Page>(currentPage), [collapsed, setCollapsed] = useState(false), [mobileNav, setMobileNav] = useState(false);
  const [isMobile, setIsMobile] = useState(() => innerWidth <= 760);
  useEffect(() => { const media = matchMedia('(max-width: 760px)'); const change = () => setIsMobile(media.matches); media.addEventListener('change', change); return () => media.removeEventListener('change', change); }, []);
  const [busy, setBusy] = useState(false), busyRef = useRef(false), [notice, setNotice] = useState(''), [noticeError, setNoticeError] = useState(false);
  const [draft, setDraft] = useState<Draft | null>(null), [resetOpen, setResetOpen] = useState(false);
  const heading = useRef<HTMLHeadingElement>(null), navTrigger = useRef<HTMLButtonElement>(null), sidebar = useRef<HTMLElement>(null);
  const reducedMotion = useReducedMotion();
  useEffect(() => {
    if (!mobileNav || !isMobile) return;
    const nav = sidebar.current;
    nav?.querySelector<HTMLElement>('a[aria-current="page"]')?.focus();
    const trapFocus = (event: KeyboardEvent) => {
      if (event.key !== 'Tab') return;
      const items = [...(nav?.querySelectorAll<HTMLElement>('a[href], button:not(:disabled)') || [])].filter(item => item.getClientRects().length > 0);
      const first = items[0], last = items.at(-1);
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last?.focus(); }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first?.focus(); }
    };
    document.addEventListener('keydown', trapFocus);
    return () => { document.removeEventListener('keydown', trapFocus); navTrigger.current?.focus(); };
  }, [mobileNav, isMobile]);
  const load = useCallback(async () => { setLoading(true); setError(''); try { const res = await request('/api/state', { cache: 'no-store' }); if (!res.ok) throw Error(); const reply = await res.json(); if (!reply.state?.scenario) throw Error(); setState(reply.state); setDraft(draftFor(reply.state)); } catch { setError(!durable ? 'The demo could not load. Enable session storage and reconnect.' : 'The local desk is not connected. Start python desk_server.py, then reconnect. Your saved data stays on the server.'); } finally { setLoading(false); } }, []);
  useEffect(() => { void load(); const listener = () => { setPage(currentPage()); setMobileNav(false); }; addEventListener('hashchange', listener); return () => removeEventListener('hashchange', listener); }, [load]);
  useEffect(() => { document.title = `Inferno — ${pages.find(p => p.id === page)?.label}`; heading.current?.focus({ preventScroll: true }); document.querySelector('.content-scroll')?.scrollTo(0, 0); }, [page]);
  useEffect(() => { if (!notice) return; const timer = setTimeout(() => setNotice(''), noticeError ? 14000 : 6500); return () => clearTimeout(timer); }, [notice, noticeError]);
  useEffect(() => { const close = (event: KeyboardEvent) => { if (event.key === 'Escape') { setMobileNav(false); } }; addEventListener('keydown', close); return () => removeEventListener('keydown', close); }, []);
  const navigate = (next: Page) => { location.hash = '/' + next; setPage(next); setMobileNav(false); };
  const act = async (action: Action) => {
    if (!state || busyRef.current) return false;
    busyRef.current = true; setBusy(true); setNotice('');
    try {
      const res = await request('/api/action', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ revision: state.revision, ...action }) });
      const reply = await res.json();
      if (reply.state) { setState(reply.state); if (action.type === 'inputs' && reply.ok || action.type === 'reset' && reply.ok) setDraft(draftFor(reply.state)); }
      if (!res.ok || !reply.ok) throw Error((reply.error || 'Could not save this action.') + (reply.state ? ' Latest saved state loaded; review before retrying.' : ''));
      setNoticeError(false); setNotice(reply.message || 'Action saved.'); return true;
    } catch (e) { setNoticeError(true); setNotice(e instanceof Error && e.message !== 'Failed to fetch' ? e.message : 'The save response is unavailable. Reconnect or refresh to check the saved state before retrying.'); return false; }
    finally { setBusy(false); busyRef.current = false; }
  };
  const board = useMemo(() => state ? pickupBoard(state.scenario, state.cancelled, state.dispatches) : [], [state]);
  const computed = useMemo(() => { try { return { recovery: state ? planScenario(state.scenario, state) : null, error: '' }; } catch (e) { return { recovery: null, error: String(e) }; } }, [state]);
  const pending = state?.tasks.filter(t => taskStatus(t, state) !== 'completed').length || 0;
  const name = (id: string) => state?.scenario.locations.find(l => l.id === id)?.name || id;
  const ctx = state ? { state, board, recovery: computed.recovery, calculationError: computed.error, busy, act, navigate, name } : null;
  return <MotionConfig reducedMotion="user"><div className={`app ${collapsed ? "nav-collapsed" : ""}`}>
    <a className="skip-link" href="#main-content" onClick={e => { e.preventDefault(); document.getElementById('main-content')?.focus(); }}>Skip to content</a>
    {mobileNav && <button className="mobile-scrim" aria-label="Dismiss navigation" onClick={() => setMobileNav(false)} />}
    <aside ref={sidebar} className={`sidebar ${mobileNav ? 'mobile-visible' : ''}`} aria-label="Main navigation" inert={isMobile && !mobileNav}>
      <div className="sidebar-brand"><a className="brand" href="#/overview" aria-label="Inferno overview"><span className="brand-symbol"><Flame size={23} fill="currentColor" /></span><span className="nav-text">inferno<span className="brand-dot">.</span></span></a><button className="icon-button sidebar-close" aria-label="Close navigation" onClick={() => setMobileNav(false)}><X size={19}/></button></div>
      <nav>{pages.map(p => <a key={p.id} href={`#/${p.id}`} onClick={() => setMobileNav(false)} className={`nav-link ${page === p.id ? 'active' : ''}`} aria-current={page === p.id ? 'page' : undefined} aria-label={p.label} title={p.label}>{page === p.id && <motion.span className="nav-active-mark" layoutId="active-navigation" transition={{ type: "spring", stiffness: 420, damping: 38 }} aria-hidden="true"/>}<p.icon size={18}/><span className="nav-text">{p.label}</span>{p.id === 'tasks' && pending > 0 && <span className="nav-count nav-text" aria-hidden="true">{pending}</span>}</a>)}</nav>
      <div className="sidebar-bottom"><button className="collapse-control" onClick={() => { setCollapsed(!collapsed); setMobileNav(false); }} aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'} title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}>{collapsed ? <PanelLeftOpen size={17}/> : <PanelLeftClose size={17}/>}<span className="nav-text">Collapse sidebar</span></button></div>
    </aside>
    <div className="main-shell" inert={isMobile && mobileNav}>
      <header className="topbar"><div className="breadcrumbs"><button ref={navTrigger} className="icon-button mobile-menu" aria-label="Open navigation" aria-expanded={mobileNav} onClick={() => setMobileNav(true)}><Menu size={20}/></button><span>Save the Orders</span><span className="topbar-product">Operations</span></div><div className="topbar-actions"><span className={`connection ${noticeError ? 'save-error' : ''}`} role="status"><i className={`live-dot ${!state || noticeError ? 'offline' : ''}`}/>{busy ? 'Saving changes' : noticeError ? 'Save needs attention' : state ? durable ? 'Local ledger' : 'Browser-tab demo' : loading ? 'Connecting' : 'Disconnected'}</span></div></header>
    <main className="content-scroll" id="main-content" tabIndex={-1}><div className="page-heading"><div><h1 ref={heading} tabIndex={-1}>{titles[page][0]}</h1><p>{titles[page][1]}</p></div><div className="date-chip"><CalendarDays size={15}/>{date(page === 'forecast' ? outlookData.forecast_start : state?.scenario.start || '2027-03-25')} – {date(page === 'forecast' ? outlookData.forecast_end : state ? new Date(Date.parse(state.scenario.start + 'T00:00Z') + (state.scenario.days - 1) * 86400000).toISOString().slice(0, 10) : '2027-03-31')}<span>IST</span></div></div>
      {loading ? <div className="loading-state"><span className="loading-orbit"/><h2>Connecting the dots.</h2><p>Loading your saved operations workspace…</p></div> : error || !ctx ? <Panel><Empty icon={CircleAlert} title="Let’s reconnect your desk.">{error}</Empty><div className="center-action"><Button icon={RefreshCw} onClick={() => void load()}>Reconnect</Button></div></Panel> : <motion.div key={page} initial={reducedMotion ? false : "hidden"} animate="show" variants={pageMotion} className="page-body">
        {page === 'overview' && <Overview {...ctx}/>}
        {page === 'recovery' && draft && <RecoveryPage {...ctx} draft={draft} setDraft={setDraft}/>}
        {page === 'orders' && <OrdersPage {...ctx}/>}
        {page === 'tasks' && <TasksPage {...ctx}/>}
        {page === 'inventory' && <InventoryPage {...ctx}/>}
        {page === 'forecast' && <ForecastPage/>}
        {page === 'history' && <HistoryPage {...ctx}/>}
      </motion.div>}
      {state && <footer className="page-footer"><span>Scenario data · {page === 'forecast' ? 'Grocery demand' : state.scenario.product}</span><button onClick={() => setResetOpen(true)}>Demo controls <SlidersHorizontal size={12}/></button></footer>}
    </main></div>
    <AnimatePresence>{notice && <motion.div key={notice} className={`toast visible ${noticeError ? "error" : ""}`} style={{ x: "-50%" }} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 6 }} transition={{ duration: .18 }} role="status" aria-live="polite">{noticeError ? <CircleAlert size={18}/> : <CircleCheck size={18}/>}<span>{notice}</span><button className="icon-button" aria-label="Dismiss notification" onClick={() => setNotice('')}><X size={15}/></button></motion.div>}</AnimatePresence>
    {busy && <div className="saving-indicator" role="status"><span className="mini-spinner"/> Saving changes</div>}
    <AnimatePresence>{resetOpen && <Modal title="Demo controls" close={() => setResetOpen(false)}><p className="muted">Restore the supplier schedule without clearing commitments, or start the entire simulated scenario again.</p><div className="reset-option"><h3>Supplier status</h3><p>{state?.cancelled ? 'Supplier dispatches are paused.' : 'Supplier dispatches are scheduled.'} Decisions and receipts are retained.</p><Button variant="secondary" disabled={busy} onClick={async () => { await act({ type: 'toggle' }); setResetOpen(false); }}>{state?.cancelled ? 'Restore supplier schedule' : 'Record supplier cancellation'}</Button></div><div className="reset-option danger-zone"><h3>Reset full demo</h3><p>This clears all simulated decisions, receipts, and tasks and restores the original fixture.</p><Button variant="danger" disabled={busy} onClick={async () => { if (confirm('Clear all simulated decisions, receipts and tasks?')) { await act({ type: 'reset' }); setResetOpen(false); } }}>Reset full demo</Button></div></Modal>}</AnimatePresence>
  </div></MotionConfig>;
}

function Overview({ state, board, navigate, act, busy, name }: Context) {
  const covered = board.filter(o => !o.atRisk), risk = board.filter(o => o.atRisk);
  const spend = state.dispatches.reduce((n, r) => n + r.cost, 0);
  const days = [...new Set(board.map(o => o.due.slice(0, 10)))];
  const daily = days.map(d => ({ label: date(d), values: {
    covered: covered.filter(o => o.due.startsWith(d)).reduce((n, o) => n + o.units, 0),
    risk: risk.filter(o => o.due.startsWith(d)).reduce((n, o) => n + o.units, 0),
  } }));
  const shops = state.scenario.locations.filter(l => l.kind === 'shop').map(l => ({ label: l.name, values: {
    covered: covered.filter(o => o.location === l.id).length,
    risk: risk.filter(o => o.location === l.id).length,
  } }));
  const routes = state.scenario.quotes.map(q => { const used = state.dispatches.filter(r => r.quote === q.id).reduce((n, r) => n + r.units, 0); return { label: `${q.id} / ${name(q.source)}`, values: { used, remaining: Math.max(0, q.capacity - used) } }; });
  return <>
    <section className="dispatch-hero">
      <div className="hero-intro">
        <span className="overline"><i/> Pickup operations</span>
        <h2>Keep every<br/><em>pickup promise.</em></h2>
        <p aria-live="polite">{risk[0] ? `${risk[0].id} at ${name(risk[0].location)} is first at risk. ${risk[0].units - risk[0].available} units needed by ${date(risk[0].due,true)} IST.` : 'Every pickup is projected covered.'}</p>
        <div className="hero-actions"><Button icon={state.cancelled ? ArrowRight : Zap} disabled={busy} onClick={() => state.cancelled ? navigate('recovery') : void act({type:'toggle'})}>{state.cancelled ? 'Plan recovery' : 'Simulate disruption'}</Button><button className="board-link" onClick={() => navigate('orders')}>View pickups ↗</button></div>
      </div>
      <div className="departure"><header><strong>Dispatch board</strong><span>{covered.length} / {board.length} covered</span></header>
        {board.map(o => <div key={o.id} className={'departure-row ' + (o.atRisk ? 'late' : '')}><b>{o.id}</b><span>{name(o.location)}</span><time>{o.due.slice(11,16)}</time><small>{o.atRisk ? 'At risk' : 'Covered'}</small></div>)}
      </div>
    </section>
    <div className="metrics-grid three summary-metrics">
      <Metric label="Pickups covered" value={<>{covered.length}<span> / {board.length}</span></>} note={`${risk.length} at risk / committed projection`} icon={ShoppingBag} tone={risk.length ? 'amber' : 'lime'}/>
      <Metric label="Budget available" value={money(state.scenario.budget - spend)} note={`${money(spend)} committed of ${money(state.scenario.budget)}`} icon={Wallet} tone="purple"/>
      <Metric label="Open tasks" value={state.tasks.filter(t => taskStatus(t, state) !== 'completed').length} note={`${state.tasks.filter(t => taskStatus(t, state) === 'completed').length} completed across all teams`} icon={CheckCheck} tone="muted"/>
    </div>
    <Panel title="Promises, by pickup day" action={<button className="text-link" onClick={() => navigate('orders')}>Explore pickups <ArrowUpRight size={15}/></button>}>
      <GroupedBarChart label="Pickup units by deadline" items={daily} series={[{ key: 'covered', label: 'Units in covered pickups', tone: 'teal' }, { key: 'risk', label: 'Units in at-risk pickups', tone: 'peach' }]}/>
      <p className="chart-explainer">At-risk bars include the full quantity of each missed pickup. A pickup is covered only when all its units are available.</p>
    </Panel>
    <div className="chart-pair">
      <Panel title="Coverage by shop" action={<button className="text-link" onClick={() => navigate('orders')}>View pickups <ArrowRight size={14}/></button>}>
        <StackedBarChart label="Whole pickup coverage by shop" items={shops} unit="pickups" series={[{ key: 'covered', label: 'Covered', tone: 'teal' }, { key: 'risk', label: 'At risk', tone: 'peach' }]}/>
      </Panel>
      <Panel title="Sourcing capacity" action={<button className="text-link" onClick={() => navigate('inventory')}>View routes <ArrowRight size={14}/></button>}>
        <StackedBarChart label="Sourcing route capacity" items={routes} series={[{ key: 'used', label: 'Committed', tone: 'violet' }, { key: 'remaining', label: 'Remaining', tone: 'muted' }]}/>
        <p className="chart-explainer">Route capacity is also limited by stock, budget, and arrival deadlines.</p>
      </Panel>
    </div>
  </>;
}

function PickupChart({ orders, name, onSelect, current }: { orders: Order[]; name: (id: string) => string; onSelect?: (o: Order) => void; current?: Order[] }) {
  const descriptionId = useId();
  const max = Math.max(1, ...orders.map(o => o.units));
  return <div className="pickup-chart" role="group" aria-label="Projected stock at each pickup deadline">
    <div className="pickup-chart-key"><span><i className="visual-key teal"/>Available toward pickup</span><span><i className="visual-key peach"/>Shortage</span>{current && <span><i className="baseline-key"/>Current projection</span>}</div>
    {orders.map(o => {
      const available = Math.min(o.units, Math.max(0, o.available)), shortage = o.units - available;
      const baseline = current?.find(item => item.id === o.id);
      const body = <><div className="pickup-label" id={`${descriptionId}-${o.id}-label`}><strong>{o.id}</strong><span>{name(o.location)}</span><small>{date(o.due, true)} IST</small></div><div className="pickup-visual" id={`${descriptionId}-${o.id}-stock`}><div className="pickup-track" style={{ width: `${o.units / max * 100}%` }}><span className="visual-fill teal" style={{ width: `${available / o.units * 100}%` }}/><span className="visual-fill peach" style={{ width: `${shortage / o.units * 100}%` }}/>{baseline && <i className="pickup-baseline" style={{ left: `${Math.min(o.units, Math.max(0, baseline.available)) / o.units * 100}%` }} title={`Current projected stock: ${baseline.available} units`}/>}</div><span>{o.available} available / {o.units} required{baseline && ` / current ${baseline.available}`}</span></div><div className="pickup-outcome" id={`${descriptionId}-${o.id}-status`}><Badge tone={o.atRisk ? 'amber' : 'lime'}>{o.atRisk ? `${Math.max(0, o.units - o.available)} short` : 'Covered'}</Badge>{onSelect && <ArrowUpRight size={16}/>}</div></>;
      return onSelect ? <button className="pickup-chart-row" key={o.id} aria-label={`View ${o.id}`} aria-describedby={`${descriptionId}-${o.id}-label ${descriptionId}-${o.id}-stock ${descriptionId}-${o.id}-status`} onClick={() => onSelect(o)}>{body}</button> : <div className="pickup-chart-row" key={o.id}>{body}</div>;
    })}
    {!orders.length && <Empty title="No matching pickups">Try another shop, status, or search.</Empty>}
    <p className="chart-explainer">Bars show stock available toward each pickup, capped at its requirement. Partial stock leaves the whole pickup at risk.</p>
  </div>;
}

function OrderTable({ orders, name, onSelect }: { orders: Order[]; name: (id: string) => string; onSelect?: (o: Order) => void }) { return <div className="table-wrap"><table><thead><tr><th>Pickup / shop</th><th>Deadline · IST</th><th>Units</th><th>Coverage</th>{onSelect && <th><span className="sr-only">Details</span></th>}</tr></thead><tbody>{orders.map(o => <tr key={o.id}><td><strong className="mono">{o.id}</strong><small>{name(o.location)}</small></td><td>{date(o.due, true)}</td><td><strong>{o.units}</strong><small>{o.available} projected available</small></td><td><Badge tone={o.atRisk ? 'amber' : 'lime'}>{o.atRisk ? `${o.units - o.available} short` : 'Covered'}</Badge></td>{onSelect && <td><button className="icon-button" aria-label={`View ${o.id}`} onClick={() => onSelect(o)}><ArrowUpRight size={16}/></button></td>}</tr>)}</tbody></table>{!orders.length && <Empty title="No matching pickups">Try another shop, status, or search.</Empty>}</div>; }

function RecoveryPage({ draft, setDraft, ...ctx }: Context & { draft: Draft; setDraft: (d: Draft) => void }) {
  const { state, recovery, name, act, busy } = ctx;
  const [policy, setPolicy] = useState('cheapest'), [review, setReview] = useState(false), [validation, setValidation] = useState('');
  const appliedDraft = draftFor(state), dirty = JSON.stringify(draft) !== JSON.stringify(appliedDraft);
  const option = recovery?.options.find(o => o.policy === policy) || recovery?.options[0];
  const chosen = option?.plan;
  useEffect(() => { setReview(false); }, [state.revision]);
  const submit = async (event: React.FormEvent) => { event.preventDefault(); setValidation(''); const n = Number(draft.budget); if (!draft.budget.trim() || !Number.isFinite(n) || n < 0 || Math.abs(Math.round(n * 100) - n * 100) > 1e-6) { setValidation('Enter a nonnegative budget with at most two decimal places.'); return; } if (Object.values(draft.etas).some(v => !v)) { setValidation('Enter an arrival date and time for every quote.'); return; } await act({ type: 'inputs', budget: n, priority: draft.priority, etas: draft.etas }); };
  return <>
    <Panel title="Planning constraints" action={<Badge tone={state.cancelled ? 'amber' : 'lime'}>{state.cancelled ? 'Supplier paused' : 'Normal supply'}</Badge>}><form className="planning-form" onSubmit={submit}><div className="form-grid"><label>Total budget (₹)<div className="input-icon"><Wallet size={15}/><input aria-label="Total recovery budget" aria-invalid={validation.startsWith("Enter a nonnegative")} aria-describedby={validation ? "planning-validation" : undefined} type="number" min="0" step="0.01" required value={draft.budget} onChange={e => setDraft({ ...draft, budget: e.target.value })}/></div></label><label>Pickup to protect<select value={draft.priority} onChange={e => setDraft({ ...draft, priority: e.target.value })}><option value="">Automatic · first missed pickup</option>{state.scenario.orders.map(o => <option key={o.id} value={o.id}>{o.id} · {name(o.location)}</option>)}</select></label>{state.scenario.quotes.map(q => <label key={q.id}>{q.id} arrival · IST<input type="datetime-local" required value={draft.etas[q.id]} onChange={e => setDraft({ ...draft, etas: { ...draft.etas, [q.id]: e.target.value } })}/></label>)}</div><div className="form-bottom"><p className={dirty ? 'amber-text' : 'muted'}><span className={`live-dot ${dirty ? 'warning' : ''}`}/>{dirty ? 'Unapplied changes. Review is paused until you recalculate.' : 'Results match the saved scenario. Drafts stay when you switch pages.'}</p><Button icon={RefreshCw} disabled={busy} type="submit">Apply & calculate</Button></div>{validation && <p id="planning-validation" className="inline-error" role="alert">{validation}</p>}</form></Panel>
    {!recovery ? <Panel><Empty title="Plan calculation unavailable">{ctx.calculationError} Update the inputs to recalculate.</Empty></Panel> : <><div className="section-title"><div><h2>Compare recovery options</h2></div><span className="muted small-text">{dirty ? 'Showing last applied projection' : 'Computed from current stock, deadlines & quotes'}</span></div><div className="plan-grid" role="radiogroup" aria-label="Recovery policy">{recovery.options.map(({ policy: key, plan }) => <label key={key} className={`plan-card ${option?.policy === key ? 'selected' : ''} ${dirty ? 'disabled-card' : ''}`}><div className="plan-card-top"><span className={`plan-icon ${key === 'protect' ? 'purple' : ''}`}>{key === 'protect' ? <ShieldCheck size={20}/> : <Zap size={20}/>}</span><input type="radio" name="policy" value={key} checked={option?.policy === key} disabled={dirty || busy} onChange={() => { setPolicy(key); setReview(false); }}/></div><span className="eyebrow">{key === 'protect' ? 'PRIORITY FIRST' : 'COVERAGE FIRST'}</span><h3>{key === 'protect' ? `Protect ${recovery.protection?.orderId}` : 'Most pickups. Lowest cost.'}</h3><p>{key === 'protect' ? 'Keep the selected promise ahead of other outcomes.' : 'Save the most whole pickups for the least new spend.'}</p><div className="plan-price">{money(plan.spend)}<span>additional spend</span></div><div className="plan-numbers"><div><strong>{plan.coveredCount}<small> / {plan.totalOrders}</small></strong><span>Pickups covered</span></div><div><strong>{plan.unitsOnTime}<small> / {state.scenario.orders.reduce((n, o) => n + o.units, 0)}</small></strong><span>Units on time</span></div><div><strong>{money(plan.budgetRemaining)}</strong><span>Budget left</span></div></div><div className={`plan-consequence ${plan.missedOrderIds.length ? '' : 'all-clear'}`}>{plan.missedOrderIds.length ? <CircleAlert size={15}/> : <Check size={15}/>}<span>{plan.missedOrderIds.length ? `Still at risk: ${plan.missedOrderIds.join(', ')}` : 'All pickup promises are projected covered'}</span></div></label>)}</div>{!recovery.options.length && <Panel><Empty title="No budget-feasible plan">{recovery.budgetReason || 'Existing commitments or resource constraints prevent another allocation.'}</Empty></Panel>}
    <div className="full-recovery"><span className="purple-icon"><Target size={19}/></span><div><strong>{recovery.fullRescue.feasible ? `Full recovery is possible at ${money(recovery.fullRescue.minimumTotalSpend!)} total.` : 'Full recovery is not physically feasible.'}</strong><p>{recovery.fullRescue.feasible ? (recovery.fullRescue.extraBudgetNeeded ? `${money(recovery.fullRescue.extraBudgetNeeded)} above the current budget. Includes existing commitments.` : 'Within your current budget. Includes existing commitments.') : recovery.fullRescue.reason}</p>{recovery.protection?.reason && <p className="amber-text">Priority: {recovery.protection.reason}</p>}</div>{recovery.fullRescue.feasible && !!recovery.fullRescue.extraBudgetNeeded && <Button variant="secondary" disabled={busy} onClick={() => setDraft({ ...draft, budget: String(recovery.fullRescue.minimumTotalSpend) })}>Use full recovery budget</Button>}</div>
    {chosen && <><Panel title="Pickup impact" action={<span className="small-text muted">Proposed stock vs current</span>}><PickupChart orders={chosen.orders} name={name} current={ctx.board}/><details className="data-disclosure"><summary>Exact pickup figures <ChevronDown size={15}/></summary><OrderTable orders={chosen.orders} name={name}/></details></Panel><div className="review-bar"><div><strong>{chosen.coveredCount} promises covered · {money(chosen.spend)} new spend</strong><span>{chosen.allocations.length} sourcing actions · {chosen.missedOrderIds.length} unresolved pickups</span></div><Button icon={ArrowRight} disabled={busy || dirty} onClick={() => setReview(true)}>Review selected plan</Button></div></>}
    </>}
    <AnimatePresence>{review && chosen && option && !dirty && <Modal title="Review your recovery plan" close={() => setReview(false)}><Badge tone="purple">Preview · nothing reserved yet</Badge><div className="review-metrics"><div><span>New spend</span><strong>{money(chosen.spend)}</strong></div><div><span>Total committed</span><strong>{money(chosen.totalSpend)}</strong></div><div><span>Remaining</span><strong>{money(chosen.budgetRemaining)}</strong></div></div><h3>Source → destination</h3>{chosen.allocations.map((a, i) => <div className="allocation" key={i}><Truck size={19}/><div><strong>{a.units} units · {name(a.source)} → {name(a.location)}</strong><span>{a.quote} · {date(a.eta, true)} IST · {money(a.cost)}</span></div></div>)}{!chosen.allocations.length && <p className="muted">No new sourcing is required.</p>}<div className="review-warning"><CircleAlert size={17}/><p>{chosen.missedOrderIds.length ? `Unresolved: ${chosen.missedOrderIds.join(', ')}. Approval creates customer-call tasks for these pickups.` : 'All pickups are projected covered. Arrivals are estimates, not confirmed receipts.'}</p></div><p className="muted small-text">Approval reserves stock and quote capacity and creates {chosen.allocations.length * 2 + chosen.missedOrderIds.length} simulated tasks. No real dispatches, bookings, or customer contact.</p><div className="modal-actions"><Button variant="secondary" disabled={busy} onClick={async () => { if (await act({ type: 'reject', planId: chosen.id, policy: option.policy, revision: chosen.revision })) setReview(false); }}>Reject plan</Button><Button icon={Check} disabled={busy} onClick={async () => { if (await act({ type: 'approve', planId: chosen.id, policy: option.policy, revision: chosen.revision })) { setReview(false); ctx.navigate('tasks'); } }}>Approve {money(chosen.spend)} plan</Button></div></Modal>}</AnimatePresence>
  </>;
}

function OrdersPage(ctx: Context) {
  const [shop, setShop] = useState('all'), [status, setStatus] = useState('all'), [search, setSearch] = useState(''), [selected, setSelected] = useState<Order | null>(null), [view, setView] = useState<'coverage' | 'timeline'>('coverage');
  const { state, board, name } = ctx;
  const orders = board.filter(o => (shop === 'all' || o.location === shop) && (status === 'all' || (status === 'risk' ? o.atRisk : !o.atRisk)) && `${o.id} ${name(o.location)}`.toLowerCase().includes(search.toLowerCase()));
  const shops = state.scenario.locations.filter(l => l.kind === 'shop');
  return <><Panel title="Pickup coverage" action={<div className="view-switch" role="group" aria-label="Pickup view"><button aria-pressed={view === 'coverage'} onClick={() => setView('coverage')}>Coverage</button><button aria-pressed={view === 'timeline'} onClick={() => setView('timeline')}>Timeline</button></div>}>
    <div className="filter-bar"><label className="search-field"><Search size={16}/><input aria-label="Search pickups" placeholder="Search order or shop..." value={search} onChange={e => setSearch(e.target.value)}/></label><select aria-label="Filter shop" value={shop} onChange={e => setShop(e.target.value)}><option value="all">All shops</option>{shops.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}</select><select aria-label="Filter pickup coverage" value={status} onChange={e => setStatus(e.target.value)}><option value="all">All coverage</option><option value="risk">At risk</option><option value="covered">Covered</option></select><span>{orders.length} pickups</span></div>
    {view === 'coverage' ? <PickupChart orders={orders} name={name} onSelect={setSelected}/> : <div className="timeline">{[...new Set(orders.map(o => o.due.slice(0, 10)))].map(d => <div className="timeline-day" key={d}><div className="timeline-date"><CalendarDays size={16}/>{date(d)}</div>{orders.filter(o => o.due.startsWith(d)).map(o => <button key={o.id} className={`timeline-order ${o.atRisk ? 'at-risk' : ''}`} onClick={() => setSelected(o)} aria-label={`View ${o.id}`}><span>{o.due.slice(11)} IST <ArrowUpRight size={13}/></span><strong>{o.id}</strong><small>{name(o.location)}</small><Badge tone={o.atRisk ? 'amber' : 'lime'}>{o.atRisk ? `${o.units - o.available} units short` : `${o.units} units covered`}</Badge></button>)}</div>)}{!orders.length && <Empty title="No matching pickups">Try another shop, status, or search.</Empty>}</div>}
    <details className="data-disclosure"><summary>View exact pickup figures <ChevronDown size={15}/></summary><OrderTable orders={orders} name={name} onSelect={setSelected}/></details>
  </Panel>
    <AnimatePresence>{selected && <Modal title={`Pickup ${selected.id}`} close={() => setSelected(null)}><div className="order-detail-hero"><ShoppingBag size={28}/><div><h3>{name(selected.location)}</h3><p>{state.scenario.product}</p></div><Badge tone={selected.atRisk ? 'amber' : 'lime'}>{selected.atRisk ? 'At risk' : 'Projected covered'}</Badge></div><div className="detail-grid"><div><span>Pickup deadline · IST</span><strong>{date(selected.due, true)}</strong></div><div><span>Required quantity</span><strong>{selected.units} units</strong></div><div><span>Projected at deadline</span><strong>{selected.available} units</strong></div><div><span>Shortage</span><strong>{Math.max(0, selected.units - selected.available)} units</strong></div></div><h3>Stock behind this promise</h3><p className="muted">Opening stock: {state.scenario.locations.find(l => l.id === selected.location)?.stock} units. Earlier covered pickups consume stock first; missed whole pickups leave stock for later orders.</p>{state.scenario.deliveries.filter(d => d.location === selected.location).map(d => <div className="allocation" key={d.id}><Package size={18}/><div><strong>{d.id} · {d.units} units</strong><span>{date(d.eta, true)} · {deliveryCancelled(d, state.scenario, state.cancelled) ? 'Cancelled supplier dispatch' : d.status}</span></div></div>)}{state.dispatches.filter(r => r.location === selected.location).map(r => <div className="allocation" key={r.id}><Truck size={18}/><div><strong>{r.id} · {r.units} units · {r.status}</strong><span>ETA {date(r.eta, true)} · {r.eta <= selected.due ? 'Before this deadline' : 'After this deadline'}</span></div></div>)}<p className="info-note">Coverage is an ETA-based projection, not a completed customer pickup.</p><Button icon={ArrowRight} onClick={() => { setSelected(null); ctx.navigate('recovery'); }}>Explore recovery options</Button></Modal>}</AnimatePresence>
  </>;
}

const taskLabels: Record<string, string> = { transfer: 'Warehouse transfer', purchase: 'Backup booking', receive: 'Shop receipt', call: 'Customer call' };
function TasksPage({ state, act, name, busy, navigate }: Context) {
  const [role, setRole] = useState('all'), [filter, setFilter] = useState('open'), [shop, setShop] = useState('all');
  const completed = state.tasks.filter(t => taskStatus(t, state) === 'completed').length;
  const tasks = state.tasks.filter(t => (role === 'all' || (role === 'shop' ? ['receive', 'call'].includes(t.type) : t.type === role)) && (filter === 'all' || (filter === 'done' ? taskStatus(t, state) === 'completed' : taskStatus(t, state) !== 'completed')) && (shop === 'all' || t.location === shop));
  const icon: Record<string, LucideIcon> = { transfer: Truck, purchase: Wallet, receive: Package, call: MessageSquare };
  const next: Record<string, [string, string]> = { transfer: ['Mark dispatched', 'dispatched'], purchase: ['Mark booked', 'booked'], receive: ['Mark received', 'received'], call: ['Mark call completed', 'completed'] };
  const teams = [['transfer', 'Warehouse'], ['purchase', 'Purchasing'], ['shop', 'Shop staff']].map(([id, label]) => {
    const team = state.tasks.filter(t => id === 'shop' ? ['receive', 'call'].includes(t.type) : t.type === id);
    return { label, values: { done: team.filter(t => taskStatus(t, state) === 'completed').length, ready: team.filter(t => !['completed', 'awaiting source action'].includes(taskStatus(t, state))).length, waiting: team.filter(t => taskStatus(t, state) === 'awaiting source action').length } };
  });
  return <>{state.tasks.length > 0 && <Panel title="Team workload" action={<span className="small-text muted">{completed} of {state.tasks.length} tasks completed</span>}><StackedBarChart label="Task completion by team" items={teams} unit="tasks" series={[{ key: 'done', label: 'Completed', tone: 'teal' }, { key: 'ready', label: 'Ready', tone: 'violet' }, { key: 'waiting', label: 'Waiting on source', tone: 'muted' }]}/></Panel>}
    <div className="tabs" role="group" aria-label="Task workspace">{[['all', 'All teams'], ['transfer', 'Warehouse'], ['purchase', 'Purchasing'], ['shop', 'Shop staff']].map(([id, label]) => <button key={id} className={role === id ? 'active' : ''} onClick={() => setRole(id)}>{label}<span>{state.tasks.filter(t => id === 'all' || (id === 'shop' ? ['receive', 'call'].includes(t.type) : t.type === id)).length}</span></button>)}</div><Panel title="Your execution queue" action={<Badge tone="purple">Simulated staff actions</Badge>}><div className="filter-bar"><select aria-label="Task completion" value={filter} onChange={e => setFilter(e.target.value)}><option value="open">Open tasks</option><option value="done">Completed tasks</option><option value="all">All tasks</option></select><select aria-label="Task location" value={shop} onChange={e => setShop(e.target.value)}><option value="all">All receiving shops</option>{state.scenario.locations.filter(l => l.kind === 'shop').map(l => <option key={l.id} value={l.id}>{l.name}</option>)}</select><span>{tasks.length} tasks shown</span></div><div className="task-list">{tasks.map(t => { const r = state.dispatches.find(r => r.id === t.receiptId), status = taskStatus(t, state), Icon = icon[t.type], action = next[t.type]; return <article className="task-card" key={t.id}><span className={`task-icon ${t.type === 'purchase' ? 'purple' : ''}`}><Icon size={21}/></span><div className="task-copy"><span className="eyebrow">{taskLabels[t.type]} · {name(t.location)}</span><h3>{t.type === 'call' ? `Contact customer for ${t.orderId}` : `${r?.units} units · ${name(r?.source || '')} → ${name(t.location)}`}</h3><p>{r ? `${r.quote} · Estimated arrival ${date(r.eta, true)} IST` : 'Revised pickup time needs confirmation. This records a simulated call only.'}</p><small>{t.decisionId} · {r?.id || t.orderId}{r ? ` · Receipt: ${r.status}` : ''}</small>{status === 'awaiting source action' && <div className="dependency-note"><Clock3 size={12}/>Waiting for the source team to book or dispatch.</div>}</div><div className="task-action"><Badge tone={status === 'completed' ? 'lime' : status === 'awaiting source action' ? 'muted' : 'purple'}>{status}</Badge><Button variant="secondary" icon={status === 'completed' ? Check : ArrowRight} disabled={busy || status === 'completed' || status === 'awaiting source action'} onClick={() => void act({ type: 'task', taskId: t.id, next: action[1] })}>{status === 'completed' ? 'Completed' : action[0]}</Button></div></article>; })}</div>{!tasks.length && <Empty icon={CheckCheck} title={state.tasks.length ? 'Nothing in this queue.' : 'A clear queue. A fresh start.'}>{state.tasks.length ? 'Try another team or status filter.' : <><span>Approve a recovery plan to create connected tasks for your teams.</span><button className="text-link" onClick={() => navigate('recovery')}>Open recovery planner <ArrowRight size={14}/></button></>}</Empty>}</Panel></>;
}

function InventoryPage({ state, name, act, busy }: Context) {
  const quotes = state.scenario.quotes.filter(q => q.kind === 'warehouse transfer');
  const [route, setRoute] = useState(quotes[0]?.id || ''), [destination, setDestination] = useState(quotes[0]?.destinations[0] || ''), [units, setUnits] = useState(''), [error, setError] = useState('');
  const [transferOpen, setTransferOpen] = useState(false), [logOpen, setLogOpen] = useState(false), [receiptFilter, setReceiptFilter] = useState('all');
  const quote = quotes.find(q => q.id === route), max = quote ? dispatchLimit(state.scenario, state.dispatches, quote) : 0;
  const receipts = state.dispatches.filter(r => receiptFilter === 'all' || r.status === receiptFilter);
  const warehouses = state.scenario.locations.filter(l => l.kind === 'warehouse');
  const receiptShops = state.scenario.locations.filter(l => l.kind === 'shop' && state.dispatches.some(r => r.location === l.id));
  const submit = async (e: React.FormEvent) => {
    e.preventDefault(); setError(''); const n = Number(units);
    if (!Number.isSafeInteger(n) || n < 1 || n > max) { setError(`Enter a whole quantity from 1 to ${max}.`); return; }
    if (await act({ type: 'manual', quote: route, location: destination, units: n })) { setUnits(''); setTransferOpen(false); setReceiptFilter('all'); setLogOpen(true); }
  };
  return <>
    <div className="inventory-actions"><p>Compare available stock, route capacity, and inbound units.</p><Button icon={Plus} disabled={busy || !quotes.length} onClick={() => { setError(''); setTransferOpen(true); }}>Record a manual transfer</Button></div>
    <div className="inventory-charts">
      <Panel title="Warehouse stock">
        <StackedBarChart label="Warehouse opening stock split into available and committed units" items={warehouses.map(l => { const committed = state.dispatches.filter(r => r.source === l.id).reduce((n, r) => n + r.units, 0); return { label: l.name, values: { available: l.stock - committed, committed } }; })} series={[{ key: 'available', label: 'Available', tone: 'teal' }, { key: 'committed', label: 'Committed', tone: 'violet' }]}/>
        <p className="chart-explainer">Opening warehouse stock less all committed transfers.</p>
      </Panel>
      <Panel title="Supply route capacity">
        <StackedBarChart label="Remaining and committed units by supply route" items={state.scenario.quotes.map(q => { const committed = state.dispatches.filter(r => r.quote === q.id).reduce((n, r) => n + r.units, 0); return { label: `${q.id} \u00b7 ${q.kind === 'warehouse transfer' ? 'Warehouse' : 'Backup supplier'}`, values: { remaining: q.capacity - committed, committed } }; })} series={[{ key: 'remaining', label: 'Remaining', tone: 'teal' }, { key: 'committed', label: 'Committed', tone: 'violet' }]}/>
        <p className="chart-explainer">Remaining route capacity also depends on stock, budget, and arrival deadlines.</p>
        <details className="inventory-details"><summary>Route prices & arrival times <Plus size={16}/></summary><div className="inventory-route-details">{state.scenario.quotes.map(q => <article key={q.id}><h3>{q.id} &middot; {money(q.costPerUnit)} per unit</h3><p>{name(q.source)} &rarr; {q.destinations.map(name).join(' / ')}</p><p>ETA {date(q.eta, true)} IST &middot; {q.capacity} units total capacity</p></article>)}</div></details>
      </Panel>
    </div>
    <SupplierDeliveries state={state} name={name}/>
    <Panel title="Recovery receipts">
      {state.dispatches.length ? <><StackedBarChart label="Recovery receipt units by shop and current status" items={receiptShops.map(l => ({ label: l.name, values: Object.fromEntries(['approved', 'booked', 'dispatched', 'received'].map(status => [status, state.dispatches.filter(r => r.location === l.id && r.status === status).reduce((n, r) => n + r.units, 0)])) }))} series={[{ key: 'approved', label: 'Approved', tone: 'muted' }, { key: 'booked', label: 'Booked', tone: 'violet' }, { key: 'dispatched', label: 'Dispatched', tone: 'peach' }, { key: 'received', label: 'Received', tone: 'teal' }]}/><p className="chart-explainer">Receipt status records team actions. Pickup coverage still uses the estimated arrival time.</p>
      <details className="inventory-details" open={logOpen} onToggle={e => setLogOpen(e.currentTarget.open)}><summary>Receipt & transfer log &middot; {state.dispatches.length} records <Plus size={16}/></summary><div className="inventory-receipt-filter"><label htmlFor="receipt-status">Receipt status</label><select id="receipt-status" aria-label="Receipt status" value={receiptFilter} onChange={e => setReceiptFilter(e.target.value)}><option value="all">All statuses</option>{['approved', 'booked', 'dispatched', 'received'].map(status => <option key={status} value={status}>{status}</option>)}</select></div><div className="table-wrap"><table><thead><tr><th>Receipt / route</th><th>Source &rarr; destination</th><th>ETA &middot; IST</th><th>Units / cost</th><th>Status</th></tr></thead><tbody>{receipts.map(r => <tr key={r.id}><td><strong>{r.id}</strong><small>{r.quote}</small></td><td>{name(r.source)}<small>&rarr; {name(r.location)}</small></td><td>{date(r.eta, true)}</td><td><strong>{r.units} units</strong><small>{money(r.cost)}</small></td><td><Badge tone={r.status === 'received' ? 'lime' : 'purple'}>{r.status}</Badge></td></tr>)}</tbody></table>{!receipts.length && <Empty title="No matching receipts">Choose another receipt status.</Empty>}</div></details></> : <Empty icon={Truck} title="No recovery transfers yet">Approve a recovery plan or record a manual warehouse transfer.</Empty>}
    </Panel>
    <AnimatePresence>{transferOpen && <Modal title="Record a manual transfer" close={() => setTransferOpen(false)}><form className="transfer-form inventory-modal-form" onSubmit={submit}><p className="muted">Commit warehouse stock to a shop. This records a simulated dispatch.</p><label>Warehouse route<select value={route} onChange={e => { setRoute(e.target.value); const q = quotes.find(q => q.id === e.target.value); setDestination(q?.destinations[0] || ''); }} aria-label="Warehouse route">{quotes.map(q => <option key={q.id} value={q.id}>{q.id} &middot; {name(q.source)}</option>)}</select></label><label>Receiving shop<select value={destination} onChange={e => setDestination(e.target.value)}>{quote?.destinations.map(id => <option key={id} value={id}>{name(id)}</option>)}</select></label><label>Whole units<input aria-label="Transfer units" aria-invalid={!!error} aria-describedby={error ? "transfer-validation" : undefined} type="number" min="1" max={max} step="1" required disabled={!max} value={units} onChange={e => setUnits(e.target.value)}/></label><div className="transfer-preview"><span>Available to dispatch <strong>{max} units</strong></span><span>Transfer cost <strong>{money(Math.max(0, Number(units) || 0) * (quote?.costPerUnit || 0))}</strong></span><span>Estimated arrival <strong>{quote ? date(quote.eta, true) : 'No route'}</strong></span></div>{!max && <p className="amber-text small-text">No stock, route capacity, or budget remains for this route.</p>}{error && <p id="transfer-validation" role="alert" className="inline-error">{error}</p>}<Button icon={ArrowUpRight} disabled={busy || !max}>Record dispatch</Button></form></Modal>}</AnimatePresence>
  </>;
}

type ForecastMethod = keyof typeof outlookData.aggregate;
function ForecastPage() {
  const [warehouse, setWarehouse] = useState('W1'), [product, setProduct] = useState('P08'), [period, setPeriod] = useState('30'), [method, setMethod] = useState<ForecastMethod>(outlookData.selected as ForecastMethod);
  const [view, setView] = useState<'demand' | 'network'>('demand');
  const key = `${warehouse}/${product}` as keyof typeof outlookData.observations;
  const history = outlookData.observations[key].slice(-Number(period));
  const forecasts = outlookData.candidate_forecasts[method][key];
  const rows = outlookData.lines.find(l => l.warehouse === warehouse && l.product === product)!.rows;
  const metrics = outlookData.per_series[key][method];
  const labels = [...history, ...forecasts].map(p => date(p.date));
  const productName = outlookData.products.find(p => p.id === product)?.name;
  const warehouseName = outlookData.warehouses.find(w => w.id === warehouse)?.name;
  const benchmarkMax = Math.max(...Object.values(outlookData.aggregate).map(score => score.mae));
  return <>
    <p className="forecast-scope-note">Grocery demand forecast &middot; separate from pickup operations &middot; snapshot through {date(outlookData.train_end)} {outlookData.train_end.slice(0, 4)}</p>
    <Panel><div className="forecast-filters">
      <label>Warehouse<select value={warehouse} onChange={e => setWarehouse(e.target.value)}>{outlookData.warehouses.map(w => <option key={w.id} value={w.id}>{w.name}</option>)}</select></label>
      <label>Product<select value={product} onChange={e => setProduct(e.target.value)}>{outlookData.products.map(p => <option key={p.id} value={p.id}>{p.id} &middot; {p.name}</option>)}</select></label>
      <label>Observed history<select value={period} onChange={e => setPeriod(e.target.value)}>{['14', '30', '90'].map(p => <option key={p} value={p}>Last {p} days</option>)}</select></label>
      <label>Compare forecast method<select value={method} onChange={e => setMethod(e.target.value as ForecastMethod)}>{Object.keys(outlookData.aggregate).map(m => <option key={m} value={m}>{m.replaceAll('-', ' ')}{m === outlookData.selected ? ' - operational model' : ''}</option>)}</select></label>
    </div></Panel>
    <div className="forecast-views" role="group" aria-label="Forecast views">
      <button className={view === 'demand' ? 'active' : ''} aria-pressed={view === 'demand'} onClick={() => setView('demand')}>Demand & stock</button>
      <button className={view === 'network' ? 'active' : ''} aria-pressed={view === 'network'} onClick={() => setView('network')}>Network & models</button>
    </div>
    {view === 'demand' ? <>
      <div className="metrics-grid three">
        <Metric label="Seven-day demand" value={rows.reduce((n, r) => n + r.demand, 0)} note="Operational model - whole units" icon={Activity}/>
        <Metric label="Projected unfilled" value={rows.reduce((n, r) => n + r.missed, 0)} note="Estimated shortage over seven days" icon={CircleAlert} tone="amber"/>
        <Metric label="Closing stock" value={rows.at(-1)?.closing || 0} note={`At end of ${date(outlookData.forecast_end)}`} icon={Box}/>
      </div>
      <Panel title={`${warehouseName} / ${productName}`} action={<Badge tone="purple">{Number(metrics.mae).toFixed(3)} MAE</Badge>}>
        <div className="forecast-chart"><LineChart points={[...history.map(h => ({ observed: h.actual_units })), ...forecasts.map(p => ({ predicted: p.predicted_units }))]} boundary={history.length} labels={labels} height={235}/></div>
        <div className="chart-legend"><span><i className="key lime"/>Observed units</span><span><i className="key purple"/>Comparison forecast</span><span className="legend-note">{Number(metrics.wape).toFixed(2)}% held-out WAPE</span></div>
        <p className="chart-explainer">The comparison selector changes this demand chart only. All inventory figures use {outlookData.selected.replaceAll('-', ' ')}.</p>
      </Panel>
      <div className="forecast-lower forecast-daily-charts">
        <Panel title="Daily demand fulfillment">
          <StackedColumnChart label="Projected daily served and unfilled demand" items={rows.map(r => ({ label: date(r.date), values: { served: r.served, unfilled: r.missed } }))} series={[{ key: 'served', label: 'Served', tone: 'teal' }, { key: 'unfilled', label: 'Unfilled', tone: 'peach' }]}/>
          <p className="chart-explainer">Each bar is the full daily demand: served units plus projected unfilled units.</p>
        </Panel>
        <Panel title="Stock & incoming supply">
          <GroupedBarChart label="Projected closing stock and estimated receipts by day" items={rows.map(r => ({ label: date(r.date), values: { stock: r.closing, receipts: r.arriving } }))} series={[{ key: 'stock', label: 'Closing stock', tone: 'teal' }, { key: 'receipts', label: 'Receipts', tone: 'violet' }]}/>
          <p className="chart-explainer">{rows.reduce((n, r) => n + r.arriving, 0)} estimated receipts across this window. Closing stock includes receipts and fulfilled demand.</p>
        </Panel>
      </div>
      <details className="forecast-data-details">
        <summary>Daily figures &middot; forecast &amp; inventory <Plus size={15}/></summary>
        <div className="table-wrap"><table><caption className="sr-only">Comparison forecasts and operational inventory for {warehouseName}, {productName}</caption><thead><tr><th>Date</th><th>Comparison</th><th>Opening</th><th>Receipts</th><th>Planned</th><th>Served</th><th>Unfilled</th><th>Closing</th></tr></thead><tbody>{rows.map((r, i) => <tr key={r.date}><td>{date(r.date)}</td><td>{forecasts[i].predicted_units.toFixed(2)}</td><td>{r.opening}</td><td>{r.arriving}</td><td>{r.demand}</td><td>{r.served}</td><td>{r.missed}</td><td>{r.closing}</td></tr>)}</tbody></table></div>
      </details>
    </> : <>
      <Panel title="Network shortage map" action={<Badge tone="muted">36 stock lines</Badge>}>
        <div className="shortage-map"><div className="map-header"><span>Warehouse / SKU</span>{outlookData.products.map(p => <span key={p.id} title={p.name}>{p.id}</span>)}</div>{outlookData.warehouses.map(w => <div className="map-row" key={w.id}><strong>{w.name}</strong>{outlookData.stockout_comparison.stock_lines.filter(l => l.warehouse === w.id).map(l => <button key={l.product} title={`${w.name} ${l.product}: ${l.forecast_missed} projected unfilled units`} className={`${l.forecast_missed ? 'shortage' : ''} ${warehouse === w.id && product === l.product ? 'selected' : ''}`} onClick={() => { setWarehouse(w.id); setProduct(l.product); }} aria-pressed={warehouse === w.id && product === l.product} aria-label={`${w.name} ${l.product}: ${l.forecast_missed} unfilled units`}>{l.forecast_missed || <Check size={12}/>}</button>)}</div>)}</div>
        <div className="forecast-map-explainer"><p className="chart-explainer">Each cell shows seven-day projected unfilled units. A check means no shortage. Select a stock line to inspect it.</p><Button variant="secondary" icon={ArrowRight} onClick={() => setView('demand')}>Explore {warehouse} / {product}</Button></div>
      </Panel>
      <Panel title="Model benchmark" action={<Badge tone="muted">MAE &middot; lower is better</Badge>}>
        <div className="benchmark">{Object.entries(outlookData.aggregate).map(([id, score]) => <button key={id} className={id === method ? 'selected' : ''} aria-pressed={id === method} onClick={() => setMethod(id as ForecastMethod)}><div><span>{id.replaceAll('-', ' ')}{id === outlookData.selected && <Check size={13}/>}</span><strong>{score.mae.toFixed(3)}</strong></div><Progress value={score.mae} max={benchmarkMax} tone={id === outlookData.selected ? 'lime' : 'purple'}/></button>)}</div>
        <p className="chart-explainer">756 held-out observations. Checkmark: operational model. Selecting another method changes the comparison forecast only. This retrospective benchmark is not independent retailer validation.</p>
      </Panel>
    </>}
    <details className="forecast-data-details forecast-sources"><summary>Source data & assumptions <Plus size={15}/></summary>
      <ForecastDetails warehouse={warehouse} product={product} period={period}/>
      <div className="forecast-evidence-copy"><p>{outlookData.protocol}</p><p>{outlookData.historical_records.toLocaleString()} observations &middot; {outlookData.history_days} days &middot; {outlookData.series_count} series. Forecasts are estimates; uncertainty intervals are unavailable. This snapshot uses the existing Python projection.</p></div>
    </details>
  </>;
}

function SupplierDeliveries({ state, name }: Pick<Context, 'state' | 'name'>) {
  const shops = state.scenario.locations.filter(l => l.kind === 'shop' && state.scenario.deliveries.some(d => d.location === l.id));
  return <Panel title="Supplier inbound units">
    <StackedBarChart label="Original supplier units by receiving shop, active or cancelled" items={shops.map(l => { const deliveries = state.scenario.deliveries.filter(d => d.location === l.id); return { label: l.name, values: { active: deliveries.filter(d => !deliveryCancelled(d, state.scenario, state.cancelled)).reduce((n, d) => n + d.units, 0), cancelled: deliveries.filter(d => deliveryCancelled(d, state.scenario, state.cancelled)).reduce((n, d) => n + d.units, 0) } }; })} series={[{ key: 'active', label: 'Active commitments', tone: 'teal' }, { key: 'cancelled', label: 'Cancelled', tone: 'peach' }]}/>
    <details className="inventory-details"><summary>Supplier delivery schedule &middot; {state.scenario.deliveries.length} records <Plus size={16}/></summary><div className="table-wrap"><table><thead><tr><th>Purchase order</th><th>Supplier / destination</th><th>Dispatch &middot; IST</th><th>Arrival &middot; IST</th><th>Units</th><th>Status</th></tr></thead><tbody>{state.scenario.deliveries.map(d => { const paused = deliveryCancelled(d, state.scenario, state.cancelled); return <tr key={d.id}><td><strong>{d.id}</strong></td><td>{d.supplier}<small>{name(d.location)}</small></td><td>{date(d.dispatch, true)}</td><td>{date(d.eta, true)}</td><td>{d.units}</td><td><Badge tone={paused ? 'amber' : 'lime'}>{paused ? 'Cancelled' : d.status}</Badge></td></tr>; })}</tbody></table></div></details>
  </Panel>;
}

function ForecastDetails({ warehouse, product, period }: { warehouse: string; product: string; period: string }) {
  const key = `${warehouse}/${product}` as keyof typeof outlookData.observations;
  const history = outlookData.observations[key].slice(-Number(period));
  const orders = outlookData.deliveries.filter(d => d.order.warehouse === warehouse);
  return <><details className="forecast-data-details"><summary>Observed history behind this chart · {history.length} days <Plus size={15}/></summary><p>Actual organizer observations for {warehouse}/{product}. These values are not forecasts.</p><div className="table-wrap"><table><thead><tr><th>Observed date</th><th>Actual units</th></tr></thead><tbody>{history.map(h => <tr key={h.date}><td>{date(h.date)} {h.date.slice(0, 4)}</td><td>{h.actual_units}</td></tr>)}</tbody></table></div></details><details className="forecast-data-details"><summary>Warehouse purchase orders · {orders.length} records <Plus size={15}/></summary><p>Estimated receipt timing uses the existing supplier pause and lead-time rules. In-transit receipts remain counted.</p><div className="table-wrap"><table><thead><tr><th>Order / SKU</th><th>Supplier</th><th>Units</th><th>Fixture status</th><th>Arrival basis</th><th>Projection</th></tr></thead><tbody>{orders.map(d => <tr key={d.order.code}><td><strong>{d.order.code}</strong><small>{d.order.product}</small></td><td>{d.order.supplier}</td><td>{d.order.units}</td><td>{d.order.status}</td><td>{d.arrival_basis}<small>{d.order.eta || (d.day ? `Scenario day ${d.day}` : 'No receipt in window')}</small></td><td><Badge tone={d.note === 'Dispatch held' ? 'amber' : d.note === 'Due in window' ? 'lime' : 'muted'}>{d.note}</Badge></td></tr>)}</tbody></table></div></details></>;
}

function HistoryPage({ state, name, navigate }: Context) {
  const [filter, setFilter] = useState('all'), [selected, setSelected] = useState<string | null>(null);
  const decisions = state.decisions.slice().reverse().filter(d => filter === 'all' || decisionStatus(d, state) === filter);
  const outcomes = [{ label: 'Decisions', values: {
    approved: state.decisions.filter(d => decisionStatus(d, state) === 'approved').length,
    completed: state.decisions.filter(d => decisionStatus(d, state) === 'completed').length,
    rejected: state.decisions.filter(d => decisionStatus(d, state) === 'rejected').length,
  } }];
  return <>{state.decisions.length > 0 && <Panel title="Decision outcomes"><StackedBarChart label="Recorded decision outcomes" items={outcomes} unit="decisions" series={[{ key: 'approved', label: 'In progress', tone: 'violet' }, { key: 'completed', label: 'Completed', tone: 'teal' }, { key: 'rejected', label: 'Rejected', tone: 'muted' }]}/></Panel>}
    <Panel title="The decision trail" action={<select aria-label="Decision status" value={filter} onChange={e => setFilter(e.target.value)}><option value="all">All decisions</option><option value="approved">Approved</option><option value="completed">Completed</option><option value="rejected">Rejected</option></select>}><div className="decision-list">{decisions.map(d => { const status = decisionStatus(d, state), tasks = state.tasks.filter(t => t.decisionId === d.id), done = tasks.filter(t => taskStatus(t, state) === 'completed').length; return <article className="decision-card" key={d.id}><div className="decision-row"><span className={`task-icon ${status === 'rejected' ? 'purple' : ''}`}><History size={19}/></span><div><h3>{d.id} <span>· {d.type === 'manual' ? 'Manual transfer' : d.protectedOrderId ? `Protect ${d.protectedOrderId}` : 'Most pickups · lowest cost'}</span></h3><p>Scenario revision {d.revision} · {d.plan ? `${d.plan.coveredCount}/${d.plan.totalOrders} projected covered at decision` : 'Warehouse dispatch record'}</p></div><Badge tone={status === 'rejected' ? 'muted' : 'lime'}>{status}</Badge><strong>{d.plan ? money(d.plan.spend) : money(state.dispatches.filter(r => r.decisionId === d.id).reduce((n, r) => n + r.cost, 0))}</strong><button className="icon-button" aria-label={`Expand ${d.id}`} aria-expanded={selected === d.id} onClick={() => setSelected(selected === d.id ? null : d.id)}><ChevronDown size={17}/></button></div>{status !== 'rejected' && <div className="decision-progress"><Progress value={done} max={tasks.length}/><span>{done}/{tasks.length} tasks complete</span></div>}{selected === d.id && <div className="decision-expanded">{d.plan?.allocations.map((a, i) => <div className="allocation" key={i}><Truck size={17}/><div><strong>{a.units} units · {name(a.source)} → {name(a.location)}</strong><span>{a.quote} · {date(a.eta, true)} IST · {money(a.cost)}</span></div></div>)}<p className="muted">Unresolved at decision: {d.plan?.missedOrderIds.join(', ') || (d.plan ? 'None' : 'Not applicable to a manual dispatch')}</p><p className="info-note">These are the original decision outcomes. Current coverage may have changed since approval.</p>{status !== 'rejected' && <Button variant="secondary" icon={ArrowRight} onClick={() => navigate('tasks')}>Open team tasks</Button>}</div>}</article>; })}</div>{!decisions.length && <Empty icon={History} title="Your next decision starts the story.">Approved and rejected plans appear here, connected to their execution tasks.</Empty>}</Panel></>;
}

function Modal({ title, close, children }: { title: string; close: () => void; children: React.ReactNode }) {
  const ref = useRef<HTMLDivElement>(null), returnFocus = useRef<HTMLElement | null>(null), titleId = useId();
  const reduced = useReducedMotion();
  useEffect(() => {
    returnFocus.current = document.activeElement as HTMLElement;
    const root = document.getElementById('root'), wasInert = root?.inert;
    if (root) root.inert = true;
    ref.current?.focus();
    const handler = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); close(); }
      if (e.key === 'Tab') {
        const items = ref.current?.querySelectorAll<HTMLElement>('button:not(:disabled), a[href], input:not(:disabled), select:not(:disabled), [tabindex="0"]');
        if (!items?.length) return;
        const first = items[0], last = items[items.length - 1];
        if (e.shiftKey && (document.activeElement === first || document.activeElement === ref.current)) { e.preventDefault(); last.focus(); }
        else if (!e.shiftKey && (document.activeElement === last || document.activeElement === ref.current)) { e.preventDefault(); first.focus(); }
      }
    };
    document.addEventListener('keydown', handler, true);
    return () => { document.removeEventListener('keydown', handler, true); if (root) root.inert = wasInert || false; if (returnFocus.current?.isConnected) returnFocus.current.focus(); };
  }, []);
  return createPortal(<motion.div className="modal-backdrop" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: reduced ? 0 : .16 }} onClick={e => { if (e.target === e.currentTarget) close(); }}><motion.div ref={ref} tabIndex={-1} role="dialog" aria-modal="true" aria-labelledby={titleId} className="modal" initial={{ opacity: reduced ? 1 : 0, y: reduced ? 0 : 12, scale: reduced ? 1 : .985 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: reduced ? 0 : 6, scale: reduced ? 1 : .99 }} transition={{ duration: reduced ? 0 : .2, ease }}><div className="modal-heading"><button className="icon-button" aria-label="Close dialog" onClick={close}><X size={20}/></button><h2 id={titleId}>{title}</h2></div><div className="modal-content">{children}</div></motion.div></motion.div>, document.body);
}
