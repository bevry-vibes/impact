// Owner magic-link sign-in form. The Worker issues and verifies the encrypted session cookie.
const form = document.getElementById("auth-request-form");
const status = document.getElementById("auth-status");

form?.addEventListener("submit", async (event) => {
  event.preventDefault();
  const email = document.getElementById("auth-email")?.value || "";
  status.textContent = "Sending sign-in link…";
  status.classList.remove("error", "success");
  try {
    const response = await fetch("/api/auth/request", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, returnTo: location.pathname + location.search }),
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      status.textContent = data.error || `Sign-in request failed (HTTP ${response.status}).`;
      status.classList.add("error");
      return;
    }
    status.textContent = "";
    if (data.devLink) {
      status.append("Local development link: ");
      const link = document.createElement("a");
      link.href = data.devLink;
      link.textContent = data.devLink;
      status.append(link);
      status.classList.add("success");
    } else {
      status.textContent = data.message || "If that address is the owner, a sign-in link has been sent.";
      status.classList.add("success");
    }
  } catch (error) {
    status.textContent = `Sign-in request failed: ${error?.message || error}`;
    status.classList.add("error");
  }
});
