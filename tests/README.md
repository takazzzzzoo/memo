# Browser regression checks

Requires Node.js, Python 3, Chromium, and Playwright Core. The checks use a fresh,
headless browser context, so existing user data is not changed.

From the repository root, start the app in a separate terminal:

```sh
python3 -m http.server 3000 --bind 0.0.0.0
```

Install the browser driver outside the checkout and run the checks:

```sh
npm install --prefix /tmp/memo-tests --cache /tmp/memo-npm-cache --no-audit --no-fund playwright-core@1.58.2
NODE_PATH=/tmp/memo-tests/node_modules node tests/browser-regressions.cjs
```

Defaults: `BASE_URL=http://127.0.0.1:3000` and
`CHROMIUM_PATH=/usr/bin/chromium`. Override these environment variables when needed.

Checks cover saved manual text after reload, switching dates from history,
persisted day exclusions without changing task dates, saving/carrying over an
excluded task, and explicitly adding it back. Dates use the Asia/Tokyo timezone.
