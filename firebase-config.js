import { initializeApp } from "https://www.gstatic.com/firebasejs/13.5.1/firebase-app.js";
import { getAnalytics, isSupported as isAnalyticsSupported } from "https://www.gstatic.com/firebasejs/13.5.1/firebase-analytics.js";
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signOut,
  onAuthStateChanged
} from "https://www.gstatic.com/firebasejs/13.5.1/firebase-auth.js";

// Innovbexa Studio Bot — Firebase Configuration
export const firebaseConfig = {
  apiKey: "AIzaSyAG1CY7bKpuRpEetx21Hc9F8pXFhuN60TI",
  authDomain: "innovexa-studio-bot.firebaseapp.com",
  projectId: "innovexa-studio-bot",
  storageBucket: "innovexa-studio-bot.firebasestorage.app",
  messagingSenderId: "445560198322",
  appId: "1:445560198322:web:1467d21df1abbd4774a5ab",
  measurementId: "G-YK3XDDM50V"
};

export const app = initializeApp(firebaseConfig);

// Safe Analytics init (prevents errors in browsers with ad-blockers or localhost)
export let analytics = null;
isAnalyticsSupported().then((supported) => {
  if (supported) {
    analytics = getAnalytics(app);
  }
});

export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: "select_account" });

// =========================================================
// ID RECOGNITION, RESTRICTIONS & RESOURCE ALLOCATIONS
// =========================================================

// Add your real Firebase Auth UID or Google email here after signing in once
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
