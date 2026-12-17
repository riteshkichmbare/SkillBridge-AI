import { Component } from 'react';
import { reportError } from '../../models/errorReport';
import Icon from './Icon';

/**
 * Catches a crash in the part of the app inside it, so the rest keeps working.
 * Shows `fallback({ error, reset })` instead; `reset` tries to show the part again.
 */
export default class ErrorBoundary extends Component {
  state = { error: null };

  static getDerivedStateFromError(error) {
    return { error };
  }

  componentDidCatch(error, info) {
    console.error('A page crashed:', error, info.componentStack);
    reportError(error, 'crash');
  }

  reset = () => this.setState({ error: null });

  render() {
    const { error } = this.state;
    if (!error) return this.props.children;
    return this.props.fallback({ error, reset: this.reset });
  }
}

/** The message shown in place of the part that crashed, with ways out of it. */
export function CrashMessage({ error, title = 'Something went wrong', text, children }) {
  return (
    <div className="card crash" role="alert">
      <span className="crash-icon"><Icon name="x" size={26} /></span>
      <h1>{title}</h1>
      <p className="mute">{text}</p>
      <div className="row crash-actions">{children}</div>
      {import.meta.env.DEV && error?.message && (
        <details className="crash-details">
          <summary>Details for the developer</summary>
          <pre>{error.message}</pre>
        </details>
      )}
    </div>
  );
}
