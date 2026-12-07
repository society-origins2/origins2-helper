/* =====================================================================
   SKILLTREE (Fertigkeitsbaumsystem)  –  Daten
   ---------------------------------------------------------------------
   Drei Zweige: I = PvM (orange), II = PvP (türkis), III = Yohara (lila).
   Boni werden in fester Reihenfolge 1 → 9 freigeschaltet (keine Sprünge).
   Jeder Zweig hat sein eigenes Ziel – die Zweige lassen sich kombinieren.
   Zweig II: braucht aus Zweig I nur Stufe 1 (Grundlage) → requires.
   Zweig III: braucht Zweig I vollständig                → requires.
   Layout wie das überarbeitete Ingame-Fenster (Patch 30.11.2026, Referenz-Screenshot
   der Projektleitung 2026-12-07): PvP links, PvM Mitte, Yohara rechts.
   x/y   = Mittelpunkt im Baum (viewBox 520×310), lab = Versatz der Nummer (Standard: darunter)
   edges = sichtbare Verbindungen im Zweig; zweigübergreifende Linien ergeben sich aus requires
   mats = benötigte Items für die Lieferung dieser Stufe (Ingame-Tabelle)
   bonus/bonusEn = Boni der Stufe (mehrere mit „ · “ getrennt). EN wörtlich aus der offiziellen
     Origins2-Präsentation, Abschnitt 36 (origins2.global/presentation, Stand 2026-12-07);
     Zuordnung über die offizielle Voraussetzungskette und das Icon. DE übersetzt, Ingame-Wortlaut offen.
   ===================================================================== */

/* Skilltree-Schlüssel: wird EINMAL gebraucht, um den Skilltree freizuschalten
   (ab Level 120). Im Rechner per Schalter „schon freigeschaltet?“ zu- oder abwählbar.
   yang = Preis, mats = benötigte Items (laut Tooltip im Spiel) */
const SKILL_KEY = {
  icon: "assets/skill/key.png",
  name: "Skilltree-Schlüssel", nameEn: "Skill Tree Key",
  minLevel: 120,
  yang: 1000000000,   // 1kkk
  mats: { "mat-108": 20, "mat-90": 500, "mat-109": 3, "mat-110": 3, "mat-111": 3 }
};
const SKILL_YANG = null;   // z. B. [1000000, 2000000, …] pro Stufe, sobald bekannt

