import { openAuthModal } from "./auth-modal.js";

const NAV_ITEMS = [
  { label: "Overview", href: "/" },
  { label: "Setup Guide", href: "/guide" },
  { label: "Reviews", href: "/review" },
  { label: "Control Panel", href: "/panel" },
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
  let latestState = null;

  const paint = (state) => {
    latestState = state;
    const canSeeMasterAdmin = Boolean(state?.isOwner || state?.isStaff);

    linksEl.innerHTML = NAV_ITEMS
      .filter((item) => !item.requiresStaff || canSeeMasterAdmin)
      .map((item) => `<a href="${item.href}" class="${activePath === item.href ? "active" : ""}">${item.label}</a>`)
      .join("");

    const authLabel = state?.authenticated ? (state.displayName || "Account").split(" ")[0] : "Sign In";
    const avatarHtml = state?.avatarUrl
      ? `<img src="${state.avatarUrl}" alt="${state.displayName}" style="width:32px;height:32px;border-radius:50%;object-fit:cover;border:1px solid rgba(56,189,248,0.55);" />`
      : `<span style="width:32px;height:32px;border-radius:50%;display:inline-grid;place-items:center;background:rgba(56,189,248,0.16);color:#38bdf8;font-family:var(--font-mono);font-size:11px;font-weight:700;border:1px solid rgba(56,189,248,0.35);">IX</span>`;

    const primaryHtml = options.onPrimaryClick
      ? `<button id="ix-nav-primary-btn" type="button" class="btn btn-primary">${primaryCta.label}</button>`
      : `<a href="${primaryCta.href}" class="btn btn-primary">${primaryCta.label}</a>`;

    actionsEl.innerHTML = `
      ${state?.isOwner ? `<span class="badge badge-indigo">OWNER</span>` : ""}
      <button id="ix-nav-auth-btn" type="button" class="btn btn-ghost">${authLabel}</button>
      <a href="/account" class="btn btn-ghost" style="padding:6px 12px 6px 6px;display:inline-flex;align-items:center;gap:8px;">
        ${avatarHtml}
        <span>Account</span>
      </a>
      ${primaryHtml}
    `;

    mount.querySelector("#ix-nav-auth-btn")?.addEventListener("click", () => openAuthModal(latestState?.rawFirebase || null));
    if (options.onPrimaryClick) {
      mount.querySelector("#ix-nav-primary-btn")?.addEventListener("click", options.onPrimaryClick);
    }
  };

  paint(null);

  import("./discord-auth.js")
    .then(({ subscribeUnifiedAuth }) => subscribeUnifiedAuth(paint))
    .catch((err) => console.warn("Navbar auth fallback active:", err));
}
