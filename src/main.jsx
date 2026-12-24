import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.jsx'
import { CREAM } from './theme.js'

// the one cream, for the CSS as var(--cream)
document.documentElement.style.setProperty('--cream', CREAM)

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
