/**
 * Lobby view & live Anpfiff / Abpfiff countdowns (computed from Date.now()).
 */
import { getFirstName } from "./identity.js";

function splitDuration(ms) {
  const totalSec = Math.max(0, Math.floor(ms / 1000));
  const days = Math.floor(totalSec / 86400);
  const hours = Math.floor((totalSec % 86400) / 3600);
  const minutes = Math.floor((totalSec % 3600) / 60);
  const seconds = totalSec % 60;
  return { days, hours, minutes, seconds };
}

function pad2(n) {
  return String(n).padStart(2, "0");
}

function renderClockDigits({ days, hours, minutes, seconds }) {
  return `
    <div class="countdown-digits">
      ${
        days > 0
          ? `<div class="cd-unit"><span class="cd-num">${days}</span><span class="cd-lbl">Tage</span></div>`
          : ""
      }
      <div class="cd-unit"><span class="cd-num">${pad2(hours)}</span><span class="cd-lbl">Std</span></div>
      <div class="cd-sep" aria-hidden="true">:</div>
      <div class="cd-unit"><span class="cd-num">${pad2(minutes)}</span><span class="cd-lbl">Min</span></div>
      <div class="cd-sep" aria-hidden="true">:</div>
      <div class="cd-unit"><span class="cd-num">${pad2(seconds)}</span><span class="cd-lbl">Sek</span></div>
    </div>
  `;
}

/**
 * Render Lobby and return a cleanup function that stops the interval timer.
 */
export function renderLobbyView(container, config, guest, { onSwitchGuest }) {
  const firstName = getFirstName(guest);
  const anpfiffMs = Date.parse(config.event.anpfiff);
  const abpfiffMs = Date.parse(config.event.abpfiff);

  container.innerHTML = `
    <section class="lobby-hero card card-accent">
      <div class="lobby-hero-top">
        <span class="pill pill-gold">${config.event.dateLabel} · ${config.event.anpfiffLabel}</span>
      </div>
      <h1 class="gold-text">Willkommen im Stadion, ${firstName}!</h1>
      <p class="lobby-welcome">${config.event.welcomeText}</p>
    </section>

    <section class="countdown-grid" aria-label="Countdowns">
      <div class="card countdown-card" id="cd-anpfiff-card">
        <div class="cd-header">
          <span class="cd-title">Anpfiff in …</span>
          <span class="pill">${config.event.anpfiffLabel}</span>
        </div>
        <div id="cd-anpfiff-body" aria-live="polite"></div>
      </div>

      <div class="card countdown-card" id="cd-abpfiff-card">
        <div class="cd-header">
          <span class="cd-title">Abpfiff 2026 in …</span>
          <span class="pill">00:00 Uhr</span>
        </div>
        <div id="cd-abpfiff-body" aria-live="polite"></div>
      </div>
    </section>

    <section class="quick-grid" aria-label="Schnellzugriff">
      <a class="quick-card" href="#/ticket">
        <span class="quick-icon" aria-hidden="true">🎟️</span>
        <span class="quick-text">
          <strong>Dein Ticket</strong>
          <span class="muted">Einlass-Pass & Sitzplatz</span>
        </span>
        <span class="quick-arrow" aria-hidden="true">→</span>
      </a>
      <a class="quick-card" href="#/karte">
        <span class="quick-icon" aria-hidden="true">🪪</span>
        <span class="quick-text">
          <strong>Spielerkarte</strong>
          <span class="muted">Deine Sportart eintragen</span>
        </span>
        <span class="quick-arrow" aria-hidden="true">→</span>
      </a>
      <a class="quick-card" href="#/spielplan">
        <span class="quick-icon" aria-hidden="true">🏆</span>
        <span class="quick-text">
          <strong>Spielplan</strong>
          <span class="muted">Alle Disziplinen im Überblick</span>
        </span>
        <span class="quick-arrow" aria-hidden="true">→</span>
      </a>
    </section>

    <footer class="lobby-footer">
      <button id="switch-guest-btn" class="text-link-btn" type="button">
        Das bin ich nicht (${guest.name})
      </button>
    </footer>
  `;

  const anpfiffBody = container.querySelector("#cd-anpfiff-body");
  const abpfiffBody = container.querySelector("#cd-abpfiff-body");
  let lastAnpfiffState = "";
  let lastAbpfiffState = "";

  const updateCountdowns = () => {
    const now = Date.now();
    const toAnpfiff = anpfiffMs - now;
    const toAbpfiff = abpfiffMs - now;

    if (toAbpfiff <= 0) {
      if (lastAnpfiffState !== "after-midnight") {
        anpfiffBody.innerHTML = `<div class="cd-status">Abgepfiffen!</div>`;
        lastAnpfiffState = "after-midnight";
      }
      if (lastAbpfiffState !== "newyear") {
        abpfiffBody.innerHTML = `<div class="cd-status cd-status-gold">Frohes neues Jahr! 🥂</div>`;
        lastAbpfiffState = "newyear";
      }
    } else {
      if (toAnpfiff <= 0) {
        if (lastAnpfiffState !== "live") {
          anpfiffBody.innerHTML = `<div class="cd-status cd-status-live"><span class="live-dot" aria-hidden="true"></span> Das Spiel läuft!</div>`;
          lastAnpfiffState = "live";
        }
      } else {
        lastAnpfiffState = "counting";
        anpfiffBody.innerHTML = renderClockDigits(splitDuration(toAnpfiff));
      }
      lastAbpfiffState = "counting";
      abpfiffBody.innerHTML = renderClockDigits(splitDuration(toAbpfiff));
    }
  };

  updateCountdowns();
  const timerId = window.setInterval(updateCountdowns, 1000);

  const switchBtn = container.querySelector("#switch-guest-btn");
  if (switchBtn && onSwitchGuest) {
    switchBtn.addEventListener("click", onSwitchGuest);
  }

  return () => window.clearInterval(timerId);
}
