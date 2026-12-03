import { useEffect, useState } from 'react';
import * as admin from '../../services/adminService.js';
import { useToast } from '../shared/Toast.jsx';
import Icon from '../shared/Icon.jsx';

/** QR preview + PNG/SVG downloads for the public menu URL. */
export default function QrCard({ restaurant }) {
  const toast = useToast();
  const [preview, setPreview] = useState('');

  useEffect(() => {
    let url = '';
    admin.downloadQr('svg')
      .then((blob) => {
        url = URL.createObjectURL(blob);
        setPreview(url);
      })
      .catch((err) => toast(err.message, 'error'));
    return () => url && URL.revokeObjectURL(url);
  }, [restaurant.slug, toast]);

  async function download(format) {
    try {
      const blob = await admin.downloadQr(format);
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = `menuia-qr-${restaurant.slug}.${format}`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    } catch (err) {
      toast(err.message, 'error');
    }
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(restaurant.menu_url);
      toast('Enlace copiado');
    } catch {
      toast('No se pudo copiar el enlace', 'error');
    }
  }

  return (
    <section className="card" aria-labelledby="qr-title">
      <h2 id="qr-title" className="border-b border-line px-4 py-3 font-semibold">Código QR del menú</h2>
      <div className="flex flex-col items-center gap-4 p-4 sm:flex-row sm:items-start">
        <div className="size-40 shrink-0 rounded-md border border-line bg-white p-1">
          {preview && <img src={preview} alt={`Código QR que abre ${restaurant.menu_url}`} className="size-full" />}
        </div>
        <div className="min-w-0 space-y-3 text-sm">
          <p className="text-ink-soft">Imprímelo en las mesas. Abre tu menú sin descargar ninguna app.</p>
          <p className="flex items-center gap-2">
            <a href={restaurant.menu_url} target="_blank" rel="noreferrer" className="truncate font-medium underline underline-offset-2">
              {restaurant.menu_url}
            </a>
            <button type="button" className="btn-ghost btn-sm shrink-0" onClick={copy} aria-label="Copiar enlace">
              <Icon name="link" size={14} />
            </button>
          </p>
          <div className="flex flex-wrap gap-2">
            <button type="button" className="btn-primary btn-sm" onClick={() => download('png')}>
              <Icon name="download" size={14} /> PNG (impresión)
            </button>
            <button type="button" className="btn-secondary btn-sm" onClick={() => download('svg')}>
              <Icon name="download" size={14} /> SVG (vectorial)
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
