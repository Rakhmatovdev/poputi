import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { SocketProvider } from './context/SocketContext';
import { ThemeProvider } from './context/ThemeContext';
import { ConfirmProvider } from './components/common/ConfirmProvider';
import { ToastProvider } from './components/common/ToastProvider';
import './i18n'; // initialize i18n
import './index.css';
import './journey.css';
import AndroidPush from './components/common/AndroidPush';
import App from './App.tsx';
import { useAuthStore } from './store/authStore';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      refetchOnWindowFocus: false,
      retry: false,
    },
  },
});

useAuthStore.subscribe((current, previous) => {
  if (previous.user && previous.user._id !== current.user?._id) {
    queryClient.clear();
  }
});

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <ThemeProvider>
          <SocketProvider>
            <ToastProvider>
              <ConfirmProvider>
                <AndroidPush />
                <App />
              </ConfirmProvider>
            </ToastProvider>
          </SocketProvider>
        </ThemeProvider>
      </BrowserRouter>
    </QueryClientProvider>
  </StrictMode>,
);
