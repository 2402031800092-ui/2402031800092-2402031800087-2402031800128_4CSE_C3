import { api, getSession, initPageShell, qs, showStatus, sleep } from "./app.js";

initPageShell();

const grid = qs("#freshGrid");
const viewAllBtn = qs("#viewAllBtn");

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

function postCard(p) {
  const user = p.author?.username || "anonymous";
  const time = new Date(p.createdAt).toLocaleString();
  const liked = likedSet().has(p.id);
  const title =
    p.subtype === "question"
      ? `${user} asked a question`
      : p.subtype === "review"
        ? `${user} reviewed`
        : `${user} posted`;

  const img = p.imageUrl
    ? `<img src="${p.imageUrl}" alt="" style="width:100%; border-radius:14px; margin-top:10px; max-height:220px; object-fit:cover" />`
    : "";

  return `
    <div class="post" data-post-id="${p.id}">
      <div class="post-top">
        <div class="avatar">${(user[0] || "U").toUpperCase()}</div>
        <div style="flex:1">
          <div class="post-title">
            <button class="link-btn" type="button" data-action="open-user" data-user-id="${p.author?.id ?? ""}">@${user}</button>
            <span style="color:var(--muted); font-weight:900"> • ${p.subtype}</span>
          </div>
          <div style="font-weight:900; margin-top:6px">${p.title || ""}</div>
          <div style="color:var(--muted); margin-top:6px">${p.body || ""}</div>
          ${img}
          <div class="post-meta">${time}</div>
          <div class="post-actions">
            <button class="link-btn" type="button" data-action="like">${liked ? "♥" : "♡"} <span data-like-count>${p.likesCount}</span></button>
            <button class="link-btn" type="button" data-action="reply">Reply</button>
          </div>
          <div class="reply-box" data-reply-box>
            <input class="input" data-reply-text placeholder="Write a reply…" />
            <button class="btn btn-primary" type="button" data-reply-send>Send</button>
          </div>
          <div class="reply-list" data-reply-list></div>
        </div>
      </div>
    </div>
  `;
}

async function load() {
  const { posts } = await api("/api/community/fresh");
  grid.innerHTML = posts.map(postCard).join("");
}

grid?.addEventListener("click", async (e) => {
  const postEl = e.target?.closest?.("[data-post-id]");
  if (!postEl) return;
  const id = Number(postEl.dataset.postId);

  const userBtn = e.target?.closest?.('[data-action="open-user"]');
  if (userBtn) {
    const uid = userBtn.dataset.userId;
    if (uid) window.location.href = `Profile.html?user=${encodeURIComponent(uid)}`;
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
  }
});

viewAllBtn?.addEventListener("click", () => {
  window.location.href = "CommunityHub.html";
});

load().catch((e) => showStatus(grid, e.message, { ms: 1800 }));

