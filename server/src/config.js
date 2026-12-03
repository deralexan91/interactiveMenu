import 'dotenv/config';

const env = process.env;
const isProd = env.NODE_ENV === 'production';

const config = {
  isProd,
  port: Number(env.PORT) || 3001,
  databaseUrl: env.DATABASE_URL || 'postgresql://postgres:menuia@localhost:5433/menuia',
  databaseSsl: env.DATABASE_SSL === 'true',
  redisUrl: env.REDIS_URL || '',
  jwtSecret: env.JWT_SECRET || '',
  jwtExpiresIn: env.JWT_EXPIRES_IN || '7d',
  anthropicApiKey: env.ANTHROPIC_API_KEY || env.CLAUDE_API_KEY || '',
  claudeModel: env.CLAUDE_MODEL || 'claude-sonnet-5-5',
  supabaseUrl: env.SUPABASE_URL || '',
  supabaseServiceKey: env.SUPABASE_SERVICE_KEY || '',
  supabaseBucket: env.SUPABASE_BUCKET || 'menuia',
  cloudinaryUrl: env.CLOUDINARY_URL || '',
  enableJobs: env.ENABLE_JOBS !== 'false',
  popularMinTaps: Number(env.POPULAR_MIN_TAPS) || 3,
  corsOrigins: (env.CORS_ORIGIN || 'http://localhost:5173').split(',').map((s) => s.trim().replace(/\/+$/, '')).filter(Boolean),
  publicMenuUrl: (env.PUBLIC_MENU_URL || 'http://localhost:5173').replace(/\/$/, ''),
  publicApiUrl: (env.PUBLIC_API_URL || `http://localhost:${Number(env.PORT) || 3001}`).replace(/\/$/, ''),
};

if (!config.jwtSecret || config.jwtSecret === 'change-me-to-a-long-random-string') {
  if (isProd) throw new Error('JWT_SECRET must be set in production');
  config.jwtSecret = 'dev-only-insecure-secret';
  console.warn('[config] JWT_SECRET not set — using an insecure development secret');
}

export default config;
