import { api, initPageShell, qs, setSession, showStatus, sleep } from "./app.js";

initPageShell();

const btnGoogle = qs("#btnGoogle");
const btnApple = qs("#btnApple");
const btnEmail = qs("#btnEmail");
const emailEl = qs("#email");
const termsLink = qs("#termsLink");
const privacyLink = qs("#privacyLink");

async function finishLogin(user) {
  setSession(user);
  showStatus(btnEmail, "Logged in!", { ms: 900 });
  await sleep(500);
  window.location.href = "Profile.html";
}

btnGoogle?.addEventListener("click", async () => {
  showStatus(btnGoogle, "Connecting…", { withSpinner: true, ms: 900 });
  await sleep(800);
  const { user } = await api("/api/auth/provider", { method: "POST", body: { provider: "google" } });
  await finishLogin(user);
});

btnApple?.addEventListener("click", async () => {
  showStatus(btnApple, "Connecting…", { withSpinner: true, ms: 900 });
  await sleep(800);
  const { user } = await api("/api/auth/provider", { method: "POST", body: { provider: "apple" } });
  await finishLogin(user);
});

btnEmail?.addEventListener("click", async () => {
  const email = (emailEl?.value ?? "").trim().toLowerCase();
  if (!email || !email.includes("@")) {
    showStatus(emailEl, "Enter a valid email.", { ms: 1400 });
    emailEl?.focus();
    return;
  }
  showStatus(btnEmail, "Signing in…", { withSpinner: true, ms: 900 });
  await sleep(800);
  const { user } = await api("/api/auth/email", { method: "POST", body: { email } });
  await finishLogin(user);
});

termsLink?.addEventListener("click", (e) => {
  e.preventDefault();
  alert("Demo: Terms of use (placeholder).");
});
privacyLink?.addEventListener("click", (e) => {
  e.preventDefault();
  alert("Demo: Privacy policy (placeholder).");
});

