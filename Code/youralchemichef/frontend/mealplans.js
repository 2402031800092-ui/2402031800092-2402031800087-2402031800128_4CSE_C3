import { api, initPageShell, qs, showStatus, sleep } from "./app.js";

initPageShell();

const promptEl = qs("#planPrompt");
const genBtn = qs("#genPlanBtn");
const statusEl = qs("#planStatus");
const planPreview = qs("#planPreview");
const genRecipesBtn = qs("#genRecipesBtn");
const recipesPreview = qs("#recipesPreview");

let lastPlan = null;

function renderPlan(lines) {
  return `
    <ol style="margin:0; padding-left:18px; color:#111827; font-weight:800">
      ${lines.map((l) => `<li style="margin:6px 0">${l}</li>`).join("")}
    </ol>
  `;
}

genBtn?.addEventListener("click", async () => {
  const prompt = String(promptEl.value || "").trim();
  if (!prompt) return showStatus(promptEl, "Type your plan idea first.", { ms: 1400 });

  genBtn.disabled = true;
  showStatus(genBtn, "Generating…", { withSpinner: true, ms: 900 });
  await sleep(800);

  // use backend generator in mealplan mode for consistency
  const { recipe } = await api("/api/recipes/generate", { method: "POST", body: { prompt, mode: "mealplan", publish: false } });

  lastPlan = recipe.steps;
  planPreview.innerHTML = renderPlan(recipe.steps);
  recipesPreview.textContent = "Click “Generate Recipes” to get suggestions.";
  showStatus(statusEl, "Plan generated!", { ms: 1200 });
  genBtn.disabled = false;
});

genRecipesBtn?.addEventListener("click", async () => {
  if (!lastPlan) return showStatus(genRecipesBtn, "Generate a plan first.", { ms: 1200 });
  genRecipesBtn.disabled = true;
  showStatus(genRecipesBtn, "Working…", { withSpinner: true, ms: 900 });
  await sleep(900);
  const suggestions = [
    "Lentil bowl with tahini sauce",
    "Sheet-pan veggies + tofu",
    "Quick chickpea salad wrap",
    "Garlic parmesan pasta (swap to vegan if needed)"
  ];
  recipesPreview.innerHTML = `
    <div style="font-weight:900; margin-bottom:8px; color:#111827">Suggested recipes</div>
    <ul style="margin:0; padding-left:18px; color:#111827; font-weight:800">
      ${suggestions.map((s) => `<li style="margin:6px 0">${s}</li>`).join("")}
    </ul>
  `;
  genRecipesBtn.disabled = false;
});

