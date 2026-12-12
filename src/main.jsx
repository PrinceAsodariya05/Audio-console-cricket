import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App.jsx';
import { AudioConsoleProvider } from './context/AudioConsoleContext.jsx';
import './index.css';

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <AudioConsoleProvider>
      <App />
    </AudioConsoleProvider>
  </React.StrictMode>,
);
