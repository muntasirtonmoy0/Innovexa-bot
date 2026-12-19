import { auth, subscribeToAuthProfile, loginWithGoogle, logoutUser } from "./firebase-config.js";

const STORAGE_KEY = "ix_discord_session_v1";

// Set your Discord OAuth2 Client ID & callback URL (backend/serverless exchanges code -> token)
export const DISCORD_OAUTH_CONFIG = {
  clientId: "YOUR_DISCORD_APPLICATION_CLIENT_ID",
  redirectUri: `${window.location.origin}/api/auth/discord/callback`,
  scopes: ["identify", "guilds"]
};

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

// Reads ?session=... base64 payload if your OAuth callback redirects back to the SPA/page
export function consumeCallbackSessionFromUrl() {
  const url = new URL(window.location.href);
  const encoded = url.searchParams.get("discord_session");
  if (!encoded) return null;
  try {
    const json = atob(decodeURIComponent(encoded));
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
    const discordAvatar = buildDiscordAvatarUrl(discordUser);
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
