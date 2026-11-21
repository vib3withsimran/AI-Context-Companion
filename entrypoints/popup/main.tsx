import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import { initMonitoring, track } from '@/lib/analytics';
import './style.css';

initMonitoring();
track('popup_opened');

ReactDOM.createRoot(document.getElementById('root')!).render(<App />);
