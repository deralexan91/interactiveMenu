import { useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { platformTokenStore } from '../services/api.js';
import * as platformService from '../services/platformService.js';
import AuthShell, { FormError } from '../components/shared/AuthShell.jsx';

export default function PlatformLoginPage() {
  const navigate = useNavigate();
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  if (platformTokenStore.get()) return <Navigate to="/plataforma" replace />;

  async function onSubmit(e) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    setBusy(true);
    setError('');
    try {
      const { token } = await platformService.login(form.get('email'), form.get('password'));
      platformTokenStore.set(token);
      navigate('/plataforma', { replace: true });
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  }

  return (
    <AuthShell title="Administración de MenuIA" subtitle="Acceso solo para el equipo de MenuIA.">
      <form onSubmit={onSubmit} className="space-y-4">
        <div>
          <label htmlFor="email" className="field-label">Correo</label>
          <input id="email" name="email" type="email" autoComplete="username" required className="field" />
        </div>
        <div>
          <label htmlFor="password" className="field-label">Contraseña</label>
          <input id="password" name="password" type="password" autoComplete="current-password" required className="field" />
        </div>
        <FormError message={error} />
        <button type="submit" className="btn-primary w-full" disabled={busy}>
          {busy ? 'Ingresando…' : 'Ingresar'}
        </button>
      </form>
    </AuthShell>
  );
}
