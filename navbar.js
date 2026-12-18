import { subscribeToAuthProfile } from "./firebase-config.js";
import { openAuthModal } from "./auth-modal.js";

const NAV_ITEMS = [
  { label: "Overview", href: "/" },
  { label: "Setup Guide", href: "/guide" },
  { label: "Reviews", href: "/review" },
  { label: "Control Panel", href: "/panel" },
  { label: "Owner Console", href: "/owner_panel", requiresOwner: true }
];

function getCurrentPath() {
  const path = window.location.pathname;
  if (!path || path === "/index.html") return "/";
  return path.replace(/\.html$/, "");
}

export function renderNavbar(mountSelector = "#navbar-mount", options = {}) {
  const mount =
    typeof mountSelector === "string"
      ? document.querySelector(mountSelector)
      : mountSelector;
  if (!mount) return;

  const currentPath = getCurrentPath();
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

  const linksContainer = mount.querySelector("#ix-nav-links");
  const actionsContainer = mount.querySelector("#ix-nav-actions");

  let latestProfile = null;

  const rebuildChrome = (profile) => {
    latestProfile = profile;
    const canSeeOwner = Boolean(profile?.allocation?.canAccessOwnerConsole);

    linksContainer.innerHTML = NAV_ITEMS.filter((item) => !item.requiresOwner || canSeeOwner)
      .map((item) => {
        const isActive = currentPath === item.href ? "active" : "";
        return `<a href="${item.href}" class="${isActive}">${item.label}</a>`;
      })
      .join("");

    const authBtnLabel = profile?.authenticated ? profile.displayName.split(" ")[0] : "Sign In";

    actionsContainer.innerHTML = `
      ${canSeeOwner ? `<span class="badge badge-indigo">ROOT ACCESS</span>` : ""}
      <button id="ix-nav-auth-btn" type="button" class="btn btn-ghost">${authBtnLabel}</button>
      <a href="/account" class="btn btn-ghost">Account</a>
      <a href="${primaryCta.href}" class="btn btn-primary">${primaryCta.label}</a>
    `;

    mount.querySelector("#ix-nav-auth-btn")?.addEventListener("click", () => {
      openAuthModal(latestProfile);
    });
  };

  rebuildChrome(null);
  return subscribeToAuthProfile(rebuildChrome);
}
