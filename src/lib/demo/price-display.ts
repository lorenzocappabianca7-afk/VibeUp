/**
 * Demo presentation switch for venue prices.
 * true: the demo shows the placeholder "X €" instead of a venue amount.
 * false: venue prices appear as before.
 * Catalog prices and budget math stay unchanged either way.
 */
export const DEMO_HIDE_PRICES = true;

/** Placeholder shown wherever a demo venue price would appear. */
export const DEMO_HIDDEN_PRICE_LABEL = "X €";

export function demoVenuePricesHidden() {
  return DEMO_HIDE_PRICES;
}
