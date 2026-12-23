import { Component } from "react";
import type { ReactNode } from "react";

/** A full-page message with one way forward. */
export function Notice(props: {
  title: string;
  children: ReactNode;
  action: string;
  onAction: () => void;
}) {
  return (
    <main className="notice">
      <h1>{props.title}</h1>
      <p>{props.children}</p>
      <button className="primary" onClick={props.onAction}>
        {props.action}
      </button>
    </main>
  );
}

/** Shows a message instead of a blank page when something in the app breaks. */
export class ErrorBoundary extends Component<{ children: ReactNode }, { error: Error | null }> {
  state = { error: null as Error | null };

  static getDerivedStateFromError(error: Error) {
    return { error };
  }

  render() {
    if (!this.state.error) return this.props.children;
    return (
      <Notice title="Something broke" action="Reload" onAction={() => location.reload()}>
        Your saved data is still on this device. The error was: {this.state.error.message}
      </Notice>
    );
  }
}
