import { api, getSession, initPageShell, modal, qs, qsa, showStatus, sleep } from "./app.js";

initPageShell();
const m = modal();

const items = qsa(".side-item");
const titleEl = qs("#hubTitle");
const listEl = qs("#hubList");
const loadMoreBtn = qs("#loadMoreBtn");
const actionBtn = qs("#hubActionBtn");

let currentView = "activity";
let posts = [];
let pageSize = 8;

function likedSet() {
  const raw = localStorage.getItem("yac_liked_posts");
  if (!raw) return new Set();
  try {
    return new Set(JSON.parse(raw));
  } catch {
    return new Set();
  }
}
function saveLiked(set) {
  localStorage.setItem("yac_liked_posts", JSON.stringify(Array.from(set)));
}

function viewTitle(v) {
  if (v === "activity") return "All Activity";
  return v[0].toUpperCase() + v.slice(1);
}

function ratingKey(postId) {
  return `yac_review_rating_${postId}`;
}
function getRating(postId) {
  return Number(localStorage.getItem(ratingKey(postId)) || "0");
}
function setRating(postId, r) {
  localStorage.setItem(ratingKey(postId), String(r));
}

function starsHtml(postId) {
  const r = getRating(postId);
  return `
    <div data-rating="${postId}" style="display:flex; gap:6px; font-size:18px; cursor:pointer; user-select:none; margin:6px 0">
      ${[1, 2, 3, 4, 5].map((n) => `<span data-star="${n}">${n <= r ? "★" : "☆"}</span>`).join("")}
    </div>
  `;
}

function postTemplate(p) {
  const user = p.author?.username || "anonymous";
  const time = new Date(p.createdAt).toLocaleString();
  const liked = likedSet().has(p.id);

  const baseTop = `
    <div class="post-top">
      <div class="avatar">${(user[0] || "U").toUpperCase()}</div>
      <div style="flex:1">
        <div class="post-title">
          <button class="link-btn" type="button" data-action="open-user" data-user-id="${p.author?.id ?? ""}">@${user}</button>
          <span style="color:var(--muted); font-weight:900"> • ${p.subtype}</span>
        </div>
        <div class="post-meta">${time}</div>
      </div>
    </div>
  `;

  const img = p.imageUrl ? `<img src="${p.imageUrl}" alt="" style="width:100%; border-radius:14px; margin-top:10px; max-height:260px; object-fit:cover" />` : "";

  const actions = `
    <div class="post-actions">
      <button class="link-btn" type="button" data-action="like">${liked ? "♥" : "♡"} <span data-like-count>${p.likesCount}</span></button>
      <button class="link-btn" type="button" data-action="reply">Reply</button>
      ${p.recipeId ? `<button class="link-btn" type="button" data-action="open-recipe">Open</button>` : ""}
    </div>
  `;

  const replyUi = `
    <div class="reply-box" data-reply-box>
      <input class="input" data-reply-text placeholder="Write a reply…" />
      <button class="btn btn-primary" type="button" data-reply-send>Send</button>
    </div>
    <div class="reply-list" data-reply-list></div>
  `;

  // View-specific body
  let body = "";
  if (currentView === "recipes") {
    body = `<div style="font-weight:900; margin-top:10px">${user} added a recipe: <span style="color:#2563eb; font-weight:900">${p.title || "Recipe"}</span></div>${img}`;
  } else if (currentView === "photos") {
    body = `<div style="font-weight:900; margin-top:10px">${user} added a photo to <span style="color:#2563eb">${p.title || "Recipe"}</span></div>${img}`;
  } else if (currentView === "reviews") {
    body = `
      <div style="font-weight:900; margin-top:10px">${user} reviewed <span style="color:#2563eb">${p.title || "Recipe"}</span></div>
      ${starsHtml(p.id)}
      ${img}
      <div style="color:var(--muted); font-weight:800; margin-top:6px">${p.body || ""}</div>
    `;
  } else if (currentView === "tweaks") {
    body = `<div style="font-weight:900; margin-top:10px">${user} tweaked <span style="color:#2563eb">${p.title || "Recipe"}</span></div>
      <div style="color:var(--muted); font-weight:800; margin-top:6px">${p.body || ""}</div>`;
  } else if (currentView === "questions") {
    body = `<div style="font-weight:900; margin-top:10px">${user} asked about <span style="color:#2563eb">${p.title || "Recipe"}</span></div>
      <div style="color:var(--muted); font-weight:800; margin-top:6px">${p.body || ""}</div>`;
  } else if (currentView === "follows") {
    body = `<div style="font-weight:900; margin-top:10px">${p.body || `${user} followed someone.`}</div>`;
  } else {
    // activity
    body = `<div style="font-weight:900; margin-top:10px">${p.title || ""}</div>
      <div style="color:var(--muted); font-weight:800; margin-top:6px">${p.body || ""}</div>${img}`;
  }

  return `
    <div class="post" data-post-id="${p.id}" data-recipe-id="${p.recipeId ?? ""}">
      ${baseTop}
      ${body}
      ${actions}
      ${replyUi}
    </div>
  `;
}

