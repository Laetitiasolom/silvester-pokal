/**
 * Big-Screen Anzeigetafel logic: fast 2-3 tap score entry, 20-step undo,
 * FLIP row animations, Pokalsieger finale, JSON export/import & two-step reset.
 */
import { CONFIG } from "../data/config.js";
import { validateConfig, getJSON, setJSON, STORAGE_KEYS } from "./store.js";
import { computeTables, getPokalsieger } from "./scoring.js";
import { isMuted, setMuted, unlockAudio, playWhistle, playDrumRoll, playCrowdRoar } from "./sound.js";
import { burstFinale } from "./confetti.js";

const SCHEMA_VERSION = 1;
const MAX_UNDO = 20;

const STATUS_LABELS = {
  anstehend: { label: "Anstehend", cls: "chip-upcoming" },
  laeuft: { label: "Läuft", cls: "chip-live", live: true },
  abgepfiffen: { label: "Abgepfiffen", cls: "chip-done" }
};
const STATUS_CYCLE = ["anstehend", "laeuft", "abgepfiffen"];

function loadState() {
  const saved = getJSON(STORAGE_KEYS.scores, null);
  if (saved && saved.schemaVersion === SCHEMA_VERSION) {
    return {
      schemaVersion: SCHEMA_VERSION,
      results: Array.isArray(saved.results) ? saved.results : [],
      gameStatuses: saved.gameStatuses && typeof saved.gameStatuses === "object" ? saved.gameStatuses : {},
      undoStack: Array.isArray(saved.undoStack) ? saved.undoStack : []
    };
  }
  const initialStatuses = {};
  for (const g of CONFIG.games || []) {
    initialStatuses[g.id] = g.status || "anstehend";
  }
  return {
    schemaVersion: SCHEMA_VERSION,
    results: [],
    gameStatuses: initialStatuses,
    undoStack: []
  };
}

function saveState(state) {
  setJSON(STORAGE_KEYS.scores, state);
}

function pushUndo(state) {
  const snapshot = {
    results: structuredClone(state.results),
    gameStatuses: structuredClone(state.gameStatuses)
  };
  state.undoStack = [...state.undoStack.slice(-(MAX_UNDO - 1)), snapshot];
}

