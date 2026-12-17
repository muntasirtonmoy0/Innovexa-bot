import {
  loginWithGoogle,
  logoutUser,
  subscribeToAuthProfile
} from "./firebase-config.js";

const MODAL_ID = "ix-auth-modal";

function ensureModalStyles() {
  if (document.getElementById("ix-auth-styles")) return;
  const style = document.createElement("style");
  style.id = "ix-auth-styles";
  style.textContent = `
    #${MODAL_ID} {
      position: fixed;
      inset: 0;
      z-index: 9999;
      display: none;
      align-items: center;
      justify-content: center;
      padding: 20px;
      background: rgba(10, 11, 16, 0.78);
      backdrop-filter: blur(14px);
    }
    #${MODAL_ID}.open {
      display: flex;
    }
    .ix-auth-card {
      width: 100%;
      max-width: 440px;
      background: rgba(15, 17, 26, 0.92);
      border: 1px solid rgba(56, 189, 248, 0.28);
      border-radius: 14px;
      padding: 28px;
      color: #ffffff;
      box-shadow: 0 24px 60px rgba(0, 0, 0, 0.65);
      font-family: 'Plus Jakarta Sans', 'Inter', sans-serif;
    }
    .ix-auth-badge {
      display: inline-block;
      font-family: 'JetBrains Mono', monospace;
      font-size: 10px;
      letter-spacing: 0.14em;
      text-transform: uppercase;
      padding: 4px 10px;
      border-radius: 999px;
      margin-bottom: 12px;
      background: rgba(56, 189, 248, 0.14);
      color: #38bdf8;
      border: 1px solid rgba(56, 189, 248, 0.35);
    }
    .ix-auth-badge.restricted {
      background: rgba(239, 68, 68, 0.16);
      color: #fca5a5;
      border-color: rgba(239, 68, 68, 0.4);
    }
    .ix-auth-title {
      font-family: 'Space Grotesk', 'Inter', sans-serif;
      font-size: 22px;
      font-weight: 700;
      margin-bottom: 8px;
    }
    .ix-auth-desc {
      font-size: 13.5px;
      color: #94a3b8;
      line-height: 1.6;
      margin-bottom: 18px;
    }
    .ix-auth-meta {
      background: rgba(10, 11, 16, 0.72);
      border: 1px solid rgba(255, 255, 255, 0.08);
      border-radius: 10px;
      padding: 14px;
      margin-bottom: 18px;
      font-family: 'JetBrains Mono', monospace;
      font-size: 11.5px;
      color: #cbd5e1;
      display: flex;
      flex-direction: column;
      gap: 6px;
    }
    .ix-auth-actions {
      display: flex;
      gap: 10px;
      flex-wrap: wrap;
    }
    .ix-auth-btn {
      flex: 1;
      min-width: 140px;
      padding: 11px 16px;
      border-radius: 8px;
      font-family: 'JetBrains Mono', monospace;
      font-size: 11px;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.08em;
      cursor: pointer;
      border: 1px solid transparent;
    }
    .ix-auth-btn-google {
      background: #38bdf8;
      color: #0a0b10;
    }
    .ix-auth-btn-close {
      background: rgba(255, 255, 255, 0.05);
      color: #ffffff;
      border-color: rgba(255, 255, 255, 0.12);
    }
    .ix-auth-error {
      margin-top: 12px;
      font-family: 'JetBrains Mono', monospace;
      font-size: 11.5px;
      color: #fca5a5;
    }
  `;
  document.head.appendChild(style);
}