function render() {
  const slice = posts.slice(0, pageSize);
  listEl.innerHTML = slice.map(postTemplate).join("");
  if (!slice.length) listEl.innerHTML = `<div style="padding:12px; color:var(--muted); font-weight:900">Nothing here yet.</div>`;
}

async function load(view) {
  currentView = view;
  titleEl.textContent = viewTitle(view);
  actionBtn.style.display = view === "questions" ? "" : "none";

  showStatus(titleEl, "Loading…", { withSpinner: true, ms: 700 });
  const data = await api(`/api/community/hub?view=${encodeURIComponent(view)}`);
  posts = data.posts;
  pageSize = 8;
  render();
}

items.forEach((el) => {
  el.addEventListener("mouseenter", () => el.classList.add("hover"));
  el.addEventListener("mouseleave", () => el.classList.remove("hover"));
  el.addEventListener("click", () => {
    items.forEach((x) => x.classList.remove("active"));
    el.classList.add("active");
    load(el.dataset.view).catch((e) => showStatus(listEl, e.message, { ms: 1800 }));
  });
});

actionBtn?.addEventListener("click", () => {
  // inline "ask question" form at top
  const form = document.createElement("div");
  form.className = "post";
  form.innerHTML = `
    <div style="font-weight:900; margin-bottom:8px">Ask a question</div>
    <input class="input" id="qRecipe" placeholder="Recipe name…" />
    <div style="height:8px"></div>
    <textarea class="input" id="qBody" style="min-height:80px" placeholder="Your question…"></textarea>
    <div style="display:flex; justify-content:flex-end; gap:10px; margin-top:8px">
      <button class="btn btn-ghost" type="button" id="qCancel">Cancel</button>
      <button class="btn btn-primary" type="button" id="qPost">Post</button>
    </div>
  `;
  listEl.prepend(form);
  form.querySelector("#qCancel")?.addEventListener("click", () => form.remove());
  form.querySelector("#qPost")?.addEventListener("click", async () => {
    showStatus(form, "Posting…", { withSpinner: true, ms: 800 });
    await sleep(700);
    form.remove();
    showStatus(listEl, "Posted! (demo)", { ms: 1200 });
  });
});

