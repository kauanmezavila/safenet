async function showLinkCheck() {
  const heading = document.getElementById("result-heading");
  const details = document.getElementById("details");
  const params = new URLSearchParams(location.search);
  let target = params.get("url");

  try {
    // Support result tabs opened by an earlier SafeNet background worker too.
    if (!target && params.has("id")) {
      const oldKey = `linkCheck:${params.get("id")}`;
      const oldResult = (await chrome.storage.local.get(oldKey))[oldKey];
      if (oldResult?.url) target = oldResult.url;
      if (oldResult?.error) throw new Error(oldResult.error);
      if (oldResult?.data) {
        const oldScoreRaw =
          oldResult.data.risk_score ??
          oldResult.data.heuristic_score ??
          oldResult.data.suspicious;
        const oldScore =
          typeof oldScoreRaw === "boolean"
            ? oldScoreRaw
              ? 2
              : 0
            : Number(oldScoreRaw);
        const { blockingSettings = {} } =
          await chrome.storage.local.get("blockingSettings");
        const oldMinimum = Number(blockingSettings.minimumScore ?? 2);
        oldResult.verdict =
          oldResult.verdict ||
          (Number.isFinite(oldScore) && oldScore >= oldMinimum
            ? "danger"
            : "safe");
        const verdict = oldResult.verdict;
        heading.textContent =
          verdict === "danger"
            ? "This link is flagged as risky"
            : "No risk above your configured threshold";
        heading.className = verdict;
        document.getElementById("verdict").textContent =
          verdict === "danger" ? "Risky or blocked" : "No risk detected";
        document.getElementById("score").textContent =
          oldScoreRaw ?? "Unavailable";
        document.getElementById("severity").textContent =
          oldResult.data.severity ?? "Unavailable";
        document.getElementById("url").textContent = oldResult.url;
        details.hidden = false;
        await chrome.storage.local.remove(oldKey);
        return;
      }
    }
    if (!target) throw new Error("No link was provided to SafeNet.");
    const url = new URL(target);
    if (!["http:", "https:"].includes(url.protocol))
      throw new Error("Only HTTP and HTTPS links can be checked.");
    document.getElementById("url").textContent = url.href;

    const { blockingSettings = {} } =
      await chrome.storage.local.get("blockingSettings");
    let data;
    let verdict;
    if (domainMatches(url.hostname, blockingSettings.whitelist)) {
      verdict = "safe";
      data = { severity: "Whitelisted", risk_score: 0 };
    } else if (
      blockingSettings.mode === "imparcial" ||
      domainMatches(url.hostname, blockingSettings.blacklist)
    ) {
      verdict = "danger";
      data = {
        severity:
          blockingSettings.mode === "imparcial"
            ? "Blocked by strict mode"
            : "Blacklisted",
      };
    } else {
      let listedInOpenPhish = false;
      try {
        const feedResponse = await fetch(
          "https://raw.githubusercontent.com/openphish/public_feed/refs/heads/main/feed.txt",
        );
        if (feedResponse.ok) {
          listedInOpenPhish = (await feedResponse.text())
            .split(/\r?\n/)
            .some((line) => {
              try {
                return new URL(line.trim()).href === url.href;
              } catch {
                return false;
              }
            });
        }
      } catch (error) {
        console.warn("Could not check the OpenPhish feed:", error);
      }
      if (listedInOpenPhish) {
        verdict = "danger";
        data = { severity: "OpenPhish", risk_score: 2, listed_in: "OpenPhish" };
      } else {
        const params = new URLSearchParams({ domain: url.hostname });
        const response = await fetch(
          `https://api.destroy.tools/v1/check?${params}`,
        );
        if (!response.ok)
          throw new Error(`SafeNet API returned HTTP ${response.status}.`);
        data = await response.json();
        const raw = data.risk_score ?? data.heuristic_score ?? data.suspicious;
        const score = typeof raw === "boolean" ? (raw ? 2 : 0) : Number(raw);
        const minimum = Number(blockingSettings.minimumScore ?? 2);
        verdict =
          Number.isFinite(score) && score >= minimum ? "danger" : "safe";
      }
    }

    heading.textContent =
      verdict === "danger"
        ? "⚠ This link is flagged as risky"
        : "✓ No risk above your configured threshold";
    heading.className = verdict;
    document.getElementById("verdict").textContent =
      verdict === "danger" ? "Risky or blocked" : "No risk detected";
    document.getElementById("score").textContent =
      data.risk_score ??
      data.heuristic_score ??
      data.suspicious ??
      "Unavailable";
    document.getElementById("severity").textContent =
      data.severity ?? "Unavailable";
    details.hidden = false;
  } catch (error) {
    heading.textContent = error.message || "Could not check this link.";
    heading.className = "error";
  }
}

function normalizeDomain(value) {
  let domain = String(value || "")
    .trim()
    .toLowerCase()
    .replace(/^\*\./, "");
  try {
    if (domain.includes("://")) domain = new URL(domain).hostname;
  } catch {
    return "";
  }
  return domain.replace(/^www\./, "").replace(/\.$/, "");
}

function domainMatches(hostname, entries) {
  const host = normalizeDomain(hostname);
  return (
    Array.isArray(entries) &&
    entries.some((entry) => {
      const domain = normalizeDomain(entry);
      return domain && (host === domain || host.endsWith(`.${domain}`));
    })
  );
}

showLinkCheck();
