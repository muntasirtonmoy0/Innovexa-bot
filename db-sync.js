import { db } from "./firebase-config.js";
import {
  collection,
  doc,
  addDoc,
  setDoc,
  getDoc,
  onSnapshot,
  serverTimestamp
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

export function subscribeToGuilds(callback) {
  return onSnapshot(
    collection(db, "guilds"),
    (snap) => {
      const guilds = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
      callback(guilds);
    },
    (err) => {
      console.warn("subscribeToGuilds error:", err);
      callback([]);
    }
  );
}

export function subscribeToGuildConfig(guildId, callback) {
  if (!guildId) return () => {};
  return onSnapshot(
    doc(db, "guilds", String(guildId)),
    (snap) => {
      callback(snap.exists() ? { id: snap.id, ...snap.data() } : null);
    },
    (err) => {
      console.warn("subscribeToGuildConfig error:", err);
      callback(null);
    }
  );
}

export function subscribeToBotCommands(callback) {
  return onSnapshot(
    collection(db, "bot_commands"),
    (snap) => {
      const commands = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
      callback(commands);
    },
    (err) => {
      console.warn("subscribeToBotCommands error:", err);
      callback([]);
    }
  );
}

export function subscribeToGlobalTelemetry(callback) {
  return onSnapshot(
    doc(db, "bot_global", "telemetry"),
    (snap) => callback(snap.exists() ? snap.data() : null),
    () => callback(null)
  );
}

export function subscribeToGlobalControls(callback) {
  return onSnapshot(
    doc(db, "bot_global", "controls"),
    (snap) => callback(snap.exists() ? snap.data() : null),
    () => callback(null)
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
  } catch {
    return { isOwner: false, isAdmin: false, role: null };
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

export function subscribeToQueueJob(jobId, callback) {
  if (!jobId) return () => {};
  return onSnapshot(
    doc(db, "guild_command_queue", String(jobId)),
    (snap) => {
      if (!snap.exists()) return;
      callback({ id: snap.id, ...snap.data() });
    },
    (err) => {
      callback({ id: jobId, status: "failed", error: err?.message || "Listener error" });
    }
  );
}
