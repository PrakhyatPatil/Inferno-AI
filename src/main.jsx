import React from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.jsx';
import { DeskProvider } from './context/DeskContext.jsx';
import './styles/tokens.css';
import './styles/global.css';
import './styles/layout.css';

// Create root and render
const container = document.getElementById('root');
if (!container) {
  const rootDiv = document.createElement('div');
  rootDiv.id = 'root';
  document.body.appendChild(rootDiv);
}

const root = createRoot(document.getElementById('root'));
root.render(
  <React.StrictMode>
    <DeskProvider>
      <App />
    </DeskProvider>
  </React.StrictMode>
);