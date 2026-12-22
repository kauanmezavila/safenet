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

chrome.tabs.onUpdated.addListener((tabId, changeInfo, tab) => {
  if (!changeInfo.url || !tab.url) return;
  if (!tab.url.startsWith("http://") && !tab.url.startsWith("https://")) return;

  const checkedUrl = tab.url;
  const check = consultUrl(checkedUrl)
    .then((data) => {
      // Ignore a delayed response if the user has already navigated elsewhere.
      if (!data || pendingChecks.get(tabId) !== check) return;
      if (getRiskScore(data) > 1) {
        const blockedUrl = new URL(chrome.runtime.getURL("blocked.html"));
        blockedUrl.searchParams.set("url", checkedUrl);
        return chrome.tabs.update(tabId, { url: blockedUrl.href });
      }
    })
    .catch((error) => {
      console.error("SafeNet could not check the URL:", error);
    })
    .finally(() => {
      if (pendingChecks.get(tabId) === check) pendingChecks.delete(tabId);
    });

  pendingChecks.set(tabId, check);
});

chrome.tabs.onRemoved.addListener((tabId) => pendingChecks.delete(tabId));
