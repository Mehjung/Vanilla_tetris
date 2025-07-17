# Suggested Commands für das Projekt

## Entwicklungskommandos

**Projekt starten:**
- `"C:\Program Files\nodejs\node.exe" index.js` - JavaScript-Datei ausführen
- HTML-Datei direkt im Browser öffnen: `start index.html` (Windows)

**Paketmanagement:**
- `"C:\Program Files\nodejs\npm" install` - Dependencies installieren
- `"C:\Program Files\nodejs\npm" install <package>` - Spezifisches Paket installieren
- `"C:\Program Files\nodejs\npm" install -D <package>` - Development Dependency installieren
- `"C:\Program Files\nodejs\npm" list` - Installierte Pakete anzeigen

**Entwicklung:**
- `"C:\Program Files\nodejs\npm" run test` - Tests ausführen (aktuell Platzhalter)
- `"C:\Program Files\nodejs\npm" run start` - Hauptskript starten (falls konfiguriert)
- `"C:\Program Files\nodejs\npm" test` - Tests direkt ausführen

**Datei-Operationen:**
- `type index.js` - JavaScript-Code anzeigen
- `type index.html` - HTML-Code anzeigen
- `dir` - Projektdateien auflisten

**Git (falls Repository initialisiert):**
- `git init` - Git Repository initialisieren
- `git add .` - Alle Änderungen staggen
- `git commit -m "message"` - Änderungen committen
- `git status` - Repository-Status prüfen

**Browser-Tests:**
- `start index.html` - HTML-Datei im Standard-Browser öffnen
- `start .` - Projektverzeichnis im Explorer öffnen

## Wichtige Entwicklungsschritte

1. **Neue Features entwickeln:** Code in index.js oder neue .js Dateien schreiben
2. **Frontend testen:** index.html im Browser öffnen
3. **Backend testen:** `"C:\Program Files\nodejs\node.exe" index.js` ausführen
4. **Dependencies hinzufügen:** `"C:\Program Files\nodejs\npm" install <package>` verwenden

## Hinweise zu den Pfaden

- Node.js Installation: `C:\Program Files\nodejs\node.exe`
- npm Installation: `C:\Program Files\nodejs\npm` (primär) oder `C:\Users\isla\AppData\Roaming\npm\npm` (sekundär)
- Die Anführungszeichen sind wichtig wegen der Leerzeichen im Pfad "Program Files"