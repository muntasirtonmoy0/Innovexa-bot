import { app } from "./firebase-config.js";
import {
  getFirestore,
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
} from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";

export const db = getFirestore(app);

/**
 * Ensures a signed-in user has a Firestore profile document with default
 * allocations, while respecting any restricted/owner overrides set in Firestore.
 */
export async function syncUserRecord(profile) {
  if (!profile?.authenticated || !profile.uid) return null;
  const userRef = doc(db, "users", profile.uid);
  const snap = await getDoc(userRef);

  if (!snap.exists()) {
    await setDoc(userRef, {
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
    return (await getDoc(userRef)).data();
  }

  return snap.data();
}

/**
 * Subscribes to all guild documents in Firestore so the guild selector
 * reflects real servers where the bot is present.
 */
export function subscribeToGuilds(callback) {
  return onSnapshot(collection(db, "guilds"), (snapshot) => {
    const guilds = [];
    snapshot.forEach((d) => guilds.push({ id: d.id, ...d.data() }));
    callback(guilds);
  });
}

/**
 * Subscribes to a single guild's live telemetry and configuration.
 */
export function subscribeToGuildConfig(guildId, callback) {
  if (!guildId) return () => {};
  return onSnapshot(doc(db, "guilds", guildId), (snap) => {
    callback(snap.exists() ? { id: snap.id, ...snap.data() } : null);
  });
}

/**
 * Saves panel settings to Firestore; the bot watches this document and applies them.
 */
export async function saveGuildConfig(guildId, configPayload) {
  if (!guildId) throw new Error("No guild selected.");
  await setDoc(
    doc(db, "guilds", guildId),
    {
      ...configPayload,
      configUpdatedAt: serverTimestamp()
    },
    { merge: true }
  );
}

/**
 * Owner console: global telemetry, controls, and blacklist management.
 */
export function subscribeToGlobalTelemetry(callback) {
  return onSnapshot(doc(db, "bot_global", "telemetry"), (snap) => {
    callback(snap.exists() ? snap.data() : null);
  });
}

export async function updateGlobalControl(patch) {
  await setDoc(
    doc(db, "bot_global", "controls"),
    { ...patch, updatedAt: serverTimestamp() },
    { merge: true }
  );
}

export function subscribeToBlacklist(callback) {
  const q = query(collection(db, "blacklist"), orderBy("createdAt", "desc"));
  return onSnapshot(q, (snapshot) => {
    const items = [];
    snapshot.forEach((d) => items.push({ docId: d.id, ...d.data() }));
    callback(items);
  });
}

export async function addBlacklistEntry({ targetId, scope, reason, actorUid }) {
  await addDoc(collection(db, "blacklist"), {
    targetId,
    scope,
    reason,
    actorUid: actorUid || "owner",
    createdAt: serverTimestamp()
  });
}

export async function removeBlacklistEntry(docId) {
  await deleteDoc(doc(db, "blacklist", docId));
}

/**
 * Community reviews stored in Firestore instead of resetting on reload.
 */
export function subscribeToReviews(callback) {
  const q = query(collection(db, "reviews"), orderBy("createdAt", "desc"), limit(50));
  return onSnapshot(q, (snapshot) => {
    const list = [];
    snapshot.forEach((d) => list.push({ id: d.id, ...d.data() }));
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
