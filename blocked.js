const blockedUrl = new URLSearchParams(location.search).get("url");
if (blockedUrl) {
  document.getElementById("url").textContent = blockedUrl;
}

document.getElementById("why").href = chrome.runtime.getURL("why.html");

const rain = new MatrixRain("#hero");
const defaultRainSettings = {
  theme: "binary",
  fontSize: 18,
  speed: 50,
  density: 1,
  background: "transparent",
  color: "#c20d0d6c",
  opacity: 0.32,
};

function loadRainSettings() {
  try {
    return {
      ...defaultRainSettings,
      ...JSON.parse(localStorage.getItem("matrixRainSettings") || "{}"),
    };
  } catch {
    return defaultRainSettings;
  }
}

rain.setOptions(loadRainSettings());
window.addEventListener("storage", (event) => {
  if (event.key === "matrixRainSettings") rain.setOptions(loadRainSettings());
});
