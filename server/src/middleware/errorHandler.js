import config from '../config.js';
import { HttpError } from '../utils/validators.js';

export function notFoundHandler(req, res) {
  res.status(404).json({ error: 'Ruta no encontrada' });
}

// Express 5 forwards rejected promises from async handlers here automatically.
// eslint-disable-next-line no-unused-vars
export function errorHandler(err, req, res, next) {
  if (err instanceof HttpError) {
    return res.status(err.status).json({ error: err.message, ...(err.details && { details: err.details }) });
  }
  if (err.type === 'entity.parse.failed') return res.status(400).json({ error: 'JSON inválido' });
  if (err.type === 'entity.too.large') return res.status(413).json({ error: 'Petición demasiado grande' });
  if (err.code === 'LIMIT_FILE_SIZE') return res.status(413).json({ error: 'La imagen supera 5 MB' });
  if (err.code === '23505') return res.status(409).json({ error: 'Ya existe un registro con ese valor' });
  if (err.code === '23503') return res.status(400).json({ error: 'Referencia a un elemento que no existe' });

  console.error('[error]', req.method, req.originalUrl, err);
  res.status(500).json({ error: 'Error interno del servidor', ...(!config.isProd && { message: err.message }) });
}
