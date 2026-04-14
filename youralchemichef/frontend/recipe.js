import { api, initPageShell, modal, qs, qsa, showStatus, sleep } from "./app.js";

initPageShell();
const m = modal();

const grid = qs("#recipeGrid");
const tagCloud = qs("#tagCloud");
const sideQuery = qs("#sideQuery");
const sideSearchBtn = qs("#sideSearchBtn");
const applyFilters = qs("#applyFilters");
const verifiedOnly = qs("#verifiedOnly");
const maxIng = qs("#maxIng");
const maxIngLabel = qs("#maxIngLabel");
const ratingStars = qs("#ratingStars");
const activeFilter = qs("#activeFilter");

let activeTag = "";
let ratingMin = 0;

const DEFAULT_TAGS = [
  "Vegan",
  "Dessert",
  "Continental cuisine",
  "Healthy",
  "Quick and Easy",
  "Dinner",
  "Breakfast",
  "Gluten-free",
  "Meal Prep",
  "Soup",
  "Salad",
  "Spicy",
  "Avocado"
];

function setRating(min) {
  ratingMin = min;
  qsa("[data-star]", ratingStars).forEach((s) => {
    const n = Number(s.dataset.star);
    s.textContent = n <= min ? "★" : "☆";
  });
}

ratingStars?.addEventListener("click", (e) => {
  const t = e.target?.closest?.("[data-star]");
  if (!t) return;
  setRating(Number(t.dataset.star));
});

maxIngLabel.textContent = String(maxIng.value);
maxIng.addEventListener("input", () => (maxIngLabel.textContent = String(maxIng.value)));

function recipeCard(r) {
  return `
    <div class="card" data-recipe-id="${r.id}" style="overflow:hidden; cursor:pointer">
      <img src="${r.imageUrl}" alt="" style="width:100%; height:160px; object-fit:cover" />
      <div style="padding:12px">
        <div style="font-weight:900; line-height:1.2">${r.title}</div>
        <div style="color:var(--muted); font-size:12px; margin-top:6px">${new Date(r.createdAt).toLocaleDateString()}</div>
      </div>
    </div>
  `;
}

function detailsHtml(r) {
  const tags = (r.tags ?? []).map((t) => `<span style="padding:4px 10px;border-radius:999px;background:rgba(46,204,113,.15);font-weight:900">${t}</span>`).join(" ");
  const ing = (r.ingredients ?? []).map((x) => `<li>${x}</li>`).join("");
  const steps = (r.steps ?? []).map((x) => `<li>${x}</li>`).join("");
  return `
    <div style="display:flex; gap:14px; flex-wrap:wrap">
      <img src="${r.imageUrl}" alt="" style="width:320px; max-width:100%; border-radius:16px; object-fit:cover" />
      <div style="flex:1 1 280px">
        <div style="font-size:22px; font-weight:900">${r.title}</div>
        <div style="color:var(--muted); margin-top:6px">${r.verifiedHuman ? "Human verified" : "AI generated"} • rating ${r.ratingAvg.toFixed(1)} (${r.ratingCount})</div>
        <div style="display:flex; gap:8px; flex-wrap:wrap; margin-top:10px">${tags}</div>
      </div>
    </div>
    <div style="display:grid; grid-template-columns:1fr 1fr; gap:14px; margin-top:14px">
      <div>
        <div style="font-weight:900; margin-bottom:6px">Ingredients</div>
        <ul>${ing}</ul>
      </div>
      <div>
        <div style="font-weight:900; margin-bottom:6px">Steps</div>
        <ol>${steps}</ol>
      </div>
    </div>
    <div style="margin-top:14px">
      <button class="btn btn-ghost" type="button" id="askQBtn">Ask a question</button>
      <button class="btn btn-ghost" type="button" id="tweakBtn">Suggest a tweak</button>
      <div id="qaArea" style="display:none; margin-top:10px">
        <textarea class="input" id="qaText" placeholder="Type your question…" style="min-height:70px"></textarea>
        <div style="display:flex; gap:10px; justify-content:flex-end; margin-top:8px">
          <button class="btn btn-primary" id="qaSend" type="button">Post</button>
        </div>
      </div>
    </div>
  `;
}

