import { initializeApp } from "https://www.gstatic.com/firebasejs/13.5.1/firebase-app.js";
import { getAnalytics, isSupported as isAnalyticsSupported } from "https://www.gstatic.com/firebasejs/13.5.1/firebase-analytics.js";
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signOut,
  onAuthStateChanged
} from "https://www.gstatic.com/firebasejs/13.5.1/firebase-auth.js";
import {
  getFirestore,
  doc,
  getDoc,
  onSnapshot
} from "https://www.gstatic.com/firebasejs/13.5.1/firebase-firestore.js";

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
export const auth = getAuth(app);
export const db = getFirestore(app);
export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: "select_account" });

export let analytics = null;
isAnalyticsSupported().then((supported) => {
  if (supported) analytics = getAnalytics(app);
});

// Root owner email gets full permissions automatically
export const ROOT_OWNER_EMAIL = "muntasirtonmoy10@gmail.com";

export const RESTRICTED_EMAILS = new Set([
  // Add blocked emails in lowercase if needed
]);

export const TIER_ALLOCATIONS = {
  owner: {
    role: "owner",
    label: "Studio Owner",
    maxGuilds: 999,
    maxWebhooks: 100,
    rateLimitPerMin: 600,
    canAccessPanel: true,
    canAccessServerOwnerPanel: true,
    canAccessMasterAdmin: true,
    allowedSections: ["orders", "support", "stock", "coupons", "reviews", "gallery", "upload", "owner"]
  },
  staff: {
    role: "staff",
    label: "Authorized Staff",
    maxGuilds: 25,
    maxWebhooks: 25,
    rateLimitPerMin: 180,
    canAccessPanel: true,
    canAccessServerOwnerPanel: true,
    canAccessMasterAdmin: true,
    allowedSections: []
  },
  standard: {
    role: "standard",
    label: "Server Owner / Member",
    maxGuilds: 3,
    maxWebhooks: 5,
    rateLimitPerMin: 60,
    canAccessPanel: true,
    canAccessServerOwnerPanel: true,
    canAccessMasterAdmin: false,
    allowedSections: []
  },
  restricted: {
    role: "restricted",
    label: "Restricted",
    maxGuilds: 0,
    maxWebhooks: 0,
    rateLimitPerMin: 0,
    canAccessPanel: false,
    canAccessServerOwnerPanel: false,
    canAccessMasterAdmin: false,
    allowedSections: []
  },
  guest: {
    role: "guest",
    label: "Guest",
    maxGuilds: 0,
    maxWebhooks: 0,
    rateLimitPerMin: 15,
    canAccessPanel: false,
    canAccessServerOwnerPanel: false,
    canAccessMasterAdmin: false,
    allowedSections: []
  }
};

export async function resolveUserProfileWithRole(user) {
  if (!user) {
    return {
      authenticated: false,
      uid: null,
      email: "",
      displayName: "Guest",
      photoURL: null,
      isOwner: false,
      isStaff: false,
      restricted: false,
      roleTitle: "Guest",
      allowedSections: [],
      allocation: TIER_ALLOCATIONS.guest
    };
  }

  const email = (user.email || "").toLowerCase().trim();

  if (RESTRICTED_EMAILS.has(email)) {
    return {
      authenticated: true,
      uid: user.uid,
      email,
      displayName: user.displayName || "Restricted User",
      photoURL: user.photoURL || null,
      isOwner: false,
      isStaff: false,
      restricted: true,
      roleTitle: "Restricted",
      allowedSections: [],
      allocation: TIER_ALLOCATIONS.restricted
    };
  }

  if (email === ROOT_OWNER_EMAIL) {
    return {
      authenticated: true,
      uid: user.uid,
      email,
      displayName: user.displayName || "Studio Owner",
      photoURL: user.photoURL || null,
      isOwner: true,
      isStaff: true,
      restricted: false,
      roleTitle: "Studio Owner",
      allowedSections: TIER_ALLOCATIONS.owner.allowedSections,
      allocation: TIER_ALLOCATIONS.owner
    };
  }

  let staffDoc = null;
  try {
    const snap = await getDoc(doc(db, "admin_roles", email));
    if (snap.exists()) staffDoc = snap.data();
  } catch (_) {}

  if (staffDoc && Array.isArray(staffDoc.allowedSections) && staffDoc.allowedSections.length > 0) {
    return {
      authenticated: true,
      uid: user.uid,
      email,
      displayName: user.displayName || email.split("@")[0],
      photoURL: user.photoURL || null,
      isOwner: false,
      isStaff: true,
      restricted: false,
      roleTitle: staffDoc.roleTitle || "Staff Admin",
      allowedSections: staffDoc.allowedSections,
      allocation: {
        ...TIER_ALLOCATIONS.staff,
        label: staffDoc.roleTitle || "Staff Admin",
        allowedSections: staffDoc.allowedSections
      }
    };
  }

  return {
    authenticated: true,
    uid: user.uid,
    email,
    displayName: user.displayName || email.split("@")[0] || "Operator",
    photoURL: user.photoURL || null,
    isOwner: false,
    isStaff: false,
    restricted: false,
    roleTitle: "Server Owner",
    allowedSections: [],
    allocation: TIER_ALLOCATIONS.standard
  };
}

export async function loginWithGoogle() {
  const cred = await signInWithPopup(auth, googleProvider);
  return resolveUserProfileWithRole(cred.user);
}

export async function logoutUser() {
  await signOut(auth);
}

export function subscribeToAuthProfile(callback) {
  let unsubRole = null;
  return onAuthStateChanged(auth, (user) => {
    if (unsubRole) {
      unsubRole();
      unsubRole = null;
    }
    if (!user || !user.email) {
      resolveUserProfileWithRole(null).then(callback);
      return;
    }
    const email = user.email.toLowerCase().trim();
    if (email === ROOT_OWNER_EMAIL) {
      resolveUserProfileWithRole(user).then(callback);
      return;
    }
    unsubRole = onSnapshot(
      doc(db, "admin_roles", email),
      async () => callback(await resolveUserProfileWithRole(user)),
      async () => callback(await resolveUserProfileWithRole(user))
    );
  });
}
