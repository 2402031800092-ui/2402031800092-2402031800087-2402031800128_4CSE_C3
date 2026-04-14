import { api, getSession, initPageShell, modal, qs, showStatus, sleep } from "./app.js";

initPageShell();
const m = modal();

const chipsEl = qs("#blogChips");
const gridEl = qs("#blogGrid");
const getRecipeBtn = qs("#getRecipeBtn");

const CATEGORIES = [
  { id: "Quick and Easy", label: "Quick and Easy", img: "https://images.unsplash.com/photo-1540189549336-e6e99c3679fe?auto=format&fit=crop&w=256&q=60" },
  { id: "Dinner", label: "Dinner", img: "https://images.unsplash.com/photo-1543353071-873f17a7a088?auto=format&fit=crop&w=256&q=60" },
  { id: "Vegetarian", label: "Vegetarian", img: "https://images.unsplash.com/photo-1512621776951-a57141f2eefd?auto=format&fit=crop&w=256&q=60" },
  { id: "Healthy", label: "Healthy", img: "https://images.unsplash.com/photo-1511690743698-d9d85f2fbf38?auto=format&fit=crop&w=256&q=60" },
  { id: "Vegan", label: "Vegan", img: "https://images.unsplash.com/photo-1512621776951-a57141f2eefd?auto=format&fit=crop&w=256&q=60" },
  { id: "Meal Prep", label: "Meal Prep", img: "https://images.unsplash.com/photo-1546069901-ba9599a7e63c?auto=format&fit=crop&w=256&q=60" },
  { id: "Soup", label: "Soup", img: "https://images.unsplash.com/photo-1547592166-23ac45744acd?auto=format&fit=crop&w=256&q=60" },
  { id: "Salad", label: "Salad", img: "https://images.unsplash.com/photo-1551892374-ecf8754cf8b0?auto=format&fit=crop&w=256&q=60" }
];

let activeCategory = "";
let cachedPosts = [];

function renderChips() {
  chipsEl.innerHTML = "";
  CATEGORIES.forEach((c) => {
    const el = document.createElement("div");
    el.className = "chip";
    el.dataset.id = c.id;
    el.innerHTML = `<img src="${c.img}" alt="" /><span>${c.label}</span>`;
    el.addEventListener("click", () => {
      activeCategory = activeCategory === c.id ? "" : c.id; // single-select toggle
      Array.from(chipsEl.children).forEach((x) => x.classList.remove("active"));
      if (activeCategory) el.classList.add("active");
      load().catch(() => {});
    });
    chipsEl.appendChild(el);
  });
}

function cardHtml(p) {
  const author = p.author?.username || "user";
  return `
    <div class="card" data-post-id="${p.id}" style="overflow:hidden; cursor:pointer">
      <img src="${p.imageUrl || "https://images.unsplash.com/photo-1490645935967-10de6ba17061?auto=format&fit=crop&w=1200&q=60"}" alt="" style="width:100%; height:170px; object-fit:cover" />
      <div style="padding:12px">
        <div style="font-weight:900; line-height:1.2">${p.title || "Recipe"}</div>
        <div style="display:flex; align-items:center; justify-content:space-between; gap:10px; margin-top:10px">
          <button class="link-btn" type="button" data-action="open-author" data-user-id="${p.author?.id ?? ""}">@${author}</button>
          <div style="display:flex; align-items:center; gap:8px; color:var(--muted); font-weight:900">
            <span>♡</span><span data-like-count="${p.id}">${p.likesCount}</span>
          </div>
        </div>
      </div>
    </div>
  `;
}

