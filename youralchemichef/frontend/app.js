const API_BASE = "http://localhost:3001";

export function qs(sel, root = document) {
  return root.querySelector(sel);
}
export function qsa(sel, root = document) {
  return Array.from(root.querySelectorAll(sel));
}

export function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

export function showStatus(afterEl, text, { withSpinner = false, ms = 1400 } = {}) {
  if (!afterEl) return null;
  const el = document.createElement("div");
  el.className = "inline-status";
  if (withSpinner) {
    const sp = document.createElement("span");
    sp.className = "spinner";
    el.appendChild(sp);
  }
  const t = document.createElement("span");
  t.textContent = text;
  el.appendChild(t);
  afterEl.insertAdjacentElement("afterend", el);
  if (ms) setTimeout(() => el.remove(), ms);
  return el;
}

export function setSession(user) {
  localStorage.setItem("yac_session", JSON.stringify({ user }));
}
export function getSession() {
  const raw = localStorage.getItem("yac_session");
  if (!raw) return null;
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}
export function clearSession() {
  localStorage.removeItem("yac_session");
}

export function requireAuth({ redirectTo = "Login.html" } = {}) {
  const s = getSession();
  if (!s?.user?.id) {
    window.location.href = redirectTo;
    return null;
  }
  return s.user;
}

export async function api(path, { method = "GET", body } = {}) {
  const res = await fetch(`${API_BASE}${path}`, {
    method,
    headers: { "Content-Type": "application/json" },
    body: body ? JSON.stringify(body) : undefined
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const msg = data?.error || `Request failed (${res.status})`;
    throw new Error(msg);
  }
  return data;
}

export function setActiveNav() {
  const page = location.pathname.split("/").pop();
  qsa(".nav-pill").forEach((a) => {
    const href = a.getAttribute("href");
    if (href && href === page) a.setAttribute("aria-current", "page");
    else a.removeAttribute("aria-current");
  });
}

export function wireHeaderSearch() {
  const inputs = qsa(".search-input");
  const iconBtn = qs('[data-action="header-search"]');
  const run = (input) => {
    const q = (input?.value ?? "").trim();
    if (!q) return;
    showStatus(input.closest(".search-bar") || input, "Searching...", { ms: 1200 });
  };
  inputs.forEach((inp) => {
    inp.addEventListener("keydown", (e) => {
      if (e.key === "Enter") {
        e.preventDefault();
        run(inp);
      }
    });
  });
  iconBtn?.addEventListener("click", () => run(qs(".search-bar .search-input")));
}

export function modal() {
  const backdrop = qs(".modal-backdrop");
  const titleEl = qs(".modal-title");
  const bodyEl = qs(".modal-body");
  const closeBtn = qs('[data-action="modal-close"]');
  const minimizeBtn = qs('[data-action="modal-minimize"]');
  const mini = qs(".mini-tab");

  let minimized = false;

  function open({ title, html }) {
    if (!backdrop) return;
    titleEl.textContent = title ?? "";
    bodyEl.innerHTML = html ?? "";
    backdrop.classList.add("open");
    minimized = false;
    mini?.classList.remove("open");
  }
  function close() {
    backdrop?.classList.remove("open");
    mini?.classList.remove("open");
    minimized = false;
  }
  function minimize() {
    if (!backdrop) return;
    minimized = true;
    backdrop.classList.remove("open");
    mini?.classList.add("open");
  }

  closeBtn?.addEventListener("click", close);
  backdrop?.addEventListener("click", (e) => {
    if (e.target === backdrop) close();
  });
  minimizeBtn?.addEventListener("click", minimize);
  mini?.addEventListener("click", () => {
    if (!minimized) return;
    backdrop?.classList.add("open");
    mini?.classList.remove("open");
    minimized = false;
  });

  return { open, close, minimize };
}

export function initPageShell() {
  setActiveNav();
  wireHeaderSearch();
}

