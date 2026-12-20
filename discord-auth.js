import { auth, subscribeToAuthProfile, loginWithGoogle, logoutUser } from "./firebase-config.js";

const STORAGE_KEY = "ix_discord_session_v1";

// Set your Discord OAuth2 Client ID & callback URL (backend/serverless exchanges code -> token)
export const DISCORD_OAUTH_CONFIG = {
  clientId: "1504477666240106659",
  redirectUri: `https://innovexa-studio.xyz/api/auth/discord/callback`,
  scopes: ["identify", "guilds"]
};

const DISCORD_FLAGS = [
  { bit: 1 << 0, label: "Discord Staff" },
  { bit: 1 << 1, label: "Partnered Server Owner" },
  { bit: 1 << 2, label: "HypeSquad Events" },
  { bit: 1 << 3, label: "Bug Hunter Lv.1" },
  { bit: 1 << 6, label: "HypeSquad Bravery" },
  { bit: 1 << 7, label: "HypeSquad Brilliance" },
  { bit: 1 << 8, label: "HypeSquad Balance" },
  { bit: 1 << 9, label: "Early Supporter" },
  { bit: 1 << 14, label: "Bug Hunter Lv.2" },
  { bit: 1 << 17, label: "Early Verified Bot Dev" },
  { bit: 1 << 18, label: "Moderator Alumni" },
  { bit: 1 << 22, label: "Active Developer" }
];

export function getDiscordSession() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed?.user?.id) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function setDiscordSession(session) {
  if (!session) {
    localStorage.removeItem(STORAGE_KEY);
  } else {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(session));
  }
  window.dispatchEvent(new CustomEvent("ix-auth-changed"));
}

export function clearDiscordSession() {
  setDiscordSession(null);
}

export function buildDiscordAvatarUrl(user) {
  if (!user?.id) return null;
  if (user.avatar) {
    const ext = String(user.avatar).startsWith("a_") ? "gif" : "png";
    return `https://cdn.discordapp.com/avatars/${user.id}/${user.avatar}.${ext}?size=128`;
  }
  const idx = user.discriminator && user.discriminator !== "0"
    ? Number(user.discriminator) % 5
    : (BigInt(user.id) >> 22n) % 6n;
  return `https://cdn.discordapp.com/embed/avatars/${Number(idx)}.png`;
}

export function extractDiscordCosmetics(user) {
  if (!user?.id) {
    return {
      avatarUrl: null,
      avatarAnimated: false,
      bannerUrl: null,
      bannerAnimated: false,
      bannerNotice: "Banner not available (not signed in with Discord)",
      decorationUrl: null,
      decorationSku: null,
      badges: []
    };
  }

  const avatarAnimated = Boolean(user.avatar && String(user.avatar).startsWith("a_"));
  const avatarUrl = buildDiscordAvatarUrl(user);

  const bannerAnimated = Boolean(user.banner && String(user.banner).startsWith("a_"));
  const bannerUrl = user.banner
    ? `https://cdn.discordapp.com/banners/${user.id}/${user.banner}.${bannerAnimated ? "gif" : "png"}?size=600`
    : null;

  const deco = user.avatar_decoration_data || null;
  const decorationUrl = deco?.asset
    ? `https://cdn.discordapp.com/avatar-decoration-presets/${deco.asset}.png?size=160`
    : null;

  const flags = Number(user.public_flags || 0);
  const badges = DISCORD_FLAGS.filter((f) => (flags & f.bit) === f.bit).map((f) => f.label);

  return {
    avatarUrl,
    avatarAnimated,
    bannerUrl,
    bannerAnimated,
    bannerNotice: bannerUrl
      ? (bannerAnimated ? "Animated Banner" : "Static Banner")
      : "Banner not available (no Nitro or unset)",
    decorationUrl,
    decorationSku: deco?.sku_id || null,
    badges
  };
}

export function startDiscordOAuth(returnTo = window.location.pathname) {
  if (!DISCORD_OAUTH_CONFIG.clientId || DISCORD_OAUTH_CONFIG.clientId.startsWith("YOUR_")) {
    console.warn("Set DISCORD_OAUTH_CONFIG.clientId in discord-auth.js");
    return;
  }
  const state = btoa(JSON.stringify({ returnTo, ts: Date.now() }));
  sessionStorage.setItem("ix_discord_oauth_state", state);
  const params = new URLSearchParams({
    client_id: DISCORD_OAUTH_CONFIG.clientId,
    response_type: "code",
    redirect_uri: DISCORD_OAUTH_CONFIG.redirectUri,
    scope: DISCORD_OAUTH_CONFIG.scopes.join(" "),
    state
  });
  window.location.href = `https://discord.com/oauth2/authorize?${params.toString()}`;
}

