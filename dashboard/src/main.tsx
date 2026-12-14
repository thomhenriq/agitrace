import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App'
import { carregar } from './data'

carregar().then(dados => {
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <App dados={dados} />
    </StrictMode>,
  )
})
