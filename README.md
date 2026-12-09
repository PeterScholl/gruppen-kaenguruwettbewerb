# Känguru – Interaktive Team-Lösung

**▶ Direkt im Browser nutzen:** <https://spiele.unterrichtsportal.org/kaenguru/kaenguru1.html>

Eine kleine Web-App, mit der Schülergruppen Aufgaben des Mathematik-Wettbewerbs
[Känguru der Mathematik](https://www.mathe-kaenguru.de/) im Team lösen und ihre Antworten sofort überprüfen
können. Die App zeigt nur an, ob eine Antwort richtig ist, und misst die Zeit. Die Aufgaben selbst liegen
z. B. ausgedruckt oder über die [Aufgabensammlung](https://www.mathe-kaenguru.de/chronik/aufgaben/index.html) vor.

## Nutzung

Es ist keine Installation nötig. Am einfachsten öffnet man die
[Online-Version](https://spiele.unterrichtsportal.org/kaenguru/kaenguru1.html). Alternativ kann man das Repository
herunterladen und `kaenguru1.html` lokal im Browser öffnen.

1. **Lösungscode festlegen:** Entweder den Code (24 oder 30 Buchstaben A–E) eingeben und
   **Initialisieren** klicken. Oder **Jahr** und **Klassenstufe** auswählen und **Übernehmen** klicken.
   Der Code wird danach verborgen.
2. **Aufgaben auswählen (optional):** Mit den Häkchen **Block A/B/C** ganze Blöcke an- oder abwählen
   oder einzelne Aufgaben per Häkchen streichen. Das ist z. B. sinnvoll, wenn wenig Zeit ist.
3. **Sperrzeit (optional):** Hier wird eingestellt, wie viele Sekunden eine Aufgabe nach einer falschen
   Antwort gesperrt ist. Standard sind 120 s, bei 0 gibt es keine Sperre.
4. **Start:** Die Uhr läuft. Richtige Antworten werden grün, falsche rot markiert.
   Sind alle ausgewählten Aufgaben gelöst, stoppt die Uhr automatisch.

Der Button **(i)** neben der Überschrift zeigt diese Anleitung auch in der App an. 🎵 schaltet eine
dezente Hintergrundmusik ein (sie wird im Browser erzeugt).

## Lösungen ergänzen

Die Lösungscodes stehen in [`solutions.js`](solutions.js), sortiert nach Jahr und Klassenstufe. Leerzeichen
werden ignoriert. Werden für eine Aufgabe mehrere Antworten als richtig gewertet, kommen sie in eckige Klammern,
z. B. `CEE[BA]BCAB` (B4 = B oder A). Das geht auch bei der Eingabe in der App. Neue Jahrgänge
bitte erst eintragen, wenn der Känguru-Verein die offiziellen Lösungen veröffentlicht hat.

## Dateien

| Datei | Inhalt |
| --- | --- |
| `kaenguru1.html` | Oberfläche |
| `kaenguru.js` | Programmlogik |
| `kaenguru.css` | Gestaltung |
| `solutions.js` | Lösungscodes der vergangenen Jahre |
| `backgroundMusic.js` | Hintergrundmusik (Web Audio API) |
| `applause-cheer-236786.mp3` | Applaus beim Lösen aller Aufgaben |

## Quellen & Hinweise

- „Känguru der Mathematik“ ist ein Wettbewerb des Mathematikwettbewerb Känguru e. V. Dieses Projekt
  ist ein inoffizielles Hilfsmittel für den Unterricht und steht in keiner Verbindung zum Verein.
- Applaus-Sound: „applause-cheer“ von [Pixabay](https://pixabay.com/sound-effects/), genutzt unter der
  [Pixabay Content License](https://pixabay.com/service/license-summary/). Die MIT-Lizenz gilt nicht für diese Datei.

## Lizenz

Der Quellcode steht unter der [MIT-Lizenz](LICENSE).
