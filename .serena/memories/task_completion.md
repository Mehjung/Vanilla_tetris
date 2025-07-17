# Task Completion Workflow

## Nach Abschluss einer Aufgabe

**1. Code-Qualität prüfen:**
- Syntax in JavaScript-Dateien überprüfen: `node -c index.js`
- HTML-Validierung manuell im Browser testen
- Console-Ausgaben in Browser-Entwicklertools prüfen

**2. Funktionalität testen:**
- JavaScript ausführen: `node index.js`
- HTML im Browser öffnen: `start index.html`
- Alle Features manuell testen

**3. Dokumentation aktualisieren:**
- README.md erstellen/aktualisieren (falls vorhanden)
- Kommentare im Code überprüfen
- Package.json Beschreibung aktualisieren falls nötig

**4. Version Control (falls Git verwendet):**
- `git add .` - Änderungen staggen
- `git commit -m "Beschreibung der Änderungen"` - Commit erstellen
- `git status` - Finalen Status prüfen

**5. Projekt aufräumen:**
- Temporäre Dateien entfernen
- Ungenutzte Dependencies entfernen: `npm uninstall <package>`
- Console.log Statements für Production entfernen/anpassen

**Aktuell keine automatisierten Tests, Linting oder Formatting konfiguriert.**

## Qualitätskriterien
- Code läuft ohne Syntax-Fehler
- HTML validiert korrekt im Browser
- Alle Features funktionieren wie erwartet
- Code ist sauber und verständlich kommentiert