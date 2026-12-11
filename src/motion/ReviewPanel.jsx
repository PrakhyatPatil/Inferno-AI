import React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { panelExpand } from './transitions.js';

function ReviewPanel({ isOpen, children, onClose, title }) {
  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          key="review-panel"
          initial={{ height: 0, opacity: 0 }}
          animate={{ height: 'auto', opacity: 1 }}
          exit={{ height: 0, opacity: 0 }}
          transition={panelExpand}
          className="review-content"
          role="dialog"
          aria-labelledby={title ? 'review-heading' : undefined}
          aria-modal="true"
        >
          {children}
        </motion.div>
      )}
    </AnimatePresence>
  );
}

export default ReviewPanel;