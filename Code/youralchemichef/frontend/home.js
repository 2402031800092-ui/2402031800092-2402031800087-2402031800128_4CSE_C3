import { api, getSession, initPageShell, modal, requireAuth, setSession, showStatus, sleep, qs } from "./app.js";

initPageShell();
modal();

const toolRecipe = qs("#toolRecipe");
const toolMeal = qs("#toolMeal");
const promptEl = qs("#homePrompt");
const submitBtn = qs("#homeSubmit");
const resultEl = qs("#homeResult");

const publishWrap = qs("#publishPrompt");
const publishToggle = qs("#publishToggle");
const publishRemember = qs("#publishRemember");
const publishSkip = qs("#publishSkip");
const publishConfirm = qs("#publishConfirm");

let mode = "recipe";
let lastGenerated = null;

function setActiveTool(nextMode) {
  mode = nextMode;
  toolRecipe.style.boxShadow = mode === "recipe" ? "0 0 0 4px rgba(46,204,113,.25)" : "";
  toolMeal.style.boxShadow = mode === "mealplan" ? "0 0 0 4px rgba(46,204,113,.25)" : "";
}

toolRecipe?.addEventListener("click", () => setActiveTool("recipe"));
toolMeal?.addEventListener("click", () => setActiveTool("mealplan"));
setActiveTool("recipe");

function getPublishPref() {
  const raw = localStorage.getItem("yac_publish_pref");
  if (!raw) return null;
  if (raw === "always") return true;
  if (raw === "never") return false;
  return null;
}
function setPublishPref(pref) {
  localStorage.setItem("yac_publish_pref", pref ? "always" : "never");
}

async function ensureDemoSession() {
  // For presentation: allow generation without login, but publishing requires login.
  const s = getSession();
  if (s?.user?.id) return s.user;
  return null;
}

function renderRecipe(recipe) {
  const tags = (recipe.tags ?? []).map((t) => `<span style="padding:4px 10px;border-radius:999px;background:rgba(46,204,113,.15);font-weight:900">${t}</span>`).join(" ");
  return `
    <div class="card" style="padding:14px; margin-top:12px">
      <div style="display:flex; gap:12px; align-items:flex-start; flex-wrap:wrap">
        <img src="${recipe.imageUrl}" alt="" style="width:220px; height:140px; object-fit:cover; border-radius:14px; flex:0 0 auto" />
        <div style="flex:1 1 260px">
          <div style="font-weight:900; font-size:18px">${recipe.title}</div>
          <div style="color:var(--muted); margin-top:4px">${recipe.mode === "mealplan" ? "Meal plan" : "Recipe"} • ${new Date(recipe.createdAt).toLocaleString()}</div>
          <div style="display:flex; gap:8px; flex-wrap:wrap; margin-top:10px">${tags}</div>
        </div>
      </div>
    </div>
  `;
}

async function generate({ publish }) {
  const prompt = (promptEl?.value ?? "").trim();
  if (!prompt) {
    showStatus(promptEl, "Please type something first.", { ms: 1400 });
    promptEl?.focus();
    return;
  }

  submitBtn.disabled = true;
  showStatus(submitBtn, "Generating...", { withSpinner: true, ms: 900 });
  await sleep(300);

  const user = await ensureDemoSession();
  const authorUserId = user?.id ?? null;

  const data = await api("/api/recipes/generate", {
    method: "POST",
    body: { prompt, mode, publish: !!publish, authorUserId }
  });

  lastGenerated = data;
  resultEl.innerHTML = renderRecipe(data.recipe) + `<div class="inline-status"><span>Recipe Generated!</span></div>`;
  submitBtn.disabled = false;
}

function showPublishPrompt() {
  publishWrap.style.display = "block";
  publishToggle.checked = true;
  publishRemember.checked = false;
}

submitBtn?.addEventListener("click", async () => {
  // Meal plans: generate directly
  if (mode === "mealplan") {
    publishWrap.style.display = "none";
    await generate({ publish: false });
    return;
  }

  // Recipes: respect preference or ask
  const pref = getPublishPref();
  if (pref === true) return generate({ publish: true });
  if (pref === false) return generate({ publish: false });
  showPublishPrompt();
});

publishSkip?.addEventListener("click", async () => {
  publishWrap.style.display = "none";
  await generate({ publish: false });
});

publishConfirm?.addEventListener("click", async () => {
  const wantsPublish = !!publishToggle.checked;
  const remember = !!publishRemember.checked;

  // Publishing requires login; if not logged in, redirect.
  if (wantsPublish) {
    const user = getSession()?.user;
    if (!user?.id) {
      // preserve prompt for after login
      localStorage.setItem("yac_pending_prompt", JSON.stringify({ prompt: promptEl.value, mode: "recipe", publish: true }));
      window.location.href = "Login.html";
      return;
    }
  }

  if (remember) setPublishPref(wantsPublish);
  publishWrap.style.display = "none";
  await generate({ publish: wantsPublish });
});

// If coming back from login to publish:
(() => {
  const pendingRaw = localStorage.getItem("yac_pending_prompt");
  if (!pendingRaw) return;
  try {
    const pending = JSON.parse(pendingRaw);
    localStorage.removeItem("yac_pending_prompt");
    if (pending?.prompt) {
      promptEl.value = pending.prompt;
      setActiveTool(pending.mode === "mealplan" ? "mealplan" : "recipe");
      generate({ publish: !!pending.publish }).catch(() => {});
    }
  } catch {
    localStorage.removeItem("yac_pending_prompt");
  }
})();

