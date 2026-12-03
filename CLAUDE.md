# Kalea Ride – Hinweise für Claude

Indoor-Radfahr-App im Browser. Ein Smart-Trainer (FTMS, z. B. Wahoo KICKR Core; auch Tacx FE-C, ältere Wahoo) und ein
Zwift Click v2 werden per **Web Bluetooth** verbunden. Zwei Welten: **Kalea** (Vulkaninsel, erfunden) und
**Ulm** (echte Straßen, Höhen und Gebäude). Alles läuft clientseitig, kein Server, kein Framework, kein Bundler.

## Mit wem du arbeitest
- Felix, Lehrer aus Baden-Württemberg, Rennradfahrer (ca. 70 kg; KICKR Core, Zwift Click v2, Garmin Edge 540
  mit Powermeter). **Antworte auf Deutsch.** Er ist kein Profi-Entwickler: Ergebnisse kurz und verständlich
  erklären, keine langen Code-Rundgänge.
- Er testet am PC (Chrome/Edge) und auf dem iPad mit der App **Bluefy** (Safari kann kein Web Bluetooth).

## Aufbau
```
src/index.html            Markup + CSS (Comic-Look, Schrift Fredoka) + <script>-Einbindungen
src/app.js                das ganze Programm (~2400 Zeilen, in Abschnitte gegliedert, s. u.)
src/data/ulm-data.js      const ULM_DATA = {origin, grid (Höhen), roads, rivers, lakes, pois, zones, places, routes[9]} – erzeugt/ergänzt mit tools/ulm_routen.py
src/data/osm-buildings.js const OSM_RAW  = 22746 echte Ulmer Gebäude entlang aller 8 Routen (OSM, ODbL), kompakt kodiert
src/data/sounds.js        const SOUNDS = Fahrgeräusche als data:-URLs (aus tools/sounds_build.py)
tools/build.py            baut dist/kalea-ride.html, dist/kalea-ride-offline.html, dist/artifact.html
tools/osm_embed.py        Overpass-JSON (ulm-haeuser.json) → src/data/osm-buildings.js (mit Abdeckung `cov`: wo gesucht wurde;
                          nur dort ersetzt die App ausgedachte Häuser, `osmCovered`; `--routes=` = Routenstand beim Holen)
tools/ulm_routen.py       ulm-routen.json → neue Routen (Routing, Radwege bevorzugt), Flüsse, Höhenraster, Ortszonen; mit `--seen` nur Seen
                          (`lakes`) und Kirchen/Aussichtspunkte/Wegkreuze (`pois`) nahe den Routen ergänzen; aktualisiert auch
                          die Kartenstücke/Routenlinien in ulm-haeuser-holen.html (Häuser entlang aller Routen)
tools/ulm-haeuser-holen.html  Hilfsseite: lädt die Häuser im Browser über Overpass (100 Kartenstücke à 1,2 km, alle Server gleichzeitig,
                          mit Wiederholung; behält nur Häuser ≤ 220 m an den Routen) und speichert ulm-haeuser.json
tools/ulm-routen-holen.html   Hilfsseite: Straßen/Radwege/Radrouten/Flüsse/Wasserflächen (Overpass) rund um Ulm → ulm-routen.json (Höhen holt Claude selbst: AWS-Terrarium-Kacheln)
tools/analyse/            FIT-Dateien auswerten (Physik-Abgleich echt ↔ Zwift ↔ App)
```
- **Quelle der Wahrheit ist `src/`.** `dist/` wird nur gebaut (gitignored). Die Datendateien sind riesige
  Einzeiler – nie komplett lesen oder von Hand bearbeiten, nur per Skript erzeugen.
