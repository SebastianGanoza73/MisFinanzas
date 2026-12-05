import SmartScan from './components/SmartScan'
import PipoNotificationReview from './components/PipoNotificationReview'
import './lib/nativeAppearance'
import './lib/bankSync'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import './index.css'
import './glacio-interaction.css'
import App from './App.jsx'
import AndroidNavigation from './components/AndroidNavigation'
import {installBackBridge} from './lib/androidBack.mjs'
import { ThemeProvider } from './context/ThemeContext.jsx'
import { AuthProvider } from './context/AuthContext.jsx'
import { ModeProvider } from './context/ModeContext.jsx'

installBackBridge(window)

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <BrowserRouter>
      <ThemeProvider>
        <AuthProvider>
          <ModeProvider>
            <AndroidNavigation />
            <App />
            <><PipoNotificationReview/><SmartScan/></>
          </ModeProvider>
        </AuthProvider>
      </ThemeProvider>
    </BrowserRouter>
  </StrictMode>,
)
