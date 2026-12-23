# SOULA TAXI

SOULA TAXI is an Arabic, right-to-left ride-hailing prototype for Algiers. The responsive Arabic RTL prototype includes passenger, driver, and operations screens. An Android WebView project and GitHub Actions APK build workflow are included.

## Run locally

Serve this directory over HTTP (service workers do not run from `file://`):

```sh
python3 -m http.server 8000
```

Open [http://localhost:8000](http://localhost:8000). On a phone, use the browser's **Add to Home Screen** option to install the PWA.

## Current status — prototype only

- Passenger trip preview with pickup/destination fields, vehicle selection, illustrative DZD prices, and payment-method choices. GPS permission can populate the pickup field; no live dispatch occurs.
- Driver screen with sample data and demonstration-only actions.
- Admin screen with sample metrics and demonstration-only review actions.
- Responsive Arabic RTL layout and offline app-shell caching.

## Android APK build

A push to `main` runs `.github/workflows/build-apk.yml` and uploads `SOULA-TAXI-debug-apk` as a GitHub Actions artifact. The APK is a debug build, not a Play Store release.

## Production work still required

This repository currently contains a front-end prototype. Booking, prices, accounts, driver verification, and dashboard data are demo-only; no ride is sent to a dispatch service. The map is illustrative, and the payment methods are selectable UI options only. A production launch needs a secure backend and database, live mapping and location services, identity and driver verification, dispatch/realtime updates, and payment-provider integrations (including provider approval and credentials). Do not collect or store payment credentials in this client.
