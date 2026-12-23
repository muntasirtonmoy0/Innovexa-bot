import {
  GoogleAuthProvider,
  signInWithPopup,
  signInWithRedirect,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  sendPasswordResetEmail,
  onAuthStateChanged
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import { auth as defaultAuth, ROOT_OWNER_EMAIL } from "./firebase-config.js";

export function mountAuthModal(auth, { onSuccess } = {}) {
  const existing = document.getElementById("innovexa-auth-modal");
  if (existing) existing.remove();

  const targetAuth = auth || defaultAuth;

  const modal = document.createElement("div");
  modal.id = "innovexa-auth-modal";
  modal.innerHTML = `
    <style>
      #innovexa-auth-modal {
        position: fixed; inset: 0; z-index: 9999;
        display: flex; align-items: center; justify-content: center;
        background: rgba(5, 8, 15, 0.78); backdrop-filter: blur(8px);
        font-family: system-ui, -apple-system, sans-serif;
      }
      .ix-auth-card {
        width: 100%; max-width: 420px; margin: 16px;
        background: #0d1522; border: 1px solid rgba(148,163,184,0.22);
        border-radius: 16px; padding: 24px; color: #f8fafc;
        box-shadow: 0 24px 60px rgba(0,0,0,0.55);
      }
      .ix-badge {
        display: inline-block; font-size: 11px; font-weight: 700;
        letter-spacing: 0.08em; padding: 4px 10px; border-radius: 999px;
        background: rgba(56,189,248,0.14); color: #38bdf8;
        border: 1px solid rgba(56,189,248,0.35); margin-bottom: 12px;
      }
      .ix-title { margin: 0 0 6px; font-size: 22px; font-weight: 700; }
      .ix-sub { margin: 0 0 18px; font-size: 13px; color: #94a3b8; line-height: 1.45; }
      .ix-tabs {
        display: grid; grid-template-columns: 1fr 1fr; gap: 8px;
        background: #070c14; padding: 4px; border-radius: 10px; margin-bottom: 16px;
      }
      .ix-tab {
        border: 0; border-radius: 8px; padding: 8px; cursor: pointer;
        font-weight: 600; font-size: 13px; background: transparent; color: #94a3b8;
      }
      .ix-tab.active { background: #162235; color: #f8fafc; }
      .ix-btn {
        width: 100%; border: 0; border-radius: 10px; padding: 11px 14px;
        font-weight: 700; font-size: 13px; cursor: pointer; letter-spacing: 0.03em;
      }
      .ix-btn-google { background: #22d3ee; color: #041019; }
      .ix-btn-discord { background: #4f46e5; color: #fff; margin-top: 8px; }
      .ix-btn-primary { background: #0ea5e9; color: #fff; margin-top: 8px; }
      .ix-btn-ghost {
        background: transparent; color: #cbd5e1;
        border: 1px solid rgba(148,163,184,0.28); margin-top: 10px;
      }
      .ix-field { display: flex; flex-direction: column; gap: 6px; margin-bottom: 10px; }
      .ix-field label { font-size: 12px; color: #cbd5e1; }
      .ix-field input {
        background: #070c14; border: 1px solid rgba(148,163,184,0.25);
        border-radius: 10px; padding: 10px 12px; color: #f8fafc; font-size: 14px;
      }
      .ix-row-actions {
        display: flex; justify-content: space-between; align-items: center;
        font-size: 12px; margin-top: 6px; color: #94a3b8;
      }
      .ix-link {
        background: none; border: 0; color: #38bdf8; cursor: pointer; padding: 0; font-size: 12px;
      }
      .ix-error {
        margin-top: 12px; font-size: 12.5px; color: #f87171; min-height: 18px;
      }
    </style>
    <div class="ix-auth-card" role="dialog" aria-modal="true">
      <div class="ix-badge">INNOVEXA IDENTITY</div>
      <h2 class="ix-title">Sign in to Control Panel</h2>
      <p class="ix-sub">Choose Discord, Google, or Email to recognize your account and sync your workspace.</p>

      <div class="ix-tabs">
        <button type="button" class="ix-tab active" data-tab="oauth">Discord / Google</button>
        <button type="button" class="ix-tab" data-tab="email">Email & Password</button>
      </div>

      <div id="ix-pane-oauth">
        <button type="button" id="ix-google-btn" class="ix-btn ix-btn-google">CONTINUE WITH GOOGLE</button>
        <button type="button" id="ix-discord-btn" class="ix-btn ix-btn-discord">CONTINUE WITH DISCORD</button>
      </div>

      <form id="ix-pane-email" style="display:none;">
        <div class="ix-field">
          <label for="ix-email">Email</label>
          <input id="ix-email" type="email" autocomplete="email" required placeholder="you@example.com" />
        </div>
        <div class="ix-field">
          <label for="ix-password">Password</label>
          <input id="ix-password" type="password" autocomplete="current-password" required placeholder="••••••••" />
        </div>
        <button type="submit" id="ix-email-submit" class="ix-btn ix-btn-primary">SIGN IN WITH EMAIL</button>
        <div class="ix-row-actions">
          <button type="button" id="ix-toggle-signup" class="ix-link">Create an account</button>
          <button type="button" id="ix-reset-pw" class="ix-link">Forgot password?</button>
        </div>
      </form>

      <button type="button" id="ix-close-btn" class="ix-btn ix-btn-ghost">CLOSE</button>
      <div id="ix-error" class="ix-error"></div>
    </div>
  `;

  document.body.appendChild(modal);

  const errEl = modal.querySelector("#ix-error");
  const oauthPane = modal.querySelector("#ix-pane-oauth");
  const emailPane = modal.querySelector("#ix-pane-email");
  const emailSubmit = modal.querySelector("#ix-email-submit");
  const toggleSignup = modal.querySelector("#ix-toggle-signup");
  const emailInput = modal.querySelector("#ix-email");
  const pwInput = modal.querySelector("#ix-password");
  let isSignup = false;

  const setError = (msg) => { errEl.textContent = msg || ""; };

  modal.querySelectorAll(".ix-tab").forEach((btn) => {
    btn.addEventListener("click", () => {
      modal.querySelectorAll(".ix-tab").forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      const tab = btn.dataset.tab;
      oauthPane.style.display = tab === "oauth" ? "block" : "none";
      emailPane.style.display = tab === "email" ? "block" : "none";
      setError("");
    });
  });

  modal.querySelector("#ix-close-btn").addEventListener("click", () => modal.remove());

  modal.querySelector("#ix-discord-btn").addEventListener("click", async () => {
    setError("");
    try {
      const mod = await import("./discord-auth.js");
      if (typeof mod.startDiscordOAuth === "function") {
        mod.startDiscordOAuth(window.location.pathname || "/account");
        return;
      }
      setError("Discord OAuth helper is unavailable.");
    } catch (err) {
      setError(err?.message || "Failed to start Discord sign-in.");
    }
  });

  modal.querySelector("#ix-google-btn").addEventListener("click", async () => {
    setError("");
    const provider = new GoogleAuthProvider();
    try {
      const cred = await signInWithPopup(targetAuth, provider);
      modal.remove();
      onSuccess?.(cred.user);
    } catch (err) {
      if (err?.code === "auth/popup-closed-by-user") {
        setError("Sign-in popup was closed before completing.");
      } else if (err?.code === "auth/popup-blocked") {
        await signInWithRedirect(targetAuth, provider);
      } else {
        setError(err?.message || "Google sign-in failed.");
      }
    }
  });

  toggleSignup.addEventListener("click", () => {
    isSignup = !isSignup;
    emailSubmit.textContent = isSignup ? "CREATE ACCOUNT WITH EMAIL" : "SIGN IN WITH EMAIL";
    toggleSignup.textContent = isSignup ? "Already have an account? Sign in" : "Create an account";
    pwInput.setAttribute("autocomplete", isSignup ? "new-password" : "current-password");
    setError("");
  });

  emailPane.addEventListener("submit", async (e) => {
    e.preventDefault();
    setError("");
    const email = emailInput.value.trim();
    const password = pwInput.value;
    try {
      const cred = isSignup
        ? await createUserWithEmailAndPassword(targetAuth, email, password)
        : await signInWithEmailAndPassword(targetAuth, email, password);
      modal.remove();
      onSuccess?.(cred.user);
    } catch (err) {
      setError(err?.message || "Email authentication failed.");
    }
  });

  modal.querySelector("#ix-reset-pw").addEventListener("click", async () => {
    setError("");
    const email = emailInput.value.trim();
    if (!email) return setError("Enter your email above first, then click Forgot password.");
    try {
      await sendPasswordResetEmail(targetAuth, email);
      setError("Password reset email sent. Check your inbox.");
    } catch (err) {
      setError(err?.message || "Could not send reset email.");
    }
  });
}

export function openAuthModal(options = {}) {
  if (options && typeof options === "object" && "onSuccess" in options) {
    mountAuthModal(defaultAuth, options);
    return;
  }
  mountAuthModal(defaultAuth);
}

export function initAuthGuard({ requireAuth = false, onProfile, auth = defaultAuth } = {}) {
  const hasDiscordSession = () => {
    try {
      const raw = localStorage.getItem("ix_discord_session_v1");
      if (!raw) return false;
      return Boolean(JSON.parse(raw)?.user?.id);
    } catch {
      return false;
    }
  };

  const emitGuest = () => {
    const discordActive = hasDiscordSession();
    onProfile?.({
      authenticated: discordActive,
      uid: null,
      email: "",
      displayName: discordActive ? "Discord Operator" : "Guest",
      photoURL: null,
      isOwner: false,
      isStaff: false,
      restricted: false,
      allocation: { label: discordActive ? "Discord Connected" : "Guest", maxGuilds: discordActive ? 40 : 0 }
    });
  };

  if (!auth) {
    emitGuest();
    return () => {};
  }

  return onAuthStateChanged(auth, (user) => {
    if (!user) {
      emitGuest();
      if (requireAuth && !hasDiscordSession()) {
        openAuthModal({
          onSuccess: () => {
            window.location.reload();
          }
        });
      }
      return;
    }

    const emailLower = (user.email || "").toLowerCase().trim();
    const isOwner = Boolean(ROOT_OWNER_EMAIL && emailLower === ROOT_OWNER_EMAIL.toLowerCase());

    onProfile?.({
      authenticated: true,
      uid: user.uid,
      email: user.email || "",
      displayName: user.displayName || user.email?.split("@")[0] || "Operator",
      photoURL: user.photoURL || null,
      isOwner,
      isStaff: isOwner,
      restricted: false,
      allocation: { label: isOwner ? "Studio Owner" : "Connected", maxGuilds: 50 }
    });
  });
}
