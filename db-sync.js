import { db } from "./firebase-config.js";
import {
  doc,
  getDoc,
  setDoc,
  onSnapshot,
  collection,
  query,
  orderBy,
  limit,
  addDoc,
  deleteDoc,
  serverTimestamp
} from "https://www.gstatic.com/firebasejs/13.5.1/firebase-firestore.js";

export { db };

export async function syncUserRecord(profile) {
  if (!profile?.authenticated || !profile.uid) return null;
  const ref = doc(db, "users", profile.uid);
  const snap = await getDoc(ref);
  if (!snap.exists()) {
    await setDoc(ref, {
      uid: profile.uid,
      email: profile.email || "",
      displayName: profile.displayName || "",
      role: profile.allocation.role,
      restricted: Boolean(profile.restricted),
      allocations: {
        maxGuilds: profile.allocation.maxGuilds,
        maxWebhooks: profile.allocation.maxWebhooks,
        rateLimitPerMin: profile.allocation.rateLimitPerMin
      },
      managedGuildIds: [],
      createdAt: serverTimestamp()
    });
  }
  return (await getDoc(ref)).data();
}

export function subscribeToBotCommands(callback) {
  const q = query(collection(db, "bot_commands"), orderBy("name", "asc"));
  return onSnapshot(q, (snap) => {
    const list = [];
    snap.forEach((d) => list.push({ id: d.id, ...d.data() }));
    callback(list);
  });
}

export function subscribeToGuilds(callback) {
  return onSnapshot(collection(db, "guilds"), (snap) => {
    const list = [];
    snap.forEach((d) => list.push({ id: d.id, ...d.data() }));
    callback(list);
  });
}

export function subscribeToGuildConfig(guildId, callback) {
  if (!guildId) return () => {};
  return onSnapshot(doc(db, "guilds", guildId), (snap) => {
    callback(snap.exists() ? { id: snap.id, ...snap.data() } : null);
  });
}

export async function saveGuildConfig(guildId, configPayload) {
  if (!guildId) throw new Error("No guild selected.");
  await setDoc(
    doc(db, "guilds", guildId),
    { ...configPayload, configUpdatedAt: serverTimestamp() },
    { merge: true }
  );
}

// Server Owner -> Discord Remote Command Execution Queue
export async function queueDiscordCommand({ guildId, commandName, args = {}, requestedByEmail, requestedByUid }) {
  return addDoc(collection(db, "guild_command_queue"), {
    guildId,
    commandName,
    args,
    requestedByEmail,
    requestedByUid,
    status: "queued",
    output: "",
    createdAt: serverTimestamp()
  });
}

export function subscribeGuildCommandQueue(guildId, callback) {
  if (!guildId) return () => {};
  const q = query(collection(db, "guild_command_queue"), orderBy("createdAt", "desc"), limit(25));
  return onSnapshot(q, (snap) => {
    const items = [];
    snap.forEach((d) => {
      const data = d.data();
      if (data.guildId === guildId) items.push({ id: d.id, ...data });
    });
    callback(items);
  });
}

export function subscribeToReviews(callback) {
  const q = query(collection(db, "reviews"), orderBy("createdAt", "desc"), limit(50));
  return onSnapshot(q, (snap) => {
    const list = [];
    snap.forEach((d) => list.push({ id: d.id, ...d.data() }));
    callback(list);
  });
}

export async function submitReview({ name, server, stars, text, uid }) {
  await addDoc(collection(db, "reviews"), {
    name,
    server,
    stars,
    text,
    uid: uid || null,
    createdAt: serverTimestamp()
  });
}
