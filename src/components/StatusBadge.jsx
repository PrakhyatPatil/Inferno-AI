import React from 'react';

const statusConfig = {
  covered: { className: 'status status-covered', label: 'On time', icon: '✅' },
  risk: { className: 'status status-risk', label: 'At risk', icon: '⚠' },
  pending: { className: 'status status-pending', label: 'Pending', icon: '⏳' },
  dispatched: { className: 'status status-dispatched', label: 'Dispatched', icon: '📦' },
  received: { className: 'status status-received', label: 'Received', icon: '✅✓' },
  neutral: { className: 'status', label: 'Neutral', icon: '—' },
};

function StatusBadge({ variant, children, shortage, ...props }) {
  const config = statusConfig[variant] || statusConfig.neutral;
  const label = children || config.label;

  return (
    <span className={config.className} {...props}>
      {shortage !== undefined && variant === 'risk' ? `Short ${shortage}` : label}
    </span>
  );
}

export default StatusBadge;