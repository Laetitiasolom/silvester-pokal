/**
 * Guest identity ("Wer bist du?") & helper utilities.
 */
import { getItem, setItem, removeItem, STORAGE_KEYS } from "./store.js";

export function getGuestById(config, guestId) {
  if (!guestId || !Array.isArray(config?.guests)) return null;
  return config.guests.find((g) => g.id === guestId) || null;
}

export function getCurrentGuest(config) {
  const id = getItem(STORAGE_KEYS.guestId, null);
  return getGuestById(config, id);
}

export function setCurrentGuestId(guestId) {
  setItem(STORAGE_KEYS.guestId, guestId);
}

export function clearCurrentGuest() {
  removeItem(STORAGE_KEYS.guestId);
}

/**
 * Extract a clean display first name (strips optional "TODO:" prefix).
 */
export function getFirstName(guest) {
  if (!guest?.name) return "Gast";
  const cleaned = guest.name.replace(/^TODO:\s*/i, "").trim();
  if (!cleaned) return "Gast";
  return cleaned.split(/\s+/)[0];
}

export function formatJerseyNumber(num) {
  return String(num ?? 0).padStart(2, "0");
}

/**
 * Render the "Wer bist du?" guest selection screen.
 */
export function renderIdentityView(container, config, { onSelect }) {
  const guestsHtml = config.guests
    .map(
      (g) => `
      <button class="guest-row" type="button" data-guest-id="${g.id}">
        <span class="jersey-badge">#${formatJerseyNumber(g.jerseyNumber)}</span>
        <span class="guest-row-info">
          <span class="guest-row-name">${g.name}</span>
          <span class="guest-row-seat muted">Block ${g.block} · Reihe ${g.reihe} · Platz ${g.platz}</span>
        </span>
        <span class="guest-row-arrow" aria-hidden="true">→</span>
      </button>
    `
    )
    .join("");

  container.innerHTML = `
    <section class="identity-screen">
      <div class="card card-accent">
        <span class="pill pill-gold" style="margin-bottom: 10px;">Stadiontor-Drehkreuz</span>
        <h1 class="gold-text">Wer betritt das Stadion?</h1>
        <p class="muted">Wähle deinen Namen aus, damit wir dein persönliches Ticket und deine Spielerkarte laden können.</p>
      </div>
      <div class="guest-list" role="list">
        ${guestsHtml}
      </div>
    </section>
  `;

  container.querySelectorAll("[data-guest-id]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const id = btn.dataset.guestId;
      setCurrentGuestId(id);
      const guest = getGuestById(config, id);
      if (onSelect) onSelect(guest);
    });
  });
}
