async function consultUrl(url) {
  const parsedUrl = new URL(url);
  const domain = parsedUrl.hostname;

  try {
    const feedResponse = await fetch(
      "https://raw.githubusercontent.com/openphish/public_feed/refs/heads/main/feed.txt",
    );
    if (feedResponse.ok) {
      const listed = (await feedResponse.text()).split(/\r?\n/).some((line) => {
        try {
          return new URL(line.trim()).href === parsedUrl.href;
        } catch {
          return false;
        }
      });
      if (listed)
        return {
          risk_score: 2,
          severity: "OpenPhish",
          listed_in: "OpenPhish",
          flags: ["openphish"],
        };
    }
  } catch (error) {
    console.warn("Could not check the OpenPhish feed:", error);
  }

  const params = new URLSearchParams({
    domain: domain,
  });

  const response = await fetch(`https://api.destroy.tools/v1/check?${params}`);

  if (!response.ok) {
    throw new Error(`HTTP ${response.status}`);
  }

  const data = await response.json();

  console.log("Domain:", domain);
  console.log("API Response:", data);

  return data;
}

function formatText(text) {
  return text
    .split("_")
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");
}

function createList(itens, containerId) {
  const ul = document.createElement("ul");
  ul.style.cssText =
    "display:flex; flex-wrap:wrap; gap:8px; list-style:none; padding:0";

  itens.forEach((texto) => {
    const li = document.createElement("li");
    li.textContent = formatText(texto);
    li.style.cssText =
      "padding:8px 16px; color:#202020; background:#74c7ff; border-radius:12px; white-space:nowrap";
    ul.appendChild(li);
  });

  document.getElementById(containerId).appendChild(ul);
}

function createLinks(itens, containerId) {
  const container = document.getElementById(containerId);
  container.replaceChildren();

  if (!Array.isArray(itens)) return;

  itens.forEach((item) => {
    const section = document.createElement("section");
    section.className = "link-section";

    const url = typeof item === "string" ? item : item?.url || item?.href;
    const title =
      typeof item === "string"
        ? item
        : item?.title || item?.label || item?.name || url || "Link";

    const heading = document.createElement("h2");
    heading.className = "link-section-title";

    if (url) {
      try {
        const parsedUrl = new URL(url);
        if (["http:", "https:"].includes(parsedUrl.protocol)) {
          const link = document.createElement("a");
          link.href = parsedUrl.href;
          link.target = "_blank";
          link.rel = "noopener noreferrer";
          link.textContent = title;
          heading.appendChild(link);
        } else {
          heading.textContent = title;
        }
      } catch {
        heading.textContent = title;
      }
    } else {
      heading.textContent = title;
    }

    section.appendChild(heading);

    if (typeof item === "object" && item?.description) {
      const description = document.createElement("p");
      description.className = "link-section-description";
      description.textContent = item.description;
      section.appendChild(description);
    }

    container.appendChild(section);
  });
}

const secondaryLinks = [
  {
    title: "YouTube",
    url: "https://www.youtube.com",
    description: "Watch videos and discover content",
  },
  {
    title: "Google",
    url: "https://www.google.com",
    description: "Search the web for information",
  },
  {
    title: "Wikipedia",
    url: "https://www.wikipedia.org",
    description: "Free online encyclopedia",
  },
  {
    title: "GitHub",
    url: "https://github.com",
    description: "Explore repositories and open-source projects",
  },
  {
    title: "Stack Overflow",
    url: "https://stackoverflow.com",
    description: "Programming questions and community answers",
  },
  {
    title: "MDN Web Docs",
    url: "https://developer.mozilla.org",
    description: "Trusted web development documentation",
  },
  {
    title: "W3Schools",
    url: "https://www.w3schools.com",
    description: "Learn web development and programming",
  },
  {
    title: "Microsoft",
    url: "https://www.microsoft.com",
    description: "Official Microsoft website",
  },
  {
    title: "Cloudflare",
    url: "https://www.cloudflare.com",
    description: "Internet infrastructure and security services",
  },
  {
    title: "Mozilla",
    url: "https://www.mozilla.org",
    description: "Official Mozilla website and browser resources",
  },
  {
    title: "Python",
    url: "https://www.python.org",
    description: "Official Python programming language website",
  },
  {
    title: "Node.js",
    url: "https://nodejs.org",
    description: "Official Node.js runtime website",
  },
  {
    title: "npm",
    url: "https://www.npmjs.com",
    description: "Discover JavaScript packages",
  },
  {
    title: "Reddit",
    url: "https://www.reddit.com",
    description: "Online communities and discussions",
  },
  {
    title: "Discord",
    url: "https://discord.com",
    description: "Communicate with communities and friends",
  },
  {
    title: "Twitch",
    url: "https://www.twitch.tv",
    description: "Watch live streams",
  },
  {
    title: "Spotify",
    url: "https://open.spotify.com",
    description: "Listen to music and podcasts",
  },
  {
    title: "Proton",
    url: "https://proton.me",
    description: "Privacy-focused online services",
  },
  {
    title: "Internet Archive",
    url: "https://archive.org",
    description: "Explore archived websites, books and media",
  },
  {
    title: "Khan Academy",
    url: "https://www.khanacademy.org",
    description: "Free educational resources",
  },
];

