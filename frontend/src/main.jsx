import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import App from './App.jsx'
import { AuthProvider } from './context/AuthProvider.jsx'
import { NotificationsProvider } from './context/NotificationsProvider.jsx'
import { ToastProvider } from './context/ToastProvider.jsx'
import { TripProvider } from './context/TripProvider.jsx'
import './styles/tokens.css'
import './styles/globals.css'
import './styles/layout.css'
import './styles/v3.css'

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <BrowserRouter>
      <AuthProvider>
        <ToastProvider>
          <NotificationsProvider>
            <TripProvider>
              <App />
            </TripProvider>
          </NotificationsProvider>
        </ToastProvider>
      </AuthProvider>
    </BrowserRouter>
  </StrictMode>,
)
