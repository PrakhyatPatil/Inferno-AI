import { useEffect, useRef, useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';

type Tone = 'teal' | 'violet' | 'peach' | 'muted';
interface Series { key: string; label: string; tone?: Tone }
interface Item { label: string; values: Record<string, number> }
interface Props { label: string; items: Item[]; series: Series[]; unit?: string }
const amount = (n: number) => new Intl.NumberFormat('en-IN', { maximumFractionDigits: 2 }).format(n);
const value = (item: Item, key: string) => Math.max(0, item.values[key] || 0);
function Legend({ series }: { series: Series[] }) {
  return <div className="visual-legend">{series.map(s => <span key={s.key}><i className={`visual-key ${s.tone || 'teal'}`} />{s.label}</span>)}</div>;
}

export function StackedBarChart({ label, items, series, unit = 'units' }: Props) {
  const reduced = useReducedMotion();
  const max = Math.max(1, ...items.map(item => series.reduce((sum, s) => sum + value(item, s.key), 0)));
  const summary = items.map(item => `${item.label}: ${series.map(s => `${s.label} ${amount(value(item, s.key))}`).join(', ')} ${unit}`).join('; ');
  return <figure className="visual-chart stacked-chart" aria-label={label}>
    <div className="stacked-rows" role="img" aria-label={`${label}. ${summary}`}>
      {items.map((item, i) => <div className="stacked-row" key={`${item.label}-${i}`}>
        <div className="stacked-label"><span>{item.label}</span><strong>{amount(series.reduce((n, s) => n + value(item, s.key), 0))}<small> {unit}</small></strong></div>
        <div className="stacked-track">{series.map(s => <motion.span key={s.key} className={`visual-fill ${s.tone || 'teal'}`} initial={false} animate={{ width: `${value(item, s.key) / max * 100}%` }} transition={{ duration: reduced ? 0 : .3 }} title={`${s.label}: ${amount(value(item, s.key))} ${unit}`} />)}</div>
        <div className="stacked-values">{series.map(s => <span key={s.key}>{s.label} <b>{amount(value(item, s.key))}</b></span>)}</div>
      </div>)}
      {!items.length && <p className="chart-empty">No data to display.</p>}
    </div>
    <Legend series={series} />
  </figure>;
}

export function GroupedBarChart({ label, items, series, unit = 'units', stacked = false }: Props & { stacked?: boolean }) {
  const reduced = useReducedMotion();
  const scroll = useRef<HTMLDivElement>(null), [scrollable, setScrollable] = useState(false);
  useEffect(() => {
    if (!scroll.current) return;
    const el = scroll.current;
    const update = () => setScrollable(el.scrollWidth > el.clientWidth + 1);
    const observer = new ResizeObserver(update);
    observer.observe(el); if (el.firstElementChild) observer.observe(el.firstElementChild);
    update(); return () => observer.disconnect();
  }, [items.length]);
  const max = Math.max(1, ...items.map(item => stacked ? series.reduce((n, s) => n + value(item, s.key), 0) : Math.max(...series.map(s => value(item, s.key)))));
  // Whole-unit ticks keep inventory counts easy to read.
  const ceiling = Math.ceil(max / 4) * 4;
  const summary = items.map(item => `${item.label}: ${series.map(s => `${s.label} ${amount(value(item, s.key))}`).join(', ')} ${unit}`).join('; ');
  return <figure className="visual-chart grouped-chart" aria-label={label}>
    <div ref={scroll} className="column-chart-scroll" tabIndex={scrollable ? 0 : undefined} role={scrollable ? 'region' : undefined} aria-label={scrollable ? `${label}, scroll horizontally to see all dates` : undefined}>
      <div className="column-chart" role="img" aria-label={`${label}. ${summary}`} style={{ minWidth: `${Math.max(240, items.length * 62)}px` }}>
        <div className="column-grid" aria-hidden="true">{[1, .75, .5, .25, 0].map(f => <div key={f}><span>{amount(ceiling * f)}</span><i /></div>)}</div>
        <div className="column-groups">{items.map((item, i) => <div className="column-group" key={`${item.label}-${i}`}>
          <div className="column-series">{stacked ? <div className="column-stack" style={{ height: `${series.reduce((n, s) => n + value(item, s.key), 0) / ceiling * 100}%` }}><span className="column-stack-total">{amount(series.reduce((n, s) => n + value(item, s.key), 0))}</span>{series.map(s => <motion.span key={s.key} className={`column-stack-segment visual-fill ${s.tone || 'teal'}`} initial={false} animate={{ height: `${value(item, s.key) / (series.reduce((n, s) => n + value(item, s.key), 0) || 1) * 100}%` }} transition={{ duration: reduced ? 0 : .3 }} title={`${item.label} · ${s.label}: ${amount(value(item, s.key))} ${unit}`}/>)}</div> : series.map(s => <motion.div key={s.key} className={`column-bar visual-fill ${s.tone || 'teal'}`} initial={false} animate={{ height: `${value(item, s.key) / ceiling * 100}%` }} transition={{ duration: reduced ? 0 : .3 }} title={`${item.label} · ${s.label}: ${amount(value(item, s.key))} ${unit}`}><span>{amount(value(item, s.key))}</span></motion.div>)}</div>
          <span className="column-label">{item.label}</span>
        </div>)}</div>
      </div>
    </div>
    <Legend series={series} />
  </figure>;
}

export function StackedColumnChart(props: Props) { return <GroupedBarChart {...props} stacked/>; }
