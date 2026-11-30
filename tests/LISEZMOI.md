# Tests

- `web/` : tests Playwright de l'app (quêtes, XP, rangs, Système, pénalité, programme, jours libres, application de bureau).
  Lancer : `node tests/web/test.js` (par défaut sur `android/assets/index.html`, ou `URL=http://... node ...`).
- `android/` : tests Robolectric de l'APK (WebView, pont, rappel de 20 h, notifications) et Android Lint.
  Lancer : `cd tests/android && echo sdk.dir=$ANDROID_HOME > local.properties && gradle :app:testDebugUnitTest :app:lintDebug`
