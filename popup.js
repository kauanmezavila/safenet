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

async function fetchRawList(url) {
  const response = await fetch(url);

  if (!response.ok) {
    throw new Error(`HTTP ${response.status}`);
  }

  const content = await response.text();

  return [
    ...new Set(
      content
        .split(/\r?\n/)
        .map((line) => line.trim())
        .filter((line) => line && !line.startsWith("#")),
    ),
  ];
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

async function loadSafetyCounter() {
  const { safetyCounter = 0 } = await chrome.storage.local.get("safetyCounter");
  const counter = document.getElementById("counter");
  if (counter) counter.textContent = `Countered threats: ${safetyCounter}`;
}

loadSafetyCounter().catch((error) => {
  console.error("Could not load the safety counter:", error);
});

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
const profileInput = document.getElementById("blocking-profile");
const pageLinkBlockingInput = document.getElementById("page-link-blocking");
const serviceBadgeInput = document.getElementById("service-badge");
const ballonInput = document.getElementById("ballon");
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

function profileIdFromName(name) {
  return name
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

const antiAddictListUrl =
  "https://raw.githubusercontent.com/Bon-Appetit/porn-domains/refs/heads/main/block.2fd6f376e3.e79328.txt";
let antiAddictListPromise;
let profileChangeVersion = 0;
let settingsEditVersion = 0;

function loadAntiAddictList() {
  if (!antiAddictListPromise) {
    antiAddictListPromise = fetchRawList(antiAddictListUrl).catch((error) => {
      antiAddictListPromise = null;
      throw error;
    });
  }
  return antiAddictListPromise;
}

if (settingsToggle && settingsPanel) {
  const profileCreator = document.querySelector(".profile-creator");
  const newProfileNameInput = document.getElementById("new-profile-name");
  const newProfileModeInput = document.getElementById("new-profile-mode");
  const newProfileScoreInput = document.getElementById("new-profile-score");
  const newProfilePageLinksInput = document.getElementById("new-profile-page-links");
  const newProfileBadgeInput = document.getElementById("new-profile-badge");
  const newProfileBalloonInput = document.getElementById("new-profile-balloon");
  const newProfileBlacklistInput = document.getElementById("new-profile-blacklist");
  const newProfileWhitelistInput = document.getElementById("new-profile-whitelist");
  const newProfileWordsInput = document.getElementById("new-profile-words");
  const saveNewProfileButton = document.getElementById("save-new-profile");

  function renderCustomProfiles(customProfiles = {}) {
    profileInput
      .querySelectorAll("option[data-custom-profile]")
      .forEach((option) => option.remove());
    for (const [id, profile] of Object.entries(customProfiles)) {
      if (!profile?.name || !profile?.settings) continue;
      const option = document.createElement("option");
      option.value = `custom:${id}`;
      option.textContent = profile.name;
      option.dataset.customProfile = "true";
      profileInput.appendChild(option);
    }
  }

  function setSettingsInputs(settings = {}) {
    modeInput.value = settings.mode ?? "standard";
    pageLinkBlockingInput.checked = settings.pageLinkBlocking ?? true;
    serviceBadgeInput.checked = settings.serviceBadge ?? true;
    ballonInput.checked = settings.ballon ?? true;
    scoreInput.value = settings.minimumScore ?? 2;
    blacklistInput.value = textFromDomains(settings.blacklist);
    whitelistInput.value = textFromDomains(settings.whitelist);
    blockedWordsInput.value = textFromDomains(settings.blockedWords);
  }

  settingsToggle.addEventListener("click", async () => {
    settingsPanel.hidden = !settingsPanel.hidden;
    settingsToggle.setAttribute("aria-expanded", String(!settingsPanel.hidden));
    if (!settingsPanel.hidden) {
      const {
        blockingSettings = {},
        customProfiles = {},
      } = await chrome.storage.local.get([
        "blockingSettings",
        "customProfiles",
      ]);
      renderCustomProfiles(customProfiles);
      profileInput.value = blockingSettings.profile ?? "default";
      setSettingsInputs(blockingSettings);
    }
  });

  const saveSettings = async () => {
    const score = Number(scoreInput.value);
    if (!Number.isFinite(score) || score < 0) {
      settingsStatus.textContent = "Set a valid score between 0-100";
      return;
    }
    const blockingSettings = {
      mode: modeInput.value,
      profile: profileInput.value,
      pageLinkBlocking: pageLinkBlockingInput.checked,
      serviceBadge: serviceBadgeInput.checked,
      ballon: ballonInput.checked,
      minimumScore: score,
      blacklist: domainsFromText(blacklistInput.value),
      whitelist: domainsFromText(whitelistInput.value),
      blockedWords: domainsFromText(blockedWordsInput.value),
    };
    const updates = { blockingSettings };
    if (profileInput.value.startsWith("custom:")) {
      const id = profileInput.value.slice("custom:".length);
      const { customProfiles = {} } =
        await chrome.storage.local.get("customProfiles");
      if (customProfiles[id]) {
        updates.customProfiles = {
          ...customProfiles,
          [id]: { ...customProfiles[id], settings: blockingSettings },
        };
      }
    }
    await chrome.storage.local.set(updates);
    settingsStatus.textContent = "Preferences saved";
  };

  saveNewProfileButton.addEventListener("click", async () => {
    const name = newProfileNameInput.value.trim();
    const score = Number(newProfileScoreInput.value);
    if (!name) {
      settingsStatus.textContent = "Enter a profile name";
      newProfileNameInput.focus();
      return;
    }
    if (!Number.isFinite(score) || score < 0 || score > 100) {
      settingsStatus.textContent = "Set a valid score between 0-100";
      newProfileScoreInput.focus();
      return;
    }

    const { customProfiles = {} } =
      await chrome.storage.local.get("customProfiles");
    if (
      Object.values(customProfiles).some(
        (profile) => profile?.name?.toLowerCase() === name.toLowerCase(),
      ) ||
      [...profileInput.options].some(
        (option) => option.textContent.toLowerCase() === name.toLowerCase(),
      )
    ) {
      settingsStatus.textContent = "A profile with this name already exists";
      return;
    }

    const baseId = profileIdFromName(name) || "profile";
    let id = baseId;
    let suffix = 2;
    while (customProfiles[id]) id = `${baseId}-${suffix++}`;
    const profileKey = `custom:${id}`;
    const settings = {
      mode: newProfileModeInput.value,
      profile: profileKey,
      pageLinkBlocking: newProfilePageLinksInput.checked,
      serviceBadge: newProfileBadgeInput.checked,
      ballon: newProfileBalloonInput.checked,
      minimumScore: score,
      blacklist: domainsFromText(newProfileBlacklistInput.value),
      whitelist: domainsFromText(newProfileWhitelistInput.value),
      blockedWords: domainsFromText(newProfileWordsInput.value),
    };

    const updatedProfiles = {
      ...customProfiles,
      [id]: { name, settings },
    };
    await chrome.storage.local.set({ customProfiles: updatedProfiles });
    renderCustomProfiles(updatedProfiles);
    profileInput.value = profileKey;
    setSettingsInputs(settings);
    profileChangeVersion += 1;
    settingsEditVersion += 1;
    await saveSettings();
    profileCreator.open = false;
    newProfileNameInput.value = "";
    settingsStatus.textContent = `Profile “${name}” saved`;
  });

  profileInput.addEventListener("change", async () => {
    const currentProfileChange = ++profileChangeVersion;
    // Every profile starts from the same baseline so settings from the
    // previously selected profile do not leak into this one.
    modeInput.value = "standard";
    pageLinkBlockingInput.checked = false;
    serviceBadgeInput.checked = false;
    ballonInput.checked = false;
    scoreInput.value = 20;
    blacklistInput.value = "";
    whitelistInput.value = "";
    blockedWordsInput.value = "";

    if (profileInput.value.startsWith("custom:")) {
      const id = profileInput.value.slice("custom:".length);
      const { customProfiles = {} } =
        await chrome.storage.local.get("customProfiles");
      if (currentProfileChange !== profileChangeVersion) return;
      const customProfile = customProfiles[id];
      if (!customProfile?.settings) {
        settingsStatus.textContent = "Could not find this custom profile";
        return;
      }
      setSettingsInputs(customProfile.settings);
      await saveSettings();
      return;
    } else if (profileInput.value === "strict") {
      modeInput.value = "standard";
      pageLinkBlockingInput.checked = true;
      serviceBadgeInput.checked = false;
      ballonInput.checked = true;
      scoreInput.value = 0;
    } else if (profileInput.value === "kids") {
      modeInput.value = "imparcial";
      pageLinkBlockingInput.checked = true;
      serviceBadgeInput.checked = true;
      ballonInput.checked = true;
      scoreInput.value = 0;
      whitelistInput.value = [
        // Education
        "khanacademy.org",
        "britannica.com",
        "nationalgeographic.com",
        "kids.nationalgeographic.com",
        "education.com",
        "pbs.org",
        "pbskids.org",
        "scholastic.com",
        "discoveryeducation.com",
        "ck12.org",
        "ted.com",
        "teded.com",
        "duolingo.com",
        "quizlet.com",
        "brainpop.com",
        "abcya.com",
        "starfall.com",
        "funbrain.com",
        "coolmathgames.com",
        "prodigygame.com",
        "ixl.com",

        // Science & Space
        "nasa.gov",
        "spaceplace.nasa.gov",
        "noaa.gov",
        "science.nasa.gov",
        "nationalgeographic.org",
        "kids.frontiersin.org",
        "sciencenewsexplores.org",
        "howstuffworks.com",
        "sciencebuddies.org",

        // Programming & Technology
        "scratch.mit.edu",
        "code.org",
        "tinkercad.com",
        "raspberrypi.org",
        "microbit.org",
        "minecraft.education",

        // Reading & Literature
        "storylineonline.net",
        "oxfordowl.co.uk",
        "getepic.com",
        "readworks.org",
        "readingrockets.org",
        "projectgutenberg.org",
        "gutenberg.org",
        "openlibrary.org",

        // Languages
        "learnenglishkids.britishcouncil.org",
        "britishcouncil.org",
        "wordreference.com",

        // Museums & Culture
        "metmuseum.org",
        "si.edu",
        "amnh.org",
        "museums.eu",
        "googleartsandculture.com",

        // Government & International Organizations
        "un.org",
        "unicef.org",
        "who.int",
        "europa.eu",
        "gov.uk",
        "usa.gov",
        "ibge.gov.br",
      ];
      blockedWordsInput.value = [
        // American English - profanity
        "fuck",
        "fucking",
        "fucked",
        "fucker",
        "motherfucker",
        "shit",
        "shitty",
        "bullshit",
        "bitch",
        "bitches",
        "bastard",
        "asshole",
        "arsehole",
        "dick",
        "dickhead",
        "pussy",
        "cunt",
        "cock",
        "prick",
        "twat",
        "damn",
        "goddamn",
        "crap",
        "piss",
        "pissed",
        "jackass",
        "dumbass",
        "dipshit",
        "douchebag",

        // Insults
        "idiot",
        "moron",
        "stupid",
        "loser",
        "scumbag",
        "jerk",
        "retard",
        "retarded",
        "imbecile",
        "freak",
        "worthless",
        "pathetic",

        // Sexual profanity
        "porn",
        "porno",
        "pornography",
        "xxx",
        "hentai",
        "erotic",
        "nsfw",

        // Threats and harassment
        "kill yourself",
        "kys",
        "go die",
        "hate you",
        "i will hurt you",

        // Spanish
        "mierda",
        "joder",
        "cabrón",
        "cabrona",
        "puta",
        "puto",
        "pendejo",
        "pendeja",
        "coño",
        "verga",
        "chingada",
        "chingar",

        // Portuguese
        "merda",
        "porra",
        "caralho",
        "foda",
        "foder",
        "bosta",
        "babaca",
        "arrombado",

        // French
        "merde",
        "putain",
        "connard",
        "connasse",
        "salope",
        "enculé",

        // German
        "scheiße",
        "arschloch",
        "fotze",
        "wichser",

        // Italian
        "cazzo",
        "stronzo",
        "merda",
        "puttana",

        // Russian transliterations
        "blyat",
        "suka",
        "khuy",
        "pidor",
      ];
    } else if (profileInput.value === "addict") {
      pageLinkBlockingInput.checked = true;
      const editVersionWhenLoadingStarted = settingsEditVersion;
      await saveSettings();
      settingsStatus.textContent = "Anti-Addict selected; loading blocklist…";

      loadAntiAddictList()
        .then(async (domains) => {
          if (
            currentProfileChange !== profileChangeVersion ||
            profileInput.value !== "addict" ||
            editVersionWhenLoadingStarted !== settingsEditVersion
          )
            return;

          await chrome.storage.local.set({ antiAddictBlacklist: domains });
          settingsStatus.textContent = "Anti-Addict blocklist loaded";
        })
        .catch((error) => {
          if (currentProfileChange !== profileChangeVersion) return;
          console.error("Could not load Anti-Addict blocklist:", error);
          settingsStatus.textContent =
            "Anti-Addict selected, but its blocklist could not be loaded";
        });
      return;
    }

    await saveSettings();
  });

  for (const input of [
    modeInput,
    pageLinkBlockingInput,
    serviceBadgeInput,
    ballonInput,
    scoreInput,
    blacklistInput,
    whitelistInput,
    blockedWordsInput,
  ]) {
    input.addEventListener("change", () => {
      settingsEditVersion += 1;
      saveSettings();
    });
  }
}
