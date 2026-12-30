// Fetches Sol Onyx's upcoming shows from Bandsintown.
//
// The API key lives in a Netlify environment variable named BANDSINTOWN_APP_ID,
// so it never appears in the page source. Set it once in the Netlify dashboard:
//   Site configuration -> Environment variables -> Add -> BANDSINTOWN_APP_ID
//
// If the key is missing, or Bandsintown is unreachable, this returns an empty
// list and the Tour page quietly keeps showing "To Be Announced".

const ARTIST = "Sol Onyx";

export default async () => {
  const empty = (reason) =>
    new Response(JSON.stringify({ shows: [], reason }), {
      status: 200,
      headers: {
        "content-type": "application/json",
        "cache-control": "public, max-age=300",
      },
    });

  const appId = process.env.BANDSINTOWN_APP_ID;
  if (!appId) return empty("no-key");

  const url =
    "https://rest.bandsintown.com/artists/" +
    encodeURIComponent(ARTIST) +
    "/events?date=upcoming&app_id=" +
    encodeURIComponent(appId);

  let payload;
  try {
    const res = await fetch(url, { headers: { accept: "application/json" } });
    if (!res.ok) return empty("upstream-" + res.status);
    payload = await res.json();
  } catch (err) {
    return empty("fetch-failed");
  }

  if (!Array.isArray(payload)) return empty("unexpected-shape");

  const shows = payload.map((e) => {
    const v = e.venue || {};
    const offer = (e.offers || []).find((o) => o.type === "Tickets");
    return {
      datetime: e.datetime || null,
      venue: v.name || "",
      city: v.city || "",
      region: v.region || "",
      country: v.country || "",
      tickets: (offer && offer.url) || e.url || "",
    };
  });

  return new Response(JSON.stringify({ shows }), {
    status: 200,
    headers: {
      "content-type": "application/json",
      // cached at Netlify's edge for 30 minutes, so Bandsintown isn't hit on every visit
      "cache-control": "public, max-age=1800, stale-while-revalidate=86400",
    },
  });
};

export const config = { path: "/api/tour-dates" };
