-- Demo restaurant for development: El Fogón Ibagueño (Ibagué, Tolima).
-- Idempotent: deletes the demo tenant (cascade) and recreates it.
-- Owner login: demo@menuia.co / demo1234
-- Dish photos are intentionally empty — the owner uploads real ones from the admin panel.

BEGIN;

DELETE FROM restaurants WHERE slug = 'el-fogon-ibague';

INSERT INTO restaurants (name, slug, description, cuisine_type, address, city, phone, timezone, currency)
VALUES (
  'El Fogón Ibagueño',
  'el-fogon-ibague',
  'Cocina tolimense de leña desde 1998: tamales, lechona y parrilla en el corazón de Ibagué.',
  'Cocina típica tolimense',
  'Carrera 3 # 12-45, Centro',
  'Ibagué',
  '+57 608 261 4433',
  'America/Bogota',
  'COP'
);

INSERT INTO admin_users (restaurant_id, email, password_hash, name, role)
SELECT id, 'demo@menuia.co', '$2b$10$Z26SgZMLgYVA8iGc/5nqyuU3u8k75WxpKIHBqwVkONbYQ4mFeTzXe', 'Marta Lucía Rojas', 'owner'
FROM restaurants WHERE slug = 'el-fogon-ibague';

-- Categories (time windows in restaurant local time)
INSERT INTO categories (restaurant_id, name, slug, display_order, time_available)
SELECT r.id, c.name, c.slug, c.ord, c.tw::jsonb
FROM restaurants r,
(VALUES
  ('Desayunos', 'desayunos', 1, '{"start":"06:00","end":"11:00"}'),
  ('Almuerzos', 'almuerzos', 2, '{"start":"11:00","end":"16:00"}'),
  ('Café y onces', 'cafe', 3, '{"start":"14:00","end":"18:00"}'),
  ('Cena', 'cena', 4, '{"start":"18:00","end":"23:00"}'),
  ('Bar', 'bar', 5, '{"start":"17:00","end":"23:59"}'),
  ('Bebidas', 'bebidas', 6, NULL),
  ('Postres', 'postres', 7, NULL)
) AS c(name, slug, ord, tw)
WHERE r.slug = 'el-fogon-ibague';

