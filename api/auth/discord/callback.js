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
  const rawGuilds = guildsRes.ok ? await guildsRes.json() : [];

  // Keep only guilds where the user is Owner, Admin (0x8), or Manage Guild (0x20)
  const slimGuilds = Array.isArray(rawGuilds)
    ? rawGuilds
        .filter((g) => {
          const perms = BigInt(g.permissions || "0");
          return Boolean(g.owner) || (perms & 0x8n) !== 0n || (perms & 0x20n) !== 0n;
        })
        .slice(0, 40)
        .map((g) => ({
          id: String(g.id),
          name: String(g.name || "").slice(0, 60),
          icon: g.icon || null,
          owner: Boolean(g.owner),
          permissions: String(g.permissions || "0")
        }))
    : [];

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
        public_flags: user.public_flags || 0,
        avatar_decoration_data: user.avatar_decoration_data
          ? { asset: user.avatar_decoration_data.asset, sku_id: user.avatar_decoration_data.sku_id }
          : null
      },
      guilds: slimGuilds,
      syncedAt: Date.now()
    }),
    "utf8"
  ).toString("base64url");

  const sep = returnTo.includes("?") ? "&" : "?";
  res.writeHead(302, {
    Location: `${returnTo}${sep}discord_session=${encodeURIComponent(sessionPayload)}`
  });
  res.end();
}