function formatTimeLeft(targetMs) {
  const diff = Math.max(0, Math.floor((targetMs - Date.now()) / 1000));
  if (diff <= 0) return null;
  const d = Math.floor(diff / 86400);
  const h = Math.floor((diff % 86400) / 3600);
  const m = Math.floor((diff % 3600) / 60);
  const s = diff % 60;
  const hms = `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
  return d > 0 ? `${d}T ${hms}` : hms;
}

function init() {
  const root = document.getElementById("sb-root");
  const validation = validateConfig(CONFIG);
  if (!validation.valid) {
    root.innerHTML = `<div class="card error-card"><h2>Konfigurationsfehler</h2><p>${validation.errors.join("<br>")}</p></div>`;
    return;
  }

  let state = loadState();
  let activeTable = "teams"; // "teams" | "einzel"
  let prevRankMap = new Map();

  // Inactivity cursor hide
  let cursorTimer = null;
  const resetCursor = () => {
    document.body.classList.remove("hide-cursor");
    if (cursorTimer) window.clearTimeout(cursorTimer);
    cursorTimer = window.setTimeout(() => {
      if (!document.querySelector(".sb-modal-backdrop, .finale-overlay")) {
        document.body.classList.add("hide-cursor");
      }
    }, 4500);
  };
  window.addEventListener("mousemove", resetCursor);
  window.addEventListener("keydown", resetCursor);
  resetCursor();

  const renderTableRows = (tbody, rows) => {
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const oldTops = new Map();
    if (!reducedMotion) {
      for (const tr of tbody.querySelectorAll("tr[data-row-id]")) {
        oldTops.set(tr.dataset.rowId, tr.getBoundingClientRect().top);
      }
    }

    tbody.innerHTML = rows
      .map((r) => {
        const prevRank = prevRankMap.get(r.id);
        const moved = prevRank !== undefined && prevRank !== r.rank;
        const isLeader = r.rank === 1 && r.played > 0;
        return `
          <tr class="sb-row ${isLeader ? "is-leader" : ""} ${moved ? "is-moved" : ""}" data-row-id="${r.id}">
            <td class="num">${isLeader ? "👑 1" : `${r.rank}.`}</td>
            <td class="sb-name-cell">${r.name}</td>
            <td class="num">${r.played}</td>
            <td class="num">${r.wins}/${r.draws}/${r.losses}</td>
            <td class="num">${r.goalsFor}:${r.goalsAgainst}</td>
            <td class="num">${r.goalDiff > 0 ? `+${r.goalDiff}` : r.goalDiff}</td>
            <td class="num sb-led">${r.points}</td>
          </tr>
        `;
      })
      .join("");

    if (!reducedMotion && oldTops.size > 0) {
      for (const tr of tbody.querySelectorAll("tr[data-row-id]")) {
        const oldTop = oldTops.get(tr.dataset.rowId);
        if (oldTop === undefined) continue;
        const delta = oldTop - tr.getBoundingClientRect().top;
        if (Math.abs(delta) > 2) {
          tr.style.transition = "none";
          tr.style.transform = `translateY(${delta}px)`;
          requestAnimationFrame(() => {
            tr.style.transition = "";
            tr.style.transform = "";
          });
        }
      }
    }

    prevRankMap = new Map(rows.map((r) => [r.id, r.rank]));
  };

  const renderAll = () => {
    const { teamsTable, einzelTable } = computeTables(CONFIG, state.results);
    const rows = activeTable === "teams" ? teamsTable : einzelTable;

    const tbody = document.getElementById("sb-tbody");
    if (tbody) renderTableRows(tbody, rows);

    const teamsTab = document.getElementById("tab-teams");
    const einzelTab = document.getElementById("tab-einzel");
    if (teamsTab) {
      teamsTab.classList.toggle("is-active", activeTable === "teams");
      teamsTab.setAttribute("aria-selected", String(activeTable === "teams"));
    }
    if (einzelTab) {
      einzelTab.classList.toggle("is-active", activeTable === "einzel");
      einzelTab.setAttribute("aria-selected", String(activeTable === "einzel"));
    }

    const undoBtn = document.getElementById("undo-btn");
    if (undoBtn) {
      undoBtn.disabled = state.undoStack.length === 0;
      undoBtn.textContent = `Rückgängig (${state.undoStack.length})`;
    }

    // Games list
    const gamesEl = document.getElementById("sb-games-list");
    if (gamesEl) {
      gamesEl.innerHTML = (CONFIG.games || [])
        .map((g) => {
          const stKey = state.gameStatuses[g.id] || g.status || "anstehend";
          const st = STATUS_LABELS[stKey] || STATUS_LABELS.anstehend;
          const count = state.results.filter((r) => r.gameId === g.id).length;
          return `
            <div class="sb-game-item">
              <div class="sb-game-main">
                <span style="font-size:1.5rem;" aria-hidden="true">${g.icon || "🏆"}</span>
                <div>
                  <div style="font-weight:800;">${g.name}</div>
                  <div class="muted" style="font-size:0.78rem;">
                    ${g.mode === "einzel" ? "Einzel" : "Doppel"} · ${count} ${count === 1 ? "Ergebnis" : "Ergebnisse"}
                  </div>
                </div>
              </div>
              <div class="sb-game-actions">
                <button class="status-chip ${st.cls}" type="button" data-cycle-game="${g.id}" title="Status wechseln">
                  ${st.live ? `<span class="live-dot" aria-hidden="true"></span>` : ""}
                  ${st.label}
                </button>
                <button class="sb-btn sb-btn-gold" type="button" data-enter-game="${g.id}">
                  + Ergebnis
                </button>
              </div>
            </div>
          `;
        })
        .join("");

      gamesEl.querySelectorAll("[data-cycle-game]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const id = btn.dataset.cycleGame;
          pushUndo(state);
          const cur = state.gameStatuses[id] || "anstehend";
          const next = STATUS_CYCLE[(STATUS_CYCLE.indexOf(cur) + 1) % STATUS_CYCLE.length];
          state.gameStatuses[id] = next;
          saveState(state);
          // Escape key closes open scoreboard modals
  window.addEventListener("keydown", (e) => {
    if (e.key !== "Escape") return;
    const modal = document.querySelector(".sb-modal-backdrop, .finale-overlay");
    if (modal) modal.remove();
  });

  renderAll();
        });
      });

      gamesEl.querySelectorAll("[data-enter-game]").forEach((btn) => {
        btn.addEventListener("click", () => openScoreModal(btn.dataset.enterGame));
      });
    }

    // Recent results
    const recentEl = document.getElementById("sb-recent-list");
    if (recentEl) {
      const nameById = new Map([
        ...CONFIG.teams.map((t) => [t.id, t.name]),
        ...CONFIG.guests.map((g) => [g.id, g.name])
      ]);
      const gameById = new Map(CONFIG.games.map((g) => [g.id, g.name]));
      const recent = [...state.results].reverse().slice(0, 8);
      recentEl.innerHTML =
        recent.length === 0
          ? `<div class="muted">Noch keine Ergebnisse eingetragen.</div>`
          : recent
              .map((r) => {
                const a = nameById.get(r.sideA) || r.sideA;
                const b = nameById.get(r.sideB) || r.sideB;
                const scoreText =
                  typeof r.scoreA === "number" && typeof r.scoreB === "number"
                    ? `${r.scoreA}:${r.scoreB}`
                    : r.outcome === "A"
                      ? `Sieg ${a}`
                      : r.outcome === "B"
                        ? `Sieg ${b}`
                        : "Unentschieden";
                return `
                  <div class="sb-recent-item">
                    <span><strong>${gameById.get(r.gameId) || r.gameId}:</strong> ${a} vs ${b}</span>
                    <span class="sb-led">${scoreText}</span>
                  </div>
                `;
              })
              .join("");
    }
  };

  const openScoreModal = (gameId) => {
    const game = CONFIG.games.find((g) => g.id === gameId);
    if (!game) return;
    const isEinzel = game.mode === "einzel";
    const sides = isEinzel ? CONFIG.guests : CONFIG.teams;

    let sideA = sides[0]?.id || "";
    let sideB = sides[1]?.id || "";
    let scoreA = 0;
    let scoreB = 0;
    let useScores = true;
    let directOutcome = "A";

    const backdrop = document.createElement("div");
    backdrop.className = "sb-modal-backdrop";
    backdrop.setAttribute("role", "dialog");
    backdrop.setAttribute("aria-modal", "true");

    const drawModal = () => {
      backdrop.innerHTML = `
        <div class="sb-modal">
          <div style="display:flex;justify-content:space-between;align-items:center;">
            <h2 class="gold-text" style="margin:0;">${game.icon || "🏆"} ${game.name} (${isEinzel ? "Einzel" : "Doppel"})</h2>
            <button id="modal-close" class="sb-btn" type="button">Schließen</button>
          </div>

          <div class="sb-sides-grid">
            <div>
              <div class="ticket-label" style="margin-bottom:8px;">Seite A</div>
              <div class="sb-picker-list">
                ${sides
                  .map(
                    (s) =>
                      `<button type="button" class="sb-pick-btn ${s.id === sideA ? "is-selected" : ""}" data-pick-a="${s.id}">${s.name}</button>`
                  )
                  .join("")}
              </div>
            </div>
            <div>
              <div class="ticket-label" style="margin-bottom:8px;">Seite B</div>
              <div class="sb-picker-list">
                ${sides
                  .map(
                    (s) =>
                      `<button type="button" class="sb-pick-btn ${s.id === sideB ? "is-selected" : ""}" data-pick-b="${s.id}">${s.name}</button>`
                  )
                  .join("")}
              </div>
            </div>
          </div>

          <div class="sb-score-row">
            <div class="sb-stepper">
              <button type="button" class="sb-step-btn" id="a-minus">−</button>
              <span class="sb-led sb-step-val" id="a-val">${scoreA}</span>
              <button type="button" class="sb-step-btn" id="a-plus">+</button>
            </div>
            <span class="muted" style="font-weight:800;">VS</span>
            <div class="sb-stepper">
              <button type="button" class="sb-step-btn" id="b-minus">−</button>
              <span class="sb-led sb-step-val" id="b-val">${scoreB}</span>
              <button type="button" class="sb-step-btn" id="b-plus">+</button>
            </div>
          </div>

          <div class="sb-outcome-row">
            <button type="button" class="sb-pick-btn ${!useScores && directOutcome === "A" ? "is-selected" : ""}" id="win-a">Sieg A</button>
            <button type="button" class="sb-pick-btn ${!useScores && directOutcome === "draw" ? "is-selected" : ""}" id="win-draw">Unentschieden</button>
            <button type="button" class="sb-pick-btn ${!useScores && directOutcome === "B" ? "is-selected" : ""}" id="win-b">Sieg B</button>
          </div>

          <div id="modal-err" class="muted" style="color:#fecdd3;"></div>

          <button id="save-result-btn" class="sb-btn sb-btn-gold sb-btn-lg" type="button">
            Abpfiff & Speichern
          </button>
        </div>
      `;

      backdrop.querySelector("#modal-close").addEventListener("click", () => backdrop.remove());
      backdrop.querySelectorAll("[data-pick-a]").forEach((b) =>
        b.addEventListener("click", () => {
          sideA = b.dataset.pickA;
          drawModal();
        })
      );
      backdrop.querySelectorAll("[data-pick-b]").forEach((b) =>
        b.addEventListener("click", () => {
          sideB = b.dataset.pickB;
          drawModal();
        })
      );
      backdrop.querySelector("#a-minus").addEventListener("click", () => {
        useScores = true;
        scoreA = Math.max(0, scoreA - 1);
        drawModal();
      });
      backdrop.querySelector("#a-plus").addEventListener("click", () => {
        useScores = true;
        scoreA += 1;
        drawModal();
      });
      backdrop.querySelector("#b-minus").addEventListener("click", () => {
        useScores = true;
        scoreB = Math.max(0, scoreB - 1);
        drawModal();
      });
      backdrop.querySelector("#b-plus").addEventListener("click", () => {
        useScores = true;
        scoreB += 1;
        drawModal();
      });
      backdrop.querySelector("#win-a").addEventListener("click", () => {
        useScores = false;
        directOutcome = "A";
        drawModal();
      });
      backdrop.querySelector("#win-draw").addEventListener("click", () => {
        useScores = false;
        directOutcome = "draw";
        drawModal();
      });
      backdrop.querySelector("#win-b").addEventListener("click", () => {
        useScores = false;
        directOutcome = "B";
        drawModal();
      });
      backdrop.querySelector("#save-result-btn").addEventListener("click", () => {
        if (!sideA || !sideB || sideA === sideB) {
          backdrop.querySelector("#modal-err").textContent = "Bitte zwei unterschiedliche Seiten wählen.";
          return;
        }
        pushUndo(state);
        state.results.push({
          id: `r_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          gameId,
          sideA,
          sideB,
          scoreA: useScores ? scoreA : null,
          scoreB: useScores ? scoreB : null,
          outcome: useScores ? null : directOutcome
        });
        state.gameStatuses[gameId] = "abgepfiffen";
        saveState(state);
        backdrop.remove();
        // Escape key closes open scoreboard modals
  window.addEventListener("keydown", (e) => {
    if (e.key !== "Escape") return;
    const modal = document.querySelector(".sb-modal-backdrop, .finale-overlay");
    if (modal) modal.remove();
  });

  renderAll();
      });
    };

    document.body.appendChild(backdrop);
    drawModal();
  };

  const openPokalsiegerFinale = () => {
    const confirmBackdrop = document.createElement("div");
    confirmBackdrop.className = "sb-modal-backdrop";
    confirmBackdrop.innerHTML = `
      <div class="sb-modal" style="max-width:520px;text-align:center;">
        <h2 class="gold-text">Pokalsieger küren?</h2>
        <p class="muted">Bereit für das große Finale auf der Leinwand?</p>
        <div style="display:flex;gap:12px;">
          <button id="cancel-finale" class="sb-btn" style="flex:1;" type="button">Abbrechen</button>
          <button id="start-finale" class="sb-btn sb-btn-gold" style="flex:1;" type="button">Jetzt küren!</button>
        </div>
      </div>
    `;
    document.body.appendChild(confirmBackdrop);
    confirmBackdrop.querySelector("#cancel-finale").addEventListener("click", () => confirmBackdrop.remove());
    confirmBackdrop.querySelector("#start-finale").addEventListener("click", () => {
      confirmBackdrop.remove();
      unlockAudio();
      playDrumRoll(1.5);

      const { teamsTable, einzelTable } = computeTables(CONFIG, state.results);
      const teamWin = getPokalsieger(teamsTable);
      const einzelWin = getPokalsieger(einzelTable);

      const overlay = document.createElement("div");
      overlay.className = "finale-overlay";
      overlay.innerHTML = `
        <div class="finale-trophy" aria-hidden="true">🏆</div>
        <h1 class="gold-text" style="font-size:2.6rem;">POKALSIEGER 2026</h1>
        <p id="finale-sub" class="muted" style="font-size:1.2rem;">Trommelwirbel …</p>
        <div id="finale-cards" class="finale-cards hidden">
          <div class="card card-accent">
            <span class="pill pill-gold">${teamWin.isTie ? "Geteilter Team-Pokalsieger" : "Team-Pokalsieger"}</span>
            <div class="finale-winner-name gold-text">
              ${teamWin.winners.length ? teamWin.winners.map((w) => w.name).join(" & ") : "Noch offen"}
            </div>
            <div class="muted">${teamWin.isTie ? "Zeit für die Verlängerung!" : `${teamWin.winners[0]?.points ?? 0} Punkte`}</div>
          </div>
          <div class="card card-accent">
            <span class="pill pill-gold">${einzelWin.isTie ? "Geteilter Einzel-Pokalsieger" : "Einzel-Pokalsieger"}</span>
            <div class="finale-winner-name gold-text">
              ${einzelWin.winners.length ? einzelWin.winners.map((w) => w.name).join(" & ") : "Noch offen"}
            </div>
            <div class="muted">${einzelWin.isTie ? "Zeit für die Verlängerung!" : `${einzelWin.winners[0]?.points ?? 0} Punkte`}</div>
          </div>
        </div>
        <button id="close-finale" class="sb-btn" type="button">Zurück zur Tabelle</button>
      `;
      document.body.appendChild(overlay);

      const revealTimer = window.setTimeout(() => {
        playWhistle(0.5);
        playCrowdRoar(3.2);
        burstFinale();
        overlay.querySelector("#finale-sub").textContent = "Herzlichen Glückwunsch an die Champions!";
        overlay.querySelector("#finale-cards").classList.remove("hidden");
      }, 1500);

      overlay.querySelector("#close-finale").addEventListener("click", () => {
        window.clearTimeout(revealTimer);
        overlay.remove();
      });
    });
  };

  root.innerHTML = `
    <header class="sb-header">
      <div class="sb-brand">
        <span style="font-size:2rem;" aria-hidden="true">🏆</span>
        <div>
          <h1 class="gold-text">${CONFIG.event.title}</h1>
          <div class="sb-brand-sub">${CONFIG.event.subtitle} · ANZEIGETAFEL</div>
        </div>
      </div>

      <div class="sb-countdown-box">
        <span class="sb-cd-label">Abpfiff 2026</span>
        <span id="sb-countdown" class="sb-led sb-cd-digits">--:--:--</span>
      </div>

      <div class="sb-toolbar">
        <button id="sb-mute-btn" class="sb-btn" type="button">Ton</button>
        <button id="sb-fullscreen-btn" class="sb-btn" type="button">Vollbild</button>
        <button id="sb-export-btn" class="sb-btn" type="button">Export</button>
        <label class="sb-btn" style="cursor:pointer;">
          Import <input id="sb-import-input" type="file" accept=".json,application/json" class="sr-only" />
        </label>
        <button id="sb-reset-btn" class="sb-btn sb-btn-danger" type="button">Zurücksetzen</button>
      </div>
    </header>

    <main class="sb-grid">
      <section class="card card-accent">
        <div class="sb-table-header">
          <div class="sb-switch" role="tablist" aria-label="Tabellenansicht">
            <button id="tab-teams" class="sb-switch-btn is-active" type="button" role="tab">Teams-Tabelle</button>
            <button id="tab-einzel" class="sb-switch-btn" type="button" role="tab">Einzel-Tabelle</button>
          </div>
          <span class="pill pill-gold">Tabellenführer = 👑</span>
        </div>

        <table class="sb-table">
          <thead>
            <tr>
              <th class="num">Platz</th>
              <th>Name</th>
              <th class="num">Sp</th>
              <th class="num">S/U/N</th>
              <th class="num">Tore</th>
              <th class="num">Diff</th>
              <th class="num">Pkt</th>
            </tr>
          </thead>
          <tbody id="sb-tbody"></tbody>
        </table>
      </section>

      <aside class="sb-side">
        <section class="card">
          <h2 class="gold-text">Spiele & Ergebnisse</h2>
          <div id="sb-games-list" class="sb-games-list"></div>
        </section>

        <div class="sb-side-actions">
          <button id="undo-btn" class="sb-btn sb-btn-lg" type="button">Rückgängig (0)</button>
          <button id="finale-btn" class="sb-btn sb-btn-gold sb-btn-lg" type="button">🏆 Pokalsieger küren</button>
        </div>

        <section class="card">
          <h3>Letzte Ergebnisse</h3>
          <div id="sb-recent-list" class="sb-recent-list"></div>
        </section>
      </aside>
    </main>
  `;

  // Countdown tick
  const abpfiffMs = Date.parse(CONFIG.event.abpfiff);
  const cdEl = document.getElementById("sb-countdown");
  const updateCd = () => {
    const left = formatTimeLeft(abpfiffMs);
    cdEl.textContent = left || "FROHES NEUES!";
  };
  updateCd();
  window.setInterval(updateCd, 1000);

  // Switch table
  document.getElementById("tab-teams").addEventListener("click", () => {
    activeTable = "teams";
    prevRankMap.clear();
    // Escape key closes open scoreboard modals
  window.addEventListener("keydown", (e) => {
    if (e.key !== "Escape") return;
    const modal = document.querySelector(".sb-modal-backdrop, .finale-overlay");
    if (modal) modal.remove();
  });

  renderAll();
  });
  document.getElementById("tab-einzel").addEventListener("click", () => {
    activeTable = "einzel";
    prevRankMap.clear();
    // Escape key closes open scoreboard modals
  window.addEventListener("keydown", (e) => {
    if (e.key !== "Escape") return;
    const modal = document.querySelector(".sb-modal-backdrop, .finale-overlay");
    if (modal) modal.remove();
  });

  renderAll();
  });

  // Undo
  document.getElementById("undo-btn").addEventListener("click", () => {
    if (state.undoStack.length === 0) return;
    const prev = state.undoStack.pop();
    state.results = prev.results;
    state.gameStatuses = prev.gameStatuses;
    saveState(state);
    // Escape key closes open scoreboard modals
  window.addEventListener("keydown", (e) => {
    if (e.key !== "Escape") return;
    const modal = document.querySelector(".sb-modal-backdrop, .finale-overlay");
    if (modal) modal.remove();
  });

  renderAll();
  });

  // Mute
  const muteBtn = document.getElementById("sb-mute-btn");
  const syncMute = () => {
    muteBtn.textContent = isMuted() ? "Ton: Aus" : "Ton: An";
  };
  muteBtn.addEventListener("click", () => {
    unlockAudio();
    setMuted(!isMuted());
    syncMute();
  });
  syncMute();

  // Fullscreen
  document.getElementById("sb-fullscreen-btn").addEventListener("click", () => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen?.().catch(() => {});
    } else {
      document.exitFullscreen?.().catch(() => {});
    }
  });

  // Export JSON
  document.getElementById("sb-export-btn").addEventListener("click", () => {
    const blob = new Blob([JSON.stringify(state, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "silvester-pokal-ergebnisse.json";
    a.click();
    URL.revokeObjectURL(url);
  });

  // Import JSON
  document.getElementById("sb-import-input").addEventListener("change", async (e) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    try {
      const parsed = JSON.parse(await file.text());
      if (!parsed || !Array.isArray(parsed.results)) {
        window.alert("Ungültige Backup-Datei.");
        return;
      }
      if (!window.confirm("Aktuelle Ergebnisse mit dieser Backup-Datei überschreiben?")) return;
      pushUndo(state);
      state.results = parsed.results;
      if (parsed.gameStatuses && typeof parsed.gameStatuses === "object") {
        state.gameStatuses = parsed.gameStatuses;
      }
      saveState(state);
      // Escape key closes open scoreboard modals
  window.addEventListener("keydown", (e) => {
    if (e.key !== "Escape") return;
    const modal = document.querySelector(".sb-modal-backdrop, .finale-overlay");
    if (modal) modal.remove();
  });

  renderAll();
    } catch {
      window.alert("Datei konnte nicht gelesen werden.");
    }
  });

  // Two-step Reset
  document.getElementById("sb-reset-btn").addEventListener("click", () => {
    if (!window.confirm("Wirklich ALLE Ergebnisse zurücksetzen?")) return;
    if (!window.confirm("Bist du sicher? Alle eingetragenen Punkte gehen verloren!")) return;
    pushUndo(state);
    state.results = [];
    for (const g of CONFIG.games || []) {
      state.gameStatuses[g.id] = g.status || "anstehend";
    }
    saveState(state);
    // Escape key closes open scoreboard modals
  window.addEventListener("keydown", (e) => {
    if (e.key !== "Escape") return;
    const modal = document.querySelector(".sb-modal-backdrop, .finale-overlay");
    if (modal) modal.remove();
  });

  renderAll();
  });

  document.getElementById("finale-btn").addEventListener("click", openPokalsiegerFinale);

  // Escape key closes open scoreboard modals
  window.addEventListener("keydown", (e) => {
    if (e.key !== "Escape") return;
    const modal = document.querySelector(".sb-modal-backdrop, .finale-overlay");
    if (modal) modal.remove();
  });

  renderAll();
}

document.addEventListener("DOMContentLoaded", init);
