import { QueryClientProvider } from '@tanstack/react-query'
import { Toaster } from 'sonner'
import { useThemeStore } from '@/stores/themeStore'
import { queryClient } from './queryClient'

interface ProvidersProps {
  children: React.ReactNode
}

export function Providers({ children }: ProvidersProps) {
  const theme = useThemeStore((s) => s.theme)

  return (
    <QueryClientProvider client={queryClient}>
      {children}
      <Toaster
        theme={theme}
        position="top-right"
        richColors
        closeButton
        offset={{ top: 52, right: 16 }}
        mobileOffset={{ top: 96, right: 12, left: 12 }}
        toastOptions={{
          style: {
            fontSize: '13px',
            fontFamily: 'var(--font-sans)',
          },
        }}
      />
    </QueryClientProvider>
  )
}
