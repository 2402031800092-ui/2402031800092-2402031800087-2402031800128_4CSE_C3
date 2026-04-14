import express from "express";
import cors from "cors";
import { all, get, openDb, run } from "./db.js";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
app.use(cors());
app.use(express.json({ limit: "1mb" }));

const db = openDb();
const schemaSql = fs.readFileSync(path.join(__dirname, "schema.sql"), "utf8");
db.exec(schemaSql);

function safeJsonParse(s, fallback) {
  try {
    return JSON.parse(s);
  } catch {
    return fallback;
  }
}

function mapRecipeRow(r) {
  return {
    id: r.id,
    title: r.title,
    prompt: r.prompt,
    mode: r.mode,
    authorUserId: r.author_user_id,
    imageUrl: r.image_url,
    tags: safeJsonParse(r.tags_json, []),
    ingredients: safeJsonParse(r.ingredients_json, []),
    steps: safeJsonParse(r.steps_json, []),
    ratingAvg: r.rating_avg,
    ratingCount: r.rating_count,
    verifiedHuman: !!r.verified_human,
    createdAt: r.created_at
  };
}

function mapPostRow(p) {
  return {
    id: p.id,
    type: p.type,
    subtype: p.subtype,
    title: p.title,
    body: p.body,
    imageUrl: p.image_url,
    recipeId: p.recipe_id,
    likesCount: p.likes_count,
    createdAt: p.created_at,
    author: p.author_user_id
      ? {
          id: p.author_user_id,
          username: p.author_username,
          name: p.author_name,
          avatarUrl: p.author_avatar_url
        }
      : null
  };
}

app.get("/api/health", (_req, res) => {
  res.json({ ok: true });
});

// ---- Auth (demo-friendly) ----
app.post("/api/auth/email", async (req, res) => {
  const email = String(req.body?.email ?? "").trim().toLowerCase();
  if (!email || !email.includes("@")) return res.status(400).json({ error: "Invalid email" });

  const existing = await get(db, "SELECT * FROM users WHERE email = ?", [email]);
  if (!existing) {
    const username = email.split("@")[0].slice(0, 18);
    await run(db, "INSERT INTO users (email, username, name) VALUES (?,?,?)", [email, username, username]);
  }

  const user = await get(db, "SELECT * FROM users WHERE email = ?", [email]);
  res.json({
    user: {
      id: user.id,
      email: user.email,
      username: user.username,
      name: user.name,
      avatarUrl: user.avatar_url
    }
  });
});

app.post("/api/auth/provider", async (req, res) => {
  const provider = String(req.body?.provider ?? "").trim().toLowerCase();
  if (!provider) return res.status(400).json({ error: "Missing provider" });
  const email = `${provider}_demo@youralchemichef.com`;
  const existing = await get(db, "SELECT * FROM users WHERE email = ?", [email]);
  if (!existing) {
    const username = `${provider}User`;
    await run(db, "INSERT INTO users (email, username, name) VALUES (?,?,?)", [email, username, username]);
  }
  const user = await get(db, "SELECT * FROM users WHERE email = ?", [email]);
  res.json({
    user: {
      id: user.id,
      email: user.email,
      username: user.username,
      name: user.name,
      avatarUrl: user.avatar_url
    }
  });
});

// ---- Recipes ----
app.get("/api/recipes", async (req, res) => {
  const q = String(req.query.q ?? "").trim().toLowerCase();
  const tag = String(req.query.tag ?? "").trim();
  const verified = String(req.query.verified ?? "").trim();

  const where = [];
  const params = [];
  if (q) {
    where.push("(lower(title) LIKE ? OR lower(prompt) LIKE ?)");
    params.push(`%${q}%`, `%${q}%`);
  }
  if (tag) {
    where.push("tags_json LIKE ?");
    params.push(`%\"${tag}\"%`);
  }
  if (verified === "1" || verified === "true") {
    where.push("verified_human = 1");
  }
  const sql =
    "SELECT * FROM recipes " + (where.length ? `WHERE ${where.join(" AND ")}` : "") + " ORDER BY datetime(created_at) DESC LIMIT 200";
  const rows = await all(db, sql, params);
  res.json({ recipes: rows.map(mapRecipeRow) });
});

app.get("/api/recipes/:id", async (req, res) => {
  const id = Number(req.params.id);
  const row = await get(db, "SELECT * FROM recipes WHERE id = ?", [id]);
  if (!row) return res.status(404).json({ error: "Not found" });
  res.json({ recipe: mapRecipeRow(row) });
});