// Reads ?discord_session=... base64/base64url payload from the OAuth callback redirect
export function consumeCallbackSessionFromUrl() {
  const url = new URL(window.location.href);
  const encoded = url.searchParams.get("discord_session");
  if (!encoded) return null;
  try {
    const normalized = decodeURIComponent(encoded).replace(/-/g, "+").replace(/_/g, "/");
    const padded = normalized.padEnd(normalized.length + ((4 - (normalized.length % 4)) % 4), "=");
    const json = atob(padded);
    const session = JSON.parse(json);
    setDiscordSession(session);
    url.searchParams.delete("discord_session");
    window.history.replaceState({}, "", url.toString());
    return session;
  } catch {
    return null;
  }
}

export function filterManageableGuilds(guilds = []) {
  const MANAGE_GUILD = 0x20;
  const ADMINISTRATOR = 0x8;
  return guilds
    .filter((g) => {
      const perms = BigInt(g.permissions || "0");
      return Boolean(g.owner) || (perms & BigInt(ADMINISTRATOR)) !== 0n || (perms & BigInt(MANAGE_GUILD)) !== 0n;
    })
    .map((g) => ({
      id: String(g.id),
      name: g.name,
      iconUrl: g.icon ? `https://cdn.discordapp.com/icons/${g.id}/${g.icon}.png?size=64` : null,
      isOwner: Boolean(g.owner),
      roleLabel: g.owner ? "Owner" : "Admin"
    }));
}

/**
 * Unified auth state:
 * - Avatar priority: 1) Discord avatar, 2) Google avatar, 3) IX monogram fallback
 */
export function subscribeUnifiedAuth(callback) {
  consumeCallbackSessionFromUrl();
  let latestFirebase = null;

  const emit = () => {
    const discord = getDiscordSession();
    const discordUser = discord?.user || null;
    const cosmetics = extractDiscordCosmetics(discordUser);
    const discordAvatar = cosmetics.avatarUrl;
    const googleAvatar = latestFirebase?.photoURL || null;

    const authenticated = Boolean(discordUser || latestFirebase?.authenticated);
    const provider = discordUser ? "discord" : latestFirebase?.authenticated ? "google" : null;
    const avatarUrl = discordAvatar || googleAvatar || null;

    const displayName = discordUser
      ? (discordUser.global_name || discordUser.username)
      : (latestFirebase?.displayName || "Guest");

    const handle = discordUser
      ? `@${discordUser.username}`
      : (latestFirebase?.email || latestFirebase?.uid || "@guest");

    const manageableGuilds = filterManageableGuilds(discord?.guilds || []);

    callback({
      authenticated,
      provider,
      avatarUrl,
      cosmetics,
      displayName,
      handle,
      email: latestFirebase?.email || "",
      uid: latestFirebase?.uid || null,
      discordUser,
      manageableGuilds,
      isOwner: Boolean(latestFirebase?.isOwner),
      isStaff: Boolean(latestFirebase?.isStaff),
      restricted: Boolean(latestFirebase?.restricted),
      allocation: latestFirebase?.allocation || {
        label: discordUser ? "Discord Connected" : "Guest",
        maxGuilds: manageableGuilds.length || 0
      },
      rawFirebase: latestFirebase
    });
  };

  const unsubFirebase = subscribeToAuthProfile((profile) => {
    latestFirebase = profile;
    emit();
  });

  const onStorage = () => emit();
  window.addEventListener("ix-auth-changed", onStorage);
  window.addEventListener("storage", onStorage);

  return () => {
    if (typeof unsubFirebase === "function") unsubFirebase();
    window.removeEventListener("ix-auth-changed", onStorage);
    window.removeEventListener("storage", onStorage);
  };
}

export async function signOutAll() {
  clearDiscordSession();
  if (auth.currentUser) {
    await logoutUser().catch(() => {});
  }
}

export { loginWithGoogle };
