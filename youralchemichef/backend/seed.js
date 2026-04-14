import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { all, get, openDb, run } from "./db.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

function readSchema() {
  return fs.readFileSync(path.join(__dirname, "schema.sql"), "utf8");
}

function rand(arr) {
  return arr[Math.floor(Math.random() * arr.length)];
}

function json(x) {
  return JSON.stringify(x);
}

async function main() {
  const db = openDb();
  db.exec(readSchema());

  const users = [
    { email: "demo@youralchemichef.com", username: "demoChef", name: "Demo Chef", avatar_url: "" },
    { email: "vegan@youralchemichef.com", username: "GreenFork", name: "Green Fork", avatar_url: "" },
    { email: "baker@youralchemichef.com", username: "SugarWhisk", name: "Sugar Whisk", avatar_url: "" }
  ];

  for (const u of users) {
    await run(
      db,
      "INSERT OR IGNORE INTO users (email, username, name, avatar_url) VALUES (?,?,?,?)",
      [u.email, u.username, u.name, u.avatar_url]
    );
  }

  const dbUsers = await all(db, "SELECT * FROM users ORDER BY id ASC");
  const byEmail = Object.fromEntries(dbUsers.map((u) => [u.email, u]));

  const recipes = [
    {
      title: "Vegan Moroccan Stew",
      prompt: "Make a vegan Moroccan stew with chickpeas and sweet potato.",
      mode: "recipe",
      author: byEmail["vegan@youralchemichef.com"].id,
      tags: ["Vegan", "Dinner", "Healthy"],
      ingredients: ["Chickpeas", "Sweet potato", "Tomatoes", "Cumin", "Cinnamon", "Olive oil"],
      steps: ["Sauté aromatics", "Simmer vegetables", "Add chickpeas and spices", "Serve hot"],
      image_url: "https://images.unsplash.com/photo-1512058564366-18510be2db19?auto=format&fit=crop&w=1200&q=60",
      verified_human: 1
    },
    {
      title: "Quick Garlic Parmesan Pasta",
      prompt: "Quick creamy garlic parmesan pasta.",
      mode: "recipe",
      author: byEmail["demo@youralchemichef.com"].id,
      tags: ["Quick and Easy", "Dinner"],
      ingredients: ["Pasta", "Garlic", "Butter", "Parmesan", "Cream", "Black pepper"],
      steps: ["Boil pasta", "Make sauce", "Toss and serve"],
      image_url: "https://images.unsplash.com/photo-1523986371872-9d3ba2e2f642?auto=format&fit=crop&w=1200&q=60",
      verified_human: 0
    }
  ];

  for (const r of recipes) {
    await run(
      db,
      `INSERT INTO recipes (title,prompt,mode,author_user_id,image_url,tags_json,ingredients_json,steps_json,verified_human)
       VALUES (?,?,?,?,?,?,?,?,?)`,
      [
        r.title,
        r.prompt,
        r.mode,
        r.author,
        r.image_url,
        json(r.tags),
        json(r.ingredients),
        json(r.steps),
        r.verified_human
      ]
    );
  }

  const recipeRows = await all(db, "SELECT * FROM recipes ORDER BY id DESC");
  const stew = recipeRows.find((x) => x.title.includes("Moroccan"));
  const pasta = recipeRows.find((x) => x.title.includes("Parmesan"));

  const communityPosts = [
    {
      subtype: "question",
      author: byEmail["demo@youralchemichef.com"].id,
      recipe_id: stew?.id ?? null,
      title: "Can I swap chickpeas for lentils?",
      body: "I don’t have chickpeas. Would lentils work and how would you adjust cooking time?",
      image_url: stew?.image_url ?? null
    },
    {
      subtype: "review",
      author: byEmail["baker@youralchemichef.com"].id,
      recipe_id: pasta?.id ?? null,
      title: "Loved the creamy texture",
      body: "Made it in 15 minutes. Added chili flakes. Great weeknight meal!",
      image_url: pasta?.image_url ?? null
    },
    {
      subtype: "recipe_add",
      author: byEmail["vegan@youralchemichef.com"].id,
      recipe_id: stew?.id ?? null,
      title: "added a recipe",
      body: "Added a new recipe: Vegan Moroccan Stew",
      image_url: stew?.image_url ?? null
    },
    {
      subtype: "photo_add",
      author: byEmail["demo@youralchemichef.com"].id,
      recipe_id: pasta?.id ?? null,
      title: "added a photo",
      body: "Shared a photo update on Quick Garlic Parmesan Pasta",
      image_url: pasta?.image_url ?? null
    },
    {
      subtype: "tweak",
      author: byEmail["baker@youralchemichef.com"].id,
      recipe_id: pasta?.id ?? null,
      title: "tweaked a recipe",
      body: "I increased garlic and finished with lemon zest. Really brightened the sauce!",
      image_url: null
    },
    {
      subtype: "follow",
      author: byEmail["demo@youralchemichef.com"].id,
      recipe_id: null,
      title: "followed",
      body: "demoChef followed @GreenFork",
      image_url: null
    }
  ];

  for (const p of communityPosts) {
    await run(
      db,
      `INSERT INTO posts (type,subtype,author_user_id,recipe_id,title,body,image_url,likes_count)
       VALUES ('community',?,?,?,?,?,?,?)`,
      [p.subtype, p.author, p.recipe_id, p.title, p.body, p.image_url, Math.floor(Math.random() * 25)]
    );
  }

  const blogPosts = [
    {
      subtype: "recipe_post",
      author: byEmail["vegan@youralchemichef.com"].id,
      recipe_id: stew?.id ?? null,
      title: "My Vegan Moroccan Stew",
      body: "Rich, warming, and perfect for meal prep.",
      image_url: stew?.image_url ?? null
    }
  ];
  for (const p of blogPosts) {
    await run(
      db,
      `INSERT INTO posts (type,subtype,author_user_id,recipe_id,title,body,image_url,likes_count)
       VALUES ('blog',?,?,?,?,?,?,?)`,
      [p.subtype, p.author, p.recipe_id, p.title, p.body, p.image_url, 2500]
    );
  }

  const postRows = await all(db, "SELECT id FROM posts");
  for (const pr of postRows) {
    if (Math.random() < 0.5) continue;
    await run(db, "INSERT INTO post_replies (post_id, author_user_id, body) VALUES (?,?,?)", [
      pr.id,
      rand(dbUsers).id,
      rand(["Nice!", "Thanks for sharing.", "I’ll try this.", "Great tip."])
    ]);
  }

  console.log("Seed complete.");
  db.close();
}

main().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});

