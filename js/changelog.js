/* =====================================================================
   CHANGELOG & ROADMAP  –  wird auf „Home“ angezeigt
   ---------------------------------------------------------------------
   CHANGELOG: neueste Version oben. Pro Punkt Deutsch + Englisch.
     type: "new" (Neu) | "improved" (Verbessert) | "fixed" (Behoben)
   ROADMAP: status "progress" (In Arbeit) | "planned" (Geplant) | "idea" (Idee)
   ===================================================================== */

/* Release v0.10 (HQ #17, 7446655624 / 7448709158) – Version ist ein Vorschlag, Datum = Tag der Veröffentlichung.
   Freigabe durch die Projektleitung: nur „date“ setzen (z. B. "2026-12-06") und ggf. die Version bestätigen –
   der Eintrag erscheint dann automatisch oben im Changelog. Solange date null ist, wird er NICHT angezeigt. */
const CHANGELOG_ENTWURF = {
  version: "0.10",
  date: null,
  title: "Stabilität, mobile Ansicht und zuverlässigere Tools", titleEn: "Stability, mobile layout and more reliable tools",
  items: [
    { type: "improved", de: "Upp-Rechner und Eventkalender passen sich besser an kleine Bildschirme an.",
                        en: "The upgrade calculator and event calendar adapt better to small screens." },
    { type: "improved", de: "Item-Icons für den Bildexport werden erst bei Bedarf geladen. So benötigt die Seite beim Start weniger Daten.",
                        en: "Item icons for image exports are loaded on demand, reducing the amount of data needed on startup." },
    { type: "fixed", de: "Preise im Upp- und Skilltree-Rechner bleiben beim Eingeben und Anzeigen genauer erhalten; ungültige Eingaben werden abgefangen.",
                     en: "Prices in the upgrade and skill tree calculators retain their precision; invalid inputs are handled." },
    { type: "fixed", de: "Geteilte Upp-Listen übernehmen die gewählte Materialvariante zuverlässig.",
                     en: "Shared upgrade lists preserve the selected material variant." },
    { type: "fixed", de: "Der Skilltree-Bildexport behält die zum Start des Exports ausgewählte Konfiguration.",
                     en: "Skill tree image exports preserve the configuration selected when the export starts." },
    { type: "fixed", de: "Fischpuzzle: Berechnungen bleiben beim Zurücksetzen, Rückgängigmachen und bei wiederholten Abfragen konsistenter.",
                     en: "Fish puzzle: calculations are more consistent when resetting, undoing or repeating queries." },
    { type: "fixed", de: "Die gewählte Sprache bleibt beim Neuladen und Öffnen von Mini-Fenstern erhalten.",
                     en: "Your chosen language is retained when reloading and opening mini windows." },
    { type: "fixed", de: "Boss-Timer und Kalender verarbeiten verspätete Aktualisierungen bzw. zukünftige Dauer-Events zuverlässiger.",
                     en: "The boss timer and calendar handle delayed updates and future ongoing events more reliably." },
    { type: "fixed", de: "Der Knopf „Mini-Leiste“ in der Kopfzeile bricht bei halber Bildschirmbreite nicht mehr in zwei Zeilen um.",
                     en: "The “Mini bar” button in the header no longer wraps onto two lines at half screen width." },
    { type: "improved", de: "Die Wiki-Sammelstelle und das Übersetzer-Tool werden auf die Zusammenarbeit mit persönlich eingeladenen Helfern umgestellt: Die Sammelstelle ist vorerst geschlossen, im Übersetzer kannst du weiter Einträge im Browser speichern und als Datei herunterladen – nur das direkte Senden ist gesperrt. Öffentliche Bewerbungen sind deaktiviert.",
                        en: "The wiki collection page and translation tool are being adapted for personally invited helpers: the collection page is closed for now; in the translation tool you can still save entries in your browser and download them as a file – only sending directly is disabled. Public applications are disabled." },
    { type: "improved", de: "Die Datenschutzhinweise sind überarbeitet und beschreiben die geschlossenen Zugänge.",
                        en: "The privacy notice has been revised and describes the closed access." },
    { type: "new", de: "Der Origins2 Helper hat ein eigenes Erscheinungsbild: eigenes Logo, eigenes Favicon und ein eigenes Vorschaubild für geteilte Links. Die offizielle Origins2-Webseite ist separat verlinkt.",
                   en: "Origins2 Helper now has its own branding: its own logo, favicon and preview image for shared links. The official Origins2 website is linked separately." },
    { type: "improved", de: "Der Skilltree ist wie im Spiel aufgebaut: PvP links, PvM in der Mitte, Yohara rechts, mit nummerierten Stufen und Verbindungen. Zu jeder Stufe werden ihre Boni angezeigt.",
                        en: "The skill tree now follows the in-game layout: PvP on the left, PvM in the middle, Yohara on the right, with numbered stages and connections. Each stage shows its bonuses." }
  ]
};