async function loadRecipes() {
  const q = (sideQuery.value ?? "").trim();
  const verified = verifiedOnly.checked ? "1" : "";
  const tag = activeTag || "";

  activeFilter.textContent = [
    tag ? `tag: ${tag}` : "",
    q ? `q: ${q}` : "",
    verified ? "verified" : "",
    ratingMin ? `min ★${ratingMin}` : ""
  ]
    .filter(Boolean)
    .join(" • ");

  showStatus(grid, "Loading…", { withSpinner: true, ms: 700 });
  const { recipes } = await api(`/api/recipes?q=${encodeURIComponent(q)}&tag=${encodeURIComponent(tag)}&verified=${encodeURIComponent(verified)}`);

  // Extra client-side filters (max ingredients + rating min)
  const maxI = Number(maxIng.value);
  const filtered = recipes.filter((r) => (r.ingredients?.length ?? 999) <= maxI && (r.ratingAvg ?? 0) >= ratingMin);

  grid.innerHTML = filtered.map(recipeCard).join("");
  if (!filtered.length) grid.innerHTML = `<div style="color:var(--muted); font-weight:900; padding:12px">No recipes found.</div>`;
}

grid?.addEventListener("click", async (e) => {
  const card = e.target?.closest?.("[data-recipe-id]");
  if (!card) return;
  const id = Number(card.dataset.recipeId);
  const { recipe } = await api(`/api/recipes/${id}`);
  m.open({ title: recipe.title, html: detailsHtml(recipe) });

  // Hook Ask/Tweak as inline (demo)
  const askBtn = qs("#askQBtn");
  const tweakBtn = qs("#tweakBtn");
  const qaArea = qs("#qaArea");
  const qaSend = qs("#qaSend");
  const qaText = qs("#qaText");

  askBtn?.addEventListener("click", () => (qaArea.style.display = qaArea.style.display === "none" ? "block" : "none"));
  tweakBtn?.addEventListener("click", () => {
    qaArea.style.display = "block";
    qaText.placeholder = "Suggest a tweak…";
  });
  qaSend?.addEventListener("click", async () => {
    const body = String(qaText.value || "").trim();
    if (!body) return;
    showStatus(qaSend, "Posting…", { withSpinner: true, ms: 700 });
    await sleep(700);
    qaText.value = "";
    showStatus(qaArea, "Posted! (demo)", { ms: 1100 });
  });
});

sideSearchBtn?.addEventListener("click", () => loadRecipes().catch((e) => showStatus(grid, e.message, { ms: 1600 })));
applyFilters?.addEventListener("click", () => loadRecipes().catch((e) => showStatus(grid, e.message, { ms: 1600 })));

function renderTagCloud() {
  tagCloud.innerHTML = "";
  DEFAULT_TAGS.forEach((t) => {
    const b = document.createElement("button");
    b.type = "button";
    b.textContent = t;
    b.className = "btn btn-ghost";
    b.style.borderRadius = "999px";
    b.style.fontWeight = "900";
    b.style.transition = "transform .12s ease";
    b.addEventListener("mouseenter", () => (b.style.transform = "scale(1.08)"));
    b.addEventListener("mouseleave", () => (b.style.transform = ""));
    b.addEventListener("click", () => {
      activeTag = activeTag === t ? "" : t;
      qsa("#tagCloud button").forEach((x) => (x.style.boxShadow = ""));
      if (activeTag) b.style.boxShadow = "0 0 0 4px rgba(46,204,113,.25)";
      loadRecipes().catch(() => {});
    });
    tagCloud.appendChild(b);
  });
}

setRating(0);
renderTagCloud();
loadRecipes().catch((e) => showStatus(grid, e.message, { ms: 1600 }));