if (document.getElementById("links")) {
  createLinks(secondaryLinks, "links");
}

function setGauge(percent) {
  const gauge = document.getElementById("gauge");
  const value = document.getElementById("value");

  if (percent != undefined) {
    percent = 100 - Math.max(0, Math.min(100, percent));
    console.log(percent);

    gauge.style.strokeDasharray = `${percent} 100`;
    value.textContent = `${percent}%`;

    if (percent >= 70) {
      gauge.style.stroke = "#399b61";
    } else if (percent >= 40) {
      gauge.style.stroke = "#e9d419";
    } else if (percent >= 20) {
      gauge.style.stroke = "#e87519";
    } else {
      gauge.style.stroke = "#c71717";
    }
  } else {
    gauge.style.strokeDasharray = `100 100`;
    value.textContent = `~100%`;

    gauge.style.stroke = "#e9d419";
  }
}

const verifyButton = document.getElementById("getUrl");

if (verifyButton) {
  verifyButton.addEventListener("click", async () => {
    const button = document.getElementById("getUrl");
    const severity = document.getElementById("severity");
    const status = document.getElementById("status");
    const date = document.getElementById("date");
    const where = document.getElementById("where");

    try {
      button.disabled = true;
      button.textContent = "Verifying...";
      status.textContent = "";

      const [activeTab] = await chrome.tabs.query({
        active: true,
        currentWindow: true,
      });

      const data = await consultUrl(activeTab.url);

      setGauge(data.risk_score || data.heuristic_score || data.suspicious);
      severity.textContent =
        data.severity.charAt(0).toUpperCase() + data.severity.slice(1) ||
        "Normal";
      date.textContent = data.checked_at;
      where.textContent = formatText(data.listed_in);
      createList(data.flags, "flags");
    } catch (erro) {
      console.error("Verification failed:", erro);
    } finally {
      button.disabled = false;
      button.textContent = "Verify";
    }
  });
}

const settingsToggle = document.getElementById("blocking-settings-toggle");
const settingsPanel = document.getElementById("blocking-settings-panel");
const settingsStatus = document.getElementById("settings-status");
const modeInput = document.getElementById("blocking-mode");
const pageLinkBlockingInput = document.getElementById("page-link-blocking");
const serviceBadgeInput = document.getElementById("service-badge");
const scoreInput = document.getElementById("minimum-score");
const blacklistInput = document.getElementById("custom-blacklist");
const whitelistInput = document.getElementById("custom-whitelist");
const blockedWordsInput = document.getElementById("blocked-words");

function domainsFromText(value) {
  return [
    ...new Set(
      value
        .split(/[\n,;]+/)
        .map((domain) => domain.trim().toLowerCase())
        .filter(Boolean),
    ),
  ];
}

function textFromDomains(domains) {
  return Array.isArray(domains) ? domains.join("\n") : "";
}

if (settingsToggle && settingsPanel) {
  settingsToggle.addEventListener("click", async () => {
    settingsPanel.hidden = !settingsPanel.hidden;
    settingsToggle.setAttribute("aria-expanded", String(!settingsPanel.hidden));
    if (!settingsPanel.hidden) {
      const { blockingSettings = {} } =
        await chrome.storage.local.get("blockingSettings");
      modeInput.value = blockingSettings.mode ?? "standard";
      pageLinkBlockingInput.checked = blockingSettings.pageLinkBlocking ?? true;
      serviceBadgeInput.checked = blockingSettings.serviceBadge ?? true;
      scoreInput.value = blockingSettings.minimumScore ?? 2;
      blacklistInput.value = textFromDomains(blockingSettings.blacklist);
      whitelistInput.value = textFromDomains(blockingSettings.whitelist);
      blockedWordsInput.value = textFromDomains(blockingSettings.blockedWords);
    }
  });

  const saveSettings = async () => {
    const score = Number(scoreInput.value);
    if (!Number.isFinite(score) || score < 0) {
      settingsStatus.textContent = "Set a valid score between 0-100";
      return;
    }
    await chrome.storage.local.set({
      blockingSettings: {
        mode: modeInput.value,
        pageLinkBlocking: pageLinkBlockingInput.checked,
        serviceBadge: serviceBadgeInput.checked,
        minimumScore: score,
        blacklist: domainsFromText(blacklistInput.value),
        whitelist: domainsFromText(whitelistInput.value),
        blockedWords: domainsFromText(blockedWordsInput.value),
      },
    });
    settingsStatus.textContent = "Preferences saved";
  };

  for (const input of [
    modeInput,
    pageLinkBlockingInput,
    serviceBadgeInput,
    scoreInput,
    blacklistInput,
    whitelistInput,
    blockedWordsInput,
  ]) {
    input.addEventListener("change", saveSettings);
  }
}
