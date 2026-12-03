export * from './allergens.js';
export * from './dietaryTags.js';
export * from './eventTypes.js';
export * from './time.js';
export * from './menuFilters.js';

// Slugs that would collide with app routes (client /admin, API /api, /health…).
export const RESERVED_SLUGS = ['admin', 'api', 'health', 'registro', 'login', 'uploads', 'assets', 'static', 'www', 'app', 'platform', 'plataforma'];
