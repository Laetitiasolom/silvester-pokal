/**
 * Aufstellung ("Startelf"): 8 guests in a formation layout, all costumes secret.
 */
import { formatJerseyNumber } from "./identity.js";

export function renderAufstellungView(container, config, currentGuest) {
  const guests = config.guests || [];
  const rows = [
    guests.slice(0, 2),
    guests.slice(2, 5),
    guests.slice(5, 8)
  ].filter((r) => r.length > 0);

  const renderTile = (g) => {
    const isMe = currentGuest && g.id === currentGuest.id;
    return `
      <div class="pitch-player ${isMe ? "is-me" : ""}">
        <div class="pitch-jersey">#${formatJerseyNumber(g.jerseyNumber)}</div>
        <div class="pitch-name">${g.name}</div>
        <div class="pitch-secret">
          <span aria-hidden="true">🔒</span> Trikot: streng geheim
        </div>
        ${isMe ? `<span class="pill pill-gold" style="margin-top:4px;">Du</span>` : ""}
      </div>
    `;
  };

  const sub = config.auswechselspieler;
  const subHtml =
    sub && sub.name
      ? `
    <div class="card">
      <span class="pill" style="margin-bottom: 8px;">Auswechselspieler</span>
      <h3>${sub.name}</h3>
      ${sub.note ? `<p class="muted" style="margin-bottom:0;">${sub.note}</p>` : ""}
    </div>
  `
      : "";

  container.innerHTML = `
    <section class="aufstellung-page">
      <div class="card card-accent">
        <span class="pill pill-gold" style="margin-bottom: 10px;">Kader 2026</span>
        <h1 class="gold-text">Die Startelf</h1>
        <p class="muted" style="margin-bottom: 0;">
          Alle 8 Top-Athleten auf dem Platz – die Auflösung folgt live im Stadion!
        </p>
      </div>

      <div class="pitch-board">
        <div class="pitch-lines" aria-hidden="true">
          <div class="pitch-circle"></div>
          <div class="pitch-halfway"></div>
        </div>
        <div class="pitch-rows">
          ${rows
            .map((row) => `<div class="pitch-row">${row.map(renderTile).join("")}</div>`)
            .join("")}
        </div>
      </div>

      ${subHtml}
    </section>
  `;
}
