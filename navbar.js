import { subscribeToAuthProfile } from "./firebase-config.js";
import { openAuthModal } from "./auth-modal.js";

const NAV_ITEMS = [
  { label: "Overview", href: "/" },
  { label: "Setup Guide", href: "/guide" },
  { label: "Reviews", href: "/review" },
  { label: "Control Panel", href: "/panel" },
  { label: "Owner Panel", href: "/owner_panel" },
  { label: "Master Admin", href: "/admin-owner_panel", requiresStaff: true }
];

function currentPath() {
  const p = window.location.pathname;
  if (!p || p === "/index.html") return "/";
  return p.replace(/\.html$/, "");
}

export function renderNavbar(mountSelector = "#navbar-mount", options = {}) {
  const mount = typeof mountSelector === "string"
    ? document.querySelector(mountSelector)
    : mountSelector;
  if (!mount) return;

  const activePath = currentPath();
  const primaryCta = options.primaryCta || { label: "Launch Panel", href: "/panel" };

  mount.innerHTML = `
    <header class="navbar">
      <div class="nav-inner">
        <a href="/" class="brand-logo">
          <div class="brand-emblem">IX</div>
          <div class="brand-text">
            <span class="brand-title">Innovbexa</span>
            <span class="brand-sub">Studio</span>
          </div>
        </a>
        <nav class="nav-links" id="ix-nav-links"></nav>
        <div class="nav-actions" id="ix-nav-actions"></div>
      </div>
    </header>
  `;

  const linksEl = mount.querySelector("#ix-nav-links");
  const actionsEl = mount.querySelector("#ix-nav-actions");
  let latestProfile = null;

  const paint = (profile) => {
    latestProfile = profile;
    const canSeeMasterAdmin = Boolean(profile?.isOwner || profile?.isStaff);

    linksEl.innerHTML = NAV_ITEMS
      .filter((item) => !item.requiresStaff || canSeeMasterAdmin)
      .map((item) => `<a href="${item.href}" class="${activePath === item.href ? "active" : ""}">${item.label}</a>`)
      .join("");

    const authLabel = profile?.authenticated ? (profile.displayName || profile.email).split(" ")[0] : "Sign In";
    const primaryHtml = options.onPrimaryClick
      ? `<button id="ix-nav-primary-btn" type="button" class="btn btn-primary">${primaryCta.label}</button>`
      : `<a href="${primaryCta.href}" class="btn btn-primary">${primaryCta.label}</a>`;

    actionsEl.innerHTML = `
      ${profile?.isOwner ? `<span class="badge badge-indigo">OWNER</span>` : ""}
      <button id="ix-nav-auth-btn" type="button" class="btn btn-ghost">${authLabel}</button>
      <a href="/account" class="btn btn-ghost">Account</a>
      ${primaryHtml}
    `;

    mount.querySelector("#ix-nav-auth-btn")?.addEventListener("click", () => openAuthModal(latestProfile));
    if (options.onPrimaryClick) {
      mount.querySelector("#ix-nav-primary-btn")?.addEventListener("click", options.onPrimaryClick);
    }
  };

  paint(null);
  return subscribeToAuthProfile(paint);
}
