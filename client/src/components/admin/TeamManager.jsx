import { useCallback, useEffect, useState } from 'react';
import * as admin from '../../services/adminService.js';
import { useToast } from '../shared/Toast.jsx';
import Icon from '../shared/Icon.jsx';
import { FormError } from '../shared/AuthShell.jsx';

/** Owner adds managers (they can edit the menu and see analytics, not restaurant data or team). */
export default function TeamManager({ currentUserId }) {
  const toast = useToast();
  const [users, setUsers] = useState([]);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => admin.listUsers().then(setUsers).catch((err) => toast(err.message, 'error')), [toast]);
  useEffect(() => {
    load();
  }, [load]);

  async function onSubmit(e) {
    e.preventDefault();
    const formEl = e.currentTarget;
    const f = new FormData(formEl);
    setBusy(true);
    setError('');
    try {
      await admin.register({ name: f.get('name'), email: f.get('email'), password: f.get('password') });
      formEl.reset();
      toast('Gerente agregado. Comparte el correo y la contraseña con esa persona.');
      load();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function remove(u) {
    if (!window.confirm(`¿Quitar el acceso de ${u.name}?`)) return;
    try {
      await admin.deleteUser(u.id);
      load();
    } catch (err) {
      toast(err.message, 'error');
    }
  }

  return (
    <section className="card" aria-labelledby="team-title">
      <h2 id="team-title" className="border-b border-line px-4 py-3 font-semibold">Equipo</h2>
      <ul className="divide-y divide-line">
        {users.map((u) => (
          <li key={u.id} className="flex items-center gap-3 px-4 py-2.5 text-sm">
            <div className="min-w-0 flex-1">
              <p className="truncate font-medium">{u.name}{u.id === currentUserId && <span className="text-ink-mute"> (tú)</span>}</p>
              <p className="truncate text-ink-mute">{u.email}</p>
            </div>
            <span className="rounded-sm bg-fill px-1.5 py-0.5 text-xs text-ink-soft">{u.role === 'owner' ? 'Propietario' : 'Gerente'}</span>
            {u.role === 'manager' && (
              <button type="button" className="btn-danger btn-sm" onClick={() => remove(u)} aria-label={`Quitar a ${u.name}`}>
                <Icon name="trash" size={15} />
              </button>
            )}
          </li>
        ))}
      </ul>
      <form onSubmit={onSubmit} className="space-y-3 border-t border-line p-4">
        <p className="text-sm font-semibold">Agregar gerente</p>
        <div className="grid gap-3 sm:grid-cols-3">
          <input name="name" required maxLength={255} placeholder="Nombre" aria-label="Nombre" className="field" />
          <input name="email" type="email" required placeholder="Correo" aria-label="Correo" autoComplete="off" className="field" />
          <input name="password" type="password" required minLength={8} placeholder="Contraseña inicial" aria-label="Contraseña inicial" autoComplete="new-password" className="field" />
        </div>
        <FormError message={error} />
        <button type="submit" className="btn-secondary btn-sm" disabled={busy}>
          <Icon name="plus" size={14} /> {busy ? 'Agregando…' : 'Agregar'}
        </button>
      </form>
    </section>
  );
}
