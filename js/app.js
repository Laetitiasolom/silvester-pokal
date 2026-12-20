import { CONFIG } from "../data/config.js";
import { validateConfig, isStorageBlocked, getItem, setItem, STORAGE_KEYS } from "./store.js";
import { getCurrentGuest, clearCurrentGuest, renderIdentityView } from "./identity.js";
import { renderLobbyView } from "./countdown.js";
import { renderTicketView } from "./ticket.js";
import { renderSpielerkarteView } from "./spielerkarte.js";
import { renderAufstellungView } from "./aufstellung.js";
import { renderSpielplanView } from "./spielplan.js";
import { renderInfoView } from "./info.js";
import { isMuted, setMuted, unlockAudio, playCrowdMurmur, stopCrowdMurmur } from "./sound.js";

const ROUTES = ["lobby", "ticket", "karte", "aufstellung", "spielplan", "info"];
let activeCleanup = null;

function getRouteFromHash() {
  const raw = window.location.hash.replace(/^#\/?/, "").trim().toLowerCase();
  return ROUTES.includes(raw) ? raw : "lobby";
}

function updateTabBar(activeRoute, hideTabBar = false) {
  const tabbar = document.querySelector(".tabbar");
  if (tabbar) tabbar.classList.toggle("hidden", hideTabBar);

  const links = document.querySelectorAll(".tab-link");
  for (const link of links) {
    const route = link.dataset.route;
    const active = route === activeRoute;
    link.classList.toggle("is-active", active);
    if (active) {
      link.setAttribute("aria-current", "page");
    } else {
      link.removeAttribute("aria-current");
    }
  }
}

function renderConfigError(mainEl, errors) {
  console.error("[SILVESTER-POKAL] Fehler in data/config.js:", errors);
  mainEl.innerHTML = `
    <section class="card error-card" role="alert">
      <h2>Konfigurationsfehler</h2>
      <p>In <code>data/config.js</code> stimmt etwas noch nicht:</p>
      <ul>
        ${errors.map((e) => `<li>${e}</li>`).join("")}
      </ul>
      <p class="muted">Details stehen in der Browser-Konsole.</p>
    </section>
  `;
}

function renderRoutePlaceholder(mainEl, route, guest) {
  const titles = {
    ticket: "Dein Final-Ticket",
    karte: "Spielerkarte",
    aufstellung: "Startelf",
    spielplan: "Spielplan",
    info: "Stadionverpflegung & Info"
  };

  mainEl.innerHTML = `
    <section class="card card-accent">
      <span class="pill pill-gold" style="margin-bottom: 10px;">${guest ? guest.name : "Stadion"}</span>
      <h1 class="gold-text">${titles[route] || "Stadion"}</h1>
      <p class="muted">Folgt in der nächsten Phase. Route: <code>#/${route}</code></p>
    </section>
  `;
}

function setupMuteButton() {
  const btn = document.getElementById("mute-toggle");
  if (!btn) return;
  const sync = () => {
    const muted = isMuted();
    btn.setAttribute("aria-pressed", String(muted));
    btn.setAttribute("aria-label", muted ? "Ton einschalten" : "Ton stummschalten");
    btn.innerHTML = muted
      ? `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M11 5L6 9H2v6h4l5 4V5z"/><line x1="23" y1="9" x2="17" y2="15"/><line x1="17" y1="9" x2="23" y2="15"/></svg>`
      : `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M11 5L6 9H2v6h4l5 4V5z"/><path d="M15.54 8.46a5 5 0 0 1 0 7.07"/><path d="M19.07 4.93a10 10 0 0 1 0 14.14"/></svg>`;
  };
  btn.addEventListener("click", () => {
    unlockAudio();
    setMuted(!isMuted());
    sync();
  });
  window.addEventListener("pokal:mute-changed", sync);
  sync();
}

/**
 * First-visit Eingangstor intro gate (unlocks iOS Web Audio on tap).
 */
export function showIntroGate(onDone) {
  const existing = document.getElementById("intro-gate");
  if (existing) existing.remove();

  const gate = document.createElement("div");
  gate.id = "intro-gate";
  gate.className = "intro-gate";
  gate.setAttribute("role", "dialog");
  gate.setAttribute("aria-modal", "true");
  gate.setAttribute("aria-label", "Stadion-Eingang");

  gate.innerHTML = `
    <div class="intro-lights" aria-hidden="true"></div>
    <button id="intro-skip-btn" class="intro-skip" type="button">Überspringen</button>
    <div class="intro-content">
      <span class="pill pill-gold">31.12.2026 · Pokalabend</span>
      <h1 class="intro-title gold-text">${CONFIG.event.title}</h1>
      <div class="intro-sub">${CONFIG.event.subtitle}</div>
      <div id="intro-stage">
        <button id="intro-enter-btn" class="btn btn-gold btn-block" type="button">
          Tippen zum Betreten
        </button>
      </div>
      <p id="intro-walk-msg" class="intro-walk-text muted">
        Das Flutlicht geht an … Willkommen im Stadion!
      </p>
    </div>
  `;

  document.body.appendChild(gate);

  let walkTimer = null;
  const finish = () => {
    if (walkTimer) window.clearTimeout(walkTimer);
    stopCrowdMurmur();
    setItem(STORAGE_KEYS.introSeen, "true");
    gate.remove();
    if (onDone) onDone();
  };

  gate.querySelector("#intro-skip-btn").addEventListener("click", () => {
    unlockAudio();
    finish();
  });

  gate.querySelector("#intro-enter-btn").addEventListener("click", () => {
    unlockAudio();
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reducedMotion) {
      finish();
      return;
    }
    playCrowdMurmur(5.5);
    gate.classList.add("is-walking");
    const stage = gate.querySelector("#intro-stage");
    stage.innerHTML = `<span class="pill pill-gold">Einlauf ins Stadion …</span>`;
    walkTimer = window.setTimeout(finish, 4800);
  });
}

