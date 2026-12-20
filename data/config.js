/**
 * SILVESTER-POKAL · DAS FINALE 2026
 * ============================================================
 * SINGLE SOURCE OF CONTENT
 * Edit ONLY this file to update names, teams, games, menu,
 * address, or times. Look for "TODO:" markers below.
 * ============================================================
 */
export const CONFIG = {
  event: {
    title: "SILVESTER-POKAL",
    subtitle: "DAS FINALE 2026",
    dateLabel: "31.12.2026",
    timezone: "Europe/Berlin",
    // ISO timestamps with explicit +01:00 (winter time in Europe/Berlin)
    anpfiff: "2026-12-31T18:00:00+01:00",
    abpfiff: "2027-01-01T00:00:00+01:00",
    anpfiffLabel: "18:00 Uhr",
    address: "TODO: Musterstraße 12, 12345 Musterstadt",
    mapsQuery: "TODO: Musterstraße 12, 12345 Musterstadt",
    hosts: ["TODO: Gastgeberin Gisela", "TODO: Gastgeber Günther"],
    welcomeText:
      "TODO: Schön, dass ihr da seid! Heute Abend zählt nur eins: Sportsgeist, gute Laune und ein legendärer Jahreswechsel.",
    dressCode:
      "Komm als Sportler:in. Jede Sportart ist erlaubt, nur Golf und Fußball nicht!",
    infoText:
      "TODO: Parkplätze gibt es vor dem Haus. Jacken und Sportsachen könnt ihr direkt im Flur ablegen."
  },

  // 8 guests total (including the two hosts)
  guests: [
    { id: "g1", name: "TODO: Gisela", jerseyNumber: 1, block: "A", reihe: 1, platz: 1 },
    { id: "g2", name: "TODO: Günther", jerseyNumber: 2, block: "A", reihe: 1, platz: 2 },
    { id: "g3", name: "TODO: Sabine", jerseyNumber: 7, block: "A", reihe: 2, platz: 3 },
    { id: "g4", name: "TODO: Stefan", jerseyNumber: 9, block: "A", reihe: 2, platz: 4 },
    { id: "g5", name: "TODO: Petra", jerseyNumber: 10, block: "B", reihe: 1, platz: 5 },
    { id: "g6", name: "TODO: Peter", jerseyNumber: 11, block: "B", reihe: 1, platz: 6 },
    { id: "g7", name: "TODO: Monika", jerseyNumber: 14, block: "B", reihe: 2, platz: 7 },
    { id: "g8", name: "TODO: Michael", jerseyNumber: 23, block: "B", reihe: 2, platz: 8 }
  ],

  // Doubles teams (the 4 couples)
  teams: [
    { id: "t1", name: "TODO: Team Nordkurve", memberIds: ["g1", "g2"] },
    { id: "t2", name: "TODO: Team Flutlicht", memberIds: ["g3", "g4"] },
    { id: "t3", name: "TODO: Team Goldpokal", memberIds: ["g5", "g6"] },
    { id: "t4", name: "TODO: Team Verlängerung", memberIds: ["g7", "g8"] }
  ],

  // Party games (placeholders – adjust mode, time, and order as needed)
  games: [
    {
      id: "golfpong",
      name: "Golf-Pong",
      icon: "🏌️",
      time: "19:15",
      description: "Präzision auf kurzem Grün – Becher treffen statt Einlochen.",
      mode: "doppel", // "einzel" | "doppel"
      status: "anstehend" // "anstehend" | "laeuft" | "abgepfiffen"
    },
    {
      id: "bowling",
      name: "Wohnzimmer-Bowling",
      icon: "🎳",
      time: "20:30",
      description: "Alle Neune – oder zumindest mehr als die Gegner.",
      mode: "doppel",
      status: "anstehend"
    },
    {
      id: "darts",
      name: "Darts-Duell",
      icon: "🎯",
      time: "21:30",
      description: "Ruhige Hand am Oche, hohe Zahlen zählen.",
      mode: "einzel",
      status: "anstehend"
    },
    {
      id: "basketball",
      name: "Basketball-Freiwurf",
      icon: "🏀",
      time: "22:15",
      description: "Kurze Distanz, maximaler Jubel bei jedem Treffer.",
      mode: "doppel",
      status: "anstehend"
    },
    {
      id: "eishockey",
      name: "Tisch-Eishockey",
      icon: "🏒",
      time: "23:00",
      description: "Schnelle Reflexe vor der großen Siegerehrung.",
      mode: "doppel",
      status: "anstehend"
    }
  ],
  spielplanIntro: "Heute mit Golf-Pong, Bowling, Darts und Co.",

  // Stadium menu grouped by course
  menu: [
    {
      group: "Vorspeise",
      items: ["TODO: Stadion-Suppe im Glas", "TODO: Knusprige Baguette-Scheiben"]
    },
    {
      group: "Hauptgang",
      items: ["TODO: Festtags-Braten / Raclette", "TODO: Bunter Winter-Salat"]
    },
    {
      group: "Dessert",
      items: ["TODO: Schoko-Mousse im Pokal", "TODO: Frische Beeren"]
    },
    {
      group: "Getränke",
      items: ["TODO: Sekt & Champagner", "TODO: Bier vom Fass / Flasche", "TODO: Alkoholfreie Erfrischungen"]
    },
    {
      group: "Mitternachtssnack",
      items: ["TODO: Berliner Pfannkuchen", "TODO: Käseplatte & Laugengebäck"]
    }
  ],

  // Scoring rules for Anzeigetafel
  points: { win: 3, draw: 1, loss: 0 },
  teamTableIncludesEinzel: true,

  // Banned costume sports (case-insensitive, umlauts normalized)
  bannedSports: ["golf", "fußball", "fussball", "soccer", "football"],

  // Optional funny extra slot on the Aufstellung page; set to null to hide
  auswechselspieler: null
  // Example: { name: "TODO: Ersatz-Ede", note: "falls jemand in der Verlängerung schwächelt" }
};
