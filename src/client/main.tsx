import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
// Font di-bundle lokal via @fontsource (Bukan CDN Google) supaya tampilan
// konsisten walau offline — display: Baloo 2, body: Inter.
import '@fontsource-variable/baloo-2'
import '@fontsource-variable/inter'
import './index.css'
import App from './App.tsx'
import { SessionProvider } from './context/SessionContext.tsx'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <BrowserRouter>
      <SessionProvider>
        <App />
      </SessionProvider>
    </BrowserRouter>
  </StrictMode>,
)
