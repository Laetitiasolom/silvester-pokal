/**
 * Ticket view: 3D flip, DeviceOrientation shimmer, QR + rotating ring,
 * swipe-to-enter slider + accessible tap button, whistle, confetti & stamp.
 */
import { generateQrSvg } from "../vendor/qr.js";
import { getFirstName, formatJerseyNumber } from "./identity.js";
import { playWhistle, playPop, unlockAudio } from "./sound.js";
import { burstEntry } from "./confetti.js";

function buildMapsUrl(query) {
  return `https://maps.google.com/?q=${encodeURIComponent(query || "")}`;
}

export function renderTicketView(container, config, guest) {
  const firstName = getFirstName(guest);
  const qrPayload = `silvesterpokal2026:${guest.id}`;
  const qrSvg = generateQrSvg(qrPayload);
  const needsOrientationPerm =
    typeof window.DeviceOrientationEvent !== "undefined" &&
    typeof window.DeviceOrientationEvent.requestPermission === "function";

  container.innerHTML = `
    <section class="ticket-page is-auto-shimmer">
      <div class="ticket-stage">
        <div class="ticket-flipper" id="ticket-flipper">
          <!-- FRONT -->
          <div class="ticket-face ticket-face-front" id="ticket-front">
            <div class="ticket-inner">
              <div class="ticket-top-row">
                <div>
                  <div class="ticket-event-title gold-text">${config.event.title}</div>
                  <div class="ticket-event-sub">${config.event.subtitle} · EINLASS</div>
                </div>
                <span class="ticket-jersey-tag">#${formatJerseyNumber(guest.jerseyNumber)}</span>
              </div>

              <div class="ticket-guest-block">
                <div class="ticket-label">Stadiongast</div>
                <div class="ticket-guest-name">${guest.name}</div>
              </div>

              <div class="ticket-meta-grid">
                <div class="ticket-meta-cell">
                  <span class="ticket-label">Block</span>
                  <span class="ticket-meta-val">${guest.block}</span>
                </div>
                <div class="ticket-meta-cell">
                  <span class="ticket-label">Reihe</span>
                  <span class="ticket-meta-val">${guest.reihe}</span>
                </div>
                <div class="ticket-meta-cell">
                  <span class="ticket-label">Platz</span>
                  <span class="ticket-meta-val">${guest.platz}</span>
                </div>
              </div>

              <div class="ticket-time-row">
                <span>Datum: <strong>${config.event.dateLabel}</strong></span>
                <span>Anpfiff: <strong>${config.event.anpfiffLabel}</strong></span>
              </div>

              <div class="ticket-divider" aria-hidden="true">
                <div class="ticket-divider-line"></div>
              </div>

              <div class="ticket-qr-wrap">
                <div class="qr-ring-box">
                  <div class="qr-rotating-ring" aria-hidden="true"></div>
                  <div class="qr-code-box">${qrSvg}</div>
                </div>
                <span class="qr-status">
                  <span class="live-dot" aria-hidden="true"></span>
                  Code aktualisiert
                </span>
              </div>

              <button id="flip-to-back-btn" class="ticket-flip-btn" type="button">
                Rückseite ↻
              </button>

              <div id="entry-stamp" class="entry-stamp" role="status" aria-live="polite">
                EINLASS GEWÄHRT
              </div>
            </div>
          </div>

          <!-- BACK -->
          <div class="ticket-face ticket-face-back" id="ticket-back">
            <div class="ticket-inner">
              <div class="ticket-top-row">
                <div>
                  <div class="ticket-event-title gold-text">SPIELTAG-INFO</div>
                  <div class="ticket-event-sub">${config.event.title}</div>
                </div>
                <button id="flip-to-front-btn" class="ticket-flip-btn" type="button">
                  Vorderseite ↻
                </button>
              </div>

              <div class="ticket-back-body">
                <div class="ticket-back-section">
                  <span class="ticket-label">Dresscode</span>
                  <p>${config.event.dressCode}</p>
                </div>

                <div class="ticket-back-section">
                  <span class="ticket-label">Stadion-Adresse</span>
                  <p>${config.event.address}</p>
                  <div style="margin-top: 10px;">
                    <a class="btn btn-outline btn-block" href="${buildMapsUrl(config.event.mapsQuery)}" target="_blank" rel="noopener">
                      Route öffnen
                    </a>
                  </div>
                </div>

                <div class="ticket-back-section">
                  <span class="ticket-label">Hinweis</span>
                  <p>${config.event.infoText}</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div class="swipe-controls">
        <div class="swipe-track" id="swipe-track">
          <div class="swipe-thumb" id="swipe-thumb" role="slider" aria-label="Zum Einlass wischen" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0" tabindex="0">
            →
          </div>
          <span class="swipe-track-label">Zum Einlass wischen</span>
        </div>

        <div class="ticket-actions-row">
          <button id="tap-enter-btn" class="btn btn-gold" style="flex: 1;" type="button">
            Einlass
          </button>
          <button id="reset-entry-btn" class="btn btn-outline hidden" type="button">
            Zurücksetzen
          </button>
          ${
            needsOrientationPerm
              ? `<button id="glanz-btn" class="btn btn-outline" type="button">Glanz aktivieren</button>`
              : ""
          }
        </div>

        <p id="entry-greeting" class="entry-greeting hidden" aria-live="polite"></p>
      </div>
    </section>
  `;

  const pageEl = container.querySelector(".ticket-page");
  const flipper = container.querySelector("#ticket-flipper");
  const stamp = container.querySelector("#entry-stamp");
  const greeting = container.querySelector("#entry-greeting");
  const resetBtn = container.querySelector("#reset-entry-btn");
  const tapEnterBtn = container.querySelector("#tap-enter-btn");
  const track = container.querySelector("#swipe-track");
  const thumb = container.querySelector("#swipe-thumb");

  // Flip on card tap (ignoring buttons/links) or explicit flip buttons
  flipper.addEventListener("click", (e) => {
    if (e.target.closest("button, a")) return;
    flipper.classList.toggle("is-flipped");
  });
  container.querySelector("#flip-to-back-btn").addEventListener("click", () => {
    flipper.classList.add("is-flipped");
  });
  container.querySelector("#flip-to-front-btn").addEventListener("click", () => {
    flipper.classList.remove("is-flipped");
  });

  // DeviceOrientation tilt shimmer
  const handleOrientation = (e) => {
    if (e.gamma === null || e.beta === null) return;
    pageEl.classList.remove("is-auto-shimmer");
    const x = Math.max(0, Math.min(100, 50 + e.gamma * 1.2));
    const y = Math.max(0, Math.min(100, 50 + (e.beta - 45) * 1.1));
    pageEl.style.setProperty("--shimmer-x", `${x}%`);
    pageEl.style.setProperty("--shimmer-y", `${y}%`);
    pageEl.style.setProperty("--shimmer-pos", `${x}%`);
  };

  if (!needsOrientationPerm && typeof window.DeviceOrientationEvent !== "undefined") {
    window.addEventListener("deviceorientation", handleOrientation);
  }

  const glanzBtn = container.querySelector("#glanz-btn");
  if (glanzBtn) {
    glanzBtn.addEventListener("click", async () => {
      try {
        const res = await window.DeviceOrientationEvent.requestPermission();
        if (res === "granted") {
          window.addEventListener("deviceorientation", handleOrientation);
          glanzBtn.classList.add("hidden");
        }
      } catch {
        // Keep auto shimmer fallback
      }
    });
  }

  // Entry celebration sequence
  let entered = false;
  const triggerEntry = () => {
    if (entered) return;
    entered = true;
    unlockAudio();
    playWhistle(0.55);
    playPop();
    burstEntry(container.querySelector("#ticket-front"));

    // Ensure front is visible for the stamp
    flipper.classList.remove("is-flipped");
    stamp.classList.add("is-stamped");
    greeting.textContent = `Viel Spaß im Stadion, ${firstName}!`;
    greeting.classList.remove("hidden");
    resetBtn.classList.remove("hidden");

    if (navigator.vibrate) {
      try {
        navigator.vibrate([40, 30, 70]);
      } catch {
        // Ignore on unsupported devices
      }
    }
  };

  const resetEntry = () => {
    entered = false;
    stamp.classList.remove("is-stamped");
    greeting.classList.add("hidden");
    resetBtn.classList.add("hidden");
    thumb.style.transform = "translateX(0px)";
    thumb.setAttribute("aria-valuenow", "0");
  };

  tapEnterBtn.addEventListener("click", triggerEntry);
  resetBtn.addEventListener("click", resetEntry);

  // Swipe slider logic (pointer events)
  let dragging = false;
  let startX = 0;
  let maxTravel = 0;

  const endDrag = (currentTravel) => {
    if (!dragging) return;
    dragging = false;
    if (maxTravel > 0 && currentTravel >= maxTravel * 0.78) {
      thumb.style.transform = `translateX(${maxTravel}px)`;
      thumb.setAttribute("aria-valuenow", "100");
      triggerEntry();
    } else {
      thumb.style.transform = "translateX(0px)";
      thumb.setAttribute("aria-valuenow", "0");
    }
  };

  let lastTravel = 0;
  thumb.addEventListener("pointerdown", (e) => {
    if (entered) return;
    dragging = true;
    startX = e.clientX;
    maxTravel = Math.max(0, track.clientWidth - thumb.offsetWidth - 8);
    lastTravel = 0;
    thumb.setPointerCapture(e.pointerId);
  });

  thumb.addEventListener("pointermove", (e) => {
    if (!dragging) return;
    const dx = Math.max(0, Math.min(maxTravel, e.clientX - startX));
    lastTravel = dx;
    thumb.style.transform = `translateX(${dx}px)`;
    const pct = maxTravel > 0 ? Math.round((dx / maxTravel) * 100) : 0;
    thumb.setAttribute("aria-valuenow", String(pct));
  });

  thumb.addEventListener("pointerup", () => endDrag(lastTravel));
  thumb.addEventListener("pointercancel", () => endDrag(0));

  return () => {
    window.removeEventListener("deviceorientation", handleOrientation);
  };
}