const SKILL_TREE = {
  pvm: {
    name: "PvM-Zweig", nameEn: "PvM branch", short: "PvM", roman: "I", color: "#e2622f",
    requires: null,
    edges: [[1, 2], [2, 3], [3, 4], [4, 5], [5, 6], [6, 7], [7, 8], [8, 9]],
    nodes: [
      { x: 254, y: 258, lab: [23, 25], icon: "assets/skill/pvm-1.png",
        bonus: "Max. TP +2000 · 10 % Chance auf doppelte Item-Drops",
        bonusEn: "Max. HP +2000 · 10% Chance to drop double the Items",
        mats: { "mat-01": 25, "mat-02": 25, "mat-03": 25, "mat-04": 25 } },
      { x: 233, y: 212, lab: [24, -23], icon: "assets/skill/pvm-2.png",
        bonus: "Kraft des Eises +10 % · Eiswiderstand +5 % · Widerstand gegen Monster +5 %",
        bonusEn: "Power of Ice +10% · Ice resistance +5% · Monsters Resistance +5%",
        mats: { "mat-77": 2, "mat-78": 2, "mat-79": 250, "mat-14": 2, "mat-25": 2, "mat-89": 2500, "mat-11": 2500, "mat-71": 100 } },
      { x: 289, y: 200, icon: "assets/skill/pvm-3.png",
        bonus: "Kraft der Dunkelheit +10 % · Dunkelheitswiderstand +5 % · Stark gegen Bosse +5 %",
        bonusEn: "Power of Darkness +10% · Resistance against darkness +5% · Strong against Bosses +5%",
        mats: { "mat-80": 2, "mat-81": 2, "mat-82": 250, "mat-21": 2, "mat-20": 2, "mat-89": 2500, "mat-90": 250, "mat-91": 2500 } },
      { x: 239, y: 153, lab: [-23, 24], icon: "assets/skill/pvm-4.png",
        bonus: "Kraft der Erde +10 % · Erdwiderstand +5 % · Angriffswert (PvM) +50",
        bonusEn: "Power of Earth +10% · Earth resistance +5% · Attack Value (PVM) +50",
        mats: { "mat-83": 2, "mat-84": 2, "mat-85": 250, "mat-24": 2, "mat-13": 2, "mat-89": 2500, "mat-92": 2500, "mat-71": 100 } },
      { x: 282, y: 118, icon: "assets/skill/pvm-5.png",
        bonus: "Stark gegen Elementarsteine +10 % · Stark gegen Metinsteine +5 %",
        bonusEn: "Strong ag. Elemental Stones +10% · Strong against Metin Stones +5%",
        mats: { "mat-76": 2, "mat-27": 2, "mat-93": 2000, "mat-94": 500, "mat-95": 10000, "mat-10": 2500, "mat-62": 1 } },
      { x: 216, y: 107, lab: [-24, 24], icon: "assets/skill/pvm-6.png",
        bonus: "Kraft des Windes +10 % · Windwiderstand 5 % · Stark gegen Elementarbosse +5 %",
        bonusEn: "Power of the Wind +10% · Wind Resistance 5% · Strong ag. Elemental Bosses +5%",
        mats: { "mat-61": 2, "mat-60": 2, "mat-86": 250, "mat-15": 2, "mat-16": 2, "mat-89": 2500, "mat-11": 2500, "mat-71": 100 } },
      { x: 211, y: 52, lab: [-24, 24], icon: "assets/skill/pvm-7.png",
        bonus: "Kraft des Blitzes +10 % · Blitzwiderstand 5 % · Stark gegen Monster +5 %",
        bonusEn: "Power of Lightning +10% · Lightning Resistance 5% · Strong against Monsters +5%",
        mats: { "mat-56": 2, "mat-55": 2, "mat-87": 250, "mat-89": 2500, "mat-90": 250, "mat-91": 2500, "mat-95": 5000 } },
      { x: 270, y: 27, icon: "assets/skill/pvm-8.png",
        bonus: "Kraft des Feuers +10 % · Feuerwiderstand 5 % · Stark gegen Elemente 5 %",
        bonusEn: "Power of Fire +10% · Fire Resistance 5% · Strong against Elements 5%",
        mats: { "mat-51": 2, "mat-50": 2, "mat-88": 500, "mat-89": 2500, "mat-92": 2500, "mat-71": 250 } },
      { x: 332, y: 57, icon: "assets/skill/pvm-9.png",
        bonus: "Stark gegen Dungeon-Monster +10 % · Durchschnittsschaden (PvM) 5 %",
        bonusEn: "Strong against dungeon monsters +10% · Average Damage (PVM) 5%",
        mats: { "mat-09": 1, "mat-96": 6, "mat-97": 6, "mat-62": 5, "mat-95": 10000 } }
    ]
  },
  pvp: {
    name: "PvP-Zweig", nameEn: "PvP branch", short: "PvP", roman: "II", color: "#38c9c9",
    requires: { branch: "pvm", upto: 1 },   // Grundlage = Stufe 1 im PvM-Zweig
    edges: [[1, 2], [2, 3], [3, 4], [4, 5], [5, 6], [6, 7], [7, 8], [8, 9]],
    nodes: [
      { x: 184, y: 244, icon: "assets/skill/pvp-1.png",
        bonus: "Max. TP +2000",
        bonusEn: "Max. HP +2000",
        mats: { "mat-98": 1, "mat-99": 1, "mat-100": 4, "mat-01": 10, "mat-02": 10, "mat-03": 10, "mat-04": 10 } },
      { x: 128, y: 258, icon: "assets/skill/pvp-2.png",
        bonus: "Stark gegen Halbmenschen +10 %",
        bonusEn: "Strong against Half Humans +10%",
        mats: { "mat-98": 1, "mat-99": 1, "mat-100": 4, "mat-96": 1, "mat-97": 1, "mat-89": 2500, "mat-11": 1000, "mat-71": 100 } },
      { x: 66, y: 264, icon: "assets/skill/pvp-3.png",
        bonus: "Widerstand gegen kritische Treffer +5 %",
        bonusEn: "Resistance against critical hits +5%",
        mats: { "mat-98": 1, "mat-99": 1, "mat-100": 5, "mat-96": 1, "mat-97": 1, "mat-89": 2500, "mat-101": 2500 } },
      { x: 35, y: 212, icon: "assets/skill/pvp-4.png",
        bonus: "Widerstand gegen durchbohrende Treffer +5 %",
        bonusEn: "Resistance against piercing hits +5%",
        mats: { "mat-98": 1, "mat-99": 1, "mat-100": 6, "mat-96": 1, "mat-97": 1, "mat-89": 2500, "mat-92": 2500, "mat-71": 100 } },
      { x: 55, y: 152, icon: "assets/skill/pvp-5.png",
        bonus: "Nahkampf-Blockchance verringern 10 %",
        bonusEn: "Reduce close-combat block chance 10%",
        mats: { "mat-98": 2, "mat-99": 2, "mat-100": 6, "mat-96": 1, "mat-97": 1, "mat-76": 2, "mat-10": 5000, "mat-95": 10000 } },
      { x: 106, y: 122, icon: "assets/skill/pvp-6.png",
        bonus: "Durchschnittsschaden (PvP) 5 %",
        bonusEn: "Average Damage (PVP) 5%",
        mats: { "mat-98": 2, "mat-99": 2, "mat-100": 7, "mat-96": 1, "mat-97": 1, "mat-89": 2500, "mat-11": 1000, "mat-71": 100 } },
      { x: 158, y: 153, icon: "assets/skill/pvp-7.png",
        bonus: "Fertigkeitsschaden 5 %",
        bonusEn: "Skill Damage 5%",
        mats: { "mat-98": 2, "mat-99": 2, "mat-100": 8, "mat-96": 1, "mat-97": 1, "mat-89": 2500, "mat-90": 100, "mat-95": 10000 } },
      { x: 115, y: 64, icon: "assets/skill/pvp-8.png",
        bonus: "Max. TP +2000",
        bonusEn: "Max. HP +2000",
        mats: { "mat-98": 2, "mat-99": 2, "mat-100": 9, "mat-96": 1, "mat-97": 1, "mat-89": 2500, "mat-92": 2500, "mat-71": 100 } },
      { x: 52, y: 40, icon: "assets/skill/pvp-9.png",
        bonus: "Stark gegen alle Rassen +5 %",
        bonusEn: "Strong against All Races +5%",
        mats: { "mat-98": 3, "mat-99": 3, "mat-100": 10, "mat-96": 1, "mat-97": 1, "mat-95": 10000, "mat-09": 1 } }
    ]
  },
  yohara: {
    name: "Yohara-Zweig", nameEn: "Yohara branch", short: "Yohara", roman: "III", color: "#a463e8",
    requires: { branch: "pvm", upto: 9 },
    edges: [[1, 2], [2, 3], [3, 4], [4, 5], [5, 6], [6, 7], [7, 8], [8, 9]],
    nodes: [
      { x: 385, y: 32, icon: "assets/skill/yohara-1.png",
        bonus: "Yohara-EXP +20 %",
        bonusEn: "Yohara EXP +20%",
        mats: { "mat-07": 200, "mat-95": 10000, "mat-89": 2500, "mat-93": 2500, "mat-71": 100, "mat-76": 1 } },
      { x: 442, y: 28, icon: "assets/skill/yohara-2.png",
        bonus: "Sung Ma Will (VIT) +5",
        bonusEn: "5 Sung Ma's will (VIT)",
        mats: { "mat-40": 250, "mat-41": 250, "mat-39": 1000, "mat-102": 1000, "mat-95": 10000, "mat-89": 2500, "mat-103": 500, "mat-104": 500 } },
      { x: 497, y: 62, icon: "assets/skill/yohara-3.png",
        bonus: "Sung Ma Will (INT) +5",
        bonusEn: "5 Sung Ma's will (INT)",
        mats: { "mat-40": 100, "mat-41": 100, "mat-46": 1, "mat-43": 1, "mat-42": 10, "mat-105": 1, "mat-106": 1, "mat-97": 3, "mat-96": 3, "mat-62": 1 } },
      { x: 468, y: 113, icon: "assets/skill/yohara-4.png",
        bonus: "Sung Ma Will (RES) +5",
        bonusEn: "5 Sung Ma's will (RES)",
        mats: { "mat-40": 250, "mat-41": 250, "mat-39": 1000, "mat-102": 1000, "mat-95": 10000, "mat-103": 500, "mat-89": 2500, "mat-104": 500 } },
      { x: 403, y: 101, icon: "assets/skill/yohara-5.png",
        bonus: "Sung Ma Will (STR) +5",
        bonusEn: "5 Sung Ma's will (STR)",
        mats: { "mat-40": 100, "mat-41": 100, "mat-46": 1, "mat-43": 1, "mat-42": 10, "mat-105": 1, "mat-106": 1, "mat-97": 3, "mat-96": 3, "mat-62": 1 } },
      { x: 351, y: 153, icon: "assets/skill/yohara-6.png",
        bonus: "Stark gegen Yohara-Monster +10 % · Sung Ma Will (VIT) +5",
        bonusEn: "Strong against Yohara Monsters +10% · 5 Sung Ma's will (VIT)",
        mats: { "mat-107": 250, "mat-63": 250, "mat-62": 1, "mat-39": 2500, "mat-102": 2500, "mat-103": 500, "mat-89": 2500, "mat-104": 500 } },
      { x: 392, y: 215, icon: "assets/skill/yohara-7.png",
        bonus: "Stark gegen Yohara-Bosse +10 % · Sung Ma Will (INT) +5",
        bonusEn: "Strong against Yohara Bosses +10% · 5 Sung Ma's will (INT)",
        mats: { "mat-107": 100, "mat-63": 100, "mat-44": 2, "mat-46": 2, "mat-43": 2, "mat-42": 10, "mat-105": 1, "mat-106": 1, "mat-97": 4, "mat-96": 4 } },
      { x: 496, y: 195, icon: "assets/skill/yohara-8.png",
        bonus: "Stark gegen Yohara-Metinsteine +10 % · Sung Ma Will (RES) +5",
        bonusEn: "Strong against Yohara Metin Stones +10% · 5 Sung Ma's will (RES)",
        mats: { "mat-107": 250, "mat-63": 250, "mat-62": 1, "mat-39": 2500, "mat-102": 2500, "mat-89": 2500, "mat-103": 500, "mat-104": 500 } },
      { x: 472, y: 268, icon: "assets/skill/yohara-9.png",
        bonus: "Sung Ma Will (STR) +5 · Durchschnittsschaden (PvM) 5 %",
        bonusEn: "5 Sung Ma's will (STR) · Average Damage (PVM) 5%",
        mats: { "mat-107": 100, "mat-63": 100, "mat-44": 2, "mat-46": 2, "mat-43": 2, "mat-42": 10, "mat-105": 1, "mat-106": 1, "mat-97": 4, "mat-96": 4 } }
    ]
  }
};
