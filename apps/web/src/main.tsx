import React from 'react'
import { createRoot } from 'react-dom/client'
import App from './Root'
import { DeviceProvider } from './device'
import { Provider } from './store'
import '@fontsource-variable/inter'
import './styles.css'
import { initTheme } from './theme'

initTheme()

createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <DeviceProvider>
      <Provider>
        <App />
      </Provider>
    </DeviceProvider>
  </React.StrictMode>,
)
