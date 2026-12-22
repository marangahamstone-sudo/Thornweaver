import React from 'react';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error?.message || 'An unexpected rendering error occurred.',
    };
  }

  componentDidCatch(error: Error): void {
    console.error('Thornweaver runtime error:', error);
  }

  private handleReload = (): void => {
    window.location.reload();
  };

  render(): React.ReactNode {
    if (this.state.hasError) {
      return (
        <main className="flex h-screen w-screen flex-col items-center justify-center bg-[#0b0d14] p-6 text-center text-[#ece6d8]">
          <div className="w-full max-w-md rounded-xs border border-[#c89e52]/55 bg-[#111420] p-7 shadow-2xl">
            <h1 className="font-display text-xl font-semibold tracking-[0.16em] text-[#f3ede0]">
              LOOM INTERRUPTED
            </h1>
            <p className="mt-3 text-sm text-[#c7bfb0]">
              The game encountered a browser error while loading.
            </p>
            <p className="mt-2 break-words rounded-xs border border-[#2c3144] bg-[#0b0d14] p-2.5 font-mono-num text-xs text-[#f47a74]">
              {this.state.message}
            </p>
            <button
              type="button"
              onClick={this.handleReload}
              className="mt-5 cursor-pointer rounded-xs border border-[#e5bd6f]/85 bg-[#a83232] px-6 py-2.5 text-sm font-semibold text-[#fbf6eb] transition-colors hover:bg-[#bd3d3d]"
            >
              Reload Game
            </button>
          </div>
        </main>
      );
    }

    return this.props.children;
  }
}
