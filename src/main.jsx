import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App.jsx';
import SovereignHub from './SovereignHub.jsx';
import './index.css';

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <SovereignHub>
      <App />
    </SovereignHub>
  </React.StrictMode>
);
