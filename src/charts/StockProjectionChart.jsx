import React, { useState, useMemo, useEffect } from 'react';
import { useDesk } from '../context/DeskContext.jsx';
import { computePickupBoard, timelineDays } from '../utils/planScenario.js';
import { format, when } from '../utils/format.js';

// Marker components for different event types
function OpeningMarker({ x, y, size = 6 }) {
  return <circle cx={x} cy={y} r={size} fill="var(--action)" />;
}

function ArrivalMarker({ x, y, size = 7 }) {
  return (
    <polygon
      points={`${x},${y - size} ${x + size * 0.866},${y + size * 0.5} ${x - size * 0.866},${y + size * 0.5}`}
      fill="var(--ok-line)"
    />
  );
}

function DispatchMarker({ x, y, size = 7 }) {
  return (
    <polygon
      points={`${x - size},${y - size} ${x + size},${y - size} ${x},${y + size}`}
      fill="var(--risk-line)"
    />
  );
}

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

export default function StockProjectionChart() {
  const { scenario, state, warehouses, name } = useDesk();
  const [hoveredPoint, setHoveredPoint] = useState(null);

  if (!scenario || !warehouses.length) {
    return (
      <section className="panel" aria-label="Stock projection">
        <h2 className="panel-title">Stock projection</h2>
        <p className="empty">No warehouse data available.</p>
      </section>
    );
  }

  // Compute stock projection for each warehouse
  const projectionData = useMemo(() => {
    const dayMs = 86_400_000;
    const start = Date.parse(scenario.start + 'T00:00Z');
    const days = timelineDays(scenario, computePickupBoard(scenario, state.cancelled, state.dispatches));
    const board = computePickupBoard(scenario, state.cancelled, state.dispatches);

    return warehouses.map(warehouse => {
      const stock = new Map(scenario.locations.map(l => [l.id, l.stock]));
      const deliveries = scenario.deliveries.filter(d => {
        if (state.cancelled && d.supplier === scenario.supplier && d.status === 'scheduled') {
          const dispatch = Date.parse(d.dispatch.slice(0, 10) + 'T00:00Z');
          const daysSinceStart = (dispatch - start) / dayMs;
          return !(daysSinceStart >= 0 && daysSinceStart < scenario.days);
        }
        return true;
      });
      const arrivals = [...deliveries, ...state.dispatches].sort((a, b) => a.eta.localeCompare(b.eta));
      const orders = [...scenario.orders].filter(o => o.location === warehouse.id).sort((a, b) => a.due.localeCompare(b.due) || a.id.localeCompare(b.id));

      let receipt = 0;
      const data = [];

      for (let offset = 0; offset < scenario.days; offset++) {
        const dayDate = new Date(start + offset * dayMs);
        const dayStr = dayDate.toISOString().slice(0, 10);

        // Process arrivals
        while (receipt < arrivals.length && arrivals[receipt].eta.slice(0, 10) <= dayStr) {
          const delivery = arrivals[receipt++];
          if (delivery.location === warehouse.id) {
            stock.set(delivery.location, (stock.get(delivery.location) || 0) + delivery.units);
          }
        }

        const opening = stock.get(warehouse.id) || 0;
        const dayArrivals = arrivals
          .filter(a => a.location === warehouse.id && a.eta.slice(0, 10) === dayStr)
          .reduce((sum, a) => sum + a.units, 0);
        const dayDispatches = state.dispatches
          .filter(d => d.location === warehouse.id && d.eta.slice(0, 10) === dayStr)
          .reduce((sum, d) => sum + d.units, 0);
        const dayOrders = orders
          .filter(o => o.due.slice(0, 10) === dayStr)
          .reduce((sum, o) => sum + o.units, 0);

        const available = stock.get(warehouse.id) || 0;
        const closing = available - dayOrders;
        if (closing >= 0) stock.set(warehouse.id, closing);

        data.push({
          day: offset + 1,
          date: dayStr,
          opening,
          arrivals: dayArrivals,
          dispatches: dayDispatches,
          demand: dayOrders,
          closing,
          events: {
            hasArrival: dayArrivals > 0,
            hasDispatch: dayDispatches > 0,
            hasOrder: dayOrders > 0,
          },
        });
      }

      return { warehouse, data };
    });
  }, [scenario, state]);

  // SVG dimensions
  const width = 600;
  const height = 300;
  const margin = { top: 20, right: 80, bottom: 40, left: 60 };
  const innerWidth = width - margin.left - margin.right;
  const innerHeight = height - margin.top - margin.bottom;

  // Find max stock for scaling
  const maxStock = useMemo(() => {
    let max = 0;
    projectionData.forEach(({ data }) => {
      data.forEach(d => {
        max = Math.max(max, d.opening, d.closing, d.opening + d.arrivals);
      });
    });
    return max || 1;
  }, [projectionData]);

  const xScale = (day) => margin.left + ((day - 1) / (scenario.days - 1)) * innerWidth;
  const yScale = (stock) => margin.top + innerHeight - (stock / maxStock) * innerHeight;

  // Generate line path
  const linePaths = useMemo(() => {
    return projectionData.map(({ warehouse, data }) => {
      const points = data.map((d, i) => `${xScale(d.day)},${yScale(d.closing)}`);
      return { warehouse, path: `M ${points.join(' L ')}` };
    });
  }, [projectionData]);

  // Collect all markers
  const allMarkers = useMemo(() => {
    const markers = [];
    projectionData.forEach(({ warehouse, data }) => {
      data.forEach((d, i) => {
        const x = xScale(d.day);
        const y = yScale(d.closing);
        markers.push({ type: 'opening', x, y, day: d.day, warehouse, stock: d.opening, date: d.date });
        if (d.events.hasArrival) markers.push({ type: 'arrival', x, y, day: d.day, warehouse, stock: d.arrivals, date: d.date });
        if (d.events.hasDispatch) markers.push({ type: 'dispatch', x, y, day: d.day, warehouse, stock: d.dispatches, date: d.date });
      });
    });
    return markers;
  }, [projectionData]);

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
    <section className="panel" aria-label="Stock projection">
      <h2 className="panel-title">Stock projection</h2>
      <div className="table-scroll" style={{ overflow: 'visible' }}>
        <svg
          width={width}
          height={height}
          viewBox={`0 0 ${width} ${height}`}
          role="img"
          aria-label="Warehouse stock projection over time"
          onMouseMove={e => {
            const rect = e.target.getBoundingClientRect();
            const x = e.clientX - rect.left;
            const y = e.clientY - rect.top;
            // Find closest marker
            const closest = allMarkers.reduce((prev, curr) => {
              const prevDist = Math.hypot(prev.x - x, prev.y - y);
              const currDist = Math.hypot(curr.x - x, curr.y - y);
              return currDist < prevDist ? curr : prev;
            }, allMarkers[0]);
            if (closest && Math.hypot(closest.x - x, closest.y - y) < 20) {
              setHoveredPoint(closest);
            } else {
              setHoveredPoint(null);
            }
          }}
          onMouseLeave={() => setHoveredPoint(null)}
        >
          {/* Grid lines */}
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
          {/* Y-axis labels */}
          {[0, maxStock / 2, maxStock].forEach((val, i) => (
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
          {/* X-axis labels */}
          {Array.from({ length: scenario.days }, (_, i) => i + 1).map(day => {
            const dayData = projectionData[0]?.data[day - 1];
            if (!dayData) return null;
            const label = `${dayData.date.split('-')[2]} ${dayData.date.split('-')[1]}`;
            return (
              <text
                key={day}
                x={xScale(day)}
                y={margin.top + innerHeight + 20}
                fill="var(--ink-muted)"
                fontSize="11"
                fontFamily="var(--font-mono)"
                textAnchor="middle"
              >
                {label}
              </text>
            );
          })}

          {/* Stock lines */}
          {linePaths.map(({ warehouse, path }) => (
            <path
              key={warehouse.id}
              d={path}
              fill="none"
              stroke="var(--action)"
              strokeWidth={2}
              strokeLinecap="round"
              strokeLinejoin="round"
              style={reducedMotion ? { transition: 'none' } : {}}
            />
          ))}

          {/* Markers */}
          {allMarkers.map((marker, i) => {
            const isHovered = hoveredPoint && hoveredPoint.day === marker.day && hoveredPoint.warehouse === marker.warehouse && hoveredPoint.type === marker.type;
            const Component = marker.type === 'arrival' ? ArrivalMarker : marker.type === 'dispatch' ? DispatchMarker : OpeningMarker;
            return (
              <g key={`${marker.warehouse.id}-${marker.type}-${marker.day}`}>
                <Component x={marker.x} y={marker.y} size={isHovered ? 9 : 7} />
                <Tooltip
                  x={marker.x}
                  y={marker.y}
                  visible={isHovered}
                >
                  {marker.warehouse.name} · {marker.date.split('-')[2]} {marker.date.split('-')[1]} · {marker.type === 'opening' ? 'Opening' : marker.type} · {marker.stock} units
                </Tooltip>
              </g>
            );
          })}

          {/* Legend */}
          <g transform={`translate(${margin.left + innerWidth + 20}, ${margin.top})`}>
            <text x={0} y={0} fill="var(--ink)" fontSize="12" fontWeight="600">Warehouses</text>
            {projectionData.map(({ warehouse }, i) => (
              <g key={warehouse.id} transform={`translate(0, ${(i + 1) * 20})`}>
                <line x1={0} y1={0} x2={20} y2={0} stroke="var(--action)" strokeWidth={2} />
                <text x={25} y={4} fill="var(--ink)" fontSize="11">{warehouse.name}</text>
              </g>
            ))}
            <g transform={`translate(0, ${(projectionData.length + 1) * 20})`}>
              <circle cx={5} cy={0} r={6} fill="var(--action)" />
              <text x={15} y={4} fill="var(--ink-muted)" fontSize="11">Opening stock</text>
            </g>
            <g transform={`translate(0, ${(projectionData.length + 2) * 20})`}>
              <ArrivalMarker x={5} y={0} size={7} />
              <text x={15} y={4} fill="var(--ink-muted)" fontSize="11">Arrival</text>
            </g>
            <g transform={`translate(0, ${(projectionData.length + 3) * 20})`}>
              <DispatchMarker x={5} y={0} size={7} />
              <text x={15} y={4} fill="var(--ink-muted)" fontSize="11">Dispatch</text>
            </g>
          </g>
        </svg>
      </div>
    </section>
  );
}