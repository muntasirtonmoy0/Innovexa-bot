import { initializeApp } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js";
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signOut,
  onAuthStateChanged
} from "https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js";

// Replace with your Firebase project keys from Firebase Console -> Project Settings
export const firebaseConfig = {
  apiKey: "YOUR_FIREBASE_API_KEY",
  authDomain: "YOUR_PROJECT_ID.firebaseapp.com",
  projectId: "YOUR_PROJECT_ID",
  storageBucket: "YOUR_PROJECT_ID.appspot.com",
  messagingSenderId: "YOUR_MESSAGING_SENDER_ID",
  appId: "YOUR_FIREBASE_APP_ID"
};

export const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: "select_account" });

// =========================================================
// ID RECOGNITION, RESTRICTIONS & RESOURCE ALLOCATIONS
// =========================================================

// Add recognized Firebase Auth UIDs or emails here
export const OWNER_IDS = new Set([
  "REPLACE_WITH_OWNER_FIREBASE_UID"
]);

export const ADMIN_IDS = new Set([
  "REPLACE_WITH_ADMIN_FIREBASE_UID"
]);

// Restricted UIDs or emails blocked from dashboard/panel access
export const RESTRICTED_IDS = new Set([
  "REPLACE_WITH_BLOCKED_UID"
]);

export const TIER_ALLOCATIONS = {
  owner: {
    role: "owner",
    label: "Studio Owner",
    maxGuilds: 999,
    maxWebhooks: 100,
    rateLimitPerMin: 600,
    canAccessOwnerConsole: true,
    canAccessPanel: true
  },
  admin: {
    role: "admin",
    label: "Verified Admin",
    maxGuilds: 25,
    maxWebhooks: 25,
    rateLimitPerMin: 180,
    canAccessOwnerConsole: false,
    canAccessPanel: true
  },
  standard: {
    role: "standard",
    label: "Standard Member",
    maxGuilds: 3,
    maxWebhooks: 5,
    rateLimitPerMin: 60,
    canAccessOwnerConsole: false,
    canAccessPanel: true
  },
  restricted: {
    role: "restricted",
    label: "Restricted ID",
    maxGuilds: 0,
    maxWebhooks: 0,
    rateLimitPerMin: 0,
    canAccessOwnerConsole: false,
    canAccessPanel: false
  },
  guest: {
    role: "guest",
    label: "Unauthenticated",
    maxGuilds: 0,
    maxWebhooks: 0,
    rateLimitPerMin: 15,
    canAccessOwnerConsole: false,
    canAccessPanel: false
  }
};

/**
 * Recognizes a Firebase user by UID/email and returns identity,
 * restriction flags, and resource allocations.
 */
export function resolveUserProfile(user) {
  if (!user) {
    return {
      authenticated: false,
      uid: null,
      email: null,
      displayName: "Guest",
      photoURL: null,
      recognized: false,
      restricted: false,
      restrictionReason: null,
      allocation: TIER_ALLOCATIONS.guest
    };
  }

  const uid = user.uid;
  const email = (user.email || "").toLowerCase();
  const isRestricted = RESTRICTED_IDS.has(uid) || RESTRICTED_IDS.has(email);

  if (isRestricted) {
    return {
      authenticated: true,
      uid,
      email,
      displayName: user.displayName || "Restricted User",
      photoURL: user.photoURL || null,
      recognized: true,
      restricted: true,
      restrictionReason: "Account ID is currently restricted from workspace resources.",
      allocation: TIER_ALLOCATIONS.restricted
    };
  }

  const isOwner = OWNER_IDS.has(uid) || OWNER_IDS.has(email);
  const isAdmin = ADMIN_IDS.has(uid) || ADMIN_IDS.has(email);
  const allocation = isOwner
    ? TIER_ALLOCATIONS.owner
    : isAdmin
      ? TIER_ALLOCATIONS.admin
      : TIER_ALLOCATIONS.standard;

  return {
    authenticated: true,
    uid,
    email,
    displayName: user.displayName || "Discord Operator",
    photoURL: user.photoURL || null,
    recognized: isOwner || isAdmin,
    restricted: false,
    restrictionReason: null,
    allocation
  };
}

export async function loginWithGoogle() {
  const credential = await signInWithPopup(auth, googleProvider);
  return resolveUserProfile(credential.user);
}

export async function logoutUser() {
  await signOut(auth);
}

export function subscribeToAuthProfile(callback) {
  return onAuthStateChanged(auth, (user) => {
    callback(resolveUserProfile(user));
  });
}
