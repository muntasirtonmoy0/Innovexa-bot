import { subscribeUnifiedAuth, signOutAll } from "./discord-auth.js";
import { openAuthModal } from "./auth-modal.js";

const DEFAULT_LINKS = [
  { label: "Overview", href: "./index.html" },
  { label: "Setup Guide", href: "./guide.html" },
  { label: "Reviews", href: "./review.html" },
  { label: "Control Panel", href: "./panel.html" }
];

const escapeHtml = (s) =>
  String(s ?? "").replace(/[&<>"']/g, (c) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  }[c]));

export function renderNavbar(mountSelector = "#navbar-mount", options = {}) {
  const mount = typeof mountSelector === "string" ? document.querySelector(mountSelector) : mountSelector;
  if (!mount) return;

  const links = Array.isArray(options.links) && options.links.length ? options.links : DEFAULT_LINKS;
  const currentPath = (window.location.pathname.split("/").pop() || "index.html").toLowerCase();
  const primaryCta = options.primaryCta || null;

  mount.innerHTML = `
    <header class="navbar">
      <div class="nav-inner">
        <a href="./index.html" class="brand-logo">
          <div class="brand-emblem">IX</div>
          <div class="brand-text">
            <span class="brand-title">Innovexa</span>
            <span class="brand-sub">Studio</span>
          </div>
        </a>

        <nav class="nav-links" aria-label="Primary Navigation">
          ${links.map((item) => {
            const targetFile = (item.href.split("/").pop() || "").toLowerCase();
            const isActive = currentPath === targetFile;
            return `<a href="${escapeHtml(item.href)}" class="${isActive ? "active" : ""}">${escapeHtml(item.label)}</a>`;
          }).join("")}
        </nav>

        <div class="nav-actions" id="ix-nav-actions">
          <button type="button" id="ix-nav-signin-btn" class="btn btn-ghost">Sign In</button>
          <a href="./account.html" id="ix-nav-account-link" class="btn btn-ghost" style="display:none;align-items:center;gap:8px;">
            <span id="ix-nav-avatar">IX</span>
            <span id="ix-nav-username">Account</span>
          </a>
          ${primaryCta ? `<button type="button" id="ix-nav-primary-cta" class="btn btn-primary">${escapeHtml(primaryCta.label)}</button>` : ""}
          <button type="button" id="ix-nav-signout-btn" class="btn btn-danger" style="display:none;">Sign Out</button>
        </div>
      </div>
    </header>
  `;

  const signInBtn = mount.querySelector("#ix-nav-signin-btn");
  const accountLink = mount.querySelector("#ix-nav-account-link");
  const avatarEl = mount.querySelector("#ix-nav-avatar");
  const usernameEl = mount.querySelector("#ix-nav-username");
  const signOutBtn = mount.querySelector("#ix-nav-signout-btn");
  const primaryBtn = mount.querySelector("#ix-nav-primary-cta");

  signInBtn?.addEventListener("click", () => openAuthModal());
  signOutBtn?.addEventListener("click", () => signOutAll().catch(() => {}));

  if (primaryBtn && typeof primaryCta?.onPrimaryClick === "function") {
    primaryBtn.addEventListener("click", (e) => {
      if (primaryCta.href === "#save") e.preventDefault();
      primaryCta.onPrimaryClick(e);
    });
  }

  subscribeUnifiedAuth((state) => {
    if (state.authenticated) {
      if (signInBtn) signInBtn.style.display = "none";
      if (accountLink) accountLink.style.display = "inline-flex";
      if (signOutBtn) signOutBtn.style.display = "inline-flex";
      if (usernameEl) usernameEl.textContent = state.displayName || "Account";
      if (avatarEl) {
        avatarEl.innerHTML = state.avatarUrl
          ? `<img src="${escapeHtml(state.avatarUrl)}" alt="" style="width:20px;height:20px;border-radius:50%;object-fit:cover;" />`
          : "IX";
      }
    } else {
      if (signInBtn) signInBtn.style.display = "inline-flex";
      if (accountLink) accountLink.style.display = "none";
      if (signOutBtn) signOutBtn.style.display = "none";
    }
  });
}
