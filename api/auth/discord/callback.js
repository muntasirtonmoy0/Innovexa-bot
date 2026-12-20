export default async function handler(req, res) {
  const { code, state } = req.query || {};
  if (!code) {
    return res.status(400).send("Missing OAuth2 code.");
  }

  const clientId = process.env.DISCORD_CLIENT_ID;
  const clientSecret = process.env.DISCORD_CLIENT_SECRET;
  const redirectUri =
    process.env.DISCORD_REDIRECT_URI ||
    "https://innovexa-studio.xyz/api/auth/discord/callback";

  if (!clientId || !clientSecret) {
    return res.status(500).send("Missing Discord OAuth env vars.");
  }

  const tokenRes = await fetch("https://discord.com/api/oauth2/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: clientId,
      client_secret: clientSecret,
      grant_type: "authorization_code",
      code: String(code),
      redirect_uri: redirectUri
    })
  });

  if (!tokenRes.ok) {
    const errText = await tokenRes.text();
    return res.status(502).send(`Discord token exchange failed: ${errText}`);
  }

  const tokenData = await tokenRes.json();
  const headers = { Authorization: `Bearer ${tokenData.access_token}` };

  const [userRes, guildsRes] = await Promise.all([
    fetch("https://discord.com/api/users/@me", { headers }),
    fetch("https://discord.com/api/users/@me/guilds", { headers })
  ]);

  if (!userRes.ok) {
    return res.status(502).send("Failed to fetch Discord user profile.");
  }

  const user = await userRes.json();
  const guilds = guildsRes.ok ? await guildsRes.json() : [];

  let returnTo = "/account";
  if (state) {
    try {
      const parsedState = JSON.parse(Buffer.from(String(state), "base64").toString("utf8"));
      if (typeof parsedState?.returnTo === "string" && parsedState.returnTo.startsWith("/")) {
        returnTo = parsedState.returnTo;
      }
    } catch {
      // Keep default /account redirect
    }
  }

  const sessionPayload = Buffer.from(
    JSON.stringify({
      user: {
        id: user.id,
        username: user.username,
        global_name: user.global_name || null,
        discriminator: user.discriminator || "0",
        avatar: user.avatar || null,
        banner: user.banner || null,
        accent_color: user.accent_color || null,
        public_flags: user.public_flags || 0,
        avatar_decoration_data: user.avatar_decoration_data || null
      },
      guilds: Array.isArray(guilds) ? guilds : [],
      syncedAt: Date.now()
    }),
    "utf8"
  ).toString("base64");

  const sep = returnTo.includes("?") ? "&" : "?";
  res.writeHead(302, {
    Location: `${returnTo}${sep}discord_session=${encodeURIComponent(sessionPayload)}`
  });
  res.end();
}
