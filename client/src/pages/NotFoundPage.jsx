import { Link } from 'react-router-dom';

export default function NotFoundPage() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col items-center justify-center gap-3 px-4 text-center">
      <p className="text-sm font-semibold text-ink-mute">404</p>
      <h1 className="text-xl font-semibold">Página no encontrada</h1>
      <Link to="/admin/login" className="btn-secondary mt-2">
        Ir al panel
      </Link>
    </main>
  );
}
