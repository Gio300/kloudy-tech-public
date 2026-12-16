# Kloudy Keyboard · BotBar

[Live site](https://kloudy.tech/) · [Try it below the video](https://kloudy.tech/#demo) · [Keyboard only](https://kloudy.tech/emulator/) · [Interlink integration](interlink/connector.mjs)

This is the public source for the kloudy.tech marketing site and its **1413 browser preview**. Visitors can try a local simulation based on the Fold7 1412 interface. The desktop, Fold and phone views share a practice conversation in the current tab. Tap a bot for a direct chat, hold it and select a second for a group, or use the plus button. Reset clears the practice room. Choose a bill split, a checklist or an approval example. The simulated voice button inserts an example transcript.

The keyboard runs in a browser without an Android VM, install, account, microphone or paid inference. The examples use [local text tools](emulator/tools.js) and simulated participants. No private bot accounts, real transactions or device commands are available to visitors. The Android link goes to the separate 1412 tester. It uses a debug signing certificate. This repo does not produce a 1413 APK.

## Embed

Copy only [emulator/](emulator/) into your site's public folder, serve JavaScript as text/javascript and place this after the video. This custom element works with a no-framing policy. Load it once per page.

```html
<botbar-demo id="demo">Enable JavaScript to try the keyboard.</botbar-demo>
<script type="module" src="/emulator/botbar.js"></script>
```

Use a normal HTTP server for local development. From the root, run `python -m http.server 8090 --bind 127.0.0.1` and open http://127.0.0.1:8090/emulator/. Stop with Ctrl+C. The production APK and video stay on kloudy.tech. The public copy deliberately omits the waitlist endpoint, mail routing, infrastructure, server credentials and any account enrollment. Only deploy the static site files and emulator assets. Keep interlink/, test/ and docs/ outside the public webroot.

## Interlink Guard

[guard.js](emulator/guard.js) places a decision check before execution. The browser uses a [practice policy](emulator/practice.js). Approval is limited to the exact demo message and participants. A denial never executes the requested action. The public page has no way to request a real Interlink token.

A trusted private listener can use [connector.mjs](interlink/connector.mjs) behind its existing authenticated audience and permission checks. Its five server calls follow the [Interlink API](https://interlink-guard.tech/api-docs). Supply a token reader from a protected server store or, on Windows, run [Save-Interlink.ps1](interlink/Save-Interlink.ps1) in PowerShell 7 and use [windowsGuard](interlink/windows.mjs). The utility signs into an existing account and protects a successful session using Windows DPAPI. It never creates a new account or prints a credential. Expired sessions need another local sign-in. To stop, disarm the private listener and revoke the session with the issuer.

Pass an existing verified bot identity and audience to guardedReply, a synchronous isAuthorized check for the current trusted room, and an existing no-tools text fallback. Check the full participant snapshot before routing and before delivery. Leave other actions disabled. The adapter sends only text-tool metadata for evaluation. It requires ALLOW, an explicit authorisation ID and linked ledger information, records completion and checks evidence. The published evaluation schema does not guarantee this ID. A missing ID blocks execution. An uncertain receipt is reported without retrying the action. Unknown decisions, invalid grants and failed evaluations stop execution. Never use the browser's simulated permission as real authorization.

## Checks and evidence

Run `npm test` on Node 23 or newer. The [integration harness](test/room-with-private-fixture.mjs) separately requires the approved private BotBar checkout, disposable conversation fixture and Kloudy 1.0.8 client paths in BOTBAR_REPO, BOTBAR_CONVERSATION_FIXTURE and TENSORVERSE_KLOUDY_PACKAGE. Its test uses a simulated Interlink decision and disposable participant identities. It does not contact a live organization. With Playwright 1.57 and Chromium installed, run `node test/check.mjs https://kloudy.tech/ ./screenshots` to repeat the user interface checks. This avoids form submissions, app installs and external bot actions.

[Desktop](docs/desktop-demo.png) · [Phone](docs/mobile-result.png) · [Live endpoint checks](docs/live-check.json)

The site uses the existing BotBar design assets and the original owner's approved media. The emulator's Muse, Dots and Grok Bot artwork matches the corresponding packaged 1412 artwork. Duet uses a vector rendering based on the supplied orange loop reference. The site and its marks belong to their respective owners. No rights in third-party services or branding are granted by public source access.

## Trying a bot from the top bar

The four real-app shortcuts on the [homepage](https://kloudy.tech/) are separate from the in-page practice room. On arrival the invitation highlights each tile once. Touch users see “Tap a bot to try it”. Keyboard, scroll and click interaction stop the invitation. Reduced motion keeps the label and omits movement. Users review the setup prompt and choose where to open it. Provider availability, app sign-in and prompt prefill depend on the destination.

The 2026-12-15 [live desktop](docs/invite-desktop.png) and [phone layout](docs/invite-mobile.png) checks covered four targets, dialog instructions and destinations, animated callout taps, dismissal and keyboard focus. Repeat with Playwright 1.57 and Chromium using `node test/invitation.mjs live ./screenshots` or `node test/invitation.mjs local ./screenshots .`. The six viewport sizes were 320, 375, 390, 768, 1024 and 1440 pixels. The test stops at the outgoing links. No third-party app, bot account or installation is verified by these checks.

## Public filing receipts

The [filings section](https://kloudy.tech/#patents) links to one-page excerpts for QVault and BotBar. The numbers identify US provisional applications. Each PDF contains selectable filing details and a rendered portion of the first receipt page. Original applications, payment records and personal information stay private.

On December 15, 2026, the published buttons opened both PDFs from Chromium at 1440, 390 and 320 pixels. Each response was HTTP 200 with PDF media type and matched the reviewed file byte for byte. See the [desktop screenshot](docs/patents-desktop.png) and [upper](docs/patents-phone.png) and [lower](docs/patents-phone-lower.png) phone layouts. These are touch emulations. The checks cover document delivery only.

| File | SHA-256 |
| --- | --- |
| [QVault](patents/qvault-64172925.pdf) | `96f208375b58c6ae39f99d0059f1af29b27dd2135da513090968d06180480ef4` |
| [BotBar](patents/botbar-64190956.pdf) | `8ae48d8dd975fed039fd6ab440513d0bd71ae03dffdb34b1e33c6ea7d8dc1f28` |

From this folder with Playwright 1.57 and Chromium installed, run `node test/patents.mjs local ./screenshots .` or `node test/patents.mjs live ./screenshots .`. The local server and browser stop after each run. Use a fresh output directory for repeat checks.
