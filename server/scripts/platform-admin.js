// Creates a MenuIA platform admin, or resets their password if the email already exists.
//   npm run platform:admin -- tu@correo.com "Tu nombre"
// Prints a generated password once; there is no public signup for this account type.
import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import pool from '../src/db/pool.js';

const [rawEmail, ...nameParts] = process.argv.slice(2);
const email = String(rawEmail || '').trim().toLowerCase();
const name = nameParts.join(' ').trim() || 'Administrador MenuIA';

async function run() {
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error('Uso: npm run platform:admin -- tu@correo.com "Tu nombre"');

  // 18 random bytes → 24 URL-safe characters: letters, digits, - and _
  const password = crypto.randomBytes(18).toString('base64url');
  const hash = await bcrypt.hash(password, 10);
  const { rows: [admin] } = await pool.query(
    `INSERT INTO platform_admins (email, password_hash, name) VALUES ($1, $2, $3)
     ON CONFLICT (email) DO UPDATE SET password_hash = EXCLUDED.password_hash, name = EXCLUDED.name
     RETURNING (xmax = 0) AS created`,
    [email, hash, name],
  );

  console.log(`\n${admin.created ? 'Cuenta creada' : 'Contraseña restablecida'} para ${email}`);
  console.log(`Contraseña: ${password}`);
  console.log('Guárdala ahora en un lugar seguro: no se vuelve a mostrar.');
  console.log('Entra en <tu web>/plataforma/login\n');
}

run()
  .catch((err) => {
    const missing = err.code === '42P01';
    console.error('[platform:admin]', missing ? 'Falta la tabla platform_admins: ejecuta primero npm run db:migrate' : err.message);
    process.exitCode = 1;
  })
  .finally(() => pool.end());
