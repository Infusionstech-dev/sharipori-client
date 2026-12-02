// Shop events for Google Tag Manager, which runs GA4 and the Meta Pixel. The site itself
// loads no gtag.js and no fbq: both are tags inside the container.
// Event names and fields follow GA4's reference:
// https://developers.google.com/analytics/devguides/collection/ga4/reference/events?client_type=gtag
//
// Every push carries an event_id. The events in SERVER_EVENTS are also sent, with the same
// event_id, to /api/meta-capi, which passes them to Meta's Conversions API. Meta counts a
// browser event and a server event with the same id once. purchase is sent to Meta by the
// order API instead, with the id purchaseEventId(orderNo).
//
// Customer details (user_phone, user_email, user_fn, user_ln, user_city) are pushed only on
// checkout events, for the Meta tags. The GA4 tags must never be set up to send them.
export const GTM_ID = process.env.NEXT_PUBLIC_GTM_ID ?? "";

const CURRENCY = "BDT";
const BRAND = "ShariPori";
const SERVER_EVENTS = ["page_view", "view_item", "add_to_cart", "begin_checkout", "add_payment_info"];

const round = (value) => Math.round(value * 100) / 100;

let started = false;

// Tag Manager's start signal, queued once ahead of the first event.
export function initAnalytics() {
  if (typeof window === "undefined" || started) {
    return;
  }
  started = true;
  window.dataLayer = window.dataLayer || [];
  window.dataLayer.push({ "gtm.start": Date.now(), event: "gtm.js" });
}

export const purchaseEventId = (orderNo) => `purchase_${orderNo}`;

const newEventId = (event) => {
  const random =
    window.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
  return `${event}_${random}`;
};

// 01XXXXXXXXX -> 8801XXXXXXXXX, the form Meta matches phone numbers in.
export function toBdPhone(phone) {
  const digits = String(phone ?? "").replace(/\D/g, "");
  if (!digits) return undefined;
  if (digits.startsWith("880")) return digits;
  if (digits.startsWith("0")) return `88${digits}`;
  if (digits.length === 10 && digits.startsWith("1")) return `880${digits}`;
  return digits;
}

// The checkout's customer, as the Meta tags read it. Empty fields are left out.
export function customerFields({ name, phone, email, city } = {}) {
  const [first, ...rest] = String(name ?? "").trim().split(/\s+/);
  const fields = {
    user_phone: toBdPhone(phone),
    user_email: email?.trim().toLowerCase() || undefined,
    user_fn: first || undefined,
    user_ln: rest.join(" ") || undefined,
    user_city: city?.trim() || undefined,
  };
  return Object.fromEntries(Object.entries(fields).filter(([, value]) => value));
}

function sendToServer(body) {
  const json = JSON.stringify(body);
  if (navigator.sendBeacon?.("/api/meta-capi", new Blob([json], { type: "application/json" }))) {
    return;
  }
  fetch("/api/meta-capi", {
    method: "POST",
    body: json,
    keepalive: true,
    headers: { "Content-Type": "application/json" },
  }).catch(() => {});
}

// Pushes one event and returns its event_id. params with items are GA4 ecommerce data; any
// other params (search_term, method) go on the event itself.
export function track(event, params = {}, { user, eventId } = {}) {
  if (typeof window === "undefined") {
    return null;
  }
  try {
    initAnalytics();
    const event_id = eventId ?? newEventId(event);
    const ecommerce = params.items ? params : null;
    if (ecommerce) {
      // Cleared first, or Tag Manager would merge this event's items into the previous one's.
      window.dataLayer.push({ ecommerce: null });
    }
    window.dataLayer.push({
      event,
      event_id,
      ...(ecommerce ? { ecommerce } : params),
      ...user,
    });
    if (SERVER_EVENTS.includes(event)) {
      sendToServer({ event, event_id, ecommerce, user, url: window.location.href });
    }
    return event_id;
  } catch {
    // Measuring must never break shopping.
    return null;
  }
}

// One GA4 item. item_id is the variant's SKU when the variant is known, which is also the id
// Meta matches against the catalog. price is what one unit costs; discount is what it saves.
const item = ({ id, sku, name, price, regularPrice, quantity = 1, variant, categories = [], index }) => {
  const result = { item_name: name, item_brand: BRAND, price: round(Number(price) || 0), quantity };
  if (sku || id) result.item_id = String(sku || id);
  if (variant) result.item_variant = variant;
  if (regularPrice > price) result.discount = round(regularPrice - price);
  if (index !== undefined) result.index = index;
  categories.slice(0, 5).forEach((category, level) => {
    result[level ? `item_category${level + 1}` : "item_category"] = category;
  });
  return result;
};

const variantName = (color, size) => [color, size].filter(Boolean).join(" / ");

// A product as listings return it. No variant is chosen there, so the id is the product's.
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
    sku: variant?.sku,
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
    sku: line.sku,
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
