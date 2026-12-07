import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { RouterProvider } from 'react-router'
import './index.css'
import { store } from '@/data/store'
import { createLocalBackend } from '@/data/local-backend'
import { createSupabaseBackend, supabase, supabaseConfigured } from '@/data/supabase-backend'
import { AuthProvider } from '@/data/auth'
import { LangProvider } from '@/lib/i18n'
import { ToastProvider } from '@/components/ui/toast'
import { router } from './routes'

/* Data: Supabase (Postgres + RLS + Realtime) when VITE_DATA_MODE=supabase and
   keys are set; otherwise the in-browser demo backend with seeded sample data. */
store.use(supabaseConfigured ? createSupabaseBackend() : createLocalBackend())

// RLS returns different rows for different people: refetch when the signed-in user changes.
if (supabase) {
  let lastUser: string | null | undefined
  supabase.auth.onAuthStateChange((_event, session) => {
    const id = session?.user.id ?? null
    if (lastUser !== undefined && id !== lastUser) store.reset()
    lastUser = id
  })
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <LangProvider>
      <ToastProvider>
        <AuthProvider>
          <RouterProvider router={router} />
        </AuthProvider>
      </ToastProvider>
    </LangProvider>
  </StrictMode>,
)

if ('serviceWorker' in navigator && import.meta.env.PROD) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch(() => {})
  })
}
