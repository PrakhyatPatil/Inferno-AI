import React from 'react';
import { motion } from 'framer-motion';
import { cardSelect, hover, tap } from './transitions.js';

function PlanCard({
  children,
  selected = false,
  onSelect,
  disabled = false,
  id,
  ...props
}) {
  const handleClick = () => {
    if (!disabled && onSelect) onSelect();
  };

  const handleKeyDown = (e) => {
    if (!disabled && onSelect && (e.key === 'Enter' || e.key === ' ')) {
      e.preventDefault();
      onSelect();
    }
  };

  const variants = {
    unselected: {
      borderColor: '#aabdb8',
      backgroundColor: 'white',
      scale: 1,
    },
    selected: {
      borderColor: 'var(--action)',
      backgroundColor: '#edf7f3',
      scale: 1.005,
    },
    disabled: {
      opacity: 0.58,
    },
  };

  return (
    <motion.label
      className="plan-card"
      htmlFor={id}
      variants={variants}
      initial="unselected"
      animate={disabled ? 'disabled' : selected ? 'selected' : 'unselected'}
      whileHover={!disabled ? { ...hover, scale: 1.002 } : {}}
      whileTap={!disabled ? tap : {}}
      transition={cardSelect}
      onClick={handleClick}
      onKeyDown={handleKeyDown}
      tabIndex={disabled ? -1 : 0}
      role={disabled ? undefined : 'radio'}
      aria-checked={selected}
      aria-disabled={disabled}
      {...props}
    >
      {children}
    </motion.label>
  );
}

export default PlanCard;