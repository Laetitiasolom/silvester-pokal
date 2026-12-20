/**
 * Stadionverpflegung & Spieltag-Info view.
 */
import { isMuted, setMuted, unlockAudio } from "./sound.js";

function buildMapsUrl(query) {
  return `https://maps.google.com/?q=${encodeURIComponent(query || "")}`;
}

export function renderInfoView(container, config, { onReplayIntro }) {
  const menuHtml = (config.menu || [])
    .map(
      (group) => `
      <div class="menu-group">
        <h3 class="gold-text">${group.group}</h3>
        <ul class="menu-list">
          ${(group.items || []).map((item) => `<li>${item}</li>`).join("")}
        </ul>
      </div>
    `
    )
    .join("");

  container.innerHTML = `
    <section class="info-page">
      <div class="card card-accent">
        <span class="pill pill-gold" style="margin-bottom: 10px;">Kulinarik & Infos</span>
        <h1 class="gold-text">Stadionverpflegung</h1>
        <div class="menu-groups">
          ${menuHtml}
        </div>
      </div>

      <div class="card">
        <h2>Spieltag-Info</h2>
        <div class="info-block">
          <span class="ticket-label">Dresscode</span>
          <p>${config.event.dressCode}</p>
        </div>
        <div class="info-block">
          <span class="ticket-label">Adresse</span>
          <p>${config.event.address}</p>
          <a class="btn btn-gold btn-block" href="${buildMapsUrl(config.event.mapsQuery)}" target="_blank" rel="noopener">
            Route öffnen
          </a>
        </div>
        <div class="info-block" style="margin-bottom: 0;">
          <span class="ticket-label">Hinweise</span>
          <p style="margin-bottom: 0;">${config.event.infoText}</p>
        </div>
      </div>

      <div class="card">
        <h2>Als App auf dem iPhone</h2>
        <p class="muted">So hast du dein Ticket immer mit einem Tipp griffbereit:</p>
        <ol class="homescreen-steps">
          <li>Tippe unten in Safari auf das <strong>Teilen-Symbol</strong> (Viereck mit Pfeil nach oben).</li>
          <li>Scrolle etwas nach unten und wähle <strong>„Zum Home-Bildschirm“</strong>.</li>
          <li>Tippe oben rechts auf <strong>„Hinzufügen“</strong>.</li>
        </ol>
      </div>

      <div class="card info-controls">
        <button id="info-mute-btn" class="btn btn-outline btn-block" type="button"></button>
        <button id="replay-intro-btn" class="btn btn-outline btn-block" type="button">
          Stadion-Einlauf nochmal abspielen
        </button>
      </div>
    </section>
  `;

  const muteBtn = container.querySelector("#info-mute-btn");
  const syncMute = () => {
    const muted = isMuted();
    muteBtn.textContent = muted ? "Ton einschalten" : "Ton stummschalten";
  };
  muteBtn.addEventListener("click", () => {
    unlockAudio();
    setMuted(!isMuted());
    syncMute();
    const headerMute = document.getElementById("mute-toggle");
    if (headerMute) headerMute.click(); // keep header icon in sync? Wait—that would toggle twice! Let's dispatch a custom event instead.
  });
  syncMute();

  // Fix: avoid double-toggling by dispatching a sync event
  muteBtn.replaceWith(muteBtn.cloneNode(true));
  const freshMuteBtn = container.querySelector("#info-mute-btn");
  const syncFreshMute = () => {
    freshMuteBtn.textContent = isMuted() ? "Ton einschalten" : "Ton stummschalten";
  };
  freshMuteBtn.addEventListener("click", () => {
    unlockAudio();
    setMuted(!isMuted());
    syncFreshMute();
    window.dispatchEvent(new CustomEvent("pokal:mute-changed"));
  });
  syncFreshMute();

  const replayBtn = container.querySelector("#replay-intro-btn");
  replayBtn.addEventListener("click", () => {
    if (onReplayIntro) onReplayIntro();
  });
}
