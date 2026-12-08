import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '@/styles/globals.css'
import App from '@/App'
import { applyTheme, resolveTheme } from '@/stores/theme'

// Aplica o tema antes do primeiro render para evitar piscar a tela clara.
applyTheme(resolveTheme(), false)

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
