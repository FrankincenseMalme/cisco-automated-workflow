import { Component } from 'react';
import { clearAllStorage } from '../utils/storage.js';

export class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error) {
    return {
      hasError: true,
      message: error instanceof Error ? error.message : 'An unexpected rendering error occurred.',
    };
  }

  componentDidCatch(error) {
    console.error('[ErrorBoundary]', error);
  }

  handleReload = () => {
    window.location.reload();
  };

  handleResetAndReload = () => {
    clearAllStorage();
    window.location.reload();
  };

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    return (
      <div className="min-h-screen bg-[#F6F7F9] text-[#0F172A] flex items-center justify-center p-6">
        <div className="w-full max-w-md bg-white border border-[#E4E7EC] rounded-xl p-6 space-y-4">
          <div>
            <h1 className="text-[18px] font-bold text-[#0F172A]">Something went wrong</h1>
            <p className="mt-1.5 text-[13.5px] text-[#475569] leading-relaxed">
              The studio encountered an unexpected error. Reload the page, or reset saved local workspace data if the issue persists.
            </p>
          </div>
          {this.state.message && (
            <div className="rounded-lg bg-[#FAFBFD] border border-[#E4E7EC] px-3 py-2 text-[12px] font-mono text-[#64748B] break-words">
              {this.state.message}
            </div>
          )}
          <div className="flex flex-wrap items-center gap-2.5 pt-1">
            <button
              type="button"
              onClick={this.handleReload}
              className="px-4 py-2 rounded-lg bg-[#0F4C81] hover:bg-[#0D3F6B] text-white text-[13px] font-medium"
            >
              Reload App
            </button>
            <button
              type="button"
              onClick={this.handleResetAndReload}
              className="px-4 py-2 rounded-lg border border-[#CBD5E1] bg-white hover:bg-[#F8FAFC] text-[#0F172A] text-[13px] font-medium"
            >
              Reset Local Data
            </button>
          </div>
        </div>
      </div>
    );
  }
}