const CHANGELOG = [
  {
    version: "0.9",
    date: "2026-12-04",
    title: "Ninja, Krieger & echte Puzzlefarben", titleEn: "Ninja, warrior & real puzzle colours",
    items: [
      { type: "improved", de: "Wiki-Sammelstelle: Jede offene Frage hat jetzt ihre eigene Karte mit Bildausschnitt und eigenem Antwortfeld",
                     en: "Wiki collection page: every open question now has its own card with an image crop and its own answer field" },
      { type: "new", de: "Wiki-Sammelstelle: Fehlende Icons kannst du direkt bei den offenen Fragen benennen",
                     en: "Wiki collection page: you can name missing icons right inside the open questions" },
      { type: "new", de: "Wiki-Sammelstelle: Schnee und Lichterkette im Weihnachtsmodus",
                     en: "Wiki collection page: snow and string of lights in Christmas mode" },
      { type: "improved", de: "Weihnachtsmodus: ist jetzt bis zum 27. Dezember automatisch an – per Schieberegler jederzeit an- und ausschaltbar",
                     en: "Christmas mode: now switches on automatically until 27 December – turn it on or off any time with the slider" },
      { type: "new", de: "Weihnachtsmodus: neuer Baum mit Geschenken unter dem Origins2-Logo, dazu Schneeflocke, Strumpf und Zuckerstange an der Lichterkette",
                     en: "Christmas mode: a new tree with presents below the Origins2 logo, plus snowflake, stocking and candy cane on the string of lights" },
      { type: "new", de: "Neuer Seitenhintergrund: Ninja und Krieger als goldene Zeichnungen links und rechts",
                     en: "New page background: a ninja and a warrior as golden sketches on the left and right" },
      { type: "improved", de: "Fischpuzzle-Helfer: Die Teile haben jetzt die Farben wie im Spiel",
                     en: "Fish puzzle helper: the pieces now use the colours from the game" },
      { type: "improved", de: "Wiki-Sammelstelle: Helfer können jetzt beliebig viele Pakete übernehmen – die Grenze von 5 ist weg",
                     en: "Wiki collection page: helpers can now claim as many packages as they like – the limit of 5 is gone" },
      { type: "fixed", de: "Wiki-Sammelstelle: Tabellen in den erfassten Daten werden jetzt als richtige Tabellen angezeigt",
                     en: "Wiki collection page: tables in the collected data are now shown as real tables" },
      { type: "new", de: "Eventkalender: kurze Erklärung zu vielen Events in der Tagesansicht",
                     en: "Event calendar: short explanations for many events in the day view" },
      { type: "new", de: "Der Chat beantwortet jetzt Fragen zu Biologen-Missionen, Casual Mode, Anfänger-Event und Begleiter",
                     en: "The chat now answers questions about biologist missions, Casual Mode, the Beginners Event and companions" },
      { type: "improved", de: "Fischpuzzle: Die Truhen-Grenzen (10 / 24 Versuche) sind für Origins2 bestätigt",
                     en: "Fish puzzle: the chest limits (10 / 24 attempts) are confirmed for Origins2" },
      { type: "improved", de: "Boss-Timer: englische Weltboss-Namen wie im Ingame-Wiki",
                     en: "Boss timer: English world boss names now match the in-game wiki" }
    ]
  },
  {
    version: "0.8",
    date: "2026-12-02",
    title: "Neuer Winterlook", titleEn: "New winter look",
    items: [
      { type: "new", de: "Wiki-Sammelstelle: Live-Status der Pakete (offen / in Arbeit / erfasst) – wer ein Paket übernimmt, ist sofort für alle sichtbar",
                     en: "Wiki collection page: live package status (open / in progress / collected) – whoever takes a package is visible to everyone right away" },
      { type: "new", de: "Erfasste Wiki-Daten sind für Helfer einsehbar, mit offenen Fragen sowie der Möglichkeit für Korrekturen und Kommentare",
                     en: "Collected wiki data can be viewed by helpers, with open questions and the option to submit corrections and comments" },
      { type: "new", de: "Wiki-Sammelstelle: Liste der unbenannten Icons – Helfer können zu Item-Bildern den Namen eintragen und direkt an unseren Discord schicken. Icons, die nur Teil einer Spieltextur sind, lassen sich als „Nicht benötigt“ markieren",
                     en: "Wiki collection page: list of unnamed icons – helpers can add names to item pictures and send them straight to our Discord. Icons that are just part of a game texture can be marked as “Not needed”" },
      { type: "improved", de: "Weihnachtsmodus komplett überarbeitet: weicher Schneefall in mehreren Ebenen mit wechselndem Wind, dazu eine goldene Lichterkette unter der Kopfleiste mit schwingenden Christbaumkugeln im Look der Spiel-Items",
                     en: "Christmas mode completely reworked: soft snowfall in several layers with changing wind, plus a golden string of lights under the header with swinging baubles in the look of the game items" },
      { type: "fixed", de: "Der Schieberegler für den Weihnachtsmodus passt jetzt farblich zum Rest der Seite",
                     en: "The Christmas mode switch now matches the rest of the site in colour" }
    ]
  },
  {
    version: "0.7",
    date: "2026-12-01",
    title: "Wiki-Sammelstelle", titleEn: "Wiki collection point",
    items: [
      { type: "new", de: "Neue Seite für Helfer: Gemeinsam tragen wir alle Bereiche des Origins2-Wikis zusammen – übersichtlich als Checkliste mit rund 220 Paketen und Fortschritt in Prozent",
                     en: "New page for helpers: together we are collecting every section of the Origins2 wiki – clearly laid out as a checklist of about 220 packages with progress in percent" },
      { type: "new", de: "Helfer können sich ein freies Paket sichern, damit niemand doppelt arbeitet, und ihre Screenshots direkt auf der Seite an unseren Discord schicken – auch viele Bilder auf einmal",
                     en: "Helpers can claim a free package so nobody works twice, and send their screenshots straight from the page to our Discord – even many pictures at once" },
      { type: "new", de: "Alle Bereiche heißen im Englischen wie im Wiki und im Deutschen übersetzt. Die Werte, die wir sammeln, sollen später als echte Datenbank hinter dem Helper stehen",
                     en: "Every section uses the wiki's original name in English and a translation in German. The values we collect will later become a real database behind the Helper" },
      { type: "improved", de: "Datenschutzseite um das Senden von Wiki-Screenshots und das Übernehmen von Paketen ergänzt",
                     en: "Privacy page extended to cover sending wiki screenshots and claiming packages" }
    ]
  },
  {
    version: "0.6",
    date: "2026-12-01",
    title: "Fischpuzzle flotter", titleEn: "Faster fish puzzle",
    items: [
      { type: "improved", de: "Fischpuzzle-Helfer: Der Vorschlag für den zweiten Zug kommt jetzt sofort – vorher konnte er mehrere Sekunden rechnen",
                     en: "Fish puzzle helper: the suggestion for the second move now appears instantly – before, it could take several seconds to calculate" },
      { type: "improved", de: "Die Luxus-Truhen sind aus dem Fischpuzzle-Helper verschwunden – das macht ihn übersichtlicher und schneller",
                     en: "Luxury boxes have been removed from the fish puzzle helper – it is simpler and faster now" }
    ]
  },
  {
    version: "0.5",
    date: "2026-11-26",
    title: "Feinschliff", titleEn: "Polish",
    items: [
      { type: "improved", de: "Die Seite lädt spürbar schneller: Logo und Bilder sind jetzt rund 800 KB kleiner – vor allem am Handy und wenn nebenbei das Spiel läuft",
                     en: "The site loads noticeably faster: logo and images are around 800 KB smaller – especially on mobile and while the game is running" },
      { type: "new", de: "Wenn jemand den Link teilt, erscheint jetzt eine richtige Vorschaukarte mit Bild statt einer nackten Adresse. Dazu gibt es endlich ein Symbol im Browser-Tab",
                     en: "When someone shares the link, a proper preview card with an image now appears instead of a bare address. And there is finally an icon in the browser tab" },
      { type: "improved", de: "Die Schriftarten liefern wir jetzt selbst aus statt sie bei Google zu laden – es geht also nichts mehr an Dritte, und es lädt schneller",
                     en: "We now serve the fonts ourselves instead of loading them from Google – so nothing goes to third parties any more, and it loads faster" },
      { type: "new", de: "Datenschutzseite, unten im Footer verlinkt: was gespeichert wird, was nicht, und was passiert, wenn du etwas meldest. Deutsch und Englisch",
                     en: "Privacy page, linked in the footer: what is stored, what is not, and what happens when you report something. German and English" },
      { type: "new", de: "Unter Upp-Kalkulator und Skilltree steht jetzt, von wann die Werte sind – damit du weißt, wie aktuell die Zahlen sind",
                     en: "The Upgrade Calculator and skill tree now show when the values are from – so you know how current the numbers are" },
      { type: "new", de: "Eigene Fehlerseite im Seitenlook, falls ein Link mal ins Leere führt",
                     en: "Our own error page in the site's look, in case a link ever goes nowhere" },
      { type: "new", de: "Unten im Footer steht jetzt, wie oft die Seite aufgerufen wurde – gezählt ohne Cookies und ohne zu speichern, wer du bist",
                     en: "The footer now shows how often the site has been opened – counted without cookies and without storing who you are" },
      { type: "improved", de: "Der Chat kennt mehr: wer hinter der Seite steckt, was er selbst kann und was nicht, den Weihnachtsmodus und die Mini-Leiste mit der Walze. Auf ein „Hallo“ oder „Danke“ antwortet er jetzt auch, statt ratlos zu schauen",
                     en: "The chat knows more: who is behind the site, what it can and cannot do, Christmas mode and the mini bar with its drum. It now also replies to a “hello” or “thanks” instead of looking puzzled" }
    ]
  },
  {
    version: "0.4",
    date: "2026-11-25",
    title: "Frag xZcRiTiCaLZz", titleEn: "Ask xZcRiTiCaLZz",
    items: [
      { type: "new", de: "Neuer Chat unten links: Frag einfach, was du wissen willst – der Helfer durchsucht die Wissensbasis der Seite und zeigt dir die Antwort samt Link zum passenden Werkzeug",
                     en: "New chat at the bottom left: just ask what you want to know – the helper searches this site's knowledge base and shows you the answer with a link to the right tool" },
      { type: "new", de: "Chat auch als Mini-Fenster über dem Spiel: Knopf „Chat“ in der Mini-Leiste, Wechsel zwischen Upp-Kalkulator, Skilltree, Fischpuzzle und Chat ohne zurück in den Browser",
                     en: "Chat also as a mini window over the game: a “Chat” button in the mini bar, switching between Upgrade Calculator, skill tree, fish puzzle and chat without going back to the browser" },
      { type: "new", de: "Start: Der Chat kennt bisher die Seite selbst (Werkzeuge, Boss-Timer, Kalender, Promoter-Code). Echte Spielwerte wie Petskill-Kosten kommen dazu, sobald die Wiki-Daten da sind – solche Antworten sind bis dahin klar als Testeintrag gekennzeichnet",
                     en: "Start: for now the chat knows the site itself (tools, boss timer, calendar, promoter code). Real game values such as pet skill costs will follow as soon as the wiki data is here – until then such answers are clearly marked as test entries" },
      { type: "improved", de: "„Bug / Idee melden“ bleibt unten rechts, der Chat sitzt unten links – die beiden Knöpfe überlappen sich nicht mehr",
                     en: "“Report bug / idea” stays at the bottom right, the chat sits at the bottom left – the two buttons no longer overlap" },
      { type: "improved", de: "Mini-Leiste neu gestaltet: Die Werkzeuge sitzen auf einer Walze, die du mit den Pfeilen, dem Mausrad oder per Wischen nach links und rechts drehst – der Knopf „Öffnen“ klappt das Werkzeug auf, das vorne steht. Nur der Promoter-Code bleibt fest daneben stehen",
                     en: "Mini bar redesigned: the tools sit on a drum that you turn left and right with the arrows, the mouse wheel or by swiping – the “Open” button opens whichever tool is at the front. Only the promoter code stays fixed next to it" }
    ]
  },
  {
    version: "0.3",
    date: "2026-11-22",
    title: "Skilltree-Update", titleEn: "Skill tree update",
    items: [
      { type: "new", de: "Weihnachtsmodus: Schneefall, Mistelzweige, Schleife und ein geschmückter Weihnachtsbaum, oben per Schieberegler an- und ausschaltbar – von Anfang Dezember bis Mitte Januar automatisch an",
                     en: "Christmas mode: snowfall, mistletoe, a bow and a decorated Christmas tree, switched on and off with a slider at the top – on automatically from early December to mid-January" },
      { type: "improved", de: "Item-Namen mit dem Spiel abgeglichen (Deutsch & Englisch) – echte Namen übernommen, u. a. die beiden Enigma-Materialien (Kyanit-Seelenstein, Kyanit-Tomus). Danke an Akrios!",
                     en: "Item names checked against the game (German & English) – real names applied, including the two Enigma materials (Kyanite Soul Stone, Kyanite Tome). Thanks to Akrios!" },
      { type: "improved", de: "Upp-Kalkulator: Item-Bilder in der Reihe größer und gleichmäßiger dargestellt (Waffen wirkten vorher zu klein)",
                     en: "Upgrade Calculator: item images in the chain shown larger and more consistent (weapons looked too small before)" },
      { type: "new", de: "Übersetzer für Helfer (Deutsch, Englisch, Rumänisch, Türkisch): Item-Namen im Spiel nachschauen, eintragen oder bestätigen und mit einem Klick direkt an uns senden (oder als Datei herunterladen) – vorläufige und fehlende Namen sind markiert (Team-Reiter oder „Hilf mit!“)",
                     en: "Translator for helpers (German, English, Romanian, Turkish): look up item names in the game, enter or confirm them and send them to us with one click (or download them as a file) – provisional and missing names are marked (Team tab or “Help out!”)" },
      { type: "improved", de: "Auf breiten Bildschirmen steht rechts eine feste Karte „Hilf mit!“ zum Bug-Melden und Ideen-Vorschlagen – sie überdeckt nie den Kopfbereich, mit Abkürzung zu „Helfer werden“ (auch nach dem Absenden einer Meldung); Promoter-Filter „Server“ entfernt",
                     en: "On wide screens a fixed “Help out!” card on the right lets you report bugs and suggest ideas – it never covers the header, with a shortcut to “Become a helper” (also after sending a report); promoter filter “Server” removed" },
      { type: "improved", de: "Origins2-Logo oben führt jetzt zur Origins2-Webseite, „Jetzt registrieren“ springt direkt zum Registrierungsformular",
                     en: "The Origins2 logo at the top now leads to the Origins2 website, “Register now” jumps straight to the sign-up form" },
      { type: "new", de: "Bug melden oder Idee vorschlagen: gut sichtbarer Knopf unten rechts, oben in der Kopfleiste und im Footer – mit Bereich, Beschreibung und optionalem Screenshot (auch per Strg+V), landet direkt bei uns auf Discord",
                     en: "Report a bug or suggest an idea: clearly visible button at the bottom right, in the top bar and in the footer – with area, description and optional screenshot (also via Ctrl+V), goes straight to our Discord" },
      { type: "fixed", de: "Goldene Knöpfe (z. B. „Absenden“, „Als Bild“) sind jetzt so hoch wie die Knöpfe daneben",
                     en: "Gold buttons (e.g. “Send”, “As image”) are now as tall as the buttons next to them" },
      { type: "improved", de: "Promoter-Code: Belohnungs-Bilder in Graustufen statt mit grünem/gelbem Hintergrund",
                     en: "Promoter code: reward images in greyscale instead of with a green/yellow background" },
      { type: "new", de: "Upp-Kalkulator: alle PvP-Waffen und -Rüstungen für jede Klasse – Dolch, Bogen, Glocke, Fächer, Kralle, Sura-Klinge sowie Rüstungen für Ninja, Sura, Schamane und Lykaner",
                     en: "Upgrade Calculator: all PvP weapons and armour for every class – dagger, bow, bell, fan, claw, Sura blade plus armour for Ninja, Sura, Shaman and Lycan" },
      { type: "new", de: "Upp-Kalkulator: Enigma-Material aus dem Enigma-Dungeon pro Stufe wählbar (Standard oder Enigma) – auch im Mini-Fenster, im geteilten Link und in der Einkaufsliste",
                     en: "Upgrade Calculator: choose Enigma Dungeon materials per stage (standard or Enigma) – also in the mini window, the shared link and the shopping list" },
      { type: "improved", de: "Skilltree: Zweige lassen sich jetzt kombinieren – ein Klick im PvP-Zweig wählt PvM und Yohara nicht mehr ab",
                     en: "Skill tree: branches can now be combined – a click in the PvP branch no longer deselects PvM and Yohara" },
      { type: "fixed", de: "Skilltree: Der PvP-Zweig braucht aus dem PvM-Zweig nur Stufe 1 (TP-Spot)",
                     en: "Skill tree: the PvP branch only needs stage 1 (TP spot) from the PvM branch" },
      { type: "new", de: "Boss-Timer als schmales, waagerechtes Mini-Fenster – alle Bosse mit Countdown in einer Leiste über dem Spiel",
                     en: "Boss Timer as a slim horizontal mini window – all bosses with countdown in one bar over the game" },
      { type: "new", de: "Promoter-Code CRITICALZ erklärt: Vorteile ab Level 30, 50, 75 und 90, Eingabe mit F9, Live-Status und Link zum Stream – auf der Seite und in der Mini-Leiste",
                     en: "Promoter code CRITICALZ explained: rewards at level 30, 50, 75 and 90, entry with F9, live status and stream link – on the site and in the mini bar" },
      { type: "new", de: "Mini-Leiste: ganz kleines schwebendes Fenster, über das du Upp-Kalkulator, Skilltree, Fischpuzzle und Boss-Timer auf- und wieder zuklappst – ohne zurück in den Browser",
                     en: "Mini bar: a tiny floating window to open and collapse the Upgrade Calculator, skill tree, fish puzzle and boss timer – without going back to the browser" },
      { type: "improved", de: "Footer: Urheberrechtshinweis ergänzt",
                     en: "Footer: copyright notice added" },
      { type: "improved", de: "Boss-Timer: Spawnzeiten, Countdowns und Balken stehen in jeder Reihe auf gleicher Höhe",
                     en: "Boss Timer: spawn times, countdowns and bars line up at the same height in every row" },
      { type: "new", de: "Boss-Mini-Fenster wahlweise hochkant oder waagerecht; in den anderen Mini-Fenstern blendet der Uhr-Knopf oben die nächsten Bosse ein",
                     en: "Boss mini window vertical or horizontal; in the other mini windows the clock button shows the next bosses at the top" },
      { type: "new", de: "Boss-Mini-Fenster: Bosse, die dich nicht interessieren, über „Bosse wählen“ ausblenden; Uhr klar als Serverzeit beschriftet",
                     en: "Boss mini window: hide bosses you don't care about via “Choose bosses”; clock clearly labelled as server time" },
      { type: "new", de: "Skilltree: Marktpreise eintragen – mit Materialwert und dem Yang, das noch fehlt",
                     en: "Skill tree: enter market prices – with material value and the Yang still needed" },
      { type: "improved", de: "Preisfelder mit ×-Knopf zum schnellen Löschen; Gekauftes wird jetzt mit rotem Kreuz durchgestrichen",
                     en: "Price fields with an × button to clear quickly; bought items are now crossed out with a red X" },
      { type: "new", de: "Mini-Fenster: oben direkt zwischen Upp-Kalkulator, Skilltree und Fischpuzzle wechseln",
                     en: "Mini window: switch between Upgrade Calculator, skill tree and Fish Puzzle right at the top" },
      { type: "new", de: "Skilltree: Baum ausblenden, sobald dein Ziel steht – die Einkaufsliste nutzt dann die ganze Breite",
                     en: "Skill tree: hide the tree once your goal is set – the shopping list then uses the full width" },
      { type: "improved", de: "Skilltree: Einkaufsliste als Kacheln zum Durchstreichen – und als Mini-Fenster über dem Spiel",
                     en: "Skill tree: shopping list as tiles you can cross off – and as a mini window over the game" },
      { type: "new", de: "Upp-Kalkulator: Gekaufte Materialien wie mit rotem Stift durchstreichen – mit Fortschritt und dem Yang, das noch fehlt",
                     en: "Upgrade Calculator: cross off bought materials like with a red pen – with progress and the Yang still needed" },
      { type: "new", de: "Upp-Kalkulator als Mini-Fenster: Einkaufsliste beim Uppen direkt über dem Spiel",
                     en: "Upgrade Calculator as a mini window: your shopping list right over the game while upgrading" },
      { type: "new", de: "Fischpuzzle als Mini-Fenster: schwebt in Chrome & Edge über dem Spiel – ideal mit nur einem Bildschirm",
                     en: "Fish Puzzle as a mini window: floats over the game in Chrome & Edge – ideal with just one screen" },
      { type: "improved", de: "Upp-Kalkulator: Einkaufsliste als kompakte Kacheln mit der Mindestmenge – kein langes Scrollen mehr; Marktpreise per Knopf, Tabelle weiter umschaltbar",
                     en: "Upgrade Calculator: shopping list as compact tiles showing the minimum amount – no more long scrolling; market prices via a button, table still available" },
      { type: "improved", de: "Upp-Kalkulator: Mit eingetragenen Preisen stehen die teuersten Materialien oben",
                     en: "Upgrade Calculator: with prices entered, the most expensive materials are listed first" },
      { type: "new", de: "Baustellenschild im Kopfbereich – die Seite wächst laufend weiter",
                     en: "Construction sign in the header – the site keeps growing" },
      { type: "new", de: "Skilltree: Schalter „schon freigeschaltet?“ – rechnet den Skilltree-Schlüssel (1kkk Yang + Truhen) mit ein",
                     en: "Skill tree: “already unlocked?” switch – includes the Skill Tree Key (1kkk Yang + chests)" }
    ]
  },
  {
    version: "0.2",
    date: "2026-11-21",
    title: "Event-Helper", titleEn: "Event Helper",
    items: [
      { type: "new", de: "Upp-Kalkulator: neue Reihe 2-Hand-Waffe (PvP, Krieger) – Partisane bis Kyanitklinge",
                     en: "Upgrade Calculator: new line two-handed weapon (PvP, Warrior) – Partisan to Kyanite Blade" },
      { type: "new", de: "Upp-Kalkulator: erste Rüstung – Krieger (PvP), Lv 66 bis Kyanit",
                     en: "Upgrade Calculator: first armour – Warrior (PvP), Lv 66 up to Kyanite" },
      { type: "fixed", de: "Upp-Kalkulator: Kyanitschwert +9 braucht 2 Weiße Drachenschuppen statt 1",
                     en: "Upgrade Calculator: Kyanite Sword +9 needs 2 White Dragon Scales instead of 1" },
      { type: "new", de: "Neuer Reiter „Event-Helper“ mit Fischpuzzle-Helfer: zeigt für jedes Teil den besten Platz, wann du wegwerfen solltest und deine Chance auf die große Truhe",
                     en: "New “Event Helper” tab with a Fish Puzzle helper: shows the best spot for each piece, when to discard and your chance for the big chest" },
      { type: "improved", de: "Kopfbereich nutzt auf großen Bildschirmen die ganze Breite – größeres Logo, größere Charaktere",
                     en: "Header uses the full width on large screens – bigger logo, bigger characters" },
      { type: "new", de: "Besucherzähler im Footer",
                     en: "Visitor counter in the footer" },
      { type: "improved", de: "Skilltree-Kalkulator als Beta markiert – er ist noch nicht ganz fertig",
                     en: "Skill Tree Calculator marked as beta – it is not quite finished yet" },
      { type: "new", de: "Willkommen im Team, Akrios! Unser erster Helper – jetzt auch im Kopfbereich",
                     en: "Welcome to the team, Akrios! Our first helper – now also in the header" },
      { type: "improved", de: "Neue Aufteilung im Kopfbereich: Logo und Infos in der Mitte, Charaktere links und rechts",
                     en: "New header layout: logo and info in the middle, characters on the left and right" },
      { type: "improved", de: "Neuigkeiten sind jetzt pro Tag auf- und zuklappbar",
                     en: "News can now be expanded and collapsed per day" },
      { type: "fixed", de: "Origins2-Logo wird nicht mehr verzerrt",
                     en: "Origins2 logo is no longer distorted" }
    ]
  },
  {
    version: "0.1",
    date: "2026-11-20",
    title: "Erste Vorschau", titleEn: "First preview",
    items: [
      { type: "new", de: "Upp-Kalkulator mit Einkaufsliste, Bild-/Text-Download und Discord-Export – erste Reihe: 1-Hand-Schwert (PvP)",
                     en: "Upgrade Calculator with shopping list, image/text download and Discord export – first line: one-handed sword (PvP)" },
      { type: "new", de: "Boss-Timer für Welt- und Map-Bosse mit Live-Countdown und Ton pro Boss",
                     en: "Boss Timer for world and map bosses with live countdown and sound per boss" },
      { type: "new", de: "Eventkalender mit Monats-/Wochenansicht, Tagesliste und Erinnerungs-Glocke",
                     en: "Event Calendar with month/week view, day list and reminder bell" },
      { type: "new", de: "Deutsch / Englisch umschaltbar und Links zum Teilen",
                     en: "German / English switch and shareable links" },
      { type: "new", de: "„Heute aktiv“ zeigt die laufenden Events direkt im Kopfbereich",
                     en: "“Active today” shows running events right in the header" },
      { type: "improved", de: "Promoter zeigen jetzt ihr Profilbild und beim Drüberfahren ihren Referral-Code",
                     en: "Promoters now show their profile picture and their referral code on hover" },
      { type: "new", de: "Klick auf den Charakter im Kopfbereich öffnet das Discord-Profil des Creators",
                     en: "Clicking the character in the header opens the creator's Discord profile" },
      { type: "new", de: "„Promoter werden“: Bewerbung mit Kanal, Referral-Code und Charakter-Screenshot direkt an unseren Discord",
                     en: "“Become a promoter”: apply with channel, referral code and character screenshot straight to our Discord" },
      { type: "new", de: "Skilltree-Kalkulator: Bonus antippen, Baum füllt sich bis dorthin – mit Einkaufsliste als Bild, Text oder für Discord",
                     en: "Skill Tree Calculator: tap a bonus, the tree fills up to it – with shopping list as image, text or for Discord" },
      { type: "new", de: "Lucid ist als Creator im Kopfbereich und im Team dabei",
                     en: "Lucid joins the header and the team as a creator" },
      { type: "new", de: "Psst … es gibt ein verstecktes Easter Egg 👀",
                     en: "Psst … there is a hidden easter egg 👀" },
      { type: "new", de: "Neuer Reiter „Team“ – alle Mitwirkenden mit Charakter und Rang (Helper-Admin, Creator, Helper), plus Bewerbung als Helfer",
                     en: "New “Team” tab – all contributors with character and rank (Helper Admin, Creator, Helper), plus helper applications" }
    ]
  }
];

