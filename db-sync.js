import { initializeApp, getApps } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import {
  getFirestore,
  collection,
  doc,
  addDoc,
  setDoc,
  getDoc,
  query,
  orderBy,
  onSnapshot,
  serverTimestamp
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";
import * as fbCfg from "./firebase-config.js";

// Reuse the existing v10 app if present; otherwise initialize using config/options from firebase-config.js
const v10App = getApps()[0] || null;
const fallbackConfig =
  fbCfg.firebaseConfig ||
  fbCfg.config ||
  fbCfg.app?.options ||
  fbCfg.default?.options ||
  fbCfg.default ||
  null;

const app = v10App || (fallbackConfig ? initializeApp(fallbackConfig) : undefined);
export const db = app ? getFirestore(app) : fbCfg.db;

export function subscribeToGuilds(callback, onError) {
  return onSnapshot(
    collection(db, "guilds"),
    (snap) => {
      const guilds = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
      callback(guilds);
    },
    (err) => {
      console.warn("subscribeToGuilds error:", err);
      onError?.(err);
      callback([]);
    }
  );
}

export function subscribeToGuildConfig(guildId, callback, onError) {
  if (!guildId) return () => {};
  return onSnapshot(
    doc(db, "guilds", String(guildId)),
    (snap) => {
      callback(snap.exists() ? { id: snap.id, ...snap.data() } : null);
    },
    (err) => {
      console.warn("subscribeToGuildConfig error:", err);
      onError?.(err);
      callback(null);
    }
  );
}

export function subscribeToBotCommands(callback, onError) {
  return onSnapshot(
    collection(db, "bot_commands"),
    (snap) => {
      const commands = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
      callback(commands);
    },
    (err) => {
      console.warn("subscribeToBotCommands error:", err);
      onError?.(err);
      callback([]);
    }
  );
}

export function subscribeToGlobalTelemetry(callback, onError) {
  return onSnapshot(
    doc(db, "bot_global", "telemetry"),
    (snap) => callback(snap.exists() ? snap.data() : null),
    (err) => {
      console.warn("subscribeToGlobalTelemetry error:", err);
      onError?.(err);
      callback({ _error: err?.message || "Permission or listener error" });
    }
  );
}

export function subscribeToGlobalControls(callback, onError) {
  return onSnapshot(
    doc(db, "bot_global", "controls"),
    (snap) => callback(snap.exists() ? snap.data() : null),
    (err) => {
      console.warn("subscribeToGlobalControls error:", err);
      onError?.(err);
      callback({ _error: err?.message || "Permission or listener error" });
    }
  );
}

export async function getAdminRole(uid) {
  if (!uid) return { isOwner: false, isAdmin: false, role: null };
  try {
    const snap = await getDoc(doc(db, "admin_roles", String(uid)));
    if (!snap.exists()) return { isOwner: false, isAdmin: false, role: null };
    const data = snap.data() || {};
    const role = String(data.role || "").toLowerCase();
    const isOwner = Boolean(data.isOwner || role === "owner");
    const isAdmin = Boolean(isOwner || data.isAdmin || role === "admin");
    return { isOwner, isAdmin, role: data.role || (isOwner ? "owner" : isAdmin ? "admin" : null) };
  } catch (err) {
    console.warn("getAdminRole error:", err);
    return { isOwner: false, isAdmin: false, role: null, error: err?.message || "Lookup failed" };
  }
}

export async function saveGuildConfig(guildId, payload = {}) {
  if (!guildId) throw new Error("Missing guildId");
  const ref = doc(db, "guilds", String(guildId));
  await setDoc(
    ref,
    {
      ...payload,
      updatedAt: serverTimestamp()
    },
    { merge: true }
  );
}

export async function saveGlobalControls(payload = {}) {
  await setDoc(
    doc(db, "bot_global", "controls"),
    {
      ...payload,
      updatedAt: serverTimestamp()
    },
    { merge: true }
  );
}

export async function enqueueGuildCommand({
  command,
  guildId,
  channelId = "",
  requestedByDiscordId = null,
  args = {}
}) {
  const ref = await addDoc(collection(db, "guild_command_queue"), {
    status: "queued",
    action: "run_command",
    command: String(command || ""),
    guildId: String(guildId || ""),
    channelId: channelId ? String(channelId) : "",
    requestedByDiscordId: requestedByDiscordId ? String(requestedByDiscordId) : null,
    args: args || {},
    createdAt: serverTimestamp()
  });
  return ref;
}

export function subscribeToQueueJob(jobId, callback, onError) {
  if (!jobId) return () => {};
  return onSnapshot(
    doc(db, "guild_command_queue", String(jobId)),
    (snap) => {
      if (!snap.exists()) return;
      callback({ id: snap.id, ...snap.data() });
    },
    (err) => {
      console.warn("subscribeToQueueJob error:", err);
      onError?.(err);
      callback({ id: jobId, status: "failed", error: err?.message || "Queue listener error" });
    }
  );
}

export function subscribeToReviews(callback, onError) {
  const q = query(collection(db, "reviews"), orderBy("createdAt", "desc"));
  return onSnapshot(
    q,
    (snap) => {
      const reviews = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
      callback(reviews);
    },
    (err) => {
      console.warn("subscribeToReviews error:", err);
      onError?.(err);
      callback([]);
    }
  );
}

export async function submitReview(payload = {}) {
  const ref = await addDoc(collection(db, "reviews"), {
    name: String(payload.name || "").trim(),
    server: String(payload.server || "").trim(),
    stars: String(payload.stars || "★★★★★"),
    text: String(payload.text || "").trim(),
    uid: payload.uid || null,
    createdAt: serverTimestamp()
  });
  return ref;
}
