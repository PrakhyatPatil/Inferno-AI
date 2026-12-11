// Shared Framer Motion transition configurations
// All respect prefers-reduced-motion via CSS

// Check if user prefers reduced motion
export function prefersReducedMotion() {
  if (typeof window === 'undefined') return false;
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

// Base transition config that respects reduced motion
function createTransition(custom = {}) {
  const base = {
    duration: 0.2,
    ease: 'easeInOut',
  };
  return prefersReducedMotion() ? { ...base, duration: 0.001 } : { ...base, ...custom };
}

// Workspace cross-fade transition: 180ms + 8px vertical slide
export const workspace = createTransition({
  duration: 0.18,
  ease: 'easeInOut',
});

// Plan card selection: 150ms border/fill + 1.005 scale
export const cardSelect = createTransition({
  duration: 0.15,
  ease: 'easeOut',
});

// Review panel expand/collapse: 200ms height + opacity
export const panelExpand = createTransition({
  duration: 0.2,
  ease: 'easeInOut',
});

// Budget bar proposed segment grow: 300ms width
export const barGrow = createTransition({
  duration: 0.3,
  ease: 'easeOut',
});

// Hover/tap transitions for interactive elements
export const hover = createTransition({
  duration: 0.12,
  ease: 'easeOut',
});

export const tap = createTransition({
  duration: 0.08,
  ease: 'easeOut',
});

// Status badge change: 120ms fill transition
export const statusChange = createTransition({
  duration: 0.12,
  ease: 'easeInOut',
});