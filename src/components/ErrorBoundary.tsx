import React from 'react';

interface State {
  hasError: boolean;
  errorMessage: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  State
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, errorMessage: '' };
  }

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, errorMessage: error.message || 'Unknown error' };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-white text-neutral-950 flex items-center justify-center p-6">
          <div className="max-w-lg w-full border border-neutral-200 rounded-xl p-6 space-y-4">
            <div className="text-xs font-bold text-red-600 uppercase tracking-wider">
              News299wala System Notice
            </div>
            <h2 className="text-xl font-bold">Kuch takneeki samasya aayi hai</h2>
            <p className="text-sm text-neutral-600 break-words">
              {this.state.errorMessage}
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-4 py-2.5 bg-red-600 text-white text-sm font-semibold rounded-lg hover:bg-red-700 transition-colors"
            >
              Page Reload Karein
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
