import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import { initMonitoring, track } from '@/lib/analytics';
import { getSettings } from '@/lib/storage';
import './style.css';

getSettings().then((s) => {
  if (s.analytics) {
    initMonitoring();
    track('popup_opened');
  }
});

ReactDOM.createRoot(document.getElementById('root')!).render(<App />);
