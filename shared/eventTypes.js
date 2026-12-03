export const EVENT_TYPES = {
  MENU_VIEW: 'menu_view', // menu opened
  CATEGORY_VIEW: 'category_view', // category tab tapped or section scrolled into view
  ITEM_VIEW: 'item_view', // item card visible in viewport (impression)
  ITEM_TAP: 'item_tap', // item detail opened
  SUGGESTION_SHOWN: 'suggestion_shown',
  SUGGESTION_TAPPED: 'suggestion_tapped',
  FILTER_APPLIED: 'filter_applied',
  BADGE_CLICKED: 'badge_clicked',
};

export const EVENT_TYPE_LIST = Object.values(EVENT_TYPES);

export const DEVICE_TYPES = ['mobile', 'tablet', 'desktop'];

// Cross-sell suggestion types and their customer-facing copy (Spanish UI).
export const SUGGESTION_TYPES = {
  complement: 'Va perfecto con',
  drink: 'Acompáñalo con',
  dessert: 'Termina con',
  upsell: 'Hazlo combo',
};

export const SUGGESTION_TYPE_LIST = Object.keys(SUGGESTION_TYPES);

export const MAX_SUGGESTIONS = 3;
