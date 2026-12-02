// Server only: sends shop events to Meta's Conversions API. Imported by app/api/meta-capi.
// Customer details are hashed (SHA-256) here before they leave the server; Meta requires it.
// IP, browser and the _fbp/_fbc cookies are sent as they are, as Meta asks.
import { createHash } from "crypto";

const TIMEOUT_MS = 5000;
const MAX_ITEMS = 50;

export const META_EVENT_NAMES = {
  page_view: "PageView",
  view_item: "ViewContent",
  add_to_cart: "AddToCart",
  begin_checkout: "InitiateCheckout",
  add_payment_info: "AddPaymentInfo",
};

const config = () => ({
  pixelId: process.env.META_PIXEL_ID ?? "",
  token: process.env.META_CAPI_TOKEN ?? "",
  version: process.env.META_API_VERSION ?? "",
  testCode: process.env.META_TEST_EVENT_CODE ?? "",
});

export const isMetaConfigured = () => {
  const { pixelId, token, version } = config();
  return Boolean(pixelId && token && version);
};

const text = (value, max = 200) =>
  typeof value === "string" || typeof value === "number" ? String(value).slice(0, max) : "";

const sha = (value) =>
  value ? createHash("sha256").update(value.trim().toLowerCase()).digest("hex") : undefined;

const withoutEmpty = (object) =>
  Object.fromEntries(Object.entries(object).filter(([, value]) => value !== undefined));

export function buildUserData(request, user = {}) {
  const forwarded = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  const phone = text(user.user_phone).replace(/\D/g, "");
  const city = text(user.user_city).toLowerCase().replace(/[^a-z]/g, "");
  return withoutEmpty({
    // Nginx sets X-Real-IP to the visitor's address. X-Forwarded-For can be typed by anyone.
    client_ip_address: request.headers.get("x-real-ip") || forwarded || undefined,
    client_user_agent: request.headers.get("user-agent") || undefined,
    fbp: request.cookies.get("_fbp")?.value,
    fbc: request.cookies.get("_fbc")?.value,
    ph: phone ? [sha(phone)] : undefined,
    em: text(user.user_email) ? [sha(text(user.user_email))] : undefined,
    fn: sha(text(user.user_fn)),
    ln: sha(text(user.user_ln)),
    ct: sha(city),
    country: sha("bd"),
  });
}

export function buildCustomData(ecommerce) {
  if (!ecommerce || typeof ecommerce !== "object") {
    return undefined;
  }
  const items = (Array.isArray(ecommerce.items) ? ecommerce.items : [])
    .slice(0, MAX_ITEMS)
    .map((item) => ({
      id: text(item?.item_id, 100),
      quantity: Number(item?.quantity) || 1,
      item_price: Number(item?.price) || 0,
    }))
    .filter((item) => item.id);
  return withoutEmpty({
    currency: "BDT",
    value: Number(ecommerce.value) || 0,
    content_type: "product",
    content_ids: items.map((item) => item.id),
    contents: items,
  });
}

// Never throws: a failure here must not break the page that sent the event.
export async function sendToMeta({ eventName, eventId, url, userData, customData }) {
  if (!isMetaConfigured()) {
    return;
  }
  const { pixelId, token, version, testCode } = config();
  const body = withoutEmpty({
    data: [
      withoutEmpty({
        event_name: eventName,
        event_time: Math.floor(Date.now() / 1000),
        event_id: eventId,
        action_source: "website",
        event_source_url: url,
        user_data: userData,
        custom_data: customData,
      }),
    ],
    test_event_code: testCode || undefined,
    // In the body, not the URL, so the token never lands in a request log.
    access_token: token,
  });
  try {
    const response = await fetch(
      `https://graph.facebook.com/${encodeURIComponent(version)}/${encodeURIComponent(pixelId)}/events`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(TIMEOUT_MS),
      }
    );
    if (!response.ok) {
      console.error("Meta CAPI error", response.status, (await response.text()).slice(0, 500));
    }
  } catch (error) {
    console.error("Meta CAPI error", error.message);
  }
}
