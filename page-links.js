(() => {
  const checked = new Set();
  const marked = new WeakSet();
  const replaced = new Map();
  const replacedText = new Map();

  function findLinks(root = document) {
    const anchors = [
      ...(root.matches?.("a[href]") ? [root] : []),
      ...root.querySelectorAll("a[href]"),
    ];
    const urls = anchors
      .map((anchor) => {
        try {
          return new URL(anchor.href, location.href).href;
        } catch {
          return "";
        }
      })
      .filter((url) => url.startsWith("http://") || url.startsWith("https://"));
    return {
      anchors,
      urls: [...new Set(urls)].filter((url) => !checked.has(url)),
    };
  }

  async function scan(root = document) {
    const { anchors, urls } = findLinks(root);
    if (!urls.length) return;
    urls.forEach((url) => checked.add(url));
    try {
      const response = await chrome.runtime.sendMessage({
        type: "safenet-check-page-links",
        urls,
      });
      const blocked = new Set(
        (response?.results || [])
          .filter((result) => result.blocked)
          .map((result) => result.url),
      );
      for (const anchor of anchors) {
        if (marked.has(anchor)) continue;
        let url;
        try {
          url = new URL(anchor.href, location.href).href;
        } catch {
          continue;
        }
        if (!blocked.has(url)) continue;
        marked.add(anchor);
        const notice = document.createElement("span");
        notice.textContent = "Bloqued by SafeNet";
        notice.setAttribute("role", "note");
        notice.style.cssText =
          "display:inline-block;padding:2px 7px;border:1px solid #c33;border-radius:4px;background:#fff0f0;color:#9b1c1c;font:inherit;text-decoration:none";
        anchor.replaceWith(notice);
        replaced.set(notice, anchor);
      }
    } catch (error) {
      console.warn("SafeNet could not scan links on this page:", error);
    }
  }

  async function scanWords(root = document) {
    const { blockingSettings = {} } =
      await chrome.storage.local.get("blockingSettings");
    const words = Array.isArray(blockingSettings.blockedWords)
      ? blockingSettings.blockedWords
          .map((word) => String(word).trim())
          .filter(Boolean)
      : [];
    if (!words.length) return;
    const pattern = new RegExp(
      words
        .map((word) => word.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"))
        .join("|"),
      "gi",
    );
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
      acceptNode(node) {
        const parent = node.parentElement;
        if (
          !parent ||
          parent.closest(
            "script, style, textarea, input, select, option, [data-safenet-blocked-word]",
          )
        )
          return NodeFilter.FILTER_REJECT;
        pattern.lastIndex = 0;
        return pattern.test(node.nodeValue)
          ? NodeFilter.FILTER_ACCEPT
          : NodeFilter.FILTER_REJECT;
      },
    });
    // RegExp.test with a global pattern keeps state; reset it for every text node.
    const nodes = [];
    while (walker.nextNode()) {
      pattern.lastIndex = 0;
      if (pattern.test(walker.currentNode.nodeValue))
        nodes.push(walker.currentNode);
    }
    for (const node of nodes) {
      pattern.lastIndex = 0;
      const notice = document.createElement("span");
      notice.dataset.safenetBlockedWord = "true";
      notice.setAttribute("aria-label", "Bloqued by SafeNet");
      let lastIndex = 0;
      for (const match of node.nodeValue.matchAll(pattern)) {
        const index = match.index ?? 0;
        notice.append(
          document.createTextNode(node.nodeValue.slice(lastIndex, index)),
        );
        const bar = document.createElement("span");
        bar.setAttribute("aria-hidden", "true");
        bar.style.cssText =
          "display:inline-block;min-width:1.5em;height:1em;vertical-align:-0.12em;border-radius:2px;background:#000;color:transparent;user-select:none";
        bar.textContent = match[0];
        notice.append(bar);
        lastIndex = index + match[0].length;
      }
      notice.append(document.createTextNode(node.nodeValue.slice(lastIndex)));
      node.replaceWith(notice);
      replacedText.set(notice, node);
    }
  }

  scan();
  scanWords();
  const observer = new MutationObserver((records) => {
    for (const record of records) {
      for (const node of record.addedNodes) {
        if (node.nodeType === Node.ELEMENT_NODE) {
          scan(node);
          scanWords(node);
        }
      }
    }
  });
  observer.observe(document.documentElement, {
    childList: true,
    subtree: true,
  });

  chrome.storage.onChanged.addListener((changes, areaName) => {
    if (areaName !== "local" || !changes.blockingSettings) return;
    if (changes.blockingSettings.newValue?.pageLinkBlocking === false) {
      for (const [notice, anchor] of replaced) {
        if (notice.isConnected) notice.replaceWith(anchor);
      }
      replaced.clear();
    }
    for (const [notice, original] of replacedText) {
      if (notice.isConnected) notice.replaceWith(original);
    }
    replacedText.clear();
    checked.clear();
    scan();
    scanWords();
  });
})();
