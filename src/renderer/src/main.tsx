import React from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource-variable/geist'
import '@fontsource-variable/fraunces/full.css'
import './styles/tokens.css'
import './styles/base.css'
import './styles/components.css'
import './styles/screens.css'
import { App } from './App'

const container = document.getElementById('root')
if (!container) throw new Error('Ritual could not find its root element.')

createRoot(container).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
)