// Freigegebener Release-Eintrag (mit Datum) steht automatisch oben
if (CHANGELOG_ENTWURF && CHANGELOG_ENTWURF.date) CHANGELOG.unshift(CHANGELOG_ENTWURF);

const ROADMAP = [
  { status: "planned", de: "Wiki-Daten sammeln: alle Bereiche per Screenshot erfassen (Helfer-Seite) – vorübergehend pausiert, künftig mit persönlich eingeladenen Helfern", en: "Collect wiki data: capture every section via screenshots (helper page) – temporarily paused, later with personally invited helpers" },
  { status: "progress", de: "Wiki-Daten prüfen und auf der Seite nutzen", en: "Check the wiki data and put it to use on the site" },
  { status: "planned", de: "Item-Icons im Wiki benennen: Helfer ergänzen die fehlenden Namen, damit die Item-Datenbank vollständig wird – vorübergehend pausiert", en: "Name the item icons in the wiki: helpers add the missing names so the item database becomes complete – temporarily paused" },
  { status: "progress", de: "Skilltree & Item-Namen: Bonus-Werte, Schlüssel, Yang und englische Namen mit dem Client abgleichen", en: "Skill tree & item names: bonus values, keys, Yang and English names checked against the client" },
  { status: "progress", de: "Guides der Gilde Society – auf Basis der gesammelten Wiki-Daten", en: "Guides from the guild Society – built on the collected wiki data" },
  { status: "progress", de: "Upp-Reihen für Helme, Schmuck & PvM – sobald die Wiki-Daten dazu erfasst sind", en: "Upgrade lines for helmets, jewellery & PvM – once the wiki data for them is collected" },
  { status: "progress", de: "Chat: mehr Themen aus dem Wiki (z. B. Systeme, Petskill-Kosten)", en: "Chat: more topics from the wiki (e.g. systems, pet skill costs)" },
  { status: "progress", de: "Neuer Skizzen-Look: wird noch überarbeitet, danach zum Umschalten neben dem klassischen Design", en: "New sketch look: still being polished, then switchable alongside the classic design" },
  { status: "planned", de: "Boss-Timer: Maps der Bosse anzeigen", en: "Boss timer: show which maps the bosses are on" },
  { status: "planned", de: "Kalender: Event-Namen wie im Spiel und Erklärungen für die übrigen Events", en: "Calendar: event names as in the game and explanations for the remaining events" },
  { status: "planned",  de: "Chat: KI-Antworten statt reiner Stichwortsuche",            en: "Chat: AI answers instead of plain keyword search" },
  { status: "planned",  de: "Englische Übersetzung der ganzen Seite verbessern",        en: "Improve the English translation of the whole site" },
  { status: "planned",  de: "Weitere Sprachen (z. B. Türkisch, Rumänisch, Polnisch)",   en: "More languages (e.g. Turkish, Romanian, Polish)" },
  { status: "idea",     de: "Erinnerungen als App-Benachrichtigung (Boss-Timer & Events)", en: "Reminders as app notifications (boss timer & events)" },
  { status: "idea",     de: "Discord-Login (optional) und Erinnerungen per Discord-DM", en: "Discord login (optional) and reminders via Discord DM" },
  { status: "idea",     de: "Gilden-/Server-Warehouse (Marktplatz für EQ & Upp-Items)", en: "Guild/server warehouse (market for gear & upgrade items)" }
];