function buildModalElement() {
  if (document.getElementById(MODAL_ID)) return document.getElementById(MODAL_ID);
  ensureModalStyles();

  const modal = document.createElement("div");
  modal.id = MODAL_ID;
  modal.setAttribute("role", "dialog");
  modal.setAttribute("aria-modal", "true");
  modal.innerHTML = `
    <div class="ix-auth-card">
      <span id="ix-auth-badge" class="ix-auth-badge">Innovbexa Identity</span>
      <h2 id="ix-auth-title" class="ix-auth-title">Sign in with Google</h2>
      <p id="ix-auth-desc" class="ix-auth-desc">
        Authenticate to recognize your operator ID, verify permissions, and load your server allocations.
      </p>
      <div id="ix-auth-meta" class="ix-auth-meta" style="display:none;"></div>
      <div class="ix-auth-actions">
        <button id="ix-google-signin-btn" type="button" class="ix-auth-btn ix-auth-btn-google">
          Continue with Google
        </button>
        <button id="ix-auth-signout-btn" type="button" class="ix-auth-btn ix-auth-btn-close" style="display:none;">
          Sign Out
        </button>
        <button id="ix-auth-close-btn" type="button" class="ix-auth-btn ix-auth-btn-close">
          Close
        </button>
      </div>
      <div id="ix-auth-error" class="ix-auth-error"></div>
    </div>
  `;

  document.body.appendChild(modal);

  modal.addEventListener("click", (e) => {
    if (e.target === modal) closeAuthModal();
  });
  document.getElementById("ix-auth-close-btn").addEventListener("click", closeAuthModal);

  document.getElementById("ix-google-signin-btn").addEventListener("click", async () => {
    const errEl = document.getElementById("ix-auth-error");
    errEl.textContent = "";
    try {
      await loginWithGoogle();
      closeAuthModal();
    } catch (err) {
      errEl.textContent = err?.message || "Google sign-in failed.";
    }
  });

  document.getElementById("ix-auth-signout-btn").addEventListener("click", async () => {
    await logoutUser();
    closeAuthModal();
  });

  return modal;
}

export function openAuthModal(profile = null, customMessage = null) {
  const modal = buildModalElement();
  const badge = document.getElementById("ix-auth-badge");
  const title = document.getElementById("ix-auth-title");
  const desc = document.getElementById("ix-auth-desc");
  const meta = document.getElementById("ix-auth-meta");
  const signOutBtn = document.getElementById("ix-auth-signout-btn");

  badge.classList.toggle("restricted", Boolean(profile?.restricted));
  badge.textContent = profile?.restricted
    ? "ID Restricted"
    : profile?.authenticated
      ? profile.allocation.label
      : "Innovbexa Identity";

  title.textContent = profile?.restricted
    ? "Access Restricted"
    : profile?.authenticated
      ? "Recognized Session"
      : "Sign in with Google";

  desc.textContent =
    customMessage ||
    (profile?.restricted
      ? profile.restrictionReason
      : "Authenticate with Google to recognize your user ID and apply your workspace allocations.");

  if (profile?.authenticated) {
    meta.style.display = "flex";
    meta.innerHTML = `
      <div>UID: <strong>${profile.uid}</strong></div>
      <div>ROLE: <strong>${profile.allocation.role.toUpperCase()}</strong> (${profile.recognized ? "Recognized ID" : "Standard ID"})</div>
      <div>ALLOCATION: <strong>${profile.allocation.maxGuilds} Guilds · ${profile.allocation.maxWebhooks} Webhooks · ${profile.allocation.rateLimitPerMin} req/m</strong></div>
    `;
    signOutBtn.style.display = "inline-block";
  } else {
    meta.style.display = "none";
    signOutBtn.style.display = "none";
  }

  modal.classList.add("open");
}

export function closeAuthModal() {
  const modal = document.getElementById(MODAL_ID);
  if (modal) modal.classList.remove("open");
}

/**
 * Initializes auth state UI and optionally guards pages requiring auth or owner access.
 * @param {{ requireAuth?: boolean, requireOwner?: boolean, onProfile?: (p: any) => void }} options
 */
export function initAuthGuard(options = {}) {
  const { requireAuth = false, requireOwner = false, onProfile } = options;
  buildModalElement();

  return subscribeToAuthProfile((profile) => {
    if (typeof onProfile === "function") {
      onProfile(profile);
    }

    if (profile.restricted && (requireAuth || requireOwner)) {
      openAuthModal(profile, profile.restrictionReason);
      return;
    }

    if (requireAuth && !profile.authenticated) {
      openAuthModal(profile, "Please sign in with Google to access the Bot Control Panel.");
      return;
    }

    if (requireOwner && !profile.allocation.canAccessOwnerConsole) {
      openAuthModal(
        profile,
        "Your recognized ID does not have Owner Console privileges."
      );
    }
  });
}
