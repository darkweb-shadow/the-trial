# Shadow

Shadow is an original, lightweight static workspace prototype. It is not a full web browser or a replacement for cloud office, mail, or meeting services.

## Run locally

```sh
python3 serve.py
```

Open the loopback URL printed by the server. It serves only the app files, accepts no API requests, and does not store data on the server.

## GitHub Pages

The Pages workflow publishes `shadow.html` as the site homepage and deploys only `shadow.html`, `shadow.css`, and `shadow.js`. To enable it, open the repository's **Settings → Pages**, select **GitHub Actions** as the build and deployment source, then push to `main` or run the workflow manually.

Pages hosts only the static app. Workspace data remains in browser local storage on each device and is not synced. Local storage is not encrypted; the optional passphrase-protected backup encrypts only the downloaded backup file. Search and map queries open external providers, which may receive query and connection information. GitHub hosting may also process visitor connection metadata.

Live email, accounts, shared cloud files, and cross-device sync need a separately operated backend and domain; they are not included. No open-source license has been selected yet.