/* =====================================================================
   Ab hier nichts ändern – Darstellung
   ===================================================================== */
function clEsc(s) { return String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c])); }

function renderChangelog() {
  const cl = document.getElementById("changelog-list"), rm = document.getElementById("roadmap-list");
  if (!cl || !rm) return;
  const fmt = d => new Intl.DateTimeFormat(LANG === "de" ? "de-DE" : "en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" })
    .format(new Date(d + "T00:00:00Z"));
  // Auf-/zugeklappt merken (neueste Version ist standardmäßig offen)
  const openSet = clOpenState();
  cl.innerHTML = CHANGELOG.map((v, i) => {
    const open = openSet ? openSet.includes(v.version) : i === 0;
    return `
    <li class="cl-ver${i === 0 ? " is-latest" : ""}">
      <details class="cl-details" data-ver="${clEsc(v.version)}"${open ? " open" : ""}>
        <summary class="cl-head">
          <span class="cl-tag">v${clEsc(v.version)}</span>
          <span class="cl-title">${clEsc(LANG === "en" && v.titleEn ? v.titleEn : v.title)}</span>
          <span class="cl-count">${v.items.length}</span>
          <span class="cl-date">${clEsc(fmt(v.date))}</span>
          <svg class="cl-chev" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>
        </summary>
        <ul class="cl-items">${v.items.map(it => `
          <li><span class="cl-type t-${it.type}">${t("cl." + it.type)}</span><span>${clEsc(LANG === "en" ? it.en : it.de)}</span></li>`).join("")}
        </ul>
      </details>
    </li>`;
  }).join("");
  const order = { progress: 0, planned: 1, idea: 2 };
  rm.innerHTML = ROADMAP.slice().sort((a, b) => order[a.status] - order[b.status]).map(r => `
    <li class="rm-item s-${r.status}"><span class="rm-dot" aria-hidden="true"></span>
      <span class="rm-text">${clEsc(LANG === "en" ? r.en : r.de)}</span>
      <span class="rm-status">${t("rm." + r.status)}</span></li>`).join("");
}

const CL_OPEN_KEY = "o2h.clOpen";
function clOpenState() {
  try { const v = JSON.parse(localStorage.getItem(CL_OPEN_KEY)); return v && v.latest === CHANGELOG[0].version ? v.open : null; } catch { return null; }
}
function initChangelog() {
  renderChangelog();
  document.getElementById("changelog-list")?.addEventListener("toggle", () => {
    const open = [...document.querySelectorAll("#changelog-list details[open]")].map(d => d.dataset.ver);
    try { localStorage.setItem(CL_OPEN_KEY, JSON.stringify({ latest: CHANGELOG[0].version, open })); } catch {}
  }, true);
  window.addEventListener("langchange", renderChangelog);
}
