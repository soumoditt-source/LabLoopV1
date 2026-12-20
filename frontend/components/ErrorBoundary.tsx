/**
 * @file frontend/components/ErrorBoundary.tsx
 * @description React error boundary protecting the LABLOOP workspace from
 * unexpected render crashes. Offers a one-click reload without clearing saved
 * attendance, tickets, or active lab session data.
 * Author: Team Fullstack Shinobi
 */

import { Component, type ErrorInfo, type ReactNode } from "react";

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  public state: ErrorBoundaryState = {
    hasError: false,
    message: "",
  };

  public static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error?.message || "Unexpected interface error occurred.",
    };
  }

  public componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error("[LABLOOP ErrorBoundary]", error, info.componentStack);
  }

  private handleRecover = () => {
    this.setState({ hasError: false, message: "" });
  };

  public render() {
    if (this.state.hasError) {
      return (
        <div className="flex min-h-screen items-center justify-center bg-slate-50 px-4">
          <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-6 text-center shadow-xs">
            <h1 className="text-lg font-bold text-slate-900">
              LABLOOP recovered from a view error
            </h1>
            <p className="mt-2 text-xs text-slate-600">
              Your saved lab session, attendance, and tickets are safe. Resume below or reload the page.
            </p>
            <p className="mt-2 rounded-md bg-slate-100 px-3 py-1.5 font-mono text-[11px] text-slate-700 break-words">
              {this.state.message}
            </p>
            <div className="mt-4 flex items-center justify-center gap-2">
              <button
                type="button"
                onClick={this.handleRecover}
                className="rounded-lg bg-teal-700 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-800"
              >
                Resume Workspace
              </button>
              <button
                type="button"
                onClick={() => window.location.reload()}
                className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                Reload Page
              </button>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
