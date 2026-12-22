const blockedUrl = new URLSearchParams(location.search).get("url");
if (blockedUrl) {
  document.getElementById("url").textContent = blockedUrl;
}

const rain = new MatrixRain("#hero");
rain.setOptions({
  theme: "binary",
  fontSize: 18,
  speed: 50,
  density: 1,
  background: "transparent",
});
