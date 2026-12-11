import React, { useState, useMemo, useEffect } from 'react';
import { useDesk } from '../context/DeskContext.jsx';
import { format, when } from '../utils/format.js';

function Tooltip({ x, y, children, visible }) {
  if (!visible) return null;
  return (
    <g transform={`translate(${x}, ${y - 60})`}>
      <rect x="-100" y="-50" width="200" height="auto" rx="4" fill="var(--ink)" opacity="0.95" />
      <text x="0" y="-30" fill="white" textAnchor="middle" fontSize="12" fontFamily="system-ui">
        {children}
      </text>
    </g>
  );
}

export default function InventoryProjectionChart() {
  const { evidence, state, scenario, network } = useDesk();
  const [hoveredPoint, setHoveredPoint] = useState(null);

  if (!evidence || !scenario || !network) {
    return (
      <section className="panel" aria-label="Inventory projection">
        <h2 className="panel-title">Inventory projection</h2>
        <p className="empty">Model training pending. Run <code>python plan.py</code> to generate forecast.</p>
      </section>
    );
  }

  // Get the projection for selected series
  const seriesKey = `${state.selectedWarehouse || ''},${state.selectedProduct || ''}`;
  const projection = evidence.projections?.[seriesKey];

  if (!projection || !projection.days) {
    return (
      <section className="panel" aria-label="Inventory projection">
        <h2 className="panel-title">Inventory projection</h2>
        <p className="empty">No projection data for selected series.</p>
      </section>
    );
  }

  const days = projection.days;
  const maxValue = Math.max(...days.map(d => Math.max(d.opening, d.opening + d.arriving, d.demand, d.closing)), 1);

  // SVG dimensions
  const width = 600;
  const height = 300;
  const margin = { top: 20, right: 120, bottom: 40, left: 60 };
  const innerWidth = width - margin.left - margin.right;
  const innerHeight = height - margin.top - margin.bottom;

  const xScale = (i) => margin.left + (i / (days.length - 1)) * innerWidth;
  const yScale = (val) => margin.top + innerHeight - (val / maxValue) * innerHeight;

  // Generate stacked area paths
  const areas = useMemo(() => {
    const areaData = {
      opening: days.map((d, i) => ({ x: xScale(i), y: yScale(d.opening) })),
      arriving: days.map((d, i) => ({ x: xScale(i), y: yScale(d.opening + d.arriving) })),
      demand: days.map((d, i) => ({ x: xScale(i), y: yScale(Math.max(0, d.opening + d.arriving - d.demand)) })),
      served: days.map((d, i) => ({ x: xScale(i), y: yScale(d.served) })),
      missed: days.map((d, i) => ({ x: xScale(i), y: yScale(0) })),
      closing: days.map((d, i) => ({ x: xScale(i), y: yScale(d.closing) })),
    };

    const makePath = (top, bottom) => {
      const topPath = top.map(p => `${p.x},${p.y}`).join(' L ');
      const bottomPath = [...bottom].reverse().map(p => `${p.x},${p.y}`).join(' L ');
      return `M ${topPath} L ${bottomPath} Z`;
    };

    return {
      arriving: makePath(areaData.arriving, areaData.opening),
      demand: makePath(areaData.demand, areaData.arriving),
      served: makePath(areaData.served, areaData.demand),
      missed: makePath(areaData.missed, areaData.served),
      closing: makePath(areaData.closing, areaData.served),
    };
  }, [days]);

  // All points for hover
  const allPoints = useMemo(() => {
    const points = [];
    days.forEach((d, i) => {
      const x = xScale(i);
      points.push({ x, y: yScale(d.opening), label: 'Opening', value: d.opening, day: i, date: d.date });
      points.push({ x, y: yScale(d.opening + d.arriving), label: 'Arriving', value: d.arriving, day: i, date: d.date });
      points.push({ x, y: yScale(d.demand), label: 'Demand', value: d.demand, day: i, date: d.date });
      points.push({ x, y: yScale(d.served), label: 'Served', value: d.served, day: i, date: d.date });
      points.push({ x, y: yScale(d.missed), label: 'Missed', value: d.missed, day: i, date: d.date });
      points.push({ x, y: yScale(d.closing), label: 'Closing', value: d.closing, day: i, date: d.date });
    });
    return points;
  }, [days]);

  // Reduced motion check
  const [reducedMotion, setReducedMotion] = useState(false);
  useEffect(() => {
    const mediaQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    setReducedMotion(mediaQuery.matches);
    const handler = (e) => setReducedMotion(e.matches);
    mediaQuery.addEventListener('change', handler);
    return () => mediaQuery.removeEventListener('change', handler);
  }, []);

  return (
    <section className="panel" aria-label="Inventory projection">
      <h2 className="panel-title">Inventory projection</h2>
      <div className="table-scroll" style={{ overflow: 'visible' }}>
        <svg
          width={width}
          height={height}
          viewBox={`0 0 ${width} ${height}`}
          role="img"
          aria-label="Inventory projection showing stock levels over time"
          onMouseMove={e => {
            const rect = e.target.getBoundingClientRect();
            const x = e.clientX - rect.left;
            const y = e.clientY - rect.top;
            const closest = allPoints.reduce((prev, curr) => {
              const prevDist = Math.hypot(prev.x - x, prev.y - y);
              const currDist = Math.hypot(curr.x - x, curr.y - y);
              return currDist < prevDist ? curr : prev;
            }, allPoints[0]);
            if (closest && Math.hypot(closest.x - x, closest.y - y) < 25) {
              setHoveredPoint(closest);
            } else {
              setHoveredPoint(null);
            }
          }}
          onMouseLeave={() => setHoveredPoint(null)}
        >
          {/* Grid */}
          <defs>
            <pattern id="grid" width="10" height="10" patternUnits="userSpaceOnUse">
              <path d="M 10 0 L 0 0 0 10" fill="none" stroke="var(--line)" strokeWidth="0.5" />
            </pattern>
          </defs>
          <rect x={margin.left} y={margin.top} width={innerWidth} height={innerHeight} fill="url(#grid)" />

          {/* Y-axis */}
          <line
            x1={margin.left}
            y1={margin.top}
            x2={margin.left}
            y2={margin.top + innerHeight}
            stroke="var(--line)"
            strokeWidth="1"
          />
          {[0, maxValue / 2, maxValue].forEach((val, i) => (
            <text
              key={i}
              x={margin.left - 10}
              y={yScale(val) + 4}
              fill="var(--ink-muted)"
              fontSize="11"
              fontFamily="var(--font-mono)"
              textAnchor="end"
            >
              {Math.round(val)}
            </text>
          ))}

          {/* X-axis */}
          <line
            x1={margin.left}
            y1={margin.top + innerHeight}
            x2={margin.left + innerWidth}
            y2={margin.top + innerHeight}
            stroke="var(--line)"
            strokeWidth="1"
          />
          {Array.from({ length: 5 }, (_, i) => {
            const idx = Math.round(i * (days.length - 1) / 4);
            const point = allPoints.find(p => p.day === idx);
            if (!point) return null;
            return (
              <text
                key={idx}
                x={point.x}
                y={margin.top + innerHeight + 20}
                fill="var(--ink-muted)"
                fontSize="11"
                fontFamily="var(--font-mono)"
                textAnchor="middle"
              >
                {point.date.split('-')[2]} {point.date.split('-')[1]}
              </text>
            );
          })}

          {/* Stacked areas (bottom to top) */}
          <path
            d={areas.closing}
            fill="var(--ok-fill)"
            opacity={0.6}
            stroke="var(--ok-line)"
            strokeWidth={1}
          />
          <path
            d={areas.missed}
            fill="var(--risk-fill)"
            opacity={0.8}
            stroke="var(--risk-line)"
            strokeWidth={1}
          />
          <path
            d={areas.served}
            fill="var(--ok-fill)"
            opacity={0.5}
            stroke="var(--ok-line)"
            strokeWidth={1}
          />
          <path
            d={areas.demand}
            fill="var(--ink)"
            opacity={0.15}
          />
          <path
            d={areas.arriving}
            fill="var(--action)"
            opacity={0.2}
          />

          {/* Closing stock line */}
          <path
            d={`M ${days.map((d, i) => `${xScale(i)},${yScale(d.closing)}`).join(' L ')}`}
            fill="none"
            stroke="var(--ink)"
            strokeWidth={2}
            strokeLinecap="round"
            strokeLinejoin="round"
          />

          {/* Data points for hover */}
          {allPoints.map((point, i) => {
            const isHovered = hoveredPoint && hoveredPoint.day === point.day && hoveredPoint.label === point.label;
            const color = point.label === 'Missed' ? 'var(--risk-line)' : point.label === 'Opening' ? 'var(--action)' : 'var(--ink)';
            return (
              <g key={i}>
                <circle
                  cx={point.x}
                  cy={point.y}
                  r={isHovered ? 6 : 4}
                  fill={color}
                  stroke="white"
                  strokeWidth={2}
                />
                <Tooltip
                  x={point.x}
                  y={point.y}
                  visible={isHovered}
                >
                  {point.date} · {point.label} · {point.value} units
                </Tooltip>
              </g>
            );
          })}

          {/* Legend */}
          <g transform={`translate(${margin.left + innerWidth + 20}, ${margin.top})`}>
            {[
              { label: 'Closing stock', color: 'var(--ink)', type: 'line' },
              { label: 'Missed (shortage)', color: 'var(--risk-fill)', type: 'fill' },
              { label: 'Served', color: 'var(--ok-fill)', type: 'fill' },
              { label: 'Demand', color: 'var(--ink)', opacity: 0.15, type: 'fill' },
              { label: 'Arriving', color: 'var(--action)', opacity: 0.2, type: 'fill' },
            ].map((item, i) => (
              <g key={item.label} transform={`translate(0, ${i * 20})`}>
                {item.type === 'line' ? (
                  <line x1={0} y1={0} x2={20} y2={0} stroke={item.color} strokeWidth={2} />
                ) : (
                  <rect x={0} y={-5} width={20} height={10} fill={item.color} opacity={item.opacity || 0.5} />
                )}
                <text x={25} y={4} fill="var(--ink)" fontSize="11">{item.label}</text>
              </g>
            ))}
          </g>
        </svg>
      </div>

      {/* Accessible table fallback */}
      <details style={{ marginTop: '16px' }}>
        <summary style={{ cursor: 'pointer', fontWeight: 600 }}>View as table</summary>
        <div className="table-scroll" style={{ marginTop: '12px' }}>
          <table>
            <thead>
              <tr>
                <th scope="col">Date</th>
                <th scope="col">Opening</th>
                <th scope="col">Arriving</th>
                <th scope="col">Demand</th>
                <th scope="col">Served</th>
                <th scope="col">Missed</th>
                <th scope="col">Closing</th>
              </tr>
            </thead>
            <tbody>
              {days.map((d, i) => (
                <tr key={i} style={{ backgroundColor: d.missed > 0 ? 'var(--risk-fill)' : '' }}>
                  <td data-label="Date">{d.date}</td>
                  <td data-label="Opening" className="number">{d.opening}</td>
                  <td data-label="Arriving" className="number">{d.arriving}</td>
                  <td data-label="Demand" className="number">{d.demand}</td>
                  <td data-label="Served" className="number">{d.served}</td>
                  <td data-label="Missed" className="number">{d.missed}</td>
                  <td data-label="Closing" className="number">{d.closing}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </section>
  );
}