import { tr } from './ui/i18n.ts'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { App } from './App.tsx'
import './index.css'
import { startPersistence } from './lib/persist.ts'

const root = createRoot(document.getElementById('root')!)
root.render(<p role="status" className="grid h-full place-items-center text-dim">{tr('Opening project…')}</p>)
await startPersistence()
root.render(<StrictMode><App /></StrictMode>)

// Lets the site be installed and opened without internet
if (import.meta.env.PROD) navigator.serviceWorker?.register('./sw.js').catch(console.warn)
