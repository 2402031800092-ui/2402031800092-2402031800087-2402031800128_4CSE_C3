import { api, clearSession, getSession, initPageShell, qs, requireAuth, showStatus, sleep } from "./app.js";

initPageShell();

const url = new URL(window.location.href);
const publicUserId = url.searchParams.get("user");

const authCta = qs("#authCta");
const logoutBtn = qs("#logoutBtn");
const publicPill = qs("#publicModePill");
const followBtn = qs("#followBtn");

const avatarEl = qs("#profileAvatar");
const userIdEl = qs("#profileUserId");
const emailTopEl = qs("#profileEmail");

const greetingEl = qs("#greeting");
const nameInput = qs("#nameInput");
const usernameInput = qs("#usernameInput");
const emailInput = qs("#emailInput");
const newsCheck = qs("#newsCheck");
const notesInput = qs("#notesInput");
const unitImperial = qs("#unitImperial");
const unitMetric = qs("#unitMetric");
const saveBtn = qs("#saveProfileBtn");
const statusEl = qs("#profileStatus");

const pToolRecipe = qs("#pToolRecipe");
const pToolMeal = qs("#pToolMeal");
const pPrompt = qs("#profilePrompt");
const pSubmit = qs("#profileSubmit");
const genResult = qs("#profileGenResult");
const recipesCountEl = qs("#recipesCount");
const plansCountEl = qs("#plansCount");
const creditsUsedEl = qs("#creditsUsed");
const viewRecipes = qs("#viewRecipes");
const viewPlans = qs("#viewPlans");

let unitPref = localStorage.getItem("yac_unit_pref") || "imperial";
function setUnit(next) {
  unitPref = next;
  localStorage.setItem("yac_unit_pref", next);
  unitImperial.style.boxShadow = next === "imperial" ? "0 0 0 4px rgba(46,204,113,.25)" : "";
  unitMetric.style.boxShadow = next === "metric" ? "0 0 0 4px rgba(46,204,113,.25)" : "";
}
unitImperial?.addEventListener("click", () => setUnit("imperial"));
unitMetric?.addEventListener("click", () => setUnit("metric"));
setUnit(unitPref);

let genMode = "recipe";
function setGenMode(m) {
  genMode = m;
  pToolRecipe.style.boxShadow = m === "recipe" ? "0 0 0 4px rgba(46,204,113,.25)" : "";
  pToolMeal.style.boxShadow = m === "mealplan" ? "0 0 0 4px rgba(46,204,113,.25)" : "";
}
setGenMode("recipe");
pToolRecipe?.addEventListener("click", () => setGenMode("recipe"));
pToolMeal?.addEventListener("click", () => setGenMode("mealplan"));

function initials(name) {
  const s = String(name || "U").trim();
  const parts = s.split(/\s+/).filter(Boolean);
  return (parts[0]?.[0] || "U") + (parts[1]?.[0] || "");
}

async function loadUser(userId) {
  const { user } = await api(`/api/users/${userId}`);
  return user;
}

function fillUi(user, { isPublic } = {}) {
  avatarEl.textContent = initials(user.name || user.username || user.email);
  userIdEl.textContent = user.username || user.name || "User";
  emailTopEl.textContent = user.email || "";

  greetingEl.textContent = `Hey, ${user.username || user.name || "chef"}! Let’s make something…`;

  nameInput.value = user.name || "";
  usernameInput.value = user.username || "";
  emailInput.value = user.email || "";

  if (isPublic) {
    publicPill.style.display = "block";
    saveBtn.style.display = "none";
    logoutBtn.style.display = "none";
    [nameInput, usernameInput, notesInput].forEach((el) => (el.disabled = true));
    newsCheck.disabled = true;
  } else {
    publicPill.style.display = "none";
    saveBtn.style.display = "";
    logoutBtn.style.display = "";
    [nameInput, usernameInput, notesInput].forEach((el) => (el.disabled = false));
    newsCheck.disabled = false;
  }
}

function loadLocalProfilePrefs() {
  const raw = localStorage.getItem("yac_profile_prefs");
  if (!raw) return;
  try {
    const p = JSON.parse(raw);
    newsCheck.checked = !!p.news;
    notesInput.value = p.notes || "";
  } catch {
    // ignore
  }
}

