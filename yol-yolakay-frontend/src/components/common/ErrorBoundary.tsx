import { Component, type ErrorInfo, type ReactNode } from 'react';
import { AlertTriangle, RefreshCw } from 'lucide-react';

interface ErrorBoundaryProps {
  children: ReactNode;
  fallback?: ReactNode;
  onError?: (error: Error, info: ErrorInfo) => void;
}

interface ErrorBoundaryState {
  hasError: boolean;
  error: Error | null;
}

/**
 * Global error boundary to prevent full white-screen crashes.
 * Wraps page-level components to catch render errors gracefully.
 */
class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('[ErrorBoundary]', error, info);
    this.props.onError?.(error, info);
  }

  handleRetry = () => {
    this.setState({ hasError: false, error: null });
  };

  render() {
    if (this.state.hasError) {
      if (this.props.fallback) return this.props.fallback;

      return (
        <div className="flex flex-col items-center justify-center min-h-[60vh] px-6 text-center">
          <div className="w-16 h-16 rounded-2xl bg-[var(--danger-soft)] flex items-center justify-center mb-4">
            <AlertTriangle size={28} className="text-[var(--danger)]" />
          </div>
          <h2 className="font-display font-bold text-lg text-[var(--text-primary)] mb-2">
            Xatolik yuz berdi
          </h2>
          <p className="text-sm text-[var(--text-secondary)] mb-6 max-w-xs">
            Sahifani yuklashda muammo bo'ldi. Iltimos qayta urinib ko'ring.
          </p>
          {import.meta.env.DEV && this.state.error && (
            <pre className="text-xs text-left bg-[var(--surface-2)] border border-[var(--border)] rounded-xl p-3 mb-4 max-w-xs overflow-auto text-[var(--danger)]">
              {this.state.error.message}
            </pre>
          )}
          <button
            type="button"
            onClick={this.handleRetry}
            className="flex items-center gap-2 px-5 py-2.5 rounded-2xl bg-[var(--accent)] text-white font-bold text-sm hover:opacity-90 transition-opacity"
          >
            <RefreshCw size={16} />
            Qayta urinish
          </button>
        </div>
      );
    }

    return this.props.children;
  }
}

export default ErrorBoundary;
