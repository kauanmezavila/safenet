async function consultUrl(url) {
  const parsedUrl = new URL(url);
  if (!["http:", "https:"].includes(parsedUrl.protocol)) return null;

  const params = new URLSearchParams({ domain: parsedUrl.hostname });
  const response = await fetch(
    `https://api.destroy.tools/v1/check?${params.toString()}`,
  );

  if (!response.ok) {
    throw new Error(`SafeNet API returned HTTP ${response.status}`);
  }

  return response.json();
}

function getRiskScore(data) {
  const rawScore = data.risk_score ?? data.heuristic_score ?? data.suspicious;
  if (typeof rawScore === "boolean") return rawScore ? 2 : 0;

  const score = Number(rawScore);
  return Number.isFinite(score) ? score : null;
}

const pendingChecks = new Map();

function normalizeDomain(value) {
  if (typeof value !== "string") return "";
  let domain = value.trim().toLowerCase();
  if (!domain) return "";
  domain = domain.replace(/^\*\./, "");

  try {
    if (domain.includes("://")) domain = new URL(domain).hostname;
  } catch {
    return "";
  }

  return domain.replace(/^www\./, "").replace(/\.$/, "");
}

function domainMatches(hostname, entries) {
  const host = normalizeDomain(hostname);
  return Array.isArray(entries) && entries.some((entry) => {
    const domain = normalizeDomain(entry);
    return domain && (host === domain || host.endsWith(`.${domain}`));
  });
}

function redirectToBlockedPage(tabId, url) {
  const blockedUrl = new URL(chrome.runtime.getURL("blocked.html"));
  blockedUrl.searchParams.set("url", url);
  return chrome.tabs.update(tabId, { url: blockedUrl.href });
}

chrome.tabs.onUpdated.addListener((tabId, changeInfo, tab) => {
  if (!changeInfo.url || !tab.url) return;
  if (!tab.url.startsWith("http://") && !tab.url.startsWith("https://")) return;

  const checkedUrl = tab.url;
  let check;
  check = (async () => {
    const { blockingSettings = {} } = await chrome.storage.local.get("blockingSettings");
    const hostname = new URL(checkedUrl).hostname;

    // A whitelist entry is an explicit exception and takes precedence.
    if (domainMatches(hostname, blockingSettings.whitelist)) return;
    if (pendingChecks.get(tabId) !== check) return;

    if (blockingSettings.mode === "imparcial") {
      return redirectToBlockedPage(tabId, checkedUrl);
    }

    if (domainMatches(hostname, blockingSettings.blacklist)) {
      return redirectToBlockedPage(tabId, checkedUrl);
    }

    const data = await consultUrl(checkedUrl);
    // Ignore a delayed response if the user has already navigated elsewhere.
    if (!data || pendingChecks.get(tabId) !== check) return;

    const score = getRiskScore(data);
    const configuredMinimum = Number(blockingSettings.minimumScore ?? 2);
    const minimumScore = Number.isFinite(configuredMinimum) && configuredMinimum >= 0
      ? configuredMinimum
      : 2;
    if (score !== null && score >= minimumScore) {
      return redirectToBlockedPage(tabId, checkedUrl);
    }
  })()
    .catch((error) => {
      console.error("SafeNet could not check the URL:", error);
    })
    .finally(() => {
      if (pendingChecks.get(tabId) === check) pendingChecks.delete(tabId);
    });

  pendingChecks.set(tabId, check);
});

chrome.tabs.onRemoved.addListener((tabId) => pendingChecks.delete(tabId));