function saveLocalProfilePrefs() {
  localStorage.setItem(
    "yac_profile_prefs",
    JSON.stringify({ news: !!newsCheck.checked, notes: String(notesInput.value || "") })
  );
}

function incCounter(key, el) {
  const raw = localStorage.getItem(key);
  const n = raw ? Number(raw) : 0;
  const next = n + 1;
  localStorage.setItem(key, String(next));
  if (el) el.textContent = String(next);
}

function loadCounters() {
  recipesCountEl.textContent = localStorage.getItem("yac_recipes_count") || "0";
  plansCountEl.textContent = localStorage.getItem("yac_plans_count") || "0";
  creditsUsedEl.textContent = localStorage.getItem("yac_credits_used") || "0";
}
loadCounters();

viewRecipes?.addEventListener("click", () => (window.location.href = "Recipe.html"));
viewPlans?.addEventListener("click", () => (window.location.href = "MealPlans.html"));

let currentUser = null;
let viewingUser = null;

async function init() {
  const session = getSession();
  if (session?.user?.id) {
    authCta.textContent = "Profile";
    authCta.href = "Profile.html";
  } else {
    authCta.textContent = "Login";
    authCta.href = "Login.html";
  }

  currentUser = session?.user ?? null;

  if (publicUserId) {
    viewingUser = await loadUser(publicUserId);
    fillUi(viewingUser, { isPublic: true });
    followBtn.style.display = currentUser?.id ? "" : "none";
    followBtn.textContent = "Follow";
    followBtn.dataset.following = "false";
    return;
  }

  const me = requireAuth({ redirectTo: "Login.html" });
  if (!me) return;
  viewingUser = await loadUser(me.id);
  fillUi(viewingUser, { isPublic: false });
  loadLocalProfilePrefs();
}

logoutBtn?.addEventListener("click", () => {
  clearSession();
  window.location.href = "Home.html";
});

saveBtn?.addEventListener("click", async () => {
  if (!currentUser?.id) return;
  const name = String(nameInput.value || "").trim();
  const username = String(usernameInput.value || "").trim();
  showStatus(saveBtn, "Saving…", { withSpinner: true, ms: 900 });
  await sleep(700);
  const { user } = await api(`/api/users/${currentUser.id}`, { method: "PUT", body: { name, username } });
  saveLocalProfilePrefs();
  fillUi(user, { isPublic: false });
  showStatus(statusEl, "Profile saved!", { ms: 1400 });
});

followBtn?.addEventListener("click", async () => {
  if (!currentUser?.id || !viewingUser?.id) return;
  showStatus(followBtn, "Saving…", { withSpinner: true, ms: 700 });
  const { following } = await api("/api/follows/toggle", {
    method: "POST",
    body: { followerUserId: currentUser.id, followeeUserId: viewingUser.id }
  });
  followBtn.textContent = following ? "Following" : "Follow";
  followBtn.dataset.following = following ? "true" : "false";
});

pSubmit?.addEventListener("click", async () => {
  const prompt = String(pPrompt.value || "").trim();
  if (!prompt) return showStatus(pPrompt, "Type something first.", { ms: 1200 });
  if (!currentUser?.id) return showStatus(pPrompt, "Please login first.", { ms: 1200 });

  pSubmit.disabled = true;
  showStatus(pSubmit, "Generating…", { withSpinner: true, ms: 900 });
  await sleep(800);
  const { recipe } = await api("/api/recipes/generate", {
    method: "POST",
    body: { prompt, mode: genMode, publish: false, authorUserId: currentUser.id }
  });

  genResult.innerHTML = `<div class="inline-status"><span>Recipe Generated!</span></div>`;
  localStorage.setItem("yac_credits_used", String(Number(localStorage.getItem("yac_credits_used") || "0") + 1));
  creditsUsedEl.textContent = localStorage.getItem("yac_credits_used") || "0";

  if (genMode === "recipe") {
    incCounter("yac_recipes_count", recipesCountEl);
  } else {
    incCounter("yac_plans_count", plansCountEl);
  }
  pSubmit.disabled = false;
});

init().catch((e) => showStatus(statusEl, e.message, { ms: 2200 }));

