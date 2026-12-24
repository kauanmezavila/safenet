async function incrementSafetyCounter() {
  const { safetyCounter = 0 } = await chrome.storage.local.get("safetyCounter");
  await chrome.storage.local.set({ safetyCounter: Number(safetyCounter) + 1 });
}

async function resolveUrl(url) {
  const response = await chrome.runtime.sendMessage({
    type: "safenet-resolve-url",
    url,
  });
  if (!response?.url)
    throw new Error(response?.error || "Could not resolve URL");
  return response.url;
}

(async () => {
  let host;
  function setBadgeVisible(visible) {
    if (!visible) {
      host?.remove();
      host = null;
      return;
    }
    if (host?.isConnected) return;
    host = document.createElement("div");
    host.id = "badge";
    host.style.cssText = `
  position: fixed;
  bottom: 20px;
  right: 0px;
  z-index: 2147483647;
`;
    const shadow = host.attachShadow({ mode: "closed" });

    const style = document.createElement("style");
    style.textContent = `
  .selo {
    display: flex;
    align-items: center;
    gap: 6px;
    padding: 8px 14px;
    background: #4285f4;
    color: white;
    border-top-left-radius: 20px;
    border-bottom-left-radius: 20px;
    font-family: sans-serif;
    font-size: 13px;
    box-shadow: 0 2px 8px rgba(0,0,0,0.2);
    cursor: pointer;
  }
  .selo:hover {
    background: #3367d6;
  }
`;

    const selo = document.createElement("div");
    selo.className = "selo";
    selo.innerHTML = `
  <svg xmlns="http://www.w3.org/2000/svg" style="display:none"><symbol xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48" fill="none" id="svgrepo-326343">
    <path fill-rule="evenodd" clip-rule="evenodd" d="M17.1479 31.169C17.0589 31.168 16.9685 31.178 16.8786 31.1999C11.4745 32.5182 6 35.2061 6 39.2498V44H42V39.2498C42 35.2061 36.5255 32.5182 31.1214 31.1999C31.0315 31.178 30.9411 31.168 30.8521 31.169L24 39L17.1479 31.169ZM35 37.3333C35 37.3333 33.6667 36.6667 33 36C32.3333 36.6667 31 37.3333 31 37.3333C31 37.3333 31.6983 40 33 40C34.3017 40 35 37.3333 35 37.3333Z" fill="#ffffff"/>
    <path d="M25.5 29H22.5C21.9477 29 21.5 29.4477 21.5 30V31.5858C21.5 31.851 21.6054 32.1054 21.7929 32.2929L22.5 33L21.5 36.5L24 41.5L26.5 36.5L25.5 32.5L25.9472 32.2764C26.286 32.107 26.5 31.7607 26.5 31.382V30C26.5 29.4477 26.0523 29 25.5 29Z" fill="#ffffff"/>
    <path fill-rule="evenodd" clip-rule="evenodd" d="M15 18V15H17V18C17 21.866 20.134 25 24 25C27.866 25 31 21.866 31 18V15H33V18C33 22.9706 28.9706 27 24 27C19.0294 27 15 22.9706 15 18Z" fill="#ffffff"/>
    <path fill-rule="evenodd" clip-rule="evenodd" d="M13.6884 12C13.6124 11.8803 13.5349 11.76 13.457 11.6388L13.4569 11.6388C12.7488 10.5389 12 9.37587 12 8.09677C12 7.29597 12.5203 6.62166 13.209 6.08848C15.769 4.10661 24 3 24 3C24 3 32.231 4.10662 34.791 6.08848C35.4797 6.62166 36 7.29597 36 8.09677C36 9.55508 35.1742 10.8143 34.3907 12H13.6884ZM22 8C22 6.89543 22.8954 6 24 6C25.1046 6 26 6.89543 26 8C26 9.10457 25.1046 10 24 10C22.8954 10 22 9.10457 22 8Z" fill="#ffffff"/>
    <path fill-rule="evenodd" clip-rule="evenodd" d="M14.0214 14.4106C14.0668 14.1728 14.2845 14 14.5386 14H33.4614C33.7155 14 33.9332 14.1728 33.9786 14.4106L33.9788 14.4118L33.9791 14.413L33.9796 14.4159L33.9808 14.4227L33.9837 14.4409C33.9858 14.455 33.9882 14.4731 33.9905 14.4948C33.9951 14.5383 33.9993 14.5967 33.9999 14.6678C34.0011 14.8101 33.988 15.0048 33.9341 15.2341C33.8251 15.6976 33.5533 16.2868 32.9308 16.8594C31.6967 17.9946 29.1612 19 24 19C18.8388 19 16.3033 17.9946 15.0692 16.8594C14.4467 16.2868 14.1749 15.6976 14.0659 15.2341C14.012 15.0048 13.9989 14.8101 14.0001 14.6678C14.0007 14.5967 14.0049 14.5383 14.0095 14.4948C14.0118 14.4731 14.0142 14.455 14.0163 14.4409L14.0192 14.4227L14.0204 14.4159L14.0209 14.413L14.0212 14.4118L14.0214 14.4106Z" fill="#ffffff"/>
  </symbol></svg>
  <svg aria-hidden="true" width="25px" height="25px">
    <use href="#svgrepo-326343" />
  </svg>
  <span>Protected by <b>SafeNet</b></span>
`;

    shadow.append(style, selo);
    (document.body || document.documentElement).appendChild(host);
  }

  chrome.storage.local
    .get("blockingSettings")
    .then(({ blockingSettings = {} }) => {
      setBadgeVisible(blockingSettings.serviceBadge ?? true);
    });

  const checked = new Set();
  const marked = new WeakSet();
  const replaced = new Map();
  const replacedText = new Map();
  const resolvedUrlCache = new Map();
  const destinationTooltip = document.createElement("div");
  destinationTooltip.setAttribute("role", "tooltip");
  destinationTooltip.style.cssText = `
    position: fixed;
    z-index: 2147483647;
    display: none;
    max-width: min(420px, calc(100vw - 24px));
    padding: 7px 10px;
    border: 1px solid #74c7ff;
    border-radius: 6px;
    background: #111;
    color: #fff;
    box-shadow: 0 3px 12px #0008;
    font: 12px/1.4 sans-serif;
    overflow-wrap: anywhere;
    pointer-events: none;
  `;
  const destinationText = document.createElement("span");
  const destinationArrow = document.createElement("span");
  destinationArrow.style.cssText = `
    position: absolute;
    top: -6px;
    width: 10px;
    height: 10px;
    border-top: 1px solid #74c7ff;
    border-left: 1px solid #74c7ff;
    background: #111;
    transform: rotate(45deg);
  `;
  destinationTooltip.append(destinationText, destinationArrow);
  (document.body || document.documentElement).appendChild(destinationTooltip);

  let hoveredLink = null;
  let tooltipRequest = 0;
  let tooltipEnabled = true;

  function positionDestinationTooltip(link) {
    if (!link || !destinationTooltip.offsetWidth) return;
    const rect = link.getBoundingClientRect();
    const width = destinationTooltip.offsetWidth;
    const height = destinationTooltip.offsetHeight;
    const left = Math.max(
      8,
      Math.min(
        rect.left + rect.width / 2 - width / 2,
        window.innerWidth - width - 8,
      ),
    );
    const fitsBelow = rect.bottom + height + 10 <= window.innerHeight - 8;
    const top = fitsBelow
      ? rect.bottom + 10
      : Math.max(8, rect.top - height - 10);

    destinationTooltip.style.left = `${left}px`;
    destinationTooltip.style.top = `${top}px`;
    destinationArrow.style.left = `${Math.max(12, Math.min(rect.left + rect.width / 2 - left - 5, width - 22))}px`;
    destinationArrow.style.top = fitsBelow ? "-6px" : "auto";
    destinationArrow.style.bottom = fitsBelow ? "auto" : "-6px";
    destinationArrow.style.transform = fitsBelow
      ? "rotate(45deg)"
      : "rotate(225deg)";
  }
  chrome.storage.local
    .get("blockingSettings")
    .then(({ blockingSettings = {} }) => {
      tooltipEnabled = blockingSettings.ballon ?? true;
    })
    .catch((error) => console.warn("Could not load balloon setting:", error));

  document.addEventListener(
    "pointerover",
    (event) => {
      if (!tooltipEnabled) return;
      const link = event.target.closest?.("a[href]");
      if (!link || link === hoveredLink) return;

      hoveredLink = link;
      const request = ++tooltipRequest;
      let target;
      try {
        target = new URL(link.href, location.href).href;
      } catch {
        return;
      }

      destinationText.textContent = `Destination: ${target}`;
      destinationTooltip.style.display = "block";
      positionDestinationTooltip(link);

      const cachedTarget = resolvedUrlCache.get(target);
      const resolution = cachedTarget
        ? Promise.resolve(cachedTarget)
        : resolveUrl(target).then((resolved) => {
            resolvedUrlCache.set(target, resolved);
            return resolved;
          });
      resolution
        .then((resolved) => {
          if (request === tooltipRequest && hoveredLink === link) {
            destinationText.textContent = `Destination: ${resolved}`;
            positionDestinationTooltip(link);
          }
        })
        .catch(() => {});
    },
    true,
  );

  window.addEventListener(
    "scroll",
    () => positionDestinationTooltip(hoveredLink),
    true,
  );
  window.addEventListener("resize", () =>
    positionDestinationTooltip(hoveredLink),
  );

  document.addEventListener(
    "pointerout",
    (event) => {
      if (!hoveredLink || hoveredLink.contains(event.relatedTarget)) return;
      hoveredLink = null;
      tooltipRequest += 1;
      destinationTooltip.style.display = "none";
    },
    true,
  );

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
        await incrementSafetyCounter();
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
      await incrementSafetyCounter();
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
    tooltipEnabled = changes.blockingSettings.newValue?.ballon ?? true;
    if (!tooltipEnabled) {
      hoveredLink = null;
      tooltipRequest += 1;
      destinationTooltip.style.display = "none";
    }
    setBadgeVisible(changes.blockingSettings.newValue?.serviceBadge ?? true);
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