- Entwickeln ohne Build: `src/index.html` direkt im Browser öffnen (file:// geht) oder `npm run serve`.
- Bauen: `npm install` (nur für die Offline-Fassung: three@0.128.0, mqtt@4.3.7, @fontsource/fredoka) und
  `python3 tools/build.py`. Die gebaute Einzeldatei ist das, was Felix aufs iPad/den PC bekommt.

### Abschnitte in `src/app.js` (Suche nach `/* ===`)
Einstellungen & Zustand (`S`, `PHYS`, `FEELS`, `loadSettings`/`saveSettings`) · Gelände · Strecke
(`buildRoute`, `roadAt`, `gradeAt`, `buildCurves`/`curveLimit`) · Three.js-Grundgerüst · WELT ULM
(`buildRouteUlm`, `buildCityUlm`, Wahrzeichen wie `buildMuenster`, `buildKornhaus` …) · Fahrer-Modelle ·
**Physik** (`advance`, `stepPhysics`, `trainerGradeCmd`, `SHIFT_FEEL`, `trainerRatio`) · ERG & Workouts ·
Bergwertung (`KOM`, `stepKom`) · Fahrt-Statistik (`REC`, `rideSummary`, `showStats`, `exportTcx`) ·
Online (`NET`, MQTT über öffentliche WSS-Broker) · Bluetooth (FTMS, Zwift Click) · Schalten · HUD ·
Comic-Look (`toonify`, Konturen-Postprocessing) · Karte (`drawMap`) · OSM-Häuser (`buildOsmBuildings`) ·
Kamera & Loop · UI-Verdrahtung (`wireUi`) · Start.

## Wichtige Fachlogik
- **Physik:** `F = m·g·(sin θ + Crr·cos θ) + ½·ρ·CdA·v² + 1,2 N`. Fahrgefühl `S.feel`:
  `real` (Standard; Crr 0,005, CdA 0,32, +2 kg, ρ nach Höhe, Kurvenbremsen mit 4,2 m/s² Querbeschleunigung,
  bergab max. ~58 km/h), `std` (Crr 0,004, CdA 0,32), `light` „Leichtlauf“ (CdA 0,27). Abgestimmt auf Felix' echte
  Edge-540-Fahrten: flach passt die App genau, Zwift ist 4–10 % schneller, echte Abfahrten 45–53 km/h im Rollen.
  Antriebskraft `P/max(v, …)` in `advance`: 1,5 m/s, am Berg (> 3 %) 0,7 m/s – sonst bleibt man an steilen Rampen ganz stehen.
  Geprüft (Nov. 2026): `advance` trifft das Gleichgewichtstempo der Formel auf 0,01 km/h (200 W flach = 33,3 km/h bei 81 kg),
  unabhängig vom Zeitschritt; Ausrollen 35 → 15 km/h in 33,5 s.
- **Höhenprofil Ulm entrauscht** (`denoiseHeights` in `buildRouteUlm`): Das 30-m-Höhenmodell wackelt auf ebenen Strecken um 1–2 m
  und macht an Brückenrampen Stufen (Phantom-Höhenmeter, Zacken bis 21 %). Kurze Zacken werden immer geglättet (±12 m); wo das
  Profil vom großräumigen Verlauf (±150 m) weniger als 1 m abweicht, gilt der großräumige; echte Rampen (> 2,5 m) bleiben.
  Ergebnis z. B. Donauauen 140 → 93 hm, Donau-Runde 58 → 37 hm. `detectClimbs`: lange Anstiege (≥ 60 hm) zählen ab 1,8 % Schnitt.
- **Virtuelles Schalten:** Trainer bekommt eine Simulations-Steigung (FTMS 0x11), die aus Straßenkraft ×
  `curRatio()/trainerRatio()` berechnet wird. Der echte Gang am Trainer wird **einmal** gemessen
  (`measureTrainerGear`, KICKR rechnet mit 2096 mm), auf ganze Zähne gerundet (`snapGear`) und dann fest gespeichert
  (`S.trMeas`/`S.trGear`, „Neu messen“ im Menü). Vorgabe Trainer-Gang **34 × 14** (festes Trainer-Ritzel mit
  14 Zähnen, Felix fährt vorne meist 34); alte Einstellungen mit 50 × 17 werden einmalig umgestellt (`sv`). Nach dem Hochschalten 1,8 s weiches Nachziehen (`S.upT`), beim
  Anfahren aus dem Stand weiches Nachziehen bis Rad und Avatar gleich schnell sind (`T.startSoft`).
  **Anzeige** (`updateGear`, `#gearBox.virt`): nur der virtuelle Gang als große Zahl; die echte Entsprechung (nächstes Blatt × Ritzel
  aus `GEAR_COMBO`) als dezente Grafik `#gearViz` (Blätter/Ritzel von hinten gesehen, Höhe nach Zähnen, aktiv in Pink),
  abschaltbar mit `S.gearReal` (Menü → 🚲 Rad & Gänge). Bei normaler Kassette zusätzlich Text „50 × 17“ und Übersetzung.
- **Normale Kassette** (`S.vshift=false`, Auswahl „Schalten“ bei den Geräten): echte Steigung an den Trainer, keine
  virtuellen Gänge; der aufgelegte Gang wird nur angezeigt (`updateRealGear`).
- **Willkommen / Fahrer einrichten** (`#welDlg`, `openWelcome`, `welFinish`): erscheint beim Start, solange `S.prof` fehlt
  (auch bei alten Einstellungen, dann mit deren Werten), danach das Geräte-Fenster; im Menü „👤 Fahrer einrichten“. Drei
  Schritte: Name (= Online-Name `iNetName`), Fahrer/Fahrerin (`S.sex`, Fahrerin mit Zopf: `makeRider(…,{pony})`, online als
  `g` mitgeschickt), Trikotfarbe (= `S.netCol`, auch online); Gewicht und FTP – „weiß ich nicht“ schätzt vorsichtig
  (`ftpGuess` 2,4/2,1 W/kg) und stellt `S.ftpAuto='auto'`; Schalten virtuell oder Kassette (`S.vshift`). Spieler-Figur immer
  über `makePlayer` (Farbe/Figur aus dem Profil, auch nach Weltwechsel).
- **Geräte-Fenster** beim Start (`openDevices`/`closeDevices` verschieben `#devSec` zwischen Fenster und Menü).
- **Menü** (`#setup`) mit Reitern (`#mTabs`, `menuTab(t)`, Bereiche `.mpane[data-pane]`): `fahrt` (Welt & Route, Karte, Geräte),
  `grafik` (Grafikqualität, Bildrate, Zeichenstil, Tageszeit/Wetter/Jahreszeit, Leben, Ulmer Überraschungen, Töne), `rad` (Fahrer einrichten,
  Gewicht, Gänge, Fahrgefühl, Click-Hilfe), `training` (FTP, ERG, Workouts, ohne Wattanzeige, Zonen, Maximalpuls), `mit` (Computerfahrer, Geist, Online),
  `fahrten` (Meine Fahrten, Abzeichen, Bestzeiten). Neue Einstellungen in den passenden Reiter. Versteckte Canvas haben keine Größe → in `menuTab`
  neu zeichnen (Routenprofile, Karte, Workout-Vorschau). Hinweistexte nennen den Reiter („Menü → 🚲 Rad & Gänge …“).
- **Welt-/Routenwechsel ohne Neuladen** (`rebuildWorld` → `clearWorld` + `buildWorld`), damit Bluetooth verbunden
  bleibt. Wer neue globale Welt-Arrays/Caches anlegt, muss sie in `clearWorld` zurücksetzen.
- **Töne** (`SND`, `sndStep`, `sndShift`): Schalt-/Ketten-/Freilaufgeräusche aus Felix' Aufnahmen in
  `src/data/sounds.js` (erzeugt mit `tools/sounds_build.py`; die Original-Aufnahmen enthalten Sprache und kommen
  nicht ins Repo). Umgebung (Wind, Vögel, Wasser, Stadt), Abrollen, Pflaster-Rattern (Ulmer Altstadt),
  Reifen-„Wusch“ bei kräftigen Tritten und beim Vorbeifahren (Leitpfosten, Laternen, Fahrer) per Web Audio erzeugt.
- **Tempo-Gefühl im Bild:** Sichtfeld weitet sich (`updateCamera`), Kamera rubbelt leicht, Comic-Speed-Linien ab
  ca. 32 km/h im Konturen-Shader (`speedLines`, nur mit Comic-Konturen). Lautstärken `S.sndBike`,
  `S.sndAmb`, `S.mute`; Ton startet erst nach einer Berührung/Taste.
- **Mitfahrer & Gruppenfahrt** (`BOTS`, `stepBots`, `GRP`; Menü → 👥 Mitfahrer): 6 Gruppen-Fahrer (Rivale Jonas = genau Stufenstärke) plus
  „langsam“/„schnell“ (unverändert) und Gegenverkehr `ONC`. **Modi** `S.botMode`: `gemeinsam` (wartet, fährt nach Warten etwas ruhiger:
  `GRP.ease`), `kreisel` (belgischer Kreisel, wartet), `rennen` (Attacken `grpAttack`, am Fuß von Anstiegen mit `clA`, Ortsschild-Sprints
  aus `SPRINT_PTS` = Ortseingänge aus `buildRoadside`, Kalea alle 5 km; wartet nicht, erst nach 90 s > 250 m Rückstand), `jagd` (2 Ausreißer mit
  20–50 s Vorsprung `grpBreakaway`, nach dem Stellen neue Attacke nach 3 km), `solo`, `off`. Alte Werte me/fixed → gemeinsam. **Stärke**
  `S.botLevel` (`GLV` locker/mittel/zuegig/hart = 65/75/85/95 % FTP): Gruppentempo `vG` = Tempo, bei dem DU allein im Wind so viel trittst
  (`speedFor`); im Rennen auch Attacken-Abstand/-Härte und Sprinterzahl, bei der Jagd der Vorsprung. **Pulk-Logik**: keine festen Plätze, jeder
  fährt am Hinterrad des Vordermanns (zweireihig `LANE_A/B` = −0,2/1,8, du in der Mitte 0,8; Windschatten mit Seitenabstand in `draftFactor`),
  Tempo-Regelung über Soll-Geschwindigkeit `b._vT` mit Leistungsdeckel (Stufe × Stärke × 1,5; am Berg 1,12/1,18 → Schwächere fallen zurück).
  Wer vorne ist, macht das Tempo – auch du; bist du langsamer als ~94 % des Gruppentempos, fahren sie vorbei. Vorne wechseln sie sich ab
  (`rest`: außen zurückfallen), führst du > 40 s, übernimmt jemand (`take`). „Pulk“ = zusammenhängende Fahrer (< 15 m Lücke), Abgehängte zählen
  nicht. Neutralisierter Start (30 s rollt die Gruppe mit dir los). Gemeinsam: starke Kletterer fahren am Berg vor (`free`), oben wird gewartet.
  **Kreisel** (`grpKreisel`, `GRP.K` = Reihe `q` auf `K_LINE` 0,8 + `back` außen auf `K_BACK` 2,4, `PL` = du): Bot-Führung 9–13 s, deine 15 s
  (Ansage mit Zielwatt), zu schwach (< 85 % Tempo, 3 s) → Nächster übernimmt; außen zurückfallen, hinten einreihen; aufgefahren → außen vorbei,
  > 5 m vor der Spitze → du führst; Spitze wartet, wenn die Reihe zu lang wird; Kreisel-Fahrer haben mehr Reserve (×2). Deine Seitenlage
  `S.plat`/`S.platT` (wird in `stepBots` geglättet), Kamera folgt (`latE`), im Kreisel 0,7 m höher. Ansagen `grpMsg` (Toast, max. alle 5 s),
  Anzeige `#grpBox` (`updateGroupHud`, `GRP.hud`). Abzeichen `osprint`, `kreisel` (10 Führungen), `jagd`. Gruppen-Fahrer zwischen Kamera und dir
  werden ganz ausgeblendet (`camFade` 3,6–5,2 m). Getestet mit simuliertem „mitdenkendem“ Fahrer: Gemeinsam 0 % abseits, Kreisel ~3 %.
- **Kurvenfahrt** (`placeRider`): Position auf geglätteter Linie ((p+2r+q)/4 bei ±3,5 m), Richtung aus 7-m-Sehne, weich nachgeführt (`u.yaw`),
  Kurven werden zur Innenseite geschnitten (`u.cut` bis 0,85 m, Gegenverkehr halb und nie über die Mitte), Kurvenlage aus der Krümmung.
- **Leben am Rand** (`LIFE`, `buildLife`, `stepLife`, Schalter `S.life`): Fußgänger/Jogger mit Hunden als Pool rund um
  dich (`stepWalkers`, drehen vor Wasser/Häusern um), Menschen auf Plätzen/Strand, Kühe, Pferde, Störche, Enten und
  Schwäne, Ausflugsboote auf der Donau, parkende Autos, Möwen und Delfine auf Kalea. Gegenverkehr: `placeRider(…,-1)` schaut
  selbst rückwärts (nicht nachträglich drehen – sonst kippt die Kurvenlage in die falsche Richtung). Alles InstancedMesh;
  `freeSpot`/`inOsm`/`nearOsm`/`houseAt` (alle Grundrisse in `CAMOCC`, mit Abstand rundum) verhindern Figuren und Bäume in Häusern, auf der Strecke oder im Wasser. Figuren stehen auf dem
  sichtbaren Gelände (`standH` = `terrH`), nicht auf Straßenhöhe – sonst schweben sie neben Brücken und Dämmen.
- **Ulmer Überraschungen** (nur Ulm, nur mit `S.life`; `GAG`, `GAGS`, `gagPlan` in `resetRide`, `stepGags`): Häufigkeit `S.gags`
  (selten/manchmal/oft ≈ alle 14/7/3,5 km, `GAG_GAP`), jede Szene höchstens einmal pro Fahrt, immer nur eine gleichzeitig.
  Je Versuch wird nur eine Szene gewichtet gezogen und ihr Ort geprüft (`can`); Szenen ohne Ortsbindung (`any`) erst nach
  1,2 km, damit Donau-/Stadt-Szenen eine Chance haben. Juli/Advent/14. März erhöhen passende Szenen (`gagSeason`), neue
  zählen doppelt. Album im Menü (`renderGags`, `kalea_gags`) mit Geschichte; „Gleich eine Überraschung“ setzt `GAG.next=0`.
  Orte: `citySpot` (freier Platz 6–8 m neben der Fahrbahn in Ortszone/bei Häusern, `spotFree`, man fährt geradeaus darauf zu),
  `riverSpot` (Donau vor dir, nicht an Brücken, freie Sicht von der Straße – `finalHeight`/`camBlocked` entlang der Sichtlinie;
  `side` = Flussseite der Straße), `donauAt(s,u)`/`donauS` (Lage auf der Donau, s flussabwärts). Szenen: **Spatz** und
  **Schneider** (`FLY`, `flyStart`: Spatz überholt im Tiefflug; Schneider segelt vor dir und plumpst an einer sichtbaren Stelle
  in die Donau, `schneiderDive`/`divePt`/`diveFree`, Spritzer `splashFx`), **Einstein** (Hollandrad, Beine per Zwei-Glieder-
  Kinematik `pedalLegs`), **Ivo Gönner** (Amtskette, Ulmer Fahne), **St. Georgs Chorknaben** (Chor-Ton `choirStart`),
  **Fisch Heilbronner** (Marktstand), **Nabada**, **Fischerstechen** (Zillen Heck voraus, einer fällt), **Ulmer Schachtel**,
  **Münsterglocken** (nur Ton, `sndBell`), **Lichterserenade** (nur bei Abendsonne, additive Leuchtpunkte). Figuren aus
  `figParts`/`seatParts`/`armPivot`, alles wird beim Start gebaut und mit `gagEnd` wieder entfernt (`disposeTree`).
- **Windschatten** (`draftGain`/`draftFactor`): Faktor auf den Luftwiderstand – dicht dahinter (≤ 1,5 m) −30 %, bis 8 m auslaufend
  auf −8 %, ab zwei Fahrern knapp davor +5 % (max. −38 %); gilt für dich, Mitfahrer und Online-Fahrer. Anzeige `#draftBox` unter dem Gang
  (`updateDraft`, geglättet, ab 3 %).
- **Zonen** (`S.zones`, Taste Z, Click-Aktion `zones`): Leistungszonen `ZONES` (7, nach FTP), Pulszonen `HRZONES` (5, Anteil am Maximalpuls
  wie Garmin; `hrMaxUsed` = `S.hrMax`, sonst höchster 5 s gehaltener Puls `S.hrSeen` ab 165, sonst 185). Im HUD ersetzt ein Zonen-Balken
  (`zoneBar`, `.zb`) die Beschriftung von Leistung/Puls; mit `S.hidePow` steht statt der Watt groß die Zone. Statistik: Zeit in Leistungs-
  und Pulszonen (`zt`/`hzt`).
- **Abzeichen** (`BADGES`, `kalea_badges` = `{got:{id:Zeit},wo}`): je Abzeichen `ok` (Bedingung), `goal`+`v` (mit Fortschritt) oder `ev`
  (nur per `award`, z. B. `pb`, `sprint`, `ftp`). `badgeCtx` = Gesamtwerte aus `kalea_rides` (`badgeBase`, ohne Testmodus und laufende
  Fahrt) + laufende Fahrt + Runden/Bergwertungen/Überraschungen; `stepBadges` zählt je Fahrt in `BADGE.r` (Regen, Schnee, Abendsonne,
  früh/spät, Windschatten, ohne Watt, online) und prüft alle 5 s. Einblenden `badgePop` (nacheinander, nicht mit dem Bergwertungs-Banner),
  neue in der Statistik nach „Fahrt beenden“, Album unter Meine Fahrten (`renderBadges`), in der Sicherung enthalten. Beim ersten Start
  werden bisherige Fahrten still nachgetragen. Testmodus zählt nicht (Überraschungen schon).
- **Sicherheit Online:** Die MQTT-Broker sind öffentlich, jeder kann alle Räume mitlesen und hineinschreiben. Darum
  übernehmen `onPeerState`/`onRoomInfo`/`onCtl` nur erwartete Felder mit geprüften Werten (`netTxt` entfernt HTML-Zeichen, `netNum`
  begrenzt Zahlen, `netId`, `netRouteOk`, höchstens `NET_MAXPEERS` Mitfahrer). Fremde Texte nie ungeprüft in `innerHTML`.
  Sicherungsdateien laufen beim Laden durch `cleanDeep`. Die nachgeladene MQTT-Bibliothek (nur Online-Fassung) hat eine
  Prüfsumme (`integrity`) – bei einer anderen mqtt-Version neu berechnen.
- **Online-Gummiband** (`netRubber`, `NET.rf`, Raum-Flag `NET.info.rubber`, nur Gruppenfahrt): jeder Client rechnet den
  Abstand zur Gruppenmitte und bewegt sich mit `S.dist+=S.v·NET.rf·dt` (0,6…1,6) – Watt/Widerstand bleiben echt.
  Gesendet wird die effektive Geschwindigkeit. Stehende (<0,8 m/s) oder >1,5 km entfernte Mitfahrer zählen nicht.
  Bergwertung/Runde mit Gummiband (`a.rb`) zählt nicht als Bestzeit.
- **Runde geschafft:** `stepLap`/`finishLap` zeigen nach jeder vollen Runde ein Banner wie die Bergwertung. Wer mitten in der
  Runde einsteigt, bekommt die Rundenzeit erst ab der Ziellinie. Runden speichern Zwischenzeiten alle 100 m (`splits`),
  Schlüssel `lapKey()` (Welt_Route, `_r` = umgedreht).
- **Geist** (`GHOST`, `ghostTarget`, `stepGhost`, Schalter `S.ghost`): durchsichtiger Fahrer (`ghostLook` nach `toonify`).
  Vorrang: am Anstieg die KOM-Bestzeit (Zwischenzeiten alle 50 m), sonst eine gewählte frühere Fahrt (Statistik einer
  gespeicherten Fahrt → „Als Geist mitfahren“, nur gleiche Welt/Route/Richtung; Abstand über `odoAt`), sonst die Rundenbestzeit.
  Steht in der Mitfahrer-Liste mit Abstand.
- **Bildschirm wach** (`keepAwake`): Wake-Lock-Schnittstelle, sonst stummes Mini-Video in Schleife (`NOSLEEP_MP4`);
  an bei `startRide`, aus bei `endRide`, nach Tab-Wechsel neu.
- **Tageszeit & Wetter** (`TOD`, `WX`, `applyWeather`, `S.tod` zufall/morgen/mittag/abend/auto, `S.wx` zufall/sonnig/wolkig/
  nebel/regen): ändert Sonnenstand und -farbe, Himmel (gemeinsame `SUN_DIR`/`SKYTOP`/`HORIZON`), Licht, Nebeldichte
  (`applyFog`, auch Wasser-Shader), Wolken; Regen = `RAIN`-Striche rund um die Kamera (`stepRain`, Stärke 0…1). Wird in
  `buildWorld` neu angewendet. **Zufall in Maßen** (Standard, alte Vorgabe mittag/sonnig wird einmalig umgestellt, `sv:3`):
  `wxRandomize` bei jeder neuen Fahrt (meist schön, Nebel nur morgens), `stepWeather` wechselt alle 12–25 min zu einem
  Nachbarzustand und blendet 90 s über (`curWx` mischt), Regen dauert 4–9 min.
- **Richtung & Einstieg** (Menü bei den Routen): `REV` je Route in `kalea_rev` – `reverseArrays` dreht RX/RZ/RH/RNAME
  (Start bleibt Index 0), Anstiege dann per `detectClimbs` (Ulm: Name nach Straße, eigene KOM-/Runden-Schlüssel mit `_r`);
  online zählt die Richtung mit (`sameTrack`/`sameRoom`). `START_AT` = Einstieg (vor einem Anstieg oder alle 5 km), gilt beim
  Losfahren; während der Fahrt springt „Jetzt dorthin“ (`jumpTo`). Gefahrene Strecke ist `S.odo` (HUD, Statistik, Export),
  `S.dist` ist die Position auf der Runde.
- **Ohne Wattanzeige** (`S.hidePow`, Taste P): blendet Leistung/W·kg im HUD aus, Workouts zeigen nur das Ziel.
  **Workouts:** ⏭ bzw. Taste N überspringt den aktuellen Abschnitt (`skipWorkoutSeg`).
- **Meine Fahrten** (Menü, `renderRides`): Übersicht in `kalea_rides` (max. 500, mit `id` = `REC.start`), alle Messwerte in
  IndexedDB `ride_<id>` (`saveRideHistory`/`rideLoad`/`rideDelete`). Statistik zeigt jede Fahrt (`showStats(final,R)`, Fahrt-Objekt
  wie `curRide()`); Export FIT/TCX auch für alte Fahrten. Mitten in der Fahrt alle 2 min und beim Schließen gesichert
  (`autosaveRide`). „Sicherung speichern/laden“: JSON mit Fahrten, Bestzeiten und Runden (zusammengeführt, bessere Zeit bleibt).
- **FTP automatisch erkennen** (`estimateFtp`/`checkFtp`, Einstellung `S.ftpAuto` ask/auto/off): je Fahrt Bestleistungen
  3–60 min (`mmp` in `kalea_rides`, Testmodus-Fahrten zählen nicht), Hülle der letzten 6 Wochen → größter Wert aus 95 % der
  besten 20 min (Garmin/früher Zwift), bester Stunde und CP-Modell 3–20 min (nur bei plausibler Ausbelastung: W' 6–30 kJ,
  3 min > 1,2·CP, R² > 0,995). Nur nach oben (≥ +1 %, +3 W); Hinweis oben in der Statistik nach „Fahrt beenden“,
  abgelehnter Wert in `S.ftpNo`.
- **Trainer-Protokolle** (`setupTrainer`, `T.mode`): `ftms` (bevorzugt; Steigung 0x11, ERG 0x05; kann der Trainer keine
  Steigung – Feature-Bit 13 fehlt oder Antwort 0x02 –, gehen Widerstandsstufen 0x04 im Bereich aus 0x2AD6, `T.noSim`),
  `fec` (Tacx FE-C über Bluetooth: Dienst 6e40fec1…, schreiben auf …fec3 ohne Antwort, Daten auf …fec2; ANT+-Seiten mit
  `fecMsg`: 0x37 Gewicht/Rad, 0x32 Luftwiderstand, 0x33 Steigung, 0x31 ERG; Empfang 0x10 Tempo, 0x19 Watt/Kadenz),
  `wahoo` (ältere Wahoo ohne FTMS: Steuerkanal a026e005… im Cycling-Power-Dienst; 0x20 EE FC freischalten, 0x43 Gewicht/
  Crr/Cw, 0x46 Steigung `(g+1)·32768`, 0x42 ERG), `cps` (nur Watt, ohne Steuerung; Tempo aus Radumdrehungen, `cpsParse`).
  Gewicht/Luftwiderstand laufen als `T.pendingCfg` vor der Steigung (`pumpTrainer`). Kalibrieren nur mit FTMS.
- **Bluetooth robust:** Schreiben je Gerät in eigener Warteschlange mit 4-s-Zeitlimit (`bleSend`; früher EINE Warteschlange für
  alle – ein hängender Click-Befehl blockierte auch den Trainer). Verbindungsaufbau je Gerät nur einmal gleichzeitig (`oneAtATime`
  um `setupTrainerNow`/`setupClickNow`/…, Fehler mit `e.busy`), Benachrichtigungs-Empfänger über `onNotify` (ersetzt statt
  doppelt). Automatisch verbinden: höchstens ein Versuch je Gerät, frühestens alle 4 s (Geräte funken mehrmals pro Sekunde).
  Trainer weg: `onTrainerLost` versucht 10 min lang neu (eine Schleife, `T.reconn`), Wächter alle 5 s. **Daten-Wächter** (alle 2,5 s):
  laut Browser verbunden, aber > 4 s keine Daten bei laufendem Schwungrad → Meldungen von `T.dataCh` neu abonnieren, danach Verbindung
  neu aufbauen (vorher blieb die Anzeige dauerhaft bei 0 W). Steigung: kleine Änderungen alle 2 s, mittlere jede Sekunde, große und
  Schalten sofort, Schalt-Nachziehen alle 250 ms, 150 ms Pause zwischen Befehlen. `btLog`/`BTLOG` = Bluetooth-Protokoll im Menü
  (Geräte → „🔧 Bluetooth-Protokoll“, Kopieren-Knopf), bleibt über Neuladen erhalten (`kalea_btlog`, 200 Zeilen), schreibt auch Internet
  weg/da und App im Hintergrund mit; Fehlversuche nennen den Schritt (`T.step`). Neuverbinden trennt jeden 3. Versuch vorher sauber. Test ohne Geräte: künstliches `navigator.bluetooth` im Browser.
- **Powermeter** (optional, Rolle `pm`, `PM`, `setupPm`, `S.pmUse`): liefert dann Watt und Kadenz (`pmActive`/`pmCad`),
  der Trainer regelt nur den Widerstand (`trPower`/`trCad` schreiben dann nicht in `S.power`/`S.cadence`).
- **Geräte automatisch verbinden** (`S.autoDev`, `kalea_devs` = zuletzt benutzte Geräte je Rolle trainer/click[2]/cad/hr/pm,
  gemerkt nach erfolgreichem Verbinden): beim Start `autoConnect` → `navigator.bluetooth.getDevices()` (nur bereits erlaubte
  Geräte, kein Auswahlfenster) → `watchAdvertisements` bzw. alle 5 s `gatt.connect` (`connectRole`, nutzt `setupTrainer`/
  `setupClick`/`setupHr`/`setupCad`). Sind alle da, schließt das Geräte-Fenster von selbst. Fehlt `getDevices` (Chrome ggf.
  nur mit chrome://flags „new permissions backend for Web Bluetooth“, iOS/Bluefy je nach Version), zeigt `updateAutoUi` einen Hinweis.
- **Export:** FIT (`fitBytes`, eigener Encoder mit CRC; sport cycling / sub_sport virtual_activity → Strava erkennt eine
  virtuelle Fahrt) und TCX. In Ulm mit echter GPS-Spur (`localToLL` aus den gespeicherten x/z jedes Messpunkts) → Karte in
  Strava/Garmin Connect, auch für ältere Fahrten; Kalea (erfunden) ohne GPS. Direkte Strava-/Garmin-Anbindung bräuchte einen Server (OAuth-Geheimnis bzw. Garmin-Partnerprogramm).
- **Zwift Click v2:** Protokoll 0x23 (Tasten-Bitmaske), 0x37, 0x19 (Batterie), 0x15 (Leerlauf). Halten =
  Dauerschalten (`HOLD.pad`/`HOLD.bit`, erst nach 0,6 s – sonst schaltete eine spät ankommende Loslass-Meldung einen Gang zu viel;
  Abbruch nach 4 s). Doppelte Meldungen derselben Richtung innerhalb 150 ms zählen einmal (`clickDup`). **Tasten frei belegen:** `S.keymap` = Bit → Aktion (`KEY_DEF`:
  + Bit 12 und Y Bit 6 schwerer, − Bit 8 und B Bit 5 leichter, d. h. Schalten geht auch nur mit der rechten Hälfte;
  Aktionen `KEY_ACT`, ausgeführt in `runAction`; „Taste anlernen“ = `startMapLearn`). **Linke Hälfte wach halten**
  (`S.clickRefresh`, gespeichert als `clickRefresh2`, **standardmäßig aus**): alle 45 s die linke Hälfte kurz trennen und neu verbinden
  (`pad.refreshing`, `onClickLost`). Felix' Protokoll (Mac, Chrome) zeigte: Ein hängender Neuverbindungs-Versuch fror Bluetooth für ALLE
  Geräte ein (Trainer ohne Daten, Befehle ohne Antwort). Darum: Click-Verbinden mit eigenem Zeitlimit (`setupClick(pad,ms)`), hängende
  Versuche werden abgebrochen (`oneAtATime` → `gatt.disconnect()`), Wachhalten nur bei frischen Trainer-Daten, bei Trainer-Problemen
  `BT_PAUSE` 20 s (Click wartet, `btWait`) und laufende Click-Versuche abbrechen. Click-Akkuwarnung ab 30 %.
- **Kalibrieren** (Ausrollen, `CAL`, `calibStart`/`calibAnswer`/`onFtmsStatus`): FTMS 0x13 über den Control Point, Status
  über 0x2ADA (0x14: 04 = aufhören zu treten, 02 = fertig, 03 = Fehler); solange `T.calib` wird kein Widerstand gesendet.
  Ob der KICKR CORE das per FTMS kann, ist offen – sonst Hinweis auf die Wahoo-App.
- **Ulm-Koordinaten:** lokale Meter, Ursprung `ULM_DATA.origin` (48.3985, 9.9925), x = Ost, z = Süd,
  `ulmLL(lon,lat)`. Höhe y = Meter über NN − `UY0` (460).
- **Speicher:** `localStorage` (`kalea` = Einstellungen, `kalea_world`, `kalea_route_<welt>`, `kalea_kom`,
  `kalea_rides`, `kalea_rev`, `kalea_devs`, `kalea_laps`, `kalea_badges`, `kalea_btlog`, `kalea_map`, `kalea_net*`, `kalea_broker`), Gebäude-Cache in IndexedDB `kaleaRide`.
- **Fahrer-Modell** (`makeRider`, `animRider`, `placeRider`): Fahrer + Rennrad sind EIN `SkinnedMesh` mit 16 starren
  Knochen (`RB`, Matrizen direkt gesetzt, `matrixAutoUpdate=false`) → 1 Zeichenaufruf pro Fahrer. Teile über `rPart`
  (Farbe je Teil, harte Farbbänder via `rLatheBands`/`rLimbBands`). `animRider(o,phase,wheel,{v,w,g})` wählt Haltung:
  Wiegetritt (steil + kräftig oder Sprint), Unterlenker (schnelle Abfahrt ohne Treten); `placeRider(o,d,lat,v,dir)`
  legt den Fahrer in Kurven schräg. `toonMat` übernimmt `skinning`. Körper: Oberschenkel/Wade/Arme als Profile mit Muskelform, Hüftkugel am
  Oberschenkel-Knochen, gekrümmter Rücken (alle Rumpf-Teile nachträglich gebogen), Handschuhe; Rad mit Bremsscheiben, -sätteln, Rück-/Frontlicht. **Wiegetritt:** das Rad wiegt (±0,13 rad) unter dem fast ruhigen
  Oberkörper (Haltung aufrecht gerechnet, dann mit `toB` ins Rad-System gedreht, Kopf gegengedreht); Hüfte nur so hoch, dass kein Bein
  überstreckt (0,965 × Beinlänge), Oberkörper so weit vor, bis die Hände die Griffe erreichen.
- **Gelände Ulm** (`buildTerrainUlm`): grobes Netz (24–48 m), entlang der Strecke feine Zellen (6–8 m, `TERR.FINE`),
  Ränder zu groben Zellen linear (keine Risse). Unter der Fahrbahn eine Mulde, daneben max. 35 % Anstieg; die Straße hat
  seitliche Blenden. Exakte Netzhöhe: `terrH(x,z)` (`groundH` nutzt sie abseits der Strecke).
- **Bauwerke einpassen:** `addAt(group,p,ry,yOff,{rect,fixed})` schiebt Wahrzeichen anhand ihrer Bounding-Box auf den
  nächsten Platz ohne Strecke/Nebenstraße/Fluss (`landFit`, p wird angepasst; Münster fest).
- **Flüsse** (`ULM_DATA.rivers`: Donau = Index 0, Iller, Blau; Punkte `[x,z,halbeBreite+,halbeBreite−,Wasserspiegel]` aus
  OSM-Wasserflächen): `RIV`-Segmente mit `ri`, `RIVW[ri]` = Breiten/Wasserspiegel je Punkt. `riverDist()` liefert `d`
  (auf `RIVER_HW` normiert), `hw`, `wy` (Wasserspiegel). `riverFit` macht einen Fluss nur dort schmaler, wo echte Häuser
  oder Uferwege ihn sonst schneiden würden. `ULM.river` = Donau (Stadtmauer, Ausflugsboote).
- **Weltbereich Ulm** (`ULM.area`): Innenstadt-Kern (`ULM_CORE`) plus 2,5 km um die gefahrene Route – Gelände, Bäume,
  Bebauung und Karte richten sich danach. Ortschaften an den Umland-Routen kommen als Zonen aus `ULM_DATA.zones`
  (`ulmZone` mit 500-m-Raster `ZONEG`). Klöster Wiblingen/Oberelchingen (`buildKloster`) nur, wenn im Bereich.
- **Routen Ulm:** Große Runde, Donau, Michelsberg, Eselsberg, Kuhberg (Innenstadt) sowie Donau & Kloster Elchingen
  (25 km), Iller & Kloster Wiblingen (24 km), Blautal & Hochsträß (31 km) und die flache Donauauen-Runde (21 km, ohne
  Anstieg: Elchingen-Runde ohne Klosterberg, über Unterelchingen abgekürzt; `follow` in `NEW_ROUTES` = Stücke vorhandener
  Runden als Korridor, `route_part`) – Start/Ziel jeweils Neue Straße am Münster.
  **Echte Runden, nie hin und zurück:** Der Router in `tools/ulm_routen.py` nutzt nur den Teil des Wegenetzes ohne
  Sackgassen/Wendeschleifen (Brücken-Kanten entfernt), wendet nie auf der Stelle, meidet Haarnadeln und befahrene Kanten
  (×30) und weicht gefundenen Wenden automatisch aus. `route_issues` meldet Wenden, Hin-und-zurück und kleine Schleifen.
  Die alten Innenstadt-Runden bleiben, nur ihre Wenden sind über `OLD_PATCHES`/`splice_route` ersetzt (Michelsberg und
  Eselsberg abgeschnitten, Kuhberg vom Fort über den Weg hinunter, Safranberg oben entlang und über die Serpentinen zur
  Donau; markiert mit `fix:1`). Bestzeiten gelten nur, solange ein Anstieg gleich lang bleibt (`komSame`, ±60 m).
- **Äußerer Boden:** Die große Bodenfläche bis zum Horizont liegt unter dem tiefsten Gelände (flussabwärts ist das
  Donautal tiefer als in Ulm – vorher ragte sie bei Elchingen über die Straße). Schrägdächer echter Häuser nur auf fast
  rechteckigen Grundrissen (Fläche/Mindest-Rechteck > 0,8), sonst ragt das Dach über die Straße.
- **Straßenrand** (`buildRoadside`, nach den Häusern, vor den Bäumen): Ortsschilder mit echten Namen an Ortsgrenzen (Dörfer =
  Zonen mit Namen, sonst Ulm/Neu-Ulm nach Donau-/Iller-Seite; kurze Lücken zwischen Stadtteilen zählen nicht), Verkehrsschilder
  (Kurve, Radweg, Vorfahrt, Zone 30, 50), Bushaltestellen, Bänke mit Abfalleimer, Fahrradständer mit Rädern, Litfaßsäulen,
  Brunnen, Hecken/Zäune/Mauern vor Gärten, Weidezäune, Ampeln und Zebrastreifen an Kreuzungen (Nebenstraßen enden 12 m vor der
  Streckenmitte → Kreuzung, wo eine näher als 14 m herankommt), Rad-Piktogramme auf Radwegen, Gehwege mit Bordstein in Orten.
  Alles in EINEM Material mit Schilder-Atlas `signAtlas` (Bereiche `SA`, Alpha-Test, Rückseiten-Silhouetten `SIL`), je Kachel
  zusammengefasst (`rsTpl` → `rsPut` → `rsFlush`), Platzprüfung `rsFree`/`rsMark`; `RS.log` listet, was wo steht (für Tests).
  Leitpfosten nur außerorts. Achtung: in den langen Code-Zeilen nie `//`-Kommentare mitten in die Zeile setzen (verschluckt den Rest).
- **Seen** (`ULM_DATA.lakes`, `LAKES`/`LAKEG`, `lakeDist` = Abstand zum Ufer, innen negativ): `riverDist` zählt Seen mit
  (`lake` gesetzt, `s` = null), dadurch meiden Bäume, Häuser, Figuren usw. sie automatisch. Wasserspiegel = tiefster Uferpunkt
  im Höhenraster − 0,35 m, `ulmHeight` hebt ein flaches Becken aus, am Ufer nahe der Strecke ist das Geländenetz fein.
  Wasserfläche mit dem Donau-Shader (`buildRiverUlm`), dazu Schilf, Seerosen, Bootsstege mit Booten und Anglern.
- **Felder** (`fieldAt`/`fieldCell`: schräges 170 × 120-m-Raster, Arten Wiese/Getreide/Mais/Acker/Raps/gemähte Wiese, Farben je
  Tag im Jahr `SEAS.doy` in `fieldColor`): `fieldBlend` = Gelände-Shader mit Datentextur je Feld (`FIELD.tex`) → Feldfarbe mit
  scharfer Kante, Reihen (Ausblenden über `fwidth`, sonst Moiré), Fahrgassen, Feldwege; Attribut `fld` = wie sehr hier Feld ist.
- **Landschaft** (`buildLandscape`, nach dem Straßenrand): Heuballen nach der Ernte, Kiesbänke an der Donau, Bootsstege, Angler,
  Wegkreuze und Aussichtsbänke aus `pois`, Strommasten mit durchhängenden Leitungen (meiden Orte), Windräder auf Anhöhen
  (`LAND.rotors`, `stepLand`).
- **Bewegung** (mit `S.life`): Autos und Busse auf den Nebenstraßen (`TRAF`, `buildTraffic`/`stepTraffic`: Linien ohne
  Wasser, Einsetzen 110–420 m von der Kamera, fahren von der Strecke weg), Schmetterlinge am Wegrand (`BFLY`, Frühling bis
  Herbstanfang, nicht bei Regen), Starenschwarm über den Feldern (`STAR`, Herbst bis Frühling), Wimpel flattern (ein Mesh je
  Wimpelkette, Attribut `flap`), Wolken ziehen. Bahn/Straßenbahn fehlen: dafür bräuchte es Gleisdaten aus OSM.
- **Licht & Stimmung:** `glowMat` lässt warmweiße/gelbe Teile (Laternenköpfe, Scheinwerfer, Lichterketten) abends leuchten
  (`NIGHT`), `HALO` = Lichthöfe der Laternen (Billboards, ein Zeichenaufruf), `wetRoad` = nasse Straße mit Pfützen (`WET` folgt
  dem Regen: schnell nass, langsam trocken), `MIST` = Bodennebel-Schichten im Tal am Morgen (nur von oben sichtbar, nicht auf
  `low`), Schneefall statt Regen im Schnee-Winter (`RAIN.snow`), Weihnachtsmarkt am Münster im Advent bzw. im Winter (`buildXmas`).
- **Wahrzeichen-Details:** Rathaus mit bemalter Fassade (`rathausFacadeTex`, Laubengang) und astronomischer Uhr am Ostgiebel
  (`astroClockTex`), Erker; Metzgerturm mit Tordurchgang und Uhr; Schwörhaus mit Schwörbalkon und Dachreiter; Brücken mit
  Mittelholm und Laternen (`lampGlass` leuchtet abends, Lichthöfe über `HALO_PTS`). `box()` nimmt auch eine Material-Liste je Seite.
- **Winterkleidung** (`riderCold`: Ulm im Winter/Schnee oder bei kahlen Bäumen): `makeRider` zieht allen Fahrern langes Trikot,
  lange schwarze Hose, Vollfinger-Handschuhe und dunkle Überschuhe an (`opts.cold` überschreibt); in der Ich-Sicht Unterarme in Trikotfarbe.
- **Fahrer-Vielfalt:** `makeRider(…,{pattern,deep})` – Trikotmuster 0 klassisch, 1 Brust-Streifen, 2 Schärpe, 3 Seitenteile
  (Farbe als Funktion in `rLatheBands`), Hochprofilfelgen (`rWheel(…,deep)`); ohne Angabe nach dem Namen gewürfelt.
- **Horizont** (`buildSkyExtrasUlm`, `backdropRing`): hinter der Welt zwei Kulissen-Ringe (bewaldete Höhenzüge ≈ 5 km, Hügelketten ≈ 9 km)
  vor dem alten Alb-/Alpen-Ring; Shader mischt zur Horizontfarbe, `HAZE` (aus `applyFog`) lässt sie bei Dunst/Regen verschwinden;
  schreiben keine Tiefe (keine Konturen), folgen der Kamera. Nachbearbeitung (`grade` im Konturen-Shader): etwas mehr Sättigung/Kontrast,
  leichte Vignette.
- **Mehr echte Gebäude** (breiterer Streifen als 220 m) wurde im Nov. 2026 versucht und verworfen: Overpass ist aus der Cloud-Umgebung
  praktisch nicht erreichbar, Felix will es nicht weiterverfolgen.
- **Hoher Himmel** (`skyDetails`): Schleierwolken (flache halbdurchsichtige Flächen, gut 2 km hoch) und ein Flugzeug mit Kondensstreifen;
  hängen in `clouds` (ziehen mit, grau bei Regen, weg bei Nebel).
- **Gras** (`grassGeo`/`grassMat`): 13 dünne, gebogene Halme je Büschel mit Farbverlauf, Normalen nach oben, `depthWrite:false` +
  `renderOrder` 3 → keine dunklen Konturen um die Halme; empfängt Schatten.
- **Ich-Sicht** (`VIEWS[4]` mit `fp`, `fpvCamera`, `S.cam` wird gespeichert; Taste C, Knopf `#camBtn`, Click-Aktion `cam`, `camNext` zeigt den
  Namen): Kamera etwas hinter/unter den Augen des eigenen Fahrers (Kopfbewegung nur zu 35 % übernommen, sonst rutscht der Lenker im Wiegetritt
  aus dem Bild), Blick 0,24 rad nach unten, Steigung zu 60 % mitschauen, Kopf halb in der Kurvenlage, Atmen/Nicken/Pflaster-Rubbeln, `near` 0,08.
  Kopf, Rumpf und Arme des Modells werden erst direkt vor dem Bild-Zeichnen ausgeblendet (`fpvHide` in `onBeforeRender`, Knochen auf null) – der
  Schatten zeigt so den ganzen Fahrer. Eigene Arme/Handschuhe (`fpvArms`; im Winter lange Ärmel und Vollfinger) und Radcomputer (`fpvDevice`,
  Canvas `fpvDraw` 4×/s: Tempo, Watt, Trittfrequenz, Puls, Steigung, Zeit, Gang) hängen am Rad-Knochen (wiegen mit). Höhenprofil ist dann
  ausgeblendet (`body.fpv`), Mitfahrer werden erst unter 1,6 m ausgeblendet.
  Hände bewegen sich: Schalten = rechte Finger schwenken den Hebel nach innen (`FPV.shf`, aus `S.shiftT`/`S.upT`), Bremsen in Kurven = Finger
  greifen um den Hebel, Kopf nickt leicht vor (`FPV.brk`, aus `S.brakeT`; `fpvHands`). **Ohne Anzeigen** (`S.fpClean`, Taste H, Click-Aktion
  `hud`, Menü → 🎨 Grafik): blendet in der Ich-Sicht das ganze HUD und die Ortsschilder-Beschriftungen aus (`body.fpclean`), Menü-/Kamera-Knopf
  bleiben schwach sichtbar; der Radcomputer zeigt dann bei ERG/Workout das Ziel. Halter = dünnes Rohr unter dem Gerät (ein Klotz davor sah wie
  ein zweiter Computer aus). Rubbeln in der Ich-Sicht bewusst schwach (Pflaster ≈ 4 mm).
  **Radcomputer-Seiten** (`FPV_PAGES`, `FPV.page`, `fpvPage`; Taste D, Click-Aktion `page` = Standard **A** rechts – alte Belegungen bekommen A einmalig
  über `keymap()`/`_pg`, Tippen aufs Bild in der Ich-Sicht): Daten, Karte (`drawMap` mit `opts.w/h`, mitdrehend), Anstieg (Profil nach Steigung
  gefärbt `GRC`, Rest-km/-hm; ohne Anstieg die nächsten 3 km), Leistung (3-s-Watt, Zone, W/kg, FTP %/Ziel, Pulszone), Fahrt (Summen/Schnitte,
  Runde, Ø Puls). `fpvAutoPage`: 300 m vor und im Anstieg (`climbNow`) geht die Anstiegs-Seite auf, danach zurück; wer selbst umschaltet,
  wird bis zum nächsten Anstieg in Ruhe gelassen (`FPV.autoDone`).
- **Bild-Stil** (`S.look`, `LOOKS`, Menü → 🎨 Grafik „Bild-Stil“, Standard **warm**; `klassisch` = alter Comic): Nachbearbeitung im Konturen-Shader
  (`initPost`/`lookUniforms`): feine Konturen in dunklerer Objektfarbe (`inkMix`), die in der Ferne verschwinden (`fade`), Tiefen-Schattierung aus
  dem Tiefenpuffer (`aoK`, 8 Proben, nicht auf `low`), farbiger Dunst (`hazeK`/`hazeCol` aus `HORIZON`), Bloom auf ¼ Größe (`rtH1/rtH2`, nicht
  auf `low`), Farbstimmung (`grade`: `gain`, `satK`, `conK`, `lift`, `vig`), Randunschärfe ab ~28 km/h statt Comic-Strichen (`blurK`). Warm auf
  Felix' Wunsch nicht zu warm, eher düster: wenig Sättigung (0,93), viel Kontrast (0,28). Licht je Stil (`light` in `applyWeather`), Sonnenschein
  im Himmel (`glow`). **Spiegelungen** (`REFL`): Fenster spiegeln den Himmel (stärker bei flachem Blick, `facadeMat`), Asphalt glänzt zum
  Horizont hin, nass deutlich (`wetRoad`). Laub weich schattiert (`folMat` ohne `flatShading`, außer klassisch/Fern-LOD). **Neues HUD/Menüs**
  (`body.ui2`, `lk-warm`, `lowq` = ohne Unschärfe-Glas): Glas-Leisten, Systemschrift, SVG-Symbole, Menüs hell mit dunklem Kopf; nur Farben/Rahmen
  im CSS-Block „Neues HUD“ bzw. „Menüs & Fenster im neuen Stil“, Größen/Lagen bleiben bei den alten Regeln (Handy-Blöcke). Ortsnamen als dunkle
  Pille (`bubbleSprite`/`textSprite` nach `lookUi2()`), Höhenprofil-Farben in `drawProfile`. Stilwechsel baut die Welt neu. **Mitfahrer-Liste nur
  online** (`updateRiders`). **Laufrad-Unschärfe** (`WB`, `stepWheelBlur`): eine InstancedMesh-Wischscheibe je Laufrad ab 18 km/h (Fahrer-Matrix ×
  Rad-Knochen). Kamera dahinter: Blickpunkt träger (3,4/s), Rubbeln halbiert. Straße mit Flicken, vergossenen Rissen, Ölflecken (`asphaltTex`).
- **Kamera:** Grundrisse mit Dachhöhe in `CAMOCC` (`camOccAdd`); steht ein Haus zwischen Kamera und Fahrer, rückt sie heran.
- **Texturen** werden im Browser gezeichnet: `asphaltTex`, `grassDetailTex` (+ `detailBlend` = zweite, gröbere Ebene im
  Shader), `roofTileTex` (Dachziegel). Laub: Flächen-Helligkeit in `merge` (3. Wert).
- **Fassaden** (`facadeAtlas`, `facadeMat`, Stile `FST`: Altbau, Fensterläden, Fachwerk, Nachkriegsbau, Wohnblock mit Balkon,
  Büro, Halle, Laden): Atlas 4 × 2 Kacheln à Fensterachse 3,4 m × Etage 3,1 m, Kachel je Wand über Attribut `fst` (gerundet,
  sonst flimmern einzelne Pixel), im Alphakanal das Glas → abends leuchten einzelne Fenster (`NIGHT`, in `applyWeather`).
  Echte Häuser: Stil nach Gebäudeart/Etagen/Viertel (Dörfer = Zonen mit Namen, `ulmZone().n`), Läden im Erdgeschoss an der
  Strecke, Farben `FAC_COLS`/`ROOF_COLS`, auf Schrägdächern Kamine, Gauben, Solaranlagen (nach Süden), Schnee im Winter.
  Ausgedachte Häuser (`buildCityUlm`) nutzen denselben Atlas als Instanzen (`facadeMat(true)`: UV aus der Instanz-Größe,
  `fst` ≥ 8 = Laden im Erdgeschoss).
- **Bäume** (`TREE_SP` = Arten mit Geometrie `g`, Form `sx`/`sy`, Sommer-/Herbst-/Blütenfarben, Stammfarbe; `TREE_GEOS`):
  Linde, Ahorn, Kastanie, Buche, Eiche, Platane (runde Krone), Birke, Pappel, Erle (schlank), Trauerweide, Obstbaum (mit
  Äpfeln), Fichte, Kiefer, Busch, Schilf; Kalea: Palme, Tropenbaum, Blütenbaum. Art nach Standort (`species` in
  `buildVegetationUlm`: Ufer/Auwald, Gärten, Hochfläche, Forste), dazu Alleen entlang der Strecke, Streuobstwiesen am
  Ortsrand, Schilf an Ufern. Erst sammeln (`plantAdd`/`plantPick`), dann `plantFlush` → `plantChunks`. Material `folMat`:
  Attribut `leaf` (0 Holz → Farbe aus `iTrunk`, 1 Laub → `instanceColor`, 2 feste Farbe), Wind (`WIND`, im Bild-Takt),
  Schnee auf nach oben zeigenden Flächen. **Nah/Fern je Baum auf der Grafikkarte** (`TREE_LOD` 1/2, `uLod` = `LOD_R`):
  Nah-Kacheln ≈ 0,6 × `LOD_R`, Fern-Kacheln 3 × `CHUNK` und nur wenige Formen (`LOFIT`) → wenige Zeichenaufrufe.
  `toonMat` übernimmt eigene Shader, wenn `userData.obc` (oder `det`) gesetzt ist. Laubballen der Nah-Variante sind ausgebeult (`lumpy`),
  Rundkronen haben 8 Ballen, das Laub ist unten dunkler und oben heller (im Shader, nur `TREE_LOD` 1).
- **Jahreszeit** (`S.season` auto/fruehling/sommer/herbst/winter/schnee, `seasonCalc` → `SEAS` in `buildWorld`): nach Datum
  Herbstfärbung `au` ab Mitte Sept., kahle Bäume `bare` im November/Winter (`bareGeo`, fern graue Zweig-Wolke), Obstblüte
  im April, frisches Grün im Mai, Äpfel Aug.–Okt.; Winter manchmal mit Schnee (Boden in `buildTerrainUlm`, kein Gras/keine
  Blumen). Nur Ulm, Kalea bleibt Sommer. Wechsel baut die Welt neu.
- **Leistung:** Stufen `high` (MacBook/PC, alle Details), `medium` (ältere Laptops), `low` (Tablet/iPad/Handy: halbe Mengen,
  keine Zäune/Gauben/Bodennebel, kleinere Sichtweiten). Ruckelt es trotz kleinster Auflösung über 30 s, schlägt ein Hinweis
  einmal pro Sitzung die nächstniedrigere Stufe vor (`PERF.slow`). Messwerte (Zeichenaufrufe im Bild): high ~1350–1600,
  low ~230–470. iPad/Handy laufen auf Qualität `low`. Bäume/Büsche haben eine grobe Fern-Variante (`withLo`), andere
  Kacheln werden in `updateCull` nach `LOD_R`/`CULL_R` umgeschaltet. Gras nur bis `GRASS_R` (`opts.grass`, nicht in `CULLS`). Neue Objekte als `InstancedMesh` bzw. über `mergeGroup`
  in CHUNK-Kacheln, Schatten werden nur jedes 2. Bild neu berechnet – das so beibehalten, Felix' PC wurde
  sonst heiß.

## Konventionen
- **Keine Zwift-Namen** in App, Texten und Code (Markenrecht). Neutral: „Click-Schalter“, „Leichtlauf“,
  „Standard (24 Gänge)“. Erlaubt sind nur der Bluetooth-Namensfilter und ein Kompatibilitätshinweis beim Gerät.
- **Farben:** Violett `#490cb8`, Lila `#9d20a3`, Pink `#eb567b` (Akzent), Gelb `#f8d74e`, Tinte `#1e0f3a`.
- UI-Texte und Kommentare auf Deutsch, kurz, mit Emojis sparsam wie bisher.
- three.js bleibt auf **r128** (CDN cdnjs). Keine weiteren Abhängigkeiten ohne Not; alles muss sich für die
  Offline-Fassung einbetten lassen.
- Tastatur: ↑/+ hoch, ↓/− runter, C Kamera (auch Ich-Sicht), H Ich-Sicht ohne Anzeigen, D Radcomputer-Seite, M Karte, I Statistik, E ERG, F Vollbild, T Ton, P Watt ein/aus, Z Zonen ein/aus, N nächstes
  Workout-Intervall, W/S Testleistung, Esc Menü.
- **Handy-Layout:** eigene CSS-Blöcke am Ende von `index.html` für Hochformat (`max-width:520px`) und Querformat
  (`max-height:500px`). Neue HUD-Elemente dort mit anpassen. Vollbild über `toggleFullscreen` (iPhone kann es nicht).
- Attribution erhalten: Karten-/Gebäudedaten © OpenStreetMap-Mitwirkende (ODbL), Höhen EU-DEM (Copernicus; über
  OpenTopoData bzw. AWS Terrain Tiles).
- **Persönliche Fahrdateien (.fit/.tcx) nie einchecken** – sie enthalten GPS-Spuren (s. `.gitignore`).

## Testen
- Ohne Trainer: im Menü „Ohne Trainer testen“ (`S.sim`), Leistung mit W/S.
- Grafik-Prüfung: Hilfsskripte im Verlauf prüften jede Strecke auf Häuser/Objekte/Hänge auf der Fahrbahn und Häuser im
  Fluss (Grundrisse `MAPPOLY`/`MAPBLD`, Instanzen, Strahltest gegen Bauwerke, `terrH` am Fahrbahnrand).
- Automatisiert: Playwright + Chromium (`--use-angle=swiftshader --enable-unsafe-swiftshader`). In der
  Cloud-Umgebung ist das CDN oft gesperrt → entweder `dist/kalea-ride-offline.html` testen oder
  `page.route('https://cdnjs.cloudflare.com/**', …)` auf `node_modules/three/build/three.min.js` umleiten.
  Physik lässt sich ohne Grafik prüfen: `S.sim=true; S.simPower=180;` und `stepPhysics(0.25)` in einer Schleife.
  Ohne `prof:1` in `kalea` erscheint beim Start zuerst der Willkommens-Assistent statt des Geräte-Fensters.
- Vor dem Abgeben: `python3 tools/build.py` muss ohne Fehler durchlaufen.

## Veröffentlichen
- Jeder Push auf `main` baut die App per GitHub Actions (`.github/workflows/pages.yml`) und stellt sie auf
  https://6s2tkg87cn-ux.github.io/kalea-ride/ (Startseite = Offline-Fassung). Das Repository ist öffentlich.
- **Felix möchte, dass Claude fertige Arbeit selbstständig abgibt:** testen, bauen, PR erstellen und ohne Rückfrage
  nach `main` mergen.
- Commits mit der anonymen Adresse `343975191+6s2tkg87cn-ux@users.noreply.github.com` als Autor, nie mit Felix'
  privater E-Mail-Adresse.