app.post("/api/recipes/generate", async (req, res) => {
  const prompt = String(req.body?.prompt ?? "").trim();
  const mode = String(req.body?.mode ?? "recipe").trim();
  const publish = !!req.body?.publish;
  const authorUserId = req.body?.authorUserId ? Number(req.body.authorUserId) : null;
  if (!prompt) return res.status(400).json({ error: "Missing prompt" });
  if (mode !== "recipe" && mode !== "mealplan") return res.status(400).json({ error: "Invalid mode" });

  // Simple deterministic "AI" for demo:
  const title =
    mode === "mealplan"
      ? "7-Day Meal Plan"
      : prompt.length > 40
        ? `${prompt.slice(0, 40)}...`
        : prompt.replace(/\.$/, "");

  const tags = mode === "mealplan" ? ["Meal Prep", "Healthy"] : ["Quick and Easy"];
  const ingredients =
    mode === "mealplan"
      ? ["Breakfast ideas", "Lunch ideas", "Dinner ideas"]
      : ["Ingredient 1", "Ingredient 2", "Ingredient 3"];
  const steps =
    mode === "mealplan"
      ? ["Day 1: ...", "Day 2: ...", "Day 3: ...", "Day 4: ...", "Day 5: ...", "Day 6: ...", "Day 7: ..."]
      : ["Step 1", "Step 2", "Step 3"];

  const imageUrl =
    mode === "mealplan"
      ? "https://images.unsplash.com/photo-1556910103-1c02745aae4d?auto=format&fit=crop&w=1200&q=60"
      : "https://images.unsplash.com/photo-1490645935967-10de6ba17061?auto=format&fit=crop&w=1200&q=60";

  const result = await run(
    db,
    `INSERT INTO recipes (title,prompt,mode,author_user_id,image_url,tags_json,ingredients_json,steps_json,verified_human)
     VALUES (?,?,?,?,?,?,?,?,0)`,
    [title, prompt, mode, authorUserId, imageUrl, JSON.stringify(tags), JSON.stringify(ingredients), JSON.stringify(steps)]
  );

  const recipeRow = await get(db, "SELECT * FROM recipes WHERE id = ?", [result.lastID]);

  let post = null;
  if (publish && mode === "recipe") {
    const postRes = await run(
      db,
      `INSERT INTO posts (type,subtype,author_user_id,recipe_id,title,body,image_url,likes_count)
       VALUES ('blog','recipe_post',?,?,?,?,?,?,0)`,
      [authorUserId, recipeRow.id, recipeRow.title, "Freshly generated recipe.", recipeRow.image_url]
    );
    const postRow = await get(
      db,
      `SELECT p.*, u.username as author_username, u.name as author_name, u.avatar_url as author_avatar_url
       FROM posts p LEFT JOIN users u ON u.id = p.author_user_id
       WHERE p.id = ?`,
      [postRes.lastID]
    );
    post = mapPostRow(postRow);
  }

  res.json({ recipe: mapRecipeRow(recipeRow), post });
});

// ---- Community feeds ----
app.get("/api/community/fresh", async (_req, res) => {
  const rows = await all(
    db,
    `SELECT p.*, u.username as author_username, u.name as author_name, u.avatar_url as author_avatar_url
     FROM posts p
     LEFT JOIN users u ON u.id = p.author_user_id
     WHERE p.type = 'community'
     ORDER BY datetime(p.created_at) DESC
     LIMIT 20`
  );
  res.json({ posts: rows.map(mapPostRow) });
});

app.get("/api/community/hub", async (req, res) => {
  const view = String(req.query.view ?? "activity").trim().toLowerCase();
  const allowed = new Set(["activity", "recipes", "photos", "reviews", "tweaks", "questions", "follows"]);
  const v = allowed.has(view) ? view : "activity";

  // Map hub views to post subtypes (seeded: question/review). Others will be empty until you create them.
  const subtypeMap = {
    activity: null,
    recipes: "recipe_add",
    photos: "photo_add",
    reviews: "review",
    tweaks: "tweak",
    questions: "question",
    follows: "follow"
  };

  const subtype = subtypeMap[v];
  const where = ["p.type = 'community'"];
  const params = [];
  if (subtype) {
    where.push("p.subtype = ?");
    params.push(subtype);
  }

  const rows = await all(
    db,
    `SELECT p.*, u.username as author_username, u.name as author_name, u.avatar_url as author_avatar_url
     FROM posts p
     LEFT JOIN users u ON u.id = p.author_user_id
     WHERE ${where.join(" AND ")}
     ORDER BY datetime(p.created_at) DESC
     LIMIT 100`,
    params
  );
  res.json({ posts: rows.map(mapPostRow), view: v });
});

// ---- Blog posts feed ----
app.get("/api/blog/posts", async (req, res) => {
  const tag = String(req.query.tag ?? "").trim();
  const where = ["p.type = 'blog'"];
  const params = [];
  if (tag) {
    where.push("r.tags_json LIKE ?");
    params.push(`%\"${tag}\"%`);
  }
  const rows = await all(
    db,
    `SELECT p.*, u.username as author_username, u.name as author_name, u.avatar_url as author_avatar_url
     FROM posts p
     LEFT JOIN users u ON u.id = p.author_user_id
     LEFT JOIN recipes r ON r.id = p.recipe_id
     WHERE ${where.join(" AND ")}
     ORDER BY datetime(p.created_at) DESC
     LIMIT 200`,
    params
  );
  res.json({ posts: rows.map(mapPostRow) });
});

