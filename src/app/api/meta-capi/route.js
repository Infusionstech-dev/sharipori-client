import {
  META_EVENT_NAMES,
  buildCustomData,
  buildUserData,
  isMetaConfigured,
  sendToMeta,
} from "@/lib/metaCapi";

const MAX_BODY = 20_000;

const reply = (status) => new Response(null, { status });

// Only this site's own pages may send events, or anyone could post fake ones under our pixel.
const fromThisSite = (request) => {
  if (request.headers.get("sec-fetch-site") === "same-origin") {
    return true;
  }
  try {
    return new URL(request.headers.get("origin")).host === request.headers.get("host");
  } catch {
    return false;
  }
};

// Receives the browser's events (see lib/analytics.js) and passes them to Meta with the same
// event_id the Pixel got, so Meta counts each once. purchase is sent by the order API instead.
export async function POST(request) {
  if (!fromThisSite(request)) {
    return reply(403);
  }
  if (!isMetaConfigured()) {
    return reply(204);
  }
  const raw = await request.text();
  if (raw.length > MAX_BODY) {
    return reply(413);
  }
  let body;
  try {
    body = JSON.parse(raw);
  } catch {
    return reply(400);
  }
  const eventName = META_EVENT_NAMES[body?.event];
  if (!eventName || typeof body.event_id !== "string" || !body.event_id) {
    return reply(400);
  }

  // Only pages of this site are reported as the event's source. Compared by host, because
  // behind Nginx this server itself is reached over plain http.
  let url;
  try {
    const page = new URL(body.url);
    url = page.host === request.headers.get("host") ? page.href.slice(0, 1000) : undefined;
  } catch {
    url = undefined;
  }

  await sendToMeta({
    eventName,
    eventId: body.event_id.slice(0, 100),
    url,
    userData: buildUserData(request, body.user && typeof body.user === "object" ? body.user : {}),
    customData: body.event === "page_view" ? undefined : buildCustomData(body.ecommerce),
  });
  return reply(204);
}
