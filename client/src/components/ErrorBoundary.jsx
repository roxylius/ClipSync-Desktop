import React from 'react';

class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidCatch(error, info) {
    console.error('desktop_react_render_failed', error, info);
  }

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    return (
      <main className="cs-dashboard-page" role="alert">
        <section className="cs-empty-panel">
          <p className="cs-label">Desktop UI error</p>
          <h1>ClipSync hit a desktop UI error.</h1>
          <p>Restart the app to reload the desktop window.</p>
        </section>
      </main>
    );
  }
}

export default ErrorBoundary;
