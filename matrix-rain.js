// SPDX-License-Identifier: GPL-3.0-only
// Copyright (C) Visionxxx (upstream renderer), adapted for SafeNet.
// Source: https://github.com/Visionxxx/matrix_rain
// Canvas adaptation of Visionxxx/matrix_rain's digital rain renderer.
// The upstream project ships as a complete HTML page, so its renderer is
// adapted here to run inside SafeNet's #hero element without its settings UI.
class MatrixRain {
  constructor(selector) {
    this.container = document.querySelector(selector);
    if (!this.container)
      throw new Error(`MatrixRain: ${selector} was not found`);

    this.canvas = document.createElement("canvas");
    this.context = this.canvas.getContext("2d");
    this.container.replaceChildren(this.canvas);
    this.options = {
      theme: "binary",
      fontSize: 18,
      speed: 50,
      density: 0.7,
      background: "transparent",
    };
    this.resizeObserver = new ResizeObserver(() => this.resize());
    this.resizeObserver.observe(this.container);
    window.addEventListener("resize", () => this.resize());
    this.resize();
    this.frame = window.setInterval(() => this.draw(), 40);
  }

  setOptions(options) {
    Object.assign(this.options, options);
    this.resize();
  }

  resize() {
    const rect = this.container.getBoundingClientRect();
    const ratio = window.devicePixelRatio || 1;
    this.width = Math.max(1, rect.width);
    this.height = Math.max(1, rect.height);
    this.canvas.width = Math.round(this.width * ratio);
    this.canvas.height = Math.round(this.height * ratio);
    this.context.setTransform(ratio, 0, 0, ratio, 0, 0);
    this.columns = Math.ceil(
      (this.width / this.options.fontSize) * this.options.density,
    );
    // Spread streams over the screen at startup so the background is visible
    // immediately instead of waiting for them to fall in from above.
    this.drops = Array.from(
      { length: this.columns },
      () => Math.random() * (this.height / this.options.fontSize),
    );
    this.context.clearRect(0, 0, this.width, this.height);
  }

  draw() {
    const ctx = this.context;
    const fontSize = this.options.fontSize;
    const chars =
      this.options.theme === "binary"
        ? "01"
        : "アァカサタナハマヤラワABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";
    const fade = this.options.background === "transparent" ? 0.1 : 0.08;

    // Fade existing pixels by lowering their alpha. Painting black here would
    // turn the transparent canvas into an opaque rectangle after a few frames.
    ctx.globalCompositeOperation = "destination-out";
    ctx.fillStyle = `rgba(0, 0, 0, ${fade})`;
    ctx.fillRect(0, 0, this.width, this.height);
    ctx.globalCompositeOperation = "source-over";
    ctx.font = `${fontSize}px monospace`;
    ctx.fillStyle = "rgba(238, 30, 30, 0.14)";

    for (let i = 0; i < this.columns; i++) {
      const x = i * fontSize;
      const y = this.drops[i] * fontSize;
      const char = chars[Math.floor(Math.random() * chars.length)];
      ctx.fillText(char, x, y);

      // The source renderer varies column speeds and occasionally restarts
      // streams after they reach the bottom. Keep that behavior at this size.
      this.drops[i] += (this.options.speed / 50) * (0.5 + Math.random() * 0.5);
      if (y > this.height && Math.random() > 1 - this.options.density * 0.08) {
        this.drops[i] = Math.random() * -15;
      }
    }
  }
}
