import { getSession, initPageShell, qs, showStatus, sleep } from "./app.js";

initPageShell();

const tryBtn = qs("#tryBtn");
tryBtn?.addEventListener("click", async () => {
  showStatus(tryBtn, "Loading…", { withSpinner: true, ms: 800 });
  await sleep(500);
  const loggedIn = !!getSession()?.user?.id;
  window.location.href = loggedIn ? "Home.html" : "Login.html";
});

