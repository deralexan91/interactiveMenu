import { Component } from 'react';

export default class ErrorBoundary extends Component {
  state = { error: null };

  static getDerivedStateFromError(error) {
    return { error };
  }

  componentDidCatch(error, info) {
    console.error('[ui]', error, info.componentStack);
  }

  render() {
    if (!this.state.error) return this.props.children;
    return (
      <main className="mx-auto flex min-h-dvh max-w-md flex-col items-center justify-center gap-4 px-4 text-center">
        <h1 className="text-xl font-semibold">Algo salió mal</h1>
        <p className="text-ink-soft">Recarga la página. Si el problema sigue, intenta de nuevo en unos minutos.</p>
        <button type="button" className="btn-primary" onClick={() => window.location.reload()}>
          Recargar
        </button>
      </main>
    );
  }
}
