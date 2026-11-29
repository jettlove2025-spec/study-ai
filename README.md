# Study AI

Dein deutschsprachiger KI-Lernassistent im Modern-Dark-Design.

## Enthalten
- Responsives Dashboard für Desktop und Smartphone
- AI-Chat-Oberfläche
- Schnellstarts für Lernzettel, Karteikarten, Übungsschulaufgaben und Quiz
- Cloudflare Pages Function als geschütztes Backend für die Gemini API
- API-Schlüssel bleibt serverseitig und wird nicht in den Browser-Code eingebaut

## 1. Was du brauchst
- Einen kostenlosen GitHub-Account
- Einen Cloudflare-Account
- Einen Gemini API-Key aus Google AI Studio: https://aistudio.google.com/apikey
- Optional Node.js, wenn du die Website lokal am PC testen willst

## 2. Lokal starten (optional)
Installiere Node.js LTS. Öffne dann im Projektordner ein Terminal:

```bash
npm install
npm run dev
```

Für den lokalen KI-Endpunkt brauchst du zusätzlich die Wrangler CLI:

```bash
npm install -D wrangler
npx wrangler pages dev dist
```

Lege eine Datei `.dev.vars` im Projektordner an (nicht veröffentlichen!) und trage ein:

```env
GEMINI_API_KEY=DEIN_ECHTER_API_KEY
```

Baue vorher mit `npm run build`. Für eine komfortablere lokale Entwicklung kann Vite und Wrangler parallel gestartet werden; die API-Funktion wird beim Pages-Dev-Server ausgeführt.

## 3. Auf GitHub hochladen
1. Öffne https://github.com/new
2. Repository-Name: `study-ai`
3. Wähle **Public** oder **Private** und erstelle das Repository.
4. Lade den entpackten Inhalt dieses Ordners hoch. Wichtig: `src`, `functions`, `package.json` und `index.html` müssen direkt im Hauptordner liegen.
5. Committe die Dateien.

## 4. Kostenlos veröffentlichen mit Cloudflare Pages
Wir verwenden Cloudflare Pages statt GitHub Pages, weil Study AI auch einen sicheren Server-Endpunkt für die KI benötigt.

1. Öffne https://dash.cloudflare.com/
2. Gehe zu **Workers & Pages** → **Create application** → **Pages** → **Connect to Git**.
3. Verbinde GitHub und wähle dein `study-ai` Repository.
4. Build-Einstellungen:
   - Framework preset: `Vite`
   - Build command: `npm run build`
   - Build output directory: `dist`
5. Starte das Deployment.
6. Öffne dein Pages-Projekt → **Settings** → **Variables and Secrets** (bzw. Environment variables).
7. Füge als Secret hinzu:
   - Name: `GEMINI_API_KEY`
   - Value: dein API-Key aus Google AI Studio
8. Speichere und starte ein neues Deployment.

Danach findest du deine Website unter einer Adresse wie `https://study-ai-deinname.pages.dev`.

## Wichtige Hinweise
- Der Gemini Free Tier hat Nutzungs- und Modelllimits. Kostenlosigkeit und Verfügbarkeit können sich ändern.
- Im kostenlosen Gemini-Tarif können Eingaben zur Verbesserung von Google-Produkten verwendet werden. Lade daher keine sensiblen oder vertraulichen Schuldokumente hoch.
- Veröffentliche deinen API-Key niemals in GitHub, im Frontend oder in Screenshots.
- Diese erste Version ist ein MVP: Der Chat ist vorbereitet. Login, Speicherung, Datei-Upload, Lernwerkzeuge mit eigenen Ergebnisansichten und Live-Sprach-Tutor werden in den nächsten Ausbaustufen ergänzt.
- Vor öffentlichem Start sollten Missbrauchsschutz, Rate Limits, Datenschutzinformationen und Nutzungsbedingungen ergänzt werden.