-- Menu items
INSERT INTO menu_items (restaurant_id, category_id, name, slug, description, price, allergens, dietary_tags, display_order)
SELECT r.id, c.id, i.name, i.slug, i.description, i.price, i.allergens::jsonb, i.dietary::jsonb, i.ord
FROM restaurants r
JOIN (VALUES
  -- Desayunos
  ('desayunos', 'Tamal tolimense', 'tamal-tolimense', 'Masa de maíz con pollo, cerdo, huevo, arveja y zanahoria, envuelto en hoja de plátano. Con arepa.', 14000, '["eggs"]', '[]', 1),
  ('desayunos', 'Changua con almojábana', 'changua-con-almojabana', 'Caldo de leche con huevo pochado, cilantro y calado. Incluye almojábana.', 11000, '["dairy","eggs","gluten"]', '["vegetarian"]', 2),
  ('desayunos', 'Calentado tolimense', 'calentado-tolimense', 'Arroz, fríjol, chicharrón, huevo frito y arepa.', 16000, '["eggs"]', '[]', 3),
  ('desayunos', 'Huevos pericos con arepa', 'huevos-pericos', 'Huevos revueltos con tomate y cebolla larga, arepa de maíz y queso campesino.', 10000, '["eggs","dairy"]', '["vegetarian"]', 4),
  -- Almuerzos
  ('almuerzos', 'Lechona tolimense', 'lechona-tolimense', 'Cerdo relleno de arveja y arroz, horneado en leña. Con insulso y arepa.', 24000, '[]', '[]', 1),
  ('almuerzos', 'Sancocho de gallina', 'sancocho-de-gallina', 'Gallina criolla, papa, yuca, plátano y mazorca. Con arroz y aguacate.', 22000, '[]', '[]', 2),
  ('almuerzos', 'Viudo de capaz', 'viudo-de-capaz', 'Pescado de río del Magdalena cocido al vapor sobre yuca, plátano y papa, con hogao.', 28000, '[]', '[]', 3),
  ('almuerzos', 'Ensalada de quinua y aguacate', 'ensalada-quinua-aguacate', 'Quinua, aguacate, tomate cherry, mango biche y vinagreta de maracuyá.', 19000, '[]', '["vegetarian","vegan"]', 4),
  ('almuerzos', 'Ajiaco santafereño', 'ajiaco', 'Tres papas, pollo desmechado y guascas. Con crema, alcaparras y arroz.', 23000, '["dairy"]', '[]', 5),
  -- Café y onces
  ('cafe', 'Café de origen Tolima', 'cafe-origen-tolima', 'Taza de café de Planadas, filtrado en chemex.', 5000, '[]', '["vegan","sugar-free","keto"]', 1),
  ('cafe', 'Capuchino', 'capuchino', 'Espresso de origen con leche espumada.', 7000, '["dairy"]', '["vegetarian"]', 2),
  ('cafe', 'Almojábana', 'almojabana', 'Pan de queso cuajada y almidón de maíz, recién horneado.', 3500, '["dairy","eggs"]', '["vegetarian"]', 3),
  ('cafe', 'Achiras del Huila', 'achiras', 'Bizcochos de almidón de achira y queso. Porción de 10.', 6000, '["dairy"]', '["vegetarian"]', 4),
  -- Cena
  ('cena', 'Punta de anca a la parrilla', 'punta-de-anca', '350 g de punta de anca a la leña con chimichurri, papa criolla y ensalada.', 42000, '[]', '["keto"]', 1),
  ('cena', 'Pechuga gratinada', 'pechuga-gratinada', 'Pechuga de pollo con salsa de champiñones y queso gratinado. Con papa al vapor.', 32000, '["dairy"]', '[]', 2),
  ('cena', 'Hamburguesa de la casa', 'hamburguesa-de-la-casa', 'Carne de res de 180 g, queso costeño asado, tocineta y pan brioche.', 29000, '["gluten","dairy","eggs"]', '[]', 3),
  ('cena', 'Arepa rellena vegetariana', 'arepa-vegetariana', 'Arepa de choclo con queso, champiñones salteados y guacamole.', 18000, '["dairy"]', '["vegetarian"]', 4),
  ('cena', 'Papas criollas con hogao', 'papas-criollas', 'Porción de papa criolla frita con hogao casero.', 9000, '[]', '["vegan"]', 5),
  -- Bar
  ('bar', 'Cerveza Club Colombia', 'cerveza-club-colombia', 'Dorada, roja o negra. 330 ml.', 8000, '["gluten"]', '["vegan"]', 1),
  ('bar', 'Michelada', 'michelada', 'Cerveza con limón, sal y salsas de la casa.', 11000, '["gluten","soy"]', '[]', 2),
  ('bar', 'Canelazo', 'canelazo', 'Aguapanela con canela y aguardiente Tapa Roja, servido caliente.', 12000, '[]', '["vegan"]', 3),
  -- Bebidas
  ('bebidas', 'Limonada de coco', 'limonada-de-coco', 'Limón tahití, crema de coco y hielo frappé.', 9000, '[]', '["vegetarian"]', 1),
  ('bebidas', 'Jugo de lulo en agua', 'jugo-de-lulo', 'Lulo fresco del Tolima. Pide en leche si prefieres.', 6500, '[]', '["vegan"]', 2),
  ('bebidas', 'Chocolate con queso', 'chocolate-con-queso', 'Chocolate de mesa en leche, con queso campesino para fundir.', 7500, '["dairy"]', '["vegetarian"]', 3),
  ('bebidas', 'Aguapanela con limón', 'aguapanela-con-limon', 'Fría o caliente.', 4500, '[]', '["vegan"]', 4),
  -- Postres
  ('postres', 'Postre de natas', 'postre-de-natas', 'Natas de leche cocidas con panela y canela, receta de la abuela.', 9000, '["dairy","eggs"]', '["vegetarian"]', 1),
  ('postres', 'Arroz con leche', 'arroz-con-leche', 'Con canela, uvas pasas y arequipe.', 7500, '["dairy"]', '["vegetarian"]', 2),
  ('postres', 'Brownie con helado', 'brownie-con-helado', 'Brownie tibio de chocolate con helado de vainilla.', 12000, '["gluten","dairy","eggs","nuts"]', '["vegetarian"]', 3),
  ('postres', 'Fresas con crema sin azúcar', 'fresas-sin-azucar', 'Fresas de Cajamarca con crema batida endulzada con stevia.', 10000, '["dairy"]', '["vegetarian","sugar-free","keto"]', 4)
) AS i(cat, name, slug, description, price, allergens, dietary, ord) ON true
JOIN categories c ON c.restaurant_id = r.id AND c.slug = i.cat
WHERE r.slug = 'el-fogon-ibague';

