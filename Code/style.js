(() => {
  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

  function showInlineMessage(anchorEl, text, { ms = 1200 } = {}) {
    if (!anchorEl) return;

    const msg = document.createElement("div");
    msg.textContent = text;
    msg.setAttribute("role", "status");
    msg.style.marginTop = "8px";
    msg.style.fontFamily = "Inter, system-ui, -apple-system, Segoe UI, Roboto, Arial, sans-serif";
    msg.style.fontSize = "13px";
    msg.style.fontWeight = "600";
    msg.style.color = "#013220";
    msg.style.background = "rgba(160, 240, 194, 0.9)";
    msg.style.border = "1px solid rgba(1, 50, 32, 0.15)";
    msg.style.padding = "8px 10px";
    msg.style.borderRadius = "10px";
    msg.style.width = "fit-content";
    msg.style.maxWidth = "100%";

    anchorEl.insertAdjacentElement("afterend", msg);
    window.setTimeout(() => msg.remove(), ms);
  }

  function ensureSpinnerCSS() {
    if ($("#__yac_spinner_css")) return;
    const style = document.createElement("style");
    style.id = "__yac_spinner_css";
    style.textContent = `@keyframes yac-spin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }`;
    document.head.appendChild(style);
  }

  function makeSpinner(size = 14, color = "#F7F7F4") {
    ensureSpinnerCSS();
    const sp = document.createElement("span");
    sp.setAttribute("aria-label", "Loading");
    sp.style.display = "inline-block";
    sp.style.width = `${size}px`;
    sp.style.height = `${size}px`;
    sp.style.border = `2px solid rgba(255,255,255,0.35)`;
    sp.style.borderTopColor = color;
    sp.style.borderRadius = "999px";
    sp.style.animation = "yac-spin 0.8s linear infinite";
    return sp;
  }

  // 1) Search
  const searchInputs = $$(".search-input");
  const searchIcon = $(".search-icon");

  function runSearch(fromEl) {
    const query = (fromEl?.value ?? "").trim();
    if (!query) return;
    showInlineMessage(fromEl.closest(".search-bar") || fromEl, "Searching...", { ms: 1200 });
  }

  searchInputs.forEach((input) => {
    input.addEventListener("keydown", (e) => {
      if (e.key === "Enter") {
        e.preventDefault();
        runSearch(input);
      }
    });
  });

  searchIcon?.addEventListener("click", () => {
    const desktopInput = $(".navbar-right .search-bar .search-input") || $(".search-input");
    runSearch(desktopInput);
  });

  // 2) Tool buttons toggle
  const recipeBtn = $(".recipe-btn");
  const mealBtn = $(".meal-btn");

  function toggleActive(btn) {
    if (!btn) return;
    btn.classList.toggle("is-active");
    const active = btn.classList.contains("is-active");
    btn.style.filter = active ? "brightness(0.95) saturate(1.2)" : "";
    btn.style.boxShadow = active ? "0 0 0 4px rgba(46, 204, 113, 0.35)" : "";
  }

  recipeBtn?.addEventListener("click", () => toggleActive(recipeBtn));
  mealBtn?.addEventListener("click", () => toggleActive(mealBtn));

  // 3) Submit spinner then success
  const submitBtn = $(".submit-btn");
  const textarea = $(".recipe-textarea");
  let submitTimer = null;

  submitBtn?.addEventListener("click", () => {
    if (!submitBtn || submitBtn.disabled) return;

    const prompt = (textarea?.value ?? "").trim();
    if (!prompt) {
      showInlineMessage($(".input-card") || submitBtn, "Please describe a recipe idea first.", { ms: 1400 });
      textarea?.focus();
      return;
    }

    submitBtn.disabled = true;
    const originalHTML = submitBtn.innerHTML;
    submitBtn.innerHTML = "";
    submitBtn.style.background = "#666";

    const label = document.createElement("span");
    label.textContent = "Generating...";
    label.style.display = "inline-flex";
    label.style.alignItems = "center";
    label.style.gap = "8px";

    label.appendChild(makeSpinner(14));
    submitBtn.appendChild(label);

    if (submitTimer) window.clearTimeout(submitTimer);

    submitTimer = window.setTimeout(() => {
      submitBtn.disabled = false;
      submitBtn.style.background = "";
      submitBtn.innerHTML = originalHTML;
      showInlineMessage($(".input-card") || submitBtn, "Recipe Generated!", { ms: 2000 });
    }, 1500);
  });

  // Hamburger
  const hamburgerBtn = $("#hamburgerBtn");
  const mobileNav = $("#mobileNav");
  hamburgerBtn?.addEventListener("click", () => {
    mobileNav?.classList.toggle("open");
    hamburgerBtn.classList.toggle("active");
  });
})();