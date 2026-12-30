import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { registerSW } from 'virtual:pwa-register'
import { App } from './App'
import './styles.css'

// 检测到新版本时立即激活并刷新，保证手机上永远是最新界面
registerSW({ immediate: true, onRegisteredSW(_url, registration) {
  if (!registration) return
  window.setInterval(() => { registration.update().catch(() => undefined) }, 60 * 60 * 1000)
} })

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
