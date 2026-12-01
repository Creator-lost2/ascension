# Tests

- `web/` : tests Playwright (quêtes, XP, rangs, Système, quête quotidienne, pénalité, programme, jours libres,
  convalescence, date de départ, sauvegarde, rappel, onglets et accueil, application de bureau).
  Servir la page de l'APK : `cd android/assets && python3 -m http.server 8766`, puis `node tests/web/test.js`
  (ou `URL=... node tests/web/<suite>.js` pour une autre version).
- `android/` : tests Robolectric de l'APK (adresse locale, migration, rappel, notifications, export/import) et Android Lint.
  `cd tests/android && echo sdk.dir=$ANDROID_HOME > local.properties && gradle :app:testDebugUnitTest :app:lintDebug`
- `source-claude-ai.html` : source de la version claude.ai.
