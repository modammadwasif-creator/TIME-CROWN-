import { Component } from 'react';

export default class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { error: null };
  }

  static getDerivedStateFromError(error) {
    return { error };
  }

  componentDidCatch(error, info) {
    // eslint-disable-next-line no-console
    console.error('TIME CROWN crashed:', error, info);
  }

  render() {
    if (this.state.error) {
      // A failed lazy chunk usually means a new deploy went out — a reload fixes it.
      const chunk = /Loading chunk|dynamically imported module/i.test(this.state.error.message || '');
      return (
        <main className="config-notice">
          <h1>Something went wrong</h1>
          <p>{chunk ? 'A new version of the store is available.' : 'An unexpected error occurred.'}</p>
          <button type="button" className="btn btn--gold" onClick={() => window.location.reload()}>Reload page</button>
        </main>
      );
    }
    return this.props.children;
  }
}