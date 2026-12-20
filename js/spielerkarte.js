/**
 * Spielerkarte: private local sport/role entry, Ersatzbank empty state,
 * and Rote Karte rejection for banned sports (Golf / Fußball / Soccer).
 */
import { getItem, setItem, STORAGE_KEYS } from "./store.js";
import { formatJerseyNumber } from "./identity.js";
import { playWhistle, unlockAudio } from "./sound.js";

function normalizeSportText(text) {
  return String(text || "")
    .toLowerCase()
    .trim()
    .replace(/\s+/g, " ")
    .replace(/ä/g, "ae")
    .replace(/ö/g, "oe")
    .replace(/ü/g, "ue")
    .replace(/ß/g, "ss")
    .replace(/sz/g, "ss");
}

function normalizeVariants(text) {
  const base = normalizeSportText(text);
  // Also allow simple single-vowel umlaut typos (ä->a, ö->o, ü->u)
  const simple = String(text || "")
    .toLowerCase()
    .trim()
    .replace(/\s+/g, " ")
    .replace(/ä/g, "a")
    .replace(/ö/g, "o")
    .replace(/ü/g, "u")
    .replace(/ß/g, "ss")
    .replace(/sz/g, "ss");
  return [base, simple];
}

export function isSportBanned(input, bannedList = []) {
  const inputVariants = normalizeVariants(input);
  if (!inputVariants[0]) return false;

  for (const term of bannedList) {
    const termVariants = normalizeVariants(term);
    for (const iv of inputVariants) {
      for (const tv of termVariants) {
        if (tv && iv.includes(tv)) return true;
      }
    }
  }
  return false;
}

const BENCH_SVG = `
<svg class="bench-svg" viewBox="0 0 220 90" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
  <rect x="20" y="38" width="180" height="10" rx="4" fill="#E2B842" fill-opacity="0.28" stroke="#E2B842" stroke-width="2"/>
  <rect x="20" y="54" width="180" height="12" rx="4" fill="#1E2942" stroke="#94A3B8" stroke-width="2"/>
  <line x1="42" y1="66" x2="42" y2="82" stroke="#94A3B8" stroke-width="4" stroke-linecap="round"/>
  <line x1="178" y1="66" x2="178" y2="82" stroke="#94A3B8" stroke-width="4" stroke-linecap="round"/>
  <line x1="55" y1="22" x2="55" y2="54" stroke="#94A3B8" stroke-width="3" stroke-linecap="round"/>
  <line x1="165" y1="22" x2="165" y2="54" stroke="#94A3B8" stroke-width="3" stroke-linecap="round"/>
  <rect x="30" y="18" width="160" height="12" rx="4" fill="#141C2E" stroke="#94A3B8" stroke-width="2"/>
</svg>
`;

export function renderSpielerkarteView(container, config, guest) {
  let savedSport = getItem(STORAGE_KEYS.sport, "") || "";
  let editing = !savedSport;

  const render = (showRedCard = false) => {
    const empty = !savedSport;

    container.innerHTML = `
      <section class="karte-page">
        <div class="card card-accent">
          <div class="karte-header-row">
            <span class="pill pill-gold">Privat · Nur auf deinem Handy</span>
            <span class="jersey-badge">#${formatJerseyNumber(guest.jerseyNumber)}</span>
          </div>
          <h1 class="gold-text" style="margin-top: 10px;">Deine Spielerkarte</h1>
          <p class="muted" style="margin-bottom: 0;">
            Verrate niemandem dein Kostüm – nur du siehst hier deine Sportart.
          </p>
        </div>

        ${
          showRedCard
            ? `
          <div class="red-card-alert" role="alert" aria-live="assertive">
            <div class="red-card-visual" aria-hidden="true"></div>
            <div>
              <strong>ROTE KARTE!</strong>
              <p>Golf und Fußball? Das spielt ihr eh schon jeden Tag! Rote Karte!</p>
            </div>
          </div>
        `
            : ""
        }

        ${
          empty && !editing
            ? `
          <div class="card bench-card">
            ${BENCH_SVG}
            <h2>Spielerkarte noch leer</h2>
            <p class="muted">Noch kein Trikot? Ab auf die Ersatzbank!</p>
            <button id="karte-start-edit" class="btn btn-gold btn-block" type="button">
              Sportart eintragen
            </button>
          </div>
        `
            : ""
        }

        ${
          !empty && !editing
            ? `
          <div class="player-card-foil">
            <div class="player-card-inner">
              <div class="player-card-top">
                <span class="ticket-label">${config.event.title}</span>
                <span class="ticket-jersey-tag">#${formatJerseyNumber(guest.jerseyNumber)}</span>
              </div>
              <div class="player-card-name">${guest.name}</div>
              <div class="player-card-sport-box">
                <span class="ticket-label">Meine Sportart / Rolle</span>
                <div class="player-card-sport gold-text">${savedSport}</div>
              </div>
              <button id="karte-edit-btn" class="btn btn-outline btn-block" type="button">
                Sportart ändern
              </button>
            </div>
          </div>
        `
            : ""
        }

        ${
          editing
            ? `
          <div class="card ${empty ? "bench-card" : ""}">
            ${
              empty
                ? `
              ${BENCH_SVG}
              <h2>Spielerkarte noch leer</h2>
              <p class="muted">Noch kein Trikot? Ab auf die Ersatzbank!</p>
            `
                : `<h2>Sportart bearbeiten</h2>`
            }
            <form id="karte-form" class="karte-form">
              <label for="sport-input" class="ticket-label">Deine Sportart oder Rolle</label>
              <input
                id="sport-input"
                class="karte-input"
                type="text"
                maxlength="48"
                placeholder="z. B. Boxer, Ballerina, Eishockeyspieler …"
                value="${savedSport.replace(/"/g, "&quot;")}"
                autocomplete="off"
              />
              <div class="ticket-actions-row">
                <button class="btn btn-gold" style="flex: 1;" type="submit">Speichern</button>
                ${
                  !empty
                    ? `<button id="karte-cancel-btn" class="btn btn-outline" type="button">Abbrechen</button>`
                    : ""
                }
              </div>
            </form>
          </div>
        `
            : ""
        }
      </section>
    `;

    const startBtn = container.querySelector("#karte-start-edit");
    if (startBtn) {
      startBtn.addEventListener("click", () => {
        editing = true;
        render(false);
      });
    }

    const editBtn = container.querySelector("#karte-edit-btn");
    if (editBtn) {
      editBtn.addEventListener("click", () => {
        editing = true;
        render(false);
      });
    }

    const cancelBtn = container.querySelector("#karte-cancel-btn");
    if (cancelBtn) {
      cancelBtn.addEventListener("click", () => {
        editing = false;
        render(false);
      });
    }

    const form = container.querySelector("#karte-form");
    if (form) {
      form.addEventListener("submit", (e) => {
        e.preventDefault();
        const inputEl = container.querySelector("#sport-input");
        const val = inputEl.value.trim();

        if (!val) {
          savedSport = "";
          setItem(STORAGE_KEYS.sport, "");
          editing = false;
          render(false);
          return;
        }

        if (isSportBanned(val, config.bannedSports)) {
          unlockAudio();
          playWhistle(0.65);
          render(true);
          return;
        }

        savedSport = val;
        setItem(STORAGE_KEYS.sport, val);
        editing = false;
        render(false);
      });
    }
  };

  render(false);
}
