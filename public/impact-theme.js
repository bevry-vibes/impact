// Shared colour-theme controller for the public impact pages.
// Loaded synchronously in <head> so data-theme is resolved before first paint.
(function () {
  const STORAGE_KEY = "impact_theme";
  const CHOICES = ["auto", "light", "dark"];
  const LABELS = { auto: "Auto", light: "Light", dark: "Dark" };
  const NEXT = { auto: "light", light: "dark", dark: "auto" };
  const ICONS = {
    auto: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="8.5" fill="none" stroke="currentColor" stroke-width="2"/><path d="M12 3.5a8.5 8.5 0 0 1 0 17z" fill="currentColor"/></svg>',
    light: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4" fill="currentColor"/><path d="M12 2.5v2.2M12 19.3v2.2M4.2 4.2l1.6 1.6M18.2 18.2l1.6 1.6M2.5 12h2.2M19.3 12h2.2M4.2 19.8l1.6-1.6M18.2 5.8l1.6-1.6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>',
    dark: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20.2 14.4A8.6 8.6 0 0 1 9.6 3.8a8.7 8.7 0 1 0 10.6 10.6z" fill="currentColor"/></svg>',
  };
  const root = document.documentElement;
  const media = typeof window.matchMedia === "function" ? window.matchMedia("(prefers-color-scheme: dark)") : null;
  let choice = readChoice();

  function normalizeChoice(value) {
    return CHOICES.includes(value) ? value : "auto";
  }

  function readChoice() {
    try {
      return normalizeChoice(window.localStorage.getItem(STORAGE_KEY));
    } catch {
      return "auto";
    }
  }

  function writeChoice(value) {
    try {
      window.localStorage.setItem(STORAGE_KEY, value);
    } catch {}
  }

  function resolvedTheme(value) {
    if (value === "light" || value === "dark") return value;
    return media && media.matches ? "dark" : "light";
  }

  function syncButtons() {
    const label = LABELS[choice];
    const nextLabel = LABELS[NEXT[choice]];
    for (const button of document.querySelectorAll("[data-theme-toggle]")) {
      const icon = button.querySelector(".theme-toggle-icon");
      const text = button.querySelector(".theme-toggle-label");
      if (icon) icon.innerHTML = ICONS[choice];
      if (text) text.textContent = label;
      button.dataset.themeState = choice;
      button.setAttribute("aria-label", `Colour theme: ${label}. Activate to switch to ${nextLabel}.`);
      button.title = choice === "auto" ? "Colour theme: Auto (follows system)" : `Colour theme: ${label}`;
    }
  }

  function apply({ persist = false } = {}) {
    const resolved = resolvedTheme(choice);
    root.dataset.themeChoice = choice;
    root.dataset.theme = resolved;
    if (persist) writeChoice(choice);
    syncButtons();
    document.dispatchEvent(new CustomEvent("impact-theme-change", { detail: { choice, theme: resolved } }));
  }

  function setChoice(value) {
    choice = normalizeChoice(value);
    apply({ persist: true });
  }

  function cycle() {
    setChoice(NEXT[choice]);
  }

  apply();

  if (media) {
    const onSystemChange = () => { if (choice === "auto") apply(); };
    if (typeof media.addEventListener === "function") media.addEventListener("change", onSystemChange);
    else if (typeof media.addListener === "function") media.addListener(onSystemChange);
  }

  document.addEventListener("click", (event) => {
    const button = event.target.closest?.("[data-theme-toggle]");
    if (button) cycle();
  });

  window.addEventListener("storage", (event) => {
    if (event.key !== STORAGE_KEY) return;
    choice = normalizeChoice(event.newValue);
    apply();
  });

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", syncButtons);
  else syncButtons();

  window.ImpactTheme = {
    choices: CHOICES.slice(),
    getChoice: () => choice,
    getTheme: () => resolvedTheme(choice),
    setChoice,
    cycle,
  };
})();