listEl?.addEventListener("click", async (e) => {
  const postEl = e.target?.closest?.("[data-post-id]");
  if (!postEl) return;
  const id = Number(postEl.dataset.postId);
  const recipeId = postEl.dataset.recipeId ? Number(postEl.dataset.recipeId) : null;

  const userBtn = e.target?.closest?.('[data-action="open-user"]');
  if (userBtn) {
    const uid = userBtn.dataset.userId;
    if (uid) window.location.href = `Profile.html?user=${encodeURIComponent(uid)}`;
    return;
  }

  const openBtn = e.target?.closest?.('[data-action="open-recipe"]');
  if (openBtn && recipeId) {
    const postData = await api(`/api/posts/${id}`);
    const r = await api(`/api/recipes/${recipeId}`);
    m.open({
      title: "Recipe",
      html: `
        <div style="font-weight:900; font-size:20px">${r.recipe.title}</div>
        <div style="color:var(--muted); font-weight:800; margin-top:6px">Community context: ${postData.post.subtype}</div>
        <img src="${r.recipe.imageUrl}" alt="" style="width:100%; border-radius:16px; margin-top:10px; max-height:320px; object-fit:cover" />
        <div style="display:grid; grid-template-columns:1fr 1fr; gap:14px; margin-top:14px">
          <div><div style="font-weight:900">Ingredients</div><ul>${(r.recipe.ingredients||[]).map((x)=>`<li>${x}</li>`).join("")}</ul></div>
          <div><div style="font-weight:900">Steps</div><ol>${(r.recipe.steps||[]).map((x)=>`<li>${x}</li>`).join("")}</ol></div>
        </div>
        <div style="margin-top:12px">
          <button class="btn btn-ghost" type="button" id="overlayReply">Reply</button>
          <div id="overlayReplyArea" style="display:none; margin-top:10px">
            <textarea class="input" id="overlayReplyText" style="min-height:70px" placeholder="Reply…"></textarea>
            <div style="display:flex; justify-content:flex-end; margin-top:8px">
              <button class="btn btn-primary" type="button" id="overlayReplySend">Post</button>
            </div>
          </div>
        </div>
      `
    });
    const t = qs("#overlayReply");
    const a = qs("#overlayReplyArea");
    const s = qs("#overlayReplySend");
    const tx = qs("#overlayReplyText");
    t?.addEventListener("click", () => (a.style.display = a.style.display === "none" ? "block" : "none"));
    s?.addEventListener("click", async () => {
      const body = String(tx.value || "").trim();
      if (!body) return;
      showStatus(s, "Posting…", { withSpinner: true, ms: 700 });
      await sleep(700);
      tx.value = "";
      a.style.display = "none";
      showStatus(a, "Posted! (demo)", { ms: 1000 });
    });
    return;
  }

  const likeBtn = e.target?.closest?.('[data-action="like"]');
  if (likeBtn) {
    const set = likedSet();
    const isLiked = set.has(id);
    const delta = isLiked ? -1 : 1;
    const { likesCount } = await api(`/api/posts/${id}/like`, { method: "POST", body: { delta } });
    if (isLiked) set.delete(id);
    else set.add(id);
    saveLiked(set);
    likeBtn.innerHTML = `${!isLiked ? "♥" : "♡"} <span data-like-count>${likesCount}</span>`;
    return;
  }

  const replyBtn = e.target?.closest?.('[data-action="reply"]');
  if (replyBtn) {
    const box = postEl.querySelector("[data-reply-box]");
    box.classList.toggle("open");
    postEl.querySelector("[data-reply-text]")?.focus();
    return;
  }

  const sendBtn = e.target?.closest?.("[data-reply-send]");
  if (sendBtn) {
    const textEl = postEl.querySelector("[data-reply-text]");
    const body = String(textEl?.value || "").trim();
    if (!body) return;
    const authorUserId = getSession()?.user?.id ?? null;
    showStatus(sendBtn, "Sending…", { withSpinner: true, ms: 700 });
    await sleep(600);
    const { reply } = await api(`/api/posts/${id}/replies`, { method: "POST", body: { body, authorUserId } });
    textEl.value = "";
    postEl.querySelector("[data-reply-box]")?.classList.remove("open");
    const list = postEl.querySelector("[data-reply-list]");
    const item = document.createElement("div");
    item.className = "reply-item";
    item.innerHTML = `<b>@${reply.author?.username || "anon"}</b> ${reply.body}`;
    list.appendChild(item);
    return;
  }

  // Review rating toggle
  const star = e.target?.closest?.("[data-star]");
  const ratingRow = e.target?.closest?.("[data-rating]");
  if (currentView === "reviews" && star && ratingRow) {
    const pid = Number(ratingRow.dataset.rating);
    const n = Number(star.dataset.star);
    setRating(pid, n); // keep rating if clicked again
    qsa("[data-star]", ratingRow).forEach((s) => {
      const sn = Number(s.dataset.star);
      s.textContent = sn <= n ? "★" : "☆";
    });
    showStatus(ratingRow, "Saved…", { withSpinner: true, ms: 700 });
  }
});

loadMoreBtn?.addEventListener("click", async () => {
  showStatus(loadMoreBtn, "Loading…", { withSpinner: true, ms: 700 });
  await sleep(600);
  pageSize = Math.min(posts.length, pageSize + 6);
  render();
});

// init default view
items.find((x) => x.dataset.view === "activity")?.classList.add("active");
load("activity").catch((e) => showStatus(listEl, e.message, { ms: 1800 }));

