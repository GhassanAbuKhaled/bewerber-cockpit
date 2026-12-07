import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { MotionConfig } from 'motion/react'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { AuthProvider } from '@/components/auth-provider'
import { ConfigurationMissing } from '@/components/configuration-missing'
import { Toaster } from '@/components/ui/sonner'
import { isConfigured } from '@/lib/supabase'
import App from './App.tsx'
import './index.css'

const queryClient = new QueryClient({
  defaultOptions: {
    queries: { staleTime: 15_000, retry: 1, refetchOnWindowFocus: true },
  },
})

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    {isConfigured ? (
      <QueryClientProvider client={queryClient}>
        <AuthProvider>
          {/*
            reducedMotion="user": people who ask their system for less motion get fades, no movement.
            The animation engine itself (LazyMotion) is loaded with the screens that move.
          */}
          <MotionConfig reducedMotion="user" transition={{ duration: 0.2, ease: [0.2, 0, 0, 1] }}>
            <App />
          </MotionConfig>
          <Toaster position="top-center" />
        </AuthProvider>
      </QueryClientProvider>
    ) : (
      <ConfigurationMissing />
    )}
  </StrictMode>,
)
