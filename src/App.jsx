import React from 'react';
import { useDesk } from './context/DeskContext.jsx';
import { motion, AnimatePresence } from 'framer-motion';
import Toolbar from './components/Toolbar.jsx';
import ContextBar from './components/ContextBar.jsx';
import SimulationBanner from './components/SimulationBanner.jsx';
import Footer from './components/Footer.jsx';
import PurchasingWorkspace from './workspaces/PurchasingWorkspace.jsx';
import ShopWorkspace from './workspaces/ShopWorkspace.jsx';
import WarehouseWorkspace from './workspaces/WarehouseWorkspace.jsx';
import OutlookWorkspace from './workspaces/OutlookWorkspace.jsx';

function WorkspaceView({ children }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -8 }}
      transition={{ duration: 0.18, ease: 'easeInOut' }}
      id="workspace"
      tabIndex={-1}
    >
      {children}
    </motion.div>
  );
}

function App() {
  const { workspace, state, scenario, performAction } = useDesk();

  // Load workspaces dynamically to avoid circular deps
  const [Purchasing, setPurchasing] = React.useState(null);
  const [Shop, setShop] = React.useState(null);
  const [Warehouse, setWarehouse] = React.useState(null);
  const [Outlook, setOutlook] = React.useState(null);

  React.useEffect(() => {
    import('./workspaces/PurchasingWorkspace.jsx').then(m => setPurchasing(() => m.default));
    import('./workspaces/ShopWorkspace.jsx').then(m => setShop(() => m.default));
    import('./workspaces/WarehouseWorkspace.jsx').then(m => setWarehouse(() => m.default));
    import('./workspaces/OutlookWorkspace.jsx').then(m => setOutlook(() => m.default));
  }, []);

  const renderWorkspace = () => {
    switch (workspace) {
      case 'purchasing':
        return Purchasing ? <Purchasing /> : null;
      case 'shop':
        return Shop ? <Shop /> : null;
      case 'warehouse':
        return Warehouse ? <Warehouse /> : null;
      case 'outlook':
        return Outlook ? <Outlook /> : null;
      default:
        return null;
    }
  };

  return (
    <>
      <header className="toolbar" role="banner">
        <Toolbar />
      </header>
      <main className="page-container" role="main">
        <ContextBar />
        <SimulationBanner />
        <AnimatePresence mode="wait">
          <WorkspaceView key={workspace}>
            {renderWorkspace()}
          </WorkspaceView>
        </AnimatePresence>
      </main>
      <Footer />
    </>
  );
}

export default App;