function recipeOverlayHtml({ post, recipe, replies }) {
  const ing = (recipe.ingredients ?? []).map((x) => `<li>${x}</li>`).join("");
  const steps = (recipe.steps ?? []).map((x) => `<li>${x}</li>`).join("");
  const rep = (replies ?? [])
    .map((r) => `<div class="reply-item"><b>@${r.author?.username || "anon"}</b> ${r.body}</div>`)
    .join("");

  return `
    <div style="display:flex; gap:14px; flex-wrap:wrap">
      <img src="${post.imageUrl || recipe.imageUrl}" alt="" style="width:360px; max-width:100%; border-radius:16px; object-fit:cover" />
      <div style="flex:1 1 280px">
        <div style="font-weight:900; font-size:22px">${recipe.title}</div>
        <div style="color:var(--muted); font-weight:800; margin-top:6px">by @${post.author?.username || "user"}</div>
        <div style="margin-top:10px; color:#111827; font-weight:700">${post.body || ""}</div>
        <div style="margin-top:12px; display:flex; gap:10px; align-items:center; flex-wrap:wrap">
          <button class="btn btn-ghost" type="button" id="likeBtn">♡ Like</button>
          <button class="btn btn-ghost" type="button" id="replyToggle">Reply</button>
        </div>
      </div>
    </div>

    <div style="display:grid; grid-template-columns:1fr 1fr; gap:14px; margin-top:16px">
      <div>
        <div style="font-weight:900; margin-bottom:6px">Ingredients</div>
        <ul>${ing}</ul>
      </div>
      <div>
        <div style="font-weight:900; margin-bottom:6px">Steps</div>
        <ol>${steps}</ol>
      </div>
    </div>

    <div id="replyArea" style="display:none; margin-top:14px">
      <textarea class="input" id="replyText" placeholder="Write a reply…" style="min-height:70px"></textarea>
      <div style="display:flex; justify-content:flex-end; gap:10px; margin-top:8px">
        <button class="btn btn-primary" type="button" id="replySend">Post reply</button>
      </div>
    </div>

    <div style="margin-top:14px">
      <div style="font-weight:900; margin-bottom:8px">Replies</div>
      <div id="replyList">${rep || `<div style="color:var(--muted); font-weight:800">No replies yet.</div>`}</div>
    </div>
  `;
}

async function openPost(postId) {
  const data = await api(`/api/posts/${postId}`);
  const recipeId = data.post.recipeId;
  const r = recipeId ? await api(`/api/recipes/${recipeId}`) : null;
  const recipe = r?.recipe || {
    title: data.post.title,
    imageUrl: data.post.imageUrl,
    ingredients: ["Ingredient 1", "Ingredient 2"],
    steps: ["Step 1", "Step 2"]
  };
  m.open({ title: data.post.title || "Recipe", html: recipeOverlayHtml({ post: data.post, recipe, replies: data.replies }) });

  const replyToggle = qs("#replyToggle");
  const replyArea = qs("#replyArea");
  const replySend = qs("#replySend");
  const replyText = qs("#replyText");
  const replyList = qs("#replyList");
  const likeBtn = qs("#likeBtn");

  replyToggle?.addEventListener("click", () => {
    replyArea.style.display = replyArea.style.display === "none" ? "block" : "none";
  });

  replySend?.addEventListener("click", async () => {
    const body = String(replyText.value || "").trim();
    if (!body) return;
    const authorUserId = getSession()?.user?.id ?? null;
    showStatus(replySend, "Posting…", { withSpinner: true, ms: 700 });
    await sleep(500);
    const { reply } = await api(`/api/posts/${postId}/replies`, { method: "POST", body: { body, authorUserId } });
    replyText.value = "";
    replyArea.style.display = "none";
    const node = document.createElement("div");
    node.className = "reply-item";
    node.innerHTML = `<b>@${reply.author?.username || "anon"}</b> ${reply.body}`;
    replyList.appendChild(node);
  });

  likeBtn?.addEventListener("click", async () => {
    showStatus(likeBtn, "Liking…", { withSpinner: true, ms: 600 });
    const { likesCount } = await api(`/api/posts/${postId}/like`, { method: "POST", body: { delta: 1 } });
    // update card if present
    const countEl = document.querySelector(`[data-like-count="${postId}"]`);
    if (countEl) countEl.textContent = String(likesCount);
  });
}

async function load() {
  const tagParam = activeCategory || "";
  const { posts } = await api(`/api/blog/posts?tag=${encodeURIComponent(tagParam)}`);
  cachedPosts = posts;
  gridEl.innerHTML = posts.map(cardHtml).join("");
  if (!posts.length) gridEl.innerHTML = `<div style="color:var(--muted); font-weight:900; padding:12px">No posts found.</div>`;
}

gridEl?.addEventListener("click", async (e) => {
  const authorBtn = e.target?.closest?.('[data-action="open-author"]');
  if (authorBtn) {
    e.preventDefault();
    const uid = authorBtn.dataset.userId;
    if (uid) window.location.href = `Profile.html?user=${encodeURIComponent(uid)}`;
    return;
  }

  const card = e.target?.closest?.("[data-post-id]");
  if (!card) return;
  await openPost(Number(card.dataset.postId));
});

getRecipeBtn?.addEventListener("click", async () => {
  if (!cachedPosts.length) return showStatus(getRecipeBtn, "No posts yet.", { ms: 1200 });
  const first = cachedPosts[0];
  await openPost(first.id);
});

renderChips();
load().catch((e) => showStatus(gridEl, e.message, { ms: 1800 }));

