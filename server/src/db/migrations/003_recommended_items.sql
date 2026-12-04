-- Dishes the restaurant chooses to push: shown in a "Recomendados" section at the top of the menu.
ALTER TABLE menu_items ADD COLUMN is_recommended BOOLEAN NOT NULL DEFAULT false;
