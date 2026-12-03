import { useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth.jsx';
import AuthShell, { FormError } from '../components/shared/AuthShell.jsx';

export default function RegisterPage() {
  const { signup, status } = useAuth();
  const navigate = useNavigate();
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  if (status === 'authenticated') return <Navigate to="/admin/menu" replace />;

  async function onSubmit(e) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    setBusy(true);
    setError('');
    try {
      await signup({
        restaurant_name: f.get('restaurant_name'),
        city: f.get('city'),
        name: f.get('name'),
        email: f.get('email'),
        password: f.get('password'),
      });
      navigate('/admin/menu', { replace: true });
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  }

  return (
    <AuthShell
      title="Registra tu restaurante"
      subtitle="Crea tu menú digital con código QR en minutos."
      footer={
        <>
          ¿Ya tienes cuenta?{' '}
          <Link to="/admin/login" className="font-semibold text-ink underline underline-offset-2">
            Ingresa
          </Link>
        </>
      }
    >
      <form onSubmit={onSubmit} className="space-y-4">
        <div>
          <label htmlFor="restaurant_name" className="field-label">Nombre del restaurante</label>
          <input id="restaurant_name" name="restaurant_name" required maxLength={255} className="field" />
        </div>
        <div>
          <label htmlFor="city" className="field-label">Ciudad</label>
          <input id="city" name="city" maxLength={100} autoComplete="address-level2" className="field" />
        </div>
        <div>
          <label htmlFor="name" className="field-label">Tu nombre</label>
          <input id="name" name="name" required maxLength={255} autoComplete="name" className="field" />
        </div>
        <div>
          <label htmlFor="email" className="field-label">Correo</label>
          <input id="email" name="email" type="email" required autoComplete="email" className="field" />
        </div>
        <div>
          <label htmlFor="password" className="field-label">Contraseña</label>
          <input id="password" name="password" type="password" required minLength={8} autoComplete="new-password" className="field" aria-describedby="pw-hint" />
          <p id="pw-hint" className="mt-1 text-xs text-ink-mute">Mínimo 8 caracteres.</p>
        </div>
        <FormError message={error} />
        <button type="submit" className="btn-primary w-full" disabled={busy}>
          {busy ? 'Creando…' : 'Crear cuenta'}
        </button>
      </form>
    </AuthShell>
  );
}