-- Cross-sell rules (source → suggestion)
INSERT INTO cross_sell_rules (restaurant_id, source_item_id, suggested_item_id, suggestion_type, display_text, priority)
SELECT r.id, s.id, g.id, x.type, x.text, x.prio
FROM restaurants r
JOIN (VALUES
  ('tamal-tolimense', 'chocolate-con-queso', 'drink', 'Acompáñalo con', 1),
  ('tamal-tolimense', 'cafe-origen-tolima', 'drink', 'Acompáñalo con', 2),
  ('calentado-tolimense', 'jugo-de-lulo', 'drink', 'Acompáñalo con', 1),
  ('lechona-tolimense', 'limonada-de-coco', 'drink', 'Acompáñalo con', 1),
  ('lechona-tolimense', 'postre-de-natas', 'dessert', 'Termina con', 2),
  ('sancocho-de-gallina', 'jugo-de-lulo', 'drink', 'Acompáñalo con', 1),
  ('sancocho-de-gallina', 'arroz-con-leche', 'dessert', 'Termina con', 2),
  ('ajiaco', 'limonada-de-coco', 'drink', 'Acompáñalo con', 1),
  ('viudo-de-capaz', 'aguapanela-con-limon', 'drink', 'Acompáñalo con', 1),
  ('punta-de-anca', 'cerveza-club-colombia', 'drink', 'Acompáñalo con', 1),
  ('punta-de-anca', 'papas-criollas', 'upsell', 'Hazlo combo', 2),
  ('punta-de-anca', 'brownie-con-helado', 'dessert', 'Termina con', 3),
  ('hamburguesa-de-la-casa', 'papas-criollas', 'upsell', 'Hazlo combo', 1),
  ('hamburguesa-de-la-casa', 'michelada', 'drink', 'Acompáñalo con', 2),
  ('pechuga-gratinada', 'limonada-de-coco', 'drink', 'Acompáñalo con', 1),
  ('cafe-origen-tolima', 'almojabana', 'complement', 'Va perfecto con', 1),
  ('cafe-origen-tolima', 'achiras', 'complement', 'Va perfecto con', 2),
  ('capuchino', 'brownie-con-helado', 'dessert', 'Termina con', 1),
  ('capuchino', 'almojabana', 'complement', 'Va perfecto con', 2)
) AS x(src, sug, type, text, prio) ON true
JOIN menu_items s ON s.restaurant_id = r.id AND s.slug = x.src
JOIN menu_items g ON g.restaurant_id = r.id AND g.slug = x.sug
WHERE r.slug = 'el-fogon-ibague';

COMMIT;