function init() {
  const titleEl = document.getElementById("header-title");
  const subEl = document.getElementById("header-subtitle");
  const mainEl = document.getElementById("app-main");
  const storageBanner = document.getElementById("storage-banner");

  const validation = validateConfig(CONFIG);
  if (!validation.valid) {
    renderConfigError(mainEl, validation.errors);
    return;
  }

  if (titleEl) titleEl.textContent = CONFIG.event.title;
  if (subEl) subEl.textContent = CONFIG.event.subtitle;

  setupMuteButton();

  const render = () => {
    if (activeCleanup) {
      activeCleanup();
      activeCleanup = null;
    }

    if (storageBanner) {
      storageBanner.classList.toggle("hidden", !isStorageBlocked());
    }

    const route = getRouteFromHash();
    const guest = getCurrentGuest(CONFIG);

    if (!guest) {
      updateTabBar(route, true);
      renderIdentityView(mainEl, CONFIG, {
        onSelect: () => render()
      });
      return;
    }

    updateTabBar(route, false);

    if (route === "lobby") {
      activeCleanup = renderLobbyView(mainEl, CONFIG, guest, {
        onSwitchGuest: () => {
          clearCurrentGuest();
          render();
        }
      });
    } else if (route === "ticket") {
      activeCleanup = renderTicketView(mainEl, CONFIG, guest);
    } else if (route === "karte") {
      renderSpielerkarteView(mainEl, CONFIG, guest);
    } else if (route === "aufstellung") {
      renderAufstellungView(mainEl, CONFIG, guest);
    } else if (route === "spielplan") {
      renderSpielplanView(mainEl, CONFIG);
    } else if (route === "info") {
      renderInfoView(mainEl, CONFIG, {
        onReplayIntro: () => showIntroGate(() => render())
      });
    } else {
      renderRoutePlaceholder(mainEl, route, guest);
    }
  };

  window.addEventListener("hashchange", render);

  const startApp = () => {
    if (!window.location.hash) {
      window.location.hash = "#/lobby";
    } else {
      render();
    }
  };

  const introSeen = getItem(STORAGE_KEYS.introSeen) === "true";
  if (!introSeen) {
    showIntroGate(startApp);
  } else {
    startApp();
  }
}

document.addEventListener("DOMContentLoaded", init);
