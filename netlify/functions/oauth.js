// Starts the GitHub login for the CMS at /admin.
//
// Needs the Netlify environment variable GITHUB_CLIENT_ID, from a GitHub OAuth
// app whose callback URL is https://solonyx.com.au/oauth/callback.

const REDIRECT_URI = "https://solonyx.com.au/oauth/callback";

export default async () => {
  const clientId = process.env.GITHUB_CLIENT_ID;
  if (!clientId) {
    return new Response(
      "GitHub login is not configured: the GITHUB_CLIENT_ID environment variable is missing.",
      { status: 500, headers: { "content-type": "text/plain; charset=utf-8" } }
    );
  }

  const state = crypto.randomUUID();

  const url = new URL("https://github.com/login/oauth/authorize");
  url.searchParams.set("client_id", clientId);
  url.searchParams.set("redirect_uri", REDIRECT_URI);
  url.searchParams.set("scope", "public_repo,read:user");
  url.searchParams.set("state", state);

  return new Response(null, {
    status: 302,
    headers: {
      location: url.toString(),
      "set-cookie": `oauth_state=${state}; Path=/oauth; Max-Age=600; HttpOnly; Secure; SameSite=Lax`,
      "cache-control": "no-store",
    },
  });
};

export const config = { path: "/oauth" };
