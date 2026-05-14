import { Component, type ErrorInfo, type ReactNode } from "react";
import { AlertTriangle } from "lucide-react";
import { Button } from "@/components/ui/button";

interface State {
  error: Error | null;
}

export class ErrorBoundary extends Component<{ children: ReactNode }, State> {
  state: State = { error: null };

  static getDerivedStateFromError(error: Error): State {
    return { error };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error("Unhandled render error:", error, info);
  }

  render() {
    if (!this.state.error) return this.props.children;

    return (
      <div className="min-h-screen flex items-center justify-center bg-background p-6">
        <div className="max-w-md w-full bg-card border border-border rounded-2xl p-6 space-y-4 shadow-sm">
          <div className="flex items-center gap-2 text-amber-700">
            <AlertTriangle className="w-5 h-5" />
            <p className="text-xs font-bold uppercase tracking-widest">Something broke</p>
          </div>
          <h2 className="text-xl font-serif font-bold text-foreground">This page hit an error.</h2>
          <p className="text-sm text-muted-foreground">
            The page failed to render. The full stack trace is in the browser console.
          </p>
          <pre className="text-xs bg-muted/40 border border-border rounded-lg px-3 py-2 overflow-x-auto whitespace-pre-wrap break-words text-muted-foreground">
            {this.state.error.message}
          </pre>
          <div className="flex gap-2">
            <Button
              className="rounded-full"
              onClick={() => {
                this.setState({ error: null });
                window.location.reload();
              }}
            >
              Reload page
            </Button>
            <Button
              variant="ghost"
              className="rounded-full"
              onClick={() => this.setState({ error: null })}
            >
              Try again
            </Button>
          </div>
        </div>
      </div>
    );
  }
}
