import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { App } from './App';
import { ClienteAuthProvider } from './context/ClienteAuthProvider';
import { FilialProvider } from './context/FilialProvider';
import { SacolaProvider } from './context/SacolaProvider';
import './index.css';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      retry: 1,
    },
  },
});

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <ClienteAuthProvider>
        <FilialProvider>
          <SacolaProvider>
            <App />
          </SacolaProvider>
        </FilialProvider>
      </ClienteAuthProvider>
    </QueryClientProvider>
  </StrictMode>,
);
