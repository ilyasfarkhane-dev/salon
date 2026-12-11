import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.jsx'
import * as cfg from './siteConfig'
import { loadSiteContent } from './api'

// Overlay content edited in the admin panel (falls back to siteConfig.js defaults).
loadSiteContent(cfg).finally(() => createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>,
))
