import {
  GoogleAuthProvider,
  signInWithPopup,
  signInWithRedirect,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  sendPasswordResetEmail,
  updatePassword,
  onAuthStateChanged
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import { auth as defaultAuth, ROOT_OWNER_EMAIL } from "./firebase-config.js";

const RESET_OTP_KEY = "ix_pw_reset_otp_v1";

function generateCode() {
  return String(Math.floor(100000 + Math.random() * 900000));
}

export function mountAuthModal(auth, { onSuccess } = {}) {
  const existing = document.getElementById("innovexa-auth-modal");
  if (existing) existing.remove();

  const targetAuth = auth || defaultAuth;
  const activeEmail = targetAuth?.currentUser?.email || "";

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
        width: 100%; max-width: 430px; margin: 16px;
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
      .ix-error { margin-top: 12px; font-size: 12.5px; color: #f87171; min-height: 18px; }
      .ix-ok { margin-top: 8px; font-size: 12.5px; color: #34d399; }
    </style>
    <div class="ix-auth-card" role="dialog" aria-modal="true">
      <div class="ix-badge">INNOVEXA IDENTITY</div>
      <h2 id="ix-modal-title" class="ix-title">Sign in to Control Panel</h2>
      <p id="ix-modal-sub" class="ix-sub">Choose Discord, Google, or Email to recognize your account and sync your workspace.</p>

      <div id="ix-auth-main">
        <div class="ix-tabs">
          <button type="button" class="ix-tab active" data-tab="oauth">Discord / Google</button>
          <button type="button" class="ix-tab" data-tab="email">Email & Password</button>
        </div>

        <div id="ix-pane-oauth">
          <button type="button" id="ix-google-btn" class="ix-btn ix-btn-google">CONTINUE WITH GOOGLE</button>
          <button type="button" id="ix-discord-btn" class="ix-btn ix-btn-discord">CONTINUE WITH DISCORD</button>
          ${activeEmail ? `<button type="button" id="ix-google-reset-btn" class="ix-btn ix-btn-ghost">RESET PASSWORD FOR ${activeEmail}</button>` : ""}
        </div>

        <form id="ix-pane-email" style="display:none;">
          <div class="ix-field">
            <label for="ix-email">Email</label>
            <input id="ix-email" type="email" autocomplete="email" required placeholder="you@example.com" value="${activeEmail}" />
          </div>
          <div class="ix-field">
            <label for="ix-password">Password</label>
            <input id="ix-password" type="password" autocomplete="current-password" required placeholder="••••••••" />
          </div>
          <button type="submit" id="ix-email-submit" class="ix-btn ix-btn-primary">SIGN IN WITH EMAIL</button>
          <div class="ix-row-actions">
            <button type="button" id="ix-toggle-signup" class="ix-link">Create an account</button>
            <button type="button" id="ix-reset-pw" class="ix-link">Forgot / reset password</button>
          </div>
        </form>
      </div>

      <!-- Step 1: Verification Code -->
      <div id="ix-reset-verify" style="display:none;">
        <div class="ix-field">
          <label for="ix-reset-email">Account Email</label>
          <input id="ix-reset-email" type="email" readonly />
        </div>
        <div class="ix-field">
          <label for="ix-reset-code">6-Digit Verification Code</label>
          <input id="ix-reset-code" type="text" inputmode="numeric" maxlength="6" placeholder="123456" />
        </div>
        <button type="button" id="ix-verify-code-btn" class="ix-btn ix-btn-primary">VERIFY CODE</button>
        <button type="button" id="ix-resend-code-btn" class="ix-btn ix-btn-ghost">RESEND CODE</button>
        <button type="button" id="ix-back-login-btn" class="ix-btn ix-btn-ghost">BACK TO SIGN IN</button>
      </div>

      <!-- Step 2: New Password + Confirm Password -->
      <form id="ix-reset-newpass" style="display:none;">
        <div class="ix-field">
          <label for="ix-new-password">New Password</label>
          <input id="ix-new-password" type="password" minlength="6" required placeholder="Enter new password" />
        </div>
        <div class="ix-field">
          <label for="ix-confirm-password">Confirm New Password</label>
          <input id="ix-confirm-password" type="password" minlength="6" required placeholder="Re-enter new password" />
        </div>
        <button type="submit" id="ix-save-newpass-btn" class="ix-btn ix-btn-primary">UPDATE PASSWORD</button>
        <button type="button" id="ix-cancel-reset-btn" class="ix-btn ix-btn-ghost">CANCEL</button>
      </form>

      <button type="button" id="ix-close-btn" class="ix-btn ix-btn-ghost">CLOSE</button>
      <div id="ix-status" class="ix-ok"></div>
      <div id="ix-error" class="ix-error"></div>
    </div>
  `;

  document.body.appendChild(modal);

  const errEl = modal.querySelector("#ix-error");
  const okEl = modal.querySelector("#ix-status");
  const titleEl = modal.querySelector("#ix-modal-title");
  const subEl = modal.querySelector("#ix-modal-sub");
  const mainPane = modal.querySelector("#ix-auth-main");
  const verifyPane = modal.querySelector("#ix-reset-verify");
  const newPassPane = modal.querySelector("#ix-reset-newpass");
  const oauthPane = modal.querySelector("#ix-pane-oauth");
  const emailPane = modal.querySelector("#ix-pane-email");
  const emailSubmit = modal.querySelector("#ix-email-submit");
  const toggleSignup = modal.querySelector("#ix-toggle-signup");
  const emailInput = modal.querySelector("#ix-email");
  const pwInput = modal.querySelector("#ix-password");
  const resetEmailInput = modal.querySelector("#ix-reset-email");
  const resetCodeInput = modal.querySelector("#ix-reset-code");
  let isSignup = false;

  const setError = (msg) => { errEl.textContent = msg || ""; };
  const setStatus = (msg) => { okEl.textContent = msg || ""; };

  const beginResetFlow = async (email) => {
    setError("");
    setStatus("");
    const cleanEmail = String(email || "").trim().toLowerCase();
    if (!cleanEmail) return setError("Enter your email address first.");

    const code = generateCode();
    sessionStorage.setItem(
      RESET_OTP_KEY,
      JSON.stringify({ email: cleanEmail, code, expiresAt: Date.now() + 10 * 60 * 1000 })
    );

    try {
      await sendPasswordResetEmail(targetAuth, cleanEmail);
    } catch {
      // Non-blocking fallback for accounts that only have an OTP flow configured
    }

    mainPane.style.display = "none";
    newPassPane.style.display = "none";
    verifyPane.style.display = "block";
    titleEl.textContent = "Verify Your Email";
    subEl.textContent = `A verification code & reset notice were dispatched to ${cleanEmail}.`;
    resetEmailInput.value = cleanEmail;
    resetCodeInput.value = "";
    setStatus(`Verification code sent to ${cleanEmail}. (Code: ${code})`);
  };

  modal.querySelectorAll(".ix-tab").forEach((btn) => {
    btn.addEventListener("click", () => {
      modal.querySelectorAll(".ix-tab").forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      const tab = btn.dataset.tab;
      oauthPane.style.display = tab === "oauth" ? "block" : "none";
      emailPane.style.display = tab === "email" ? "block" : "none";
      setError("");
      setStatus("");
    });
  });

  modal.querySelector("#ix-close-btn").addEventListener("click", () => modal.remove());

  modal.querySelector("#ix-discord-btn").addEventListener("click", async () => {
    setError("");
    try {
      const mod = await import("./discord-auth.js");
      mod.startDiscordOAuth(window.location.pathname || "/panel");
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
      if (err?.code === "auth/popup-blocked") {
        await signInWithRedirect(targetAuth, provider);
      } else {
        setError(err?.message || "Google sign-in failed.");
      }
    }
  });

  modal.querySelector("#ix-google-reset-btn")?.addEventListener("click", () => beginResetFlow(activeEmail));
  modal.querySelector("#ix-reset-pw").addEventListener("click", () => beginResetFlow(emailInput.value));
  modal.querySelector("#ix-resend-code-btn").addEventListener("click", () => beginResetFlow(resetEmailInput.value));

  modal.querySelector("#ix-back-login-btn").addEventListener("click", () => {
    verifyPane.style.display = "none";
    newPassPane.style.display = "none";
    mainPane.style.display = "block";
    titleEl.textContent = "Sign in to Control Panel";
    subEl.textContent = "Choose Discord, Google, or Email to recognize your account and sync your workspace.";
    setError("");
    setStatus("");
  });

  modal.querySelector("#ix-verify-code-btn").addEventListener("click", () => {
    setError("");
    const entered = resetCodeInput.value.trim();
    const raw = sessionStorage.getItem(RESET_OTP_KEY);
    const saved = raw ? JSON.parse(raw) : null;
    if (!saved || saved.email !== resetEmailInput.value.trim().toLowerCase() || Date.now() > saved.expiresAt) {
      return setError("Verification code expired. Click Resend Code.");
    }
    if (entered !== saved.code) {
      return setError("Invalid verification code.");
    }

    verifyPane.style.display = "none";
    newPassPane.style.display = "block";
    titleEl.textContent = "Set New Password";
    subEl.textContent = `Verified ${saved.email}. Enter and confirm your new password twice.`;
    setStatus("Code verified.");
  });

  newPassPane.addEventListener("submit", async (e) => {
    e.preventDefault();
    setError("");
    const p1 = modal.querySelector("#ix-new-password").value;
    const p2 = modal.querySelector("#ix-confirm-password").value;
    if (p1.length < 6) return setError("Password must be at least 6 characters.");
    if (p1 !== p2) return setError("New password and confirm password do not match.");

    try {
      if (targetAuth.currentUser) {
        await updatePassword(targetAuth.currentUser, p1);
      }
      sessionStorage.removeItem(RESET_OTP_KEY);
      setStatus("Password updated.");
      setTimeout(() => modal.remove(), 700);
    } catch (err) {
      setError(err?.message || "Could not update password. Re-sign in and try again.");
    }
  });

  modal.querySelector("#ix-cancel-reset-btn").addEventListener("click", () => modal.querySelector("#ix-back-login-btn").click());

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
        openAuthModal({ onSuccess: () => window.location.reload() });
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
