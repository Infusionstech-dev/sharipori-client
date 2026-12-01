// Google Analytics 4 events (names and fields of Google's reference):
// https://developers.google.com/analytics/devguides/collection/ga4/reference/events?client_type=gtag
// Every event goes into window.dataLayer, in one of two formats:
// - NEXT_PUBLIC_GTM_ID set: Tag Manager's { event, ecommerce }. GA4 is then set up inside the
//   container, and the measurement ID below is ignored so nothing is counted twice.
// - otherwise: gtag calls, sent by gtag.js when NEXT_PUBLIC_GA_MEASUREMENT_ID is set.
// With neither set, nothing leaves the browser.
// Never send names of people, phone numbers, emails or addresses.
export const GTM_ID = process.env.NEXT_PUBLIC_GTM_ID ?? "";
export const GA_MEASUREMENT_ID = process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID ?? "";

const CURRENCY = "BDT";

const round = (value) => Math.round(value * 100) / 100;

let configured = false;

// gtag.js only understands the "arguments" object, so this cannot be an arrow function.
function gtag() {
  window.dataLayer.push(arguments);
}

// Queues the setup once, ahead of the first event, even while gtag.js is still loading.
export function initAnalytics() {
  if (typeof window === "undefined" || configured) {
    return;
  }
  configured = true;
  window.dataLayer = window.dataLayer || [];
  if (GTM_ID) {
    window.dataLayer.push({ "gtm.start": Date.now(), event: "gtm.js" });
    return;
  }
  gtag("js", new Date());
  if (GA_MEASUREMENT_ID) {
    gtag("config", GA_MEASUREMENT_ID);
  }
}

function pushToTagManager(event, params) {
  if (!params.items) {
    window.dataLayer.push({ event, ...params });
    return;
  }
  // Cleared first, or Tag Manager would merge this event's items into the previous one's.
  window.dataLayer.push({ ecommerce: null });
  window.dataLayer.push({ event, ecommerce: params });
}

export function track(event, params = {}) {
  if (typeof window === "undefined") {
    return;
  }
  try {
    initAnalytics();
    if (GTM_ID) {
      pushToTagManager(event, params);
    } else {
      gtag("event", event, params);
    }
  } catch {
    // Measuring must never break shopping.
  }
}

// One GA4 item. price is what one unit costs; discount is what one unit saves.
const item = ({ id, name, price, regularPrice, quantity = 1, variant, categories = [], index }) => {
  const result = { item_name: name, price: round(Number(price) || 0), quantity };
  if (id) result.item_id = String(id);
  if (variant) result.item_variant = variant;
  if (regularPrice > price) result.discount = round(regularPrice - price);
  if (index !== undefined) result.index = index;
  categories.slice(0, 5).forEach((category, level) => {
    result[level ? `item_category${level + 1}` : "item_category"] = category;
  });
  return result;
};

const variantName = (color, size) => [color, size].filter(Boolean).join(" / ");

// A product as listings return it.
export const itemFromCard = (product, index) =>
  item({
    id: product.id,
    name: product.nameEn,
    price: product.salePrice ?? product.price,
    regularPrice: product.price,
    index,
  });

// A product page's product with the chosen variant, if there is one.
export const itemFromProduct = (product, variant) => {
  const priced = variant ?? product;
  return item({
    id: product.id,
    name: product.nameEn,
    price: priced.salePrice ?? priced.price,
    regularPrice: priced.price,
    variant: variantName(variant?.color?.name, variant?.size?.label),
    categories: product.breadcrumb?.map((crumb) => crumb.nameEn),
  });
};

// A line of the cart, a guest cart snapshot or a line of a placed order.
export const itemFromLine = (line, quantity = line.quantity) =>
  item({
    id: line.productId,
    name: line.name,
    price: line.price ?? line.lineTotal / line.quantity,
    regularPrice: line.regularPrice,
    quantity,
    variant: variantName(line.color, line.size),
  });

// currency, value (price × quantity of all items, without delivery) and items.
export const ecommerce = (items, extra = {}) => ({
  currency: CURRENCY,
  value: round(items.reduce((total, entry) => total + entry.price * entry.quantity, 0)),
  ...extra,
  items,
});

// A coupon lowers what is paid, so it is shared across the items by their value. That keeps
// value equal to the sum of price × quantity, which is how GA4 defines it.
export const withOrderDiscount = (items, discount) => {
  const total = items.reduce((sum, entry) => sum + entry.price * entry.quantity, 0);
  if (!(discount > 0) || !total) {
    return items;
  }
  const share = Math.max(0, 1 - discount / total);
  return items.map((entry) => {
    const price = round(entry.price * share);
    return { ...entry, price, discount: round((entry.discount ?? 0) + entry.price - price) };
  });
};
