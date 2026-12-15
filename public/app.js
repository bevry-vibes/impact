// Landing page interactions: live metrics, preview theme switching, and copy buttons.

const state = { theme: "auto" };

function formatNumber(value) {
  return String(Math.round(Number(value) || 0)).replace(/\B(?=(\d{3})+(?!\d))/g, ",");
}

function setText(id, value) {
  const node = document.getElementById(id);
  if (node) node.textContent = value;
}

function formatCurrencyCents(cents) {
  const value = Math.round(Number(cents) || 0);
  const dollars = Math.floor(Math.abs(value) / 100);
  const remainder = Math.abs(value) % 100;
  const sign = value < 0 ? "-" : "";
  return remainder === 0 ? `${sign}$${formatNumber(dollars)}` : `${sign}$${formatNumber(dollars)}.${String(remainder).padStart(2, "0")}`;
}

async function loadSummary() {
  try {
    const response = await fetch("/v1/index.json");
    if (!response.ok) throw new Error(String(response.status));
    const data = await response.json();
    const bevry = data.metrics.npm.bevryme;
    const balupton = data.metrics.npm.balupton;
    const creations = data.metrics.repos["bevry-creations"];
    const contributions = data.metrics.repos["balupton-contributions"];
    const sponsors = data.metrics.sponsors;
    setText("summary-bevryme-packages", formatNumber(bevry.packageCount));
    setText("summary-bevryme-monthly", formatNumber(bevry.monthlyDownloads));
    setText("summary-bevryme-alltime", formatNumber(bevry.allTimeDownloads));
    setText("summary-balupton-packages", formatNumber(balupton.packageCount));
    setText("summary-balupton-monthly", formatNumber(balupton.monthlyDownloads));
    setText("summary-balupton-alltime", formatNumber(balupton.allTimeDownloads));
    setText("summary-bevry-creations-repos", formatNumber(creations.repositories));
    setText("summary-bevry-creations-stars", formatNumber(creations.stars));
    setText("summary-bevry-creations-contributors", formatNumber(creations.contributors));
    setText("summary-balupton-contributions-repos", formatNumber(contributions.repositories));
    setText("summary-balupton-contributions-commits", formatNumber(contributions.commitsByBalupton));
    setText("summary-balupton-contributions-issues", formatNumber(contributions.issuesByBalupton));
    if (sponsors) {
      setText("summary-sponsors-monthly", formatCurrencyCents(sponsors.monthlySponsorshipCents));
      setText("summary-sponsors-active", formatNumber(sponsors.activeSponsors));
      setText("summary-sponsors-total", formatCurrencyCents(sponsors.totalSponsorshipCents));
    }
    const updated = new Date(data.generatedAt);
    const dateLabel = Number.isNaN(updated.getTime())
      ? data.generatedAt
      : updated.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
    const through = bevry.downloadsThrough
      ? new Date(`${bevry.downloadsThrough}T00:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" })
      : "latest complete month";
    setText("data-updated", `Data updated ${dateLabel} · downloads through ${through}`);
  } catch (error) {
    setText("data-updated", "Summary unavailable. Open /v1/index.json for raw data.");
  }
}

function updatePreviews() {
  for (const image of document.querySelectorAll(".preview img[data-scope]")) {
    const { scope, design } = image.dataset;
    const parameters = new URLSearchParams({ design, theme: state.theme });
    image.src = `/v1/${scope}.svg?${parameters.toString()}`;
  }
  for (const button of document.querySelectorAll("[data-theme-choice]")) {
    button.classList.toggle("is-active", button.dataset.themeChoice === state.theme);
    button.setAttribute("aria-pressed", String(button.dataset.themeChoice === state.theme));
  }
}

function updateSnippets() {
  for (const card of document.querySelectorAll(".banner-card")) {
    const code = card.querySelector(".snippet code");
    const image = card.querySelector(".preview img[data-scope]");
    if (!code || !image) continue;
    const { scope, design } = image.dataset;
    const theme = state.theme;
    if (theme === "auto") {
      code.textContent = `<picture>\n  <source media="(prefers-color-scheme: dark)" srcset="https://ecosystems-banner.bevry.me/v1/${scope}.svg?design=${design}&theme=dark">\n  <img alt="Ecosystem statistics" src="https://ecosystems-banner.bevry.me/v1/${scope}.svg?design=${design}&theme=light">\n</picture>`;
    } else {
      code.textContent = `<img alt="Ecosystem statistics" src="https://ecosystems-banner.bevry.me/v1/${scope}.svg?design=${design}&theme=${theme}">`;
    }
  }
}

document.addEventListener("click", async (event) => {
  const themeButton = event.target.closest("[data-theme-choice]");
  if (themeButton) {
    state.theme = themeButton.dataset.themeChoice;
    updatePreviews();
    updateSnippets();
    return;
  }
  const copyButton = event.target.closest("[data-copy]");
  if (copyButton) {
    const code = copyButton.parentElement.querySelector("code");
    if (!code) return;
    try {
      await navigator.clipboard.writeText(code.textContent);
      copyButton.textContent = "Copied";
    } catch {
      copyButton.textContent = "Select and copy";
    }
    setTimeout(() => {
      copyButton.textContent = "Copy";
    }, 1600);
  }
});

updatePreviews();
updateSnippets();
loadSummary();
