// Finishes the GitHub login for the CMS: swaps the code for a token and hands
// it back to the /admin window that opened this popup.
//
// Needs the Netlify environment variables GITHUB_CLIENT_ID and
// GITHUB_CLIENT_SECRET.

const fail = (status, message) =>
  new Response(message, {
    status,
    headers: {
      "content-type": "text/plain; charset=utf-8",
      "cache-control": "no-store",
    },
  });

export default async (req) => {
  const clientId = process.env.GITHUB_CLIENT_ID;
  const clientSecret = process.env.GITHUB_CLIENT_SECRET;
  const missing = [
    !clientId && "GITHUB_CLIENT_ID",
    !clientSecret && "GITHUB_CLIENT_SECRET",
  ].filter(Boolean);
  if (missing.length) {
    return fail(500, "GitHub login is not configured: missing " + missing.join(" and ") + ".");
  }

  const params = new URL(req.url).searchParams;
  const state = params.get("state");
  const cookie = (req.headers.get("cookie") || "").match(/(?:^|;\s*)oauth_state=([^;]+)/);
  if (!state || !cookie || cookie[1] !== state) {
    return fail(403, "Login rejected: the state did not match. Close this window and try again.");
  }

  const code = params.get("code");
  if (!code) return fail(400, "Login failed: GitHub did not return a code.");

  let data;
  try {
    const res = await fetch("https://github.com/login/oauth/access_token", {
      method: "POST",
      headers: { accept: "application/json", "content-type": "application/json" },
      body: JSON.stringify({ client_id: clientId, client_secret: clientSecret, code }),
    });
    data = await res.json();
  } catch (err) {
    return fail(502, "Login failed: could not get a token from GitHub.");
  }

  if (!data.access_token) {
    return fail(502, "Login failed: " + (data.error_description || data.error || "no token returned."));
  }

  // "<" is escaped so the value can never close the script tag
  const token = JSON.stringify(data.access_token).replace(/</g, "\\u003c");

  const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>Signing in…</title>
</head>
<body>
<p>Signing in…</p>
<script>
(function(){
  var theAccessToken = ${token};
  window.addEventListener('message', function(event){
    if (event.origin !== 'https://solonyx.com.au' || event.source !== window.opener) return;
    window.opener.postMessage('authorization:github:success:' + JSON.stringify({ token: theAccessToken, provider: 'github' }), event.origin);
  });
  window.opener.postMessage('authorizing:github', '*');
})();
</script>
</body>
</html>`;

  return new Response(html, {
    status: 200,
    headers: {
      "content-type": "text/html; charset=utf-8",
      "cache-control": "no-store",
      "set-cookie": "oauth_state=; Path=/oauth; Max-Age=0; HttpOnly; Secure; SameSite=Lax",
    },
  });
};

export const config = { path: "/oauth/callback" };
