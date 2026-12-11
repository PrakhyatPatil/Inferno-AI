import React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { workspace } from './transitions.js';

function WorkspaceView({ children }) {
  return (
    <AnimatePresence mode="wait">
      <motion.div
        key="workspace"
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: -8 }}
        transition={workspace}
        id="workspace"
        tabIndex={-1}
        role="region"
        aria-label="Workspace content"
      >
        {children}
      </motion.div>
    </AnimatePresence>
  );
}

export default WorkspaceView;