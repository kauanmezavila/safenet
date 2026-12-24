async function incrementSafetyCounter() {
  const { safetyCounter = 0 } = await chrome.storage.local.get("safetyCounter");
  await chrome.storage.local.set({ safetyCounter: Number(safetyCounter) + 1 });
}

async function consultUrl(url) {
  const parsedUrl = new URL(url);
  if (!["http:", "https:"].includes(parsedUrl.protocol)) return null;

  try {
    if (await isOpenPhishListed(parsedUrl)) {
      return { severity: "OpenPhish", risk_score: 2, listed_in: "OpenPhish" };
    }
  } catch (error) {
    console.warn("Could not check the OpenPhish feed:", error);
  }

  const params = new URLSearchParams({ domain: parsedUrl.hostname });
  const response = await fetch(
    `https://api.destroy.tools/v1/check?${params.toString()}`,
  );

  if (!response.ok) {
    throw new Error(`SafeNet API returned HTTP ${response.status}`);
  }

  return response.json();
}

let openPhishFeedCache;
let openPhishFeedFetchedAt = 0;
async function isOpenPhishListed(parsedUrl) {
  // Cache the public feed for five minutes to avoid downloading it for every tab.
  if (
    !openPhishFeedCache ||
    Date.now() - openPhishFeedFetchedAt > 5 * 60 * 1000
  ) {
    const response = await fetch(
      "https://raw.githubusercontent.com/openphish/public_feed/refs/heads/main/feed.txt",
    );
    if (!response.ok)
      throw new Error(`OpenPhish feed returned HTTP ${response.status}`);
    openPhishFeedCache = new Set(
      (await response.text())
        .split(/\r?\n/)
        .map((line) => {
          try {
            return new URL(line.trim()).href;
          } catch {
            return "";
          }
        })
        .filter(Boolean),
    );
    openPhishFeedFetchedAt = Date.now();
  }
  return openPhishFeedCache.has(parsedUrl.href);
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
  return (
    Array.isArray(entries) &&
    entries.some((entry) => {
      const domain = normalizeDomain(entry);
      return domain && (host === domain || host.endsWith(`.${domain}`));
    })
  );
}

let antiAddictDomainSet;

function domainMatchesAntiAddict(hostname, entries) {
  if (!antiAddictDomainSet) {
    antiAddictDomainSet = new Set(
      (Array.isArray(entries) ? entries : [])
        .map(normalizeDomain)
        .filter(Boolean),
    );
  }

  let domain = normalizeDomain(hostname);
  while (domain) {
    if (antiAddictDomainSet.has(domain)) return true;
    const separator = domain.indexOf(".");
    if (separator < 0) break;
    domain = domain.slice(separator + 1);
  }
  return false;
}

chrome.storage.onChanged.addListener((changes, areaName) => {
  if (areaName === "local" && changes.antiAddictBlacklist) {
    antiAddictDomainSet = undefined;
  }
});

function isBlockedByBlacklist(hostname, settings, antiAddictBlacklist) {
  return (
    domainMatches(hostname, settings.blacklist) ||
    (settings.profile === "addict" &&
      domainMatchesAntiAddict(hostname, antiAddictBlacklist))
  );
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
    const { blockingSettings = {}, antiAddictBlacklist = [] } =
      await chrome.storage.local.get([
        "blockingSettings",
        "antiAddictBlacklist",
      ]);
    const hostname = new URL(checkedUrl).hostname;

    // A whitelist entry is an explicit exception and takes precedence.
    if (domainMatches(hostname, blockingSettings.whitelist)) return;
    if (pendingChecks.get(tabId) !== check) return;

    if (blockingSettings.mode === "imparcial") {
      await incrementSafetyCounter();
      return redirectToBlockedPage(tabId, checkedUrl);
    }

    if (isBlockedByBlacklist(hostname, blockingSettings, antiAddictBlacklist)) {
      await incrementSafetyCounter();
      return redirectToBlockedPage(tabId, checkedUrl);
    }

    const data = await consultUrl(checkedUrl);
    // Ignore a delayed response if the user has already navigated elsewhere.
    if (!data || pendingChecks.get(tabId) !== check) return;

    const score = getRiskScore(data);
    const configuredMinimum = Number(blockingSettings.minimumScore ?? 2);
    const minimumScore =
      Number.isFinite(configuredMinimum) && configuredMinimum >= 0
        ? configuredMinimum
        : 2;
    if (score !== null && score >= minimumScore) {
      await incrementSafetyCounter();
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

// Page content scripts use the same SafeNet policy as top-level navigation.
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message?.type === "safenet-resolve-url" && typeof message.url === "string") {
    (async () => {
      try {
        const target = new URL(message.url);
        if (!["http:", "https:"].includes(target.protocol)) {
          throw new Error("Only HTTP and HTTPS URLs can be resolved");
        }
        const response = await fetch(target.href, {
          method: "HEAD",
          redirect: "follow",
        });
        sendResponse({ url: response.url || target.href });
      } catch (error) {
        sendResponse({ error: error.message || "Could not resolve URL" });
      }
    })();
    return true;
  }

  if (
    message?.type !== "safenet-check-page-links" ||
    !Array.isArray(message.urls)
  )
    return;
  (async () => {
    const { blockingSettings = {}, antiAddictBlacklist = [] } =
      await chrome.storage.local.get([
        "blockingSettings",
        "antiAddictBlacklist",
      ]);
    if (blockingSettings.pageLinkBlocking === false) {
      sendResponse({ results: [] });
      return;
    }
    const urls = [...new Set(message.urls)].filter(
      (value) => typeof value === "string",
    );
    const results = await Promise.all(
      urls.map(async (value) => {
        try {
          const url = new URL(value);
          if (!["http:", "https:"].includes(url.protocol))
            return { url: value, blocked: false };
          if (domainMatches(url.hostname, blockingSettings.whitelist))
            return { url: value, blocked: false };
          if (
            blockingSettings.mode === "imparcial" ||
            isBlockedByBlacklist(
              url.hostname,
              blockingSettings,
              antiAddictBlacklist,
            )
          ) {
            await incrementSafetyCounter();
            return { url: value, blocked: true };
          }
          const data = await consultUrl(value);
          const score = getRiskScore(data || {});
          const minimum = Number(blockingSettings.minimumScore ?? 2);
          return { url: value, blocked: score !== null && score >= minimum };
        } catch (error) {
          console.warn("SafeNet could not check a page link:", error);
          return { url: value, blocked: false };
        }
      }),
    );
    sendResponse({ results });
  })();
  return true;
});

const LINK_CHECK_MENU_ID = "safenet-check-link";

function createLinkCheckMenu() {
  chrome.contextMenus.create(
    {
      id: LINK_CHECK_MENU_ID,
      title: "Check with SafeNet",
      contexts: ["link"],
    },
    () => {
      // The menu may already exist when the service worker wakes again.
      if (chrome.runtime.lastError) {
        chrome.contextMenus.update(LINK_CHECK_MENU_ID, {
          title: "Check with SafeNet",
          contexts: ["link"],
        });
      }
    },
  );
}

chrome.runtime.onInstalled.addListener(createLinkCheckMenu);
chrome.runtime.onStartup.addListener(createLinkCheckMenu);
createLinkCheckMenu();

chrome.contextMenus.onClicked.addListener(async (info) => {
  if (info.menuItemId !== LINK_CHECK_MENU_ID || !info.linkUrl) return;
  const resultPage = new URL(chrome.runtime.getURL("link-check.html"));
  resultPage.searchParams.set("url", info.linkUrl);
  await chrome.tabs.create({ url: resultPage.href });
});