app.get("/api/posts/:id", async (req, res) => {
  const id = Number(req.params.id);
  const post = await get(
    db,
    `SELECT p.*, u.username as author_username, u.name as author_name, u.avatar_url as author_avatar_url
     FROM posts p LEFT JOIN users u ON u.id = p.author_user_id
     WHERE p.id = ?`,
    [id]
  );
  if (!post) return res.status(404).json({ error: "Not found" });
  const replies = await all(
    db,
    `SELECT r.*, u.username as author_username, u.name as author_name, u.avatar_url as author_avatar_url
     FROM post_replies r LEFT JOIN users u ON u.id = r.author_user_id
     WHERE r.post_id = ?
     ORDER BY datetime(r.created_at) ASC`,
    [id]
  );
  res.json({
    post: mapPostRow(post),
    replies: replies.map((r) => ({
      id: r.id,
      body: r.body,
      createdAt: r.created_at,
      author: r.author_user_id
        ? { id: r.author_user_id, username: r.author_username, name: r.author_name, avatarUrl: r.author_avatar_url }
        : null
    }))
  });
});

app.post("/api/posts/:id/replies", async (req, res) => {
  const id = Number(req.params.id);
  const body = String(req.body?.body ?? "").trim();
  const authorUserId = req.body?.authorUserId ? Number(req.body.authorUserId) : null;
  if (!body) return res.status(400).json({ error: "Missing body" });
  const exists = await get(db, "SELECT id FROM posts WHERE id = ?", [id]);
  if (!exists) return res.status(404).json({ error: "Not found" });
  const rr = await run(db, "INSERT INTO post_replies (post_id, author_user_id, body) VALUES (?,?,?)", [id, authorUserId, body]);
  const reply = await get(
    db,
    `SELECT r.*, u.username as author_username, u.name as author_name, u.avatar_url as author_avatar_url
     FROM post_replies r LEFT JOIN users u ON u.id = r.author_user_id
     WHERE r.id = ?`,
    [rr.lastID]
  );
  res.json({
    reply: {
      id: reply.id,
      body: reply.body,
      createdAt: reply.created_at,
      author: reply.author_user_id
        ? { id: reply.author_user_id, username: reply.author_username, name: reply.author_name, avatarUrl: reply.author_avatar_url }
        : null
    }
  });
});

app.post("/api/posts/:id/like", async (req, res) => {
  const id = Number(req.params.id);
  const delta = Number(req.body?.delta ?? 1);
  if (![1, -1].includes(delta)) return res.status(400).json({ error: "Invalid delta" });
  const exists = await get(db, "SELECT id, likes_count FROM posts WHERE id = ?", [id]);
  if (!exists) return res.status(404).json({ error: "Not found" });
  const next = Math.max(0, Number(exists.likes_count) + delta);
  await run(db, "UPDATE posts SET likes_count = ? WHERE id = ?", [next, id]);
  res.json({ likesCount: next });
});

// ---- Profile ----
app.get("/api/users/:id", async (req, res) => {
  const id = Number(req.params.id);
  const user = await get(db, "SELECT * FROM users WHERE id = ?", [id]);
  if (!user) return res.status(404).json({ error: "Not found" });
  res.json({
    user: { id: user.id, email: user.email, username: user.username, name: user.name, avatarUrl: user.avatar_url }
  });
});

app.put("/api/users/:id", async (req, res) => {
  const id = Number(req.params.id);
  const name = req.body?.name != null ? String(req.body.name).trim() : null;
  const username = req.body?.username != null ? String(req.body.username).trim() : null;
  await run(db, "UPDATE users SET name = COALESCE(?, name), username = COALESCE(?, username) WHERE id = ?", [
    name || null,
    username || null,
    id
  ]);
  const user = await get(db, "SELECT * FROM users WHERE id = ?", [id]);
  if (!user) return res.status(404).json({ error: "Not found" });
  res.json({
    user: { id: user.id, email: user.email, username: user.username, name: user.name, avatarUrl: user.avatar_url }
  });
});

// ---- Follows ----
app.post("/api/follows/toggle", async (req, res) => {
  const followerUserId = Number(req.body?.followerUserId ?? 0);
  const followeeUserId = Number(req.body?.followeeUserId ?? 0);
  if (!followerUserId || !followeeUserId || followerUserId === followeeUserId) {
    return res.status(400).json({ error: "Invalid follower/followee" });
  }
  const existing = await get(
    db,
    "SELECT 1 as ok FROM follows WHERE follower_user_id = ? AND followee_user_id = ?",
    [followerUserId, followeeUserId]
  );
  if (existing) {
    await run(db, "DELETE FROM follows WHERE follower_user_id = ? AND followee_user_id = ?", [followerUserId, followeeUserId]);
    res.json({ following: false });
  } else {
    await run(db, "INSERT INTO follows (follower_user_id, followee_user_id) VALUES (?,?)", [followerUserId, followeeUserId]);
    res.json({ following: true });
  }
});

const PORT = Number(process.env.PORT ?? 3001);
app.listen(PORT, () => {
  console.log(`API listening on http://localhost:${PORT}`);
});

