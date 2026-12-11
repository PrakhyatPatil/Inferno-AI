import React, { useState, useMemo, useEffect } from 'react';
import { useDesk } from '../context/DeskContext.jsx';
import { format } from '../utils/format.js';

function Tooltip({ x, y, children, visible }) {
  if (!visible) return null;
  return (
    <g transform={`translate(${x}, ${y - 40})`}>
      <rect x="-80" y="-30" width="160" height="auto" rx="4" fill="var(--ink)" opacity="0.95" />
      <text x="0" y="-10" fill="white" textAnchor="middle" fontSize="12" fontFamily="system-ui">
        {children}
      </text>
    </g>
  );
}

export default function DemandForecastChart() {
  const { evidence, state, scenario } = useDesk();
  const [hoveredPoint, setHoveredPoint] = useState(null);

  if (!evidence || !evidence.series || !scenario) {
    return (
      <section className="panel" aria-label="Demand forecast">
        <h2 className="panel-title">Demand forecast</h2>
        <p className="empty">Model training pending. Run <code>python plan.py</code> to generate forecast.</p>
      </section>
    );
  }

  const seriesKey = `${state.selectedWarehouse || ''},${state.selectedProduct || ''}`;
  const seriesData = evidence.series?.[seriesKey];

  if (!seriesData || !seriesData.history || !seriesData.predictions) {
    return (
      <section className="panel" aria-label="Demand forecast">
        <h2 className="panel-title">Demand forecast</h2>
        <p className="empty">No forecast data for selected series.</p>
      </section>
    );
  }

  const history = seriesData.history;
  const predictions = seriesData.predictions[state.demandMethod] || [];
  const methodName = state.demandMethod;

  // SVG dimensions
  const width = 600;
  const height = 300;
  const margin = { top: 20, right: 80, bottom: 40, left: 60 };
  const innerWidth = width - margin.left - margin.right;
  const innerHeight = height - margin.top - margin.bottom;

  // Combine all data for scaling
  const allValues = [...history.map(d => d.units), ...predictions.map(d => d.predicted)];
  const maxValue = Math.max(...allValues, 1);
  const minValue = Math.min(...allValues, 0);

  // Find forecast start index
  const forecastStartDate = scenario.start ? new Date(scenario.start + '+05:30') : null;
  const forecastStartIndex = history.findIndex(d => new Date(d.date + '+05:30') >= forecastStartDate);

  const xScale = (i) => margin.left + (i / (history.length + predictions.length - 1)) * innerWidth;
  const yScale = (val) => margin.top + innerHeight - ((val - minValue) / (maxValue - minValue)) * innerHeight;

  // Generate line paths
  const historyPath = useMemo(() => {
    const points = history.map((d, i) => `${xScale(i)},${yScale(d.units)}`);
    return `M ${points.join(' L ')}`;
  }, [history]);

  const forecastPath = useMemo(() => {
    const startIdx = history.length - 1;
    const points = [{ x: xScale(startIdx), y: yScale(history[history.length - 1].units) }];
    predictions.forEach((d, i) => {
      points.push({ x: xScale(startIdx + 1 + i), y: yScale(d.predicted) });
    });
    return `M ${points.map(p => `${p.x},${p.y}`).join(' L ')}`;
  }, [history, predictions]);

  // Reduced motion check
  const [reducedMotion, setReducedMotion] = useState(false);
  useEffect(() => {
    const mediaQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    setReducedMotion(mediaQuery.matches);
    const handler = (e) => setReducedMotion(e.matches);
    mediaQuery.addEventListener('change', handler);
    return () => mediaQuery.removeEventListener('change', handler);
  }, []);

  // All points for hover
  const allPoints = useMemo(() => {
    const points = [];
    history.forEach((d, i) => {
      points.push({
        x: xScale(i),
        y: yScale(d.units),
        date: d.date,
        value: d.units,
        type: 'observed',
        index: i,
      });
    });
    predictions.forEach((d, i) => {
      points.push({
        x: xScale(history.length + i),
        y: yScale(d.predicted),
        date: d.date,
        value: d.predicted,
        type: 'forecast',
        index: i,
      });
    });
    return points;
  }, [history, predictions]);

  return (
    <section className="panel" aria-label="Demand forecast">
      <h2 className="panel-title">Demand forecast — {methodName}</h2>
      <div className="table-scroll" style={{ overflow: 'visible' }}>
        <svg
          width={width}
          height={height}
          viewBox={`0 0 ${width} ${height}`}
          role="img"
          aria-label={`Demand forecast using ${methodName}`}
          onMouseMove={e => {
            const rect = e.target.getBoundingClientRect();
            const x = e.clientX - rect.left;
            const y = e.clientY - rect.top;
            const closest = allPoints.reduce((prev, curr) => {
              const prevDist = Math.hypot(prev.x - x, prev.y - y);
              const currDist = Math.hypot(curr.x - x, curr.y - y);
              return currDist < prevDist ? curr : prev;
            }, allPoints[0]);
            if (closest && Math.hypot(closest.x - x, closest.y - y) < 20) {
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
            const idx = Math.round(i * (history.length + predictions.length - 1) / 4);
            const point = allPoints[idx];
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

          {/* Forecast start marker */}
          {forecastStartIndex >= 0 && (
            <line
              x1={xScale(forecastStartIndex)}
              y1={margin.top}
              x2={xScale(forecastStartIndex)}
              y2={margin.top + innerHeight}
              stroke="var(--risk-line)"
              strokeWidth={2}
              strokeDasharray="5,5"
            />
          )}

          {/* History line (solid) */}
          <path
            d={historyPath}
            fill="none"
            stroke="var(--ink)"
            strokeWidth={2}
            strokeLinecap="round"
            strokeLinejoin="round"
            opacity={0.8}
          />

          {/* Forecast line (dashed) */}
          <path
            d={forecastPath}
            fill="none"
            stroke="var(--action)"
            strokeWidth={2}
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeDasharray="8,4"
            style={reducedMotion ? { transition: 'none' } : {}}
          />

          {/* Data points */}
          {allPoints.map((point, i) => {
            const isHovered = hoveredPoint && hoveredPoint.index === point.index && hoveredPoint.type === point.type;
            const color = point.type === 'observed' ? 'var(--ink)' : 'var(--action)';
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
                  {point.date} · {point.type} · {point.value} units
                </Tooltip>
              </g>
            );
          })}

          {/* Legend */}
          <g transform={`translate(${margin.left + innerWidth + 20}, ${margin.top})`}>
            <g transform="translate(0, 0)">
              <line x1={0} y1={0} x2={20} y2={0} stroke="var(--ink)" strokeWidth={2} />
              <text x={25} y={4} fill="var(--ink)" fontSize="11">Observed</text>
            </g>
            <g transform="translate(0, 20)">
              <line x1={0} y1={0} x2={20} y2={0} stroke="var(--action)" strokeWidth={2} strokeDasharray="8,4" />
              <text x={25} y={4} fill="var(--ink)" fontSize="11">Forecast ({methodName})</text>
            </g>
            <g transform="translate(0, 40)">
              <line x1={0} y1={0} x2={20} y2={0} stroke="var(--risk-line)" strokeWidth={2} strokeDasharray="5,5" />
              <text x={25} y={4} fill="var(--ink-muted)" fontSize="11">Forecast start</text>
            </g>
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
                <th scope="col">Observed (units)</th>
                <th scope="col">Forecast (units)</th>
                <th scope="col">Type</th>
              </tr>
            </thead>
            <tbody>
              {history.map((d, i) => (
                <tr key={i}>
                  <td data-label="Date">{d.date}</td>
                  <td data-label="Observed (units)" className="number">{d.units}</td>
                  <td data-label="Forecast (units)" className="number">—</td>
                  <td data-label="Type">Observed</td>
                </tr>
              ))}
              {predictions.map((d, i) => (
                <tr key={i}>
                  <td data-label="Date">{d.date}</td>
                  <td data-label="Observed (units)" className="number">—</td>
                  <td data-label="Forecast (units)" className="number">{d.predicted.toFixed(1)}</td>
                  <td data-label="Type">Forecast</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </section>
  );
}