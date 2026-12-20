/**
 * Spielplan (read-only on phones).
 */

const STATUS_MAP = {
  anstehend: { label: "Anstehend", cls: "chip-upcoming" },
  laeuft: { label: "Läuft", cls: "chip-live", live: true },
  abgepfiffen: { label: "Abgepfiffen", cls: "chip-done" }
};

export function renderSpielplanView(container, config) {
  const games = config.games || [];

  const gamesHtml =
    games.length === 0
      ? `<div class="card"><p class="muted">Noch keine Spiele eingetragen.</p></div>`
      : games
          .map((game) => {
            const st = STATUS_MAP[game.status] || STATUS_MAP.anstehend;
            const modeLabel = game.mode === "einzel" ? "Einzel" : "Doppel";
            return `
              <article class="card game-card">
                <div class="game-card-top">
                  <div class="game-title-wrap">
                    <span class="game-icon" aria-hidden="true">${game.icon || "🏆"}</span>
                    <div>
                      <h2 class="game-name">${game.name}</h2>
                      ${game.time ? `<span class="game-time muted">ca. ${game.time} Uhr</span>` : ""}
                    </div>
                  </div>
                  <span class="status-chip ${st.cls}">
                    ${st.live ? `<span class="live-dot" aria-hidden="true"></span>` : ""}
                    ${st.label}
                  </span>
                </div>
                ${game.description ? `<p class="game-desc muted">${game.description}</p>` : ""}
                <div class="game-meta">
                  <span class="pill">${modeLabel}</span>
                </div>
              </article>
            `;
          })
          .join("");

  container.innerHTML = `
    <section class="spielplan-page">
      <div class="card card-accent">
        <span class="pill pill-gold" style="margin-bottom: 10px;">Turnier-Übersicht</span>
        <h1 class="gold-text">Spielplan</h1>
        <p style="margin-bottom: 6px;">${config.spielplanIntro || ""}</p>
        <p class="muted" style="margin-bottom: 0; font-size: 0.85rem;">
          Die Ergebnisse gibt's auf der großen Anzeigetafel!
        </p>
      </div>

      <div class="games-list">
        ${gamesHtml}
      </div>
    </section>
  `;
}
