// Must stay first: patches axios/fetch before any service creates its client.
import './services/companyAccessGuard';
import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App.jsx';
import './index.css';

// pakai React 18 API
const root = ReactDOM.createRoot(document.getElementById('root'));
root.render(<App />);
