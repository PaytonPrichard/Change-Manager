"use client";

import { Component, type ReactNode } from "react";

interface Props {
  children: ReactNode;
  fallback?: ReactNode;
}

interface State {
  hasError: boolean;
  error: Error | null;
}

export class ErrorBoundary extends Component<Props, State> {
  constructor(props: Props) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo) {
    console.error("[ErrorBoundary]", error, info.componentStack);
  }

  render() {
    if (this.state.hasError) {
      if (this.props.fallback) return this.props.fallback;

      return (
        <div className="rounded border border-red-500/30 bg-red-500/5 px-5 py-4">
          <p className="text-sm font-medium text-red-500">
            Something went wrong loading this section.
          </p>
          <p className="mt-1 text-xs text-red-500/70">
            {this.state.error?.message ?? "Unknown error"}
          </p>
          <button
            type="button"
            onClick={() => this.setState({ hasError: false, error: null })}
            className="mt-3 text-xs font-medium text-amber-500 hover:text-amber-600"
          >
            Try again
          </button>
        </div>
      );
    }

    return this.props.children;
  }
}
