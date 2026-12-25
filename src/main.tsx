import React from 'react'
import ReactDOM from 'react-dom/client'
import { HashRouter } from 'react-router-dom'
import App from './App'
import AuthGate from './components/auth/AuthGate'
import ErrorBoundary from './components/ErrorBoundary'
import Toast from './components/Toast'
import './index.css'

// Das Portal darf nicht unsichtbar in fremde Seiten eingebettet werden (Clickjacking).
if (window.top === window.self) {
  ReactDOM.createRoot(document.getElementById('root')!).render(
    <React.StrictMode>
      <ErrorBoundary>
        <Toast />
        <AuthGate>
          <HashRouter>
            <App />
          </HashRouter>
        </AuthGate>
      </ErrorBoundary>
    </React.StrictMode>,
  )
}
