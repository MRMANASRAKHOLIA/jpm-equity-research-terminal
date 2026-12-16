import { Component, type ReactNode } from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

interface Props {
  children: ReactNode;
}

interface State {
  error: Error | null;
}

export default class ErrorBoundary extends Component<Props, State> {
  state: State = { error: null };

  static getDerivedStateFromError(error: Error): State {
    return { error };
  }

  render() {
    if (!this.state.error) return this.props.children;

    return (
      <div className="p-6 max-w-2xl">
        <div className="panel border-terminal-neg/60 p-4 space-y-3">
          <div className="flex items-center gap-2 text-terminal-neg">
            <AlertTriangle size={16} />
            <span className="num text-xs font-semibold uppercase tracking-wider">
              Module Render Error
            </span>
          </div>
          <p className="text-xs text-terminal-muted leading-relaxed">
            An unexpected error occurred while rendering this module. Your saved settings,
            assumptions, and imported data remain intact.
          </p>
          <pre className="num text-[11px] bg-terminal-bg border border-terminal-border p-2.5 text-terminal-dim overflow-x-auto">
            {this.state.error.message}
          </pre>
          <div className="flex gap-2">
            <button
              type="button"
              className="btn"
              onClick={() => this.setState({ error: null })}
            >
              <RotateCcw size={12} /> Retry module
            </button>
            <a className="btn" href="/">
              Return to overview
            </a>
          </div>
        </div>
      </div>
    );
  }
}
