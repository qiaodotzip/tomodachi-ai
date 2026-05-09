"use client";

import { Component, type ErrorInfo, type ReactNode } from "react";
import { Button } from "./Button";
import { Card } from "./Card";

interface ErrorBoundaryProps {
  children: ReactNode;
  fallback?: ReactNode;
  onReset?: () => void;
}

interface ErrorBoundaryState {
  error: Error | null;
}

export class ErrorBoundary extends Component<
  ErrorBoundaryProps,
  ErrorBoundaryState
> {
  state: ErrorBoundaryState = {
    error: null,
  };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { error };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error("Tomodachi UI error boundary caught an error", error, info);
  }

  reset = () => {
    this.setState({ error: null });
    this.props.onReset?.();
  };

  reload = () => {
    window.location.reload();
  };

  render() {
    if (!this.state.error) {
      return this.props.children;
    }

    if (this.props.fallback) {
      return this.props.fallback;
    }

    return (
      <div className="flex min-h-screen items-center justify-center bg-cream p-8 text-ink">
        <Card className="max-w-xl text-center" tone="sky">
          <p className="text-sm font-bold uppercase text-sage-deep">
            Something drifted off course
          </p>
          <h1 className="mt-3 text-3xl font-bold">The island needs a refresh.</h1>
          <p className="mt-3 text-base leading-7 text-ink/72">
            The app hit an unexpected UI error. Your setup should still be safe,
            and refreshing usually gets the scene back into place.
          </p>
          <div className="mt-7 flex justify-center gap-3">
            <Button onClick={this.reset} variant="secondary">
              Try again
            </Button>
            <Button onClick={this.reload}>Refresh</Button>
          </div>
        </Card>
      </div>
    );
  }
}
