# Bright Data SDK – Electron Example App

[![CI](https://github.com/BrightSDK/electron-example/actions/workflows/ci.yml/badge.svg)](https://github.com/BrightSDK/electron-example/actions/workflows/ci.yml)
[![CodeQL](https://github.com/BrightSDK/electron-example/actions/workflows/codeql.yml/badge.svg)](https://github.com/BrightSDK/electron-example/actions/workflows/codeql.yml)
[![Release](https://img.shields.io/github/v/release/BrightSDK/electron-example?color=3ECF8E)](https://github.com/BrightSDK/electron-example/releases/latest)
[![Tag](https://img.shields.io/github/v/tag/BrightSDK/electron-example?color=3ECF8E&label=tag)](https://github.com/BrightSDK/electron-example/tags)

A minimal but complete Electron application that demonstrates how to integrate and use the [Bright Data](https://brightdata.com) SDK in a desktop app, including automated SDK download via [bright-sdk-downloader-rs](https://github.com/BrightSDK/bright-sdk-downloader-rs). It covers every public API method, the consent customisation surface, and all SDK-emitted events.

---

## Table of Contents

- [Overview](#overview)
- [Prerequisites](#prerequisites)
- [Getting Started](#getting-started)
- [Project Structure](#project-structure)
- [SDK Initialisation](#sdk-initialisation)
- [API Reference](#api-reference)
  - [Methods](#methods)
  - [Events](#events)
- [Supported Languages](#supported-languages)

---

## Overview

The app initialises the Bright Data SDK at startup and exposes its full functionality. A **Settings** panel contains an example of implementation of SDK consent (Web Indexing option with on/off slider). **Developer Mode** unlocks an Actions panel for calling every SDK method manually, a live Event Log, and a **Consent Customiser** for tweaking the appearance of the built-in consent dialog at runtime.

---

## Prerequisites

| Requirement | Version |
|---|---|
| Node.js | 18 or later |
| npm | 9 or later |
| Electron | 29 |
| Visual Studio Build Tools | 2019 or later (for native addon build) |
| Bright Data SDK | (downloaded automatically by `npm install`) |

### API Key

The automated SDK download requires a BrightSDK API key set as an environment variable **before** running `npm install`:

1. Open [BrightSDK CP → API Keys](https://bright-sdk.com/cp/settings/company_profile#api_keys)
2. Click **+ Add**, give it a name, set an expiration, click **Generate key**, and copy it immediately (shown only once)
3. Set the environment variable:

   **Windows (PowerShell):**
   ```powershell
   $env:SDK_API_KEY = "<your-api-key>"
   ```
   **Windows (CMD):**
   ```cmd
   set SDK_API_KEY=<your-api-key>
   ```

> Full step-by-step guide with screenshots: [Obtaining an API Key](https://brightsdk.github.io/bright-sdk-downloader-rs/obtain-api-key.html)

The native addon (`brd-sdk`) uses the **N-API**, so it does not need to be rebuilt for every new Electron or Node.js version.

---

## Getting Started

```bash
# 1. Install dependencies, download BrightSDK DLLs, and rebuild the native addon
cd electron-example
npm install

# 2. Run the app
npm run start
```
---

## Project Structure

```
electron-example/
├── scripts/
│   └── download-brd-sdk.js  # Fetches the pinned bright-sdk-downloader binary (SHA-256 checked) + runs fetch -p win
├── main.js          # Main process – BrowserWindow + SDK init
├── ipc.js           # IPC handlers that call into the native addon
├── preload.js       # contextBridge – exposes sdkApi to the renderer
├── window.js        # Singleton reference to the BrowserWindow
├── renderer.js      # Renderer process – UI logic
├── index.html       # App UI
├── style.css        # All styles
└── package.json
```

---

## SDK Initialisation

The SDK is initialised in `main.js` after the renderer window has finished loading:

```js
await brd_sdk.init(appId, options);
```

| Parameter | Type | Description |
|---|---|---|
| `appId` | `string` | Unique reverse-domain identifier for your application (e.g. `com.example.myapp`). Make sure your app is registered in BrightData CP, otherwise the SDK will not start.|
| `options.app_path` | `string` | Absolute path to the directory that contains the SDK DLLs. Pass `path.dirname(app.getPath('exe'))` for packaged builds. |
| `options.app_name` | `string` | Human-readable name displayed on the consent screen. |
| `options.logo_link` | `string` | URL of your app's logo, shown on the consent screen. |
| `options.skip_consent` | `boolean` | When `true`, the consent dialog is never shown automatically. Pass `true` when you want to show the consent screen at a different point, e.g. after the user sees an ad or spends some time in the app.|

`init()` returns a Promise. On success it resolves; on failure it rejects with an error message. The example app relays these outcomes to the renderer via `sdk:ready` / `sdk:init_error` IPC events.

---

## API Reference

### Methods

#### `get_uuid() → string`

Returns the unique identifier assigned to this SDK installation.

```js
const uuid = brd_sdk.get_uuid();
```

---

#### `get_tracking_id() → string`

Returns the tracking ID for the current session. This is distinct from the UUID and may change across sessions.

```js
const tracking_id = brd_sdk.get_tracking_id();
```

---

#### `get_status() → { status_name, opt_in }`

Returns the current service status and the user's consent choice.

| Field | Type | Description |
|---|---|---|
| `status_name` | `string` | One of the service state values listed below. |
| `opt_in` | `boolean \| null` | `true` if the user has opted in, `false` if opted out, `null` if no choice has been made yet. |

Possible `status_name` values:

| Value | Description |
|---|---|
| `"None"` | Status has not been received yet. |
| `"NotInstalled"` | The SDK service is not installed. |
| `"Installed"` | The service is installed but has not started yet. |
| `"NotRunning"` | The service is installed but not currently running. |
| `"Running"` | The service is running, but not yet connected to the peer network, either because user opted-out or connection was not yet established.|
| `"Disconnected"` | The service is running but has lost its network connection. |
| `"Blocked"` | The service is blocked. |
| `"Connected"` | The service is running and connected to the network. |
| `"Peer"` | The service is operating in peer mode. |

```js
const { status_name, opt_in } = brd_sdk.get_status();
```

---

#### `is_supported() → bool`

Returns `true` if the SDK is supported on the current platform/OS version.

```js
const supported = brd_sdk.is_supported();
```

---

#### `show_consent() → void`

Opens the built-in Bright Data consent dialog. Use this to prompt the user to opt in at a point of your choosing (e.g. first launch, or when they toggle a setting).

```js
brd_sdk.show_consent();
```

---

#### `opt_out() → void`

Opts the user out of web indexing without showing the consent dialog.

```js
brd_sdk.opt_out();
```

---

#### `opt_in() → void`

Opts the user in to web indexing directly, without showing the consent dialog. Use this when you have obtained consent through your own UI flow in combination with skip_consent = true on init().

```js
brd_sdk.opt_in();
```

---

#### `close() → void`

Shuts down the SDK and releases all resources. Use this to forcibly close the SDK when your app is terminated.

```js
brd_sdk.close();
```

---

#### `fix_sdk() → void`

Attempts to repair a broken or out-of-date SDK installation. Call this if `get_status()` reports an unexpected state that persists across restarts.

```js
brd_sdk.fix_sdk();
```

---

#### `set_benefit_txt(text) → void`

Overrides the first sentence displayed on the consent screen (the "benefit" description shown to the user). Must be called before `show_consent()`.

| Parameter | Type | Description |
|---|---|---|
| `text` | `string` | The custom benefit text to display. |

```js
brd_sdk.set_benefit_txt('Help improve the internet while you browse.');
```

---

#### `set_lang(locale) → void`

Sets the language of the consent screen. Must be called before `show_consent()`. See [Supported Languages](#supported-languages) for valid values.

| Parameter | Type | Description |
|---|---|---|
| `locale` | `string` | A BCP 47-style locale code (e.g. `"en-US"`, `"fr-FR"`). |

```js
brd_sdk.set_lang('fr-FR');
```

---

#### `set_consent_txt_color(argb) → void`

Sets the color of the body text on the consent screen.

| Parameter | Type | Description |
|---|---|---|
| `argb` | `string` | Color in `#AARRGGBB` hex format (alpha, red, green, blue). |

```js
brd_sdk.set_consent_txt_color('#FF1A1A2E');
```

---

#### `set_consent_app_name_color(argb) → void`

Sets the color of your application name as it appears on the consent screen.

```js
brd_sdk.set_consent_app_name_color('#FF0055FF');
```

---

#### `set_consent_bg_color(argb) → void`

Sets the background color of the consent dialog.

```js
brd_sdk.set_consent_bg_color('#FFFFFFFF');
```

---

#### `set_consent_btn_color(argb) → void`

Sets the color of the action buttons on the consent dialog.

```js
brd_sdk.set_consent_btn_color('#FF00AA44');
```

> **Color format note:** All color methods accept `#AARRGGBB` (8-digit hex with alpha). The HTML `<input type="color">` produces `#rrggbb`; prefix with `FF` for full opacity, e.g. `#FF` + `rrggbb`.

---

### Events

`brd_sdk` extends `EventEmitter`. Subscribe to events with the standard `.on()` method in the main process.

#### `status_change`

Fired whenever the service status changes.

| Argument | Type | Description |
|---|---|---|
| `code` | `number` | Numeric status code. |
| `name` | `string` | Human-readable status name (e.g. `"Running"`, `"Idle"`, `"Stopped"`). |

```js
brd_sdk.on('status_change', (code, name) => {
    console.log(`Service status: ${name} (${code})`);
});
```

---

#### `choice_change`

Fired whenever the user's consent choice changes (e.g. after the consent dialog is dismissed).

| Argument | Type | Description |
|---|---|---|
| `code` | `number` | Numeric choice code. |
| `name` | `string` | `"Agree"` (opted in) or `"Disagree"` (opted out). |

```js
brd_sdk.on('choice_change', (code, name) => {
    const opted_in = name === 'Agree';
    console.log(`User choice: ${name} (${code})`);
});
```

---

#### `dialog_shown`

Fired when the consent dialog becomes visible.

```js
brd_sdk.on('dialog_shown', () => {
    console.log('Consent dialog opened');
});
```

---

#### `dialog_closed`

Fired when the consent dialog is dismissed, regardless of the user's choice.

```js
brd_sdk.on('dialog_closed', () => {
    console.log('Consent dialog closed');
});
```

---

## Supported Languages

| Locale code | Language |
|---|---|
| `en-US` | English (default) |
| `de-De` | German |
| `es-Es` | Spanish |
| `fr-FR` | French |
| `it-IT` | Italian |
| `pt-PT` | Portuguese |
| `ru-RU` | Russian |
| `zh-CN` | Chinese (Simplified) |
