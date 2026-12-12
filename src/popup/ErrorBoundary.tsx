import { Component, type ReactNode } from 'react';

/** Shows a readable message instead of a blank popup if rendering fails. */
export class ErrorBoundary extends Component<{ children: ReactNode }, { error: Error | null }> {
  state = { error: null as Error | null };
  static getDerivedStateFromError(error: Error) {
    return { error };
  }
  render() {
    if (!this.state.error) return this.props.children;
    return (
      <div className="m-3 rounded-xl border bg-card p-4 text-xs">
        <p className="font-semibold">Something went wrong in Rollcall.</p>
        <p className="mt-1 text-muted-foreground">Close and reopen the popup. If it keeps happening, reload WhatsApp Web.</p>
        <pre className="mt-3 overflow-auto rounded-md bg-muted p-2 text-[11px] whitespace-pre-wrap">{this.state.error.message}</pre>
      </div>
    );
  }
}
