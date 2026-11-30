import React from 'react';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

const STALE_RELOAD_KEY = 'nss_stale_chunk_reload_at';

function isStaleModuleMismatchError(error: Error | undefined): boolean {
  const msg = error?.message || '';
  return (
    msg.includes('Invalid hook call') ||
    msg.includes("Cannot read properties of null (reading 'useState')") ||
    msg.includes("Cannot read properties of null (reading 'useContext')") ||
    msg.includes("Cannot read properties of null (reading 'useRef')") ||
    msg.includes("Cannot read properties of null (reading 'useEffect')") ||
    msg.includes('Failed to fetch dynamically imported module') ||
    msg.includes('Importing a module script failed')
  );
}

export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, ErrorBoundaryState> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error?.message || 'An unexpected error occurred.',
    };
  }

  componentDidCatch(error: Error) {
    console.error('Application ErrorBoundary caught:', error);
    if (typeof window !== 'undefined' && isStaleModuleMismatchError(error)) {
      try {
        const lastReload = Number(sessionStorage.getItem(STALE_RELOAD_KEY) || '0');
        const now = Date.now();
        if (!Number.isFinite(lastReload) || now - lastReload > 15_000) {
          sessionStorage.setItem(STALE_RELOAD_KEY, String(now));
          window.location.reload();
        }
      } catch {
        // Ignore sessionStorage unavailable errors and render fallback UI
      }
    }
  }

  render() {
    if (this.state.hasError) {
      let friendlyMsg = this.state.message;
      try {
        const parsed = JSON.parse(this.state.message);
        if (parsed && parsed.error) {
          friendlyMsg = `Database request could not be completed (${parsed.operationType || 'operation'}): ${parsed.error}`;
        }
      } catch {
        // Keep original message
      }

      return (
        <div className="min-h-screen bg-[#F3F5F7] flex items-center justify-center p-6">
          <div className="max-w-lg w-full bg-white border border-slate-200 rounded-xl p-8">
            <p className="text-xs font-medium uppercase tracking-wider text-[#D71920]">
              NSS GEC Godda Platform
            </p>
            <h1 className="mt-2 text-2xl font-bold text-[#14213D]">Something went wrong</h1>
            <p className="mt-3 text-sm text-[#6B7280] leading-relaxed break-words">{friendlyMsg}</p>
            <div className="mt-6 flex items-center gap-3">
              <button
                type="button"
                onClick={() => window.location.reload()}
                className="px-4 py-2 bg-[#14213D] text-white text-sm font-medium rounded-lg hover:bg-[#1E3158] transition-colors"
              >
                Reload Page
              </button>
              <a
                href="/"
                className="px-4 py-2 border border-slate-200 text-[#252525] text-sm font-medium rounded-lg hover:bg-slate-50 transition-colors"
              >
                Return Home
              </a>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
