# SOULA TAXI

SOULA TAXI is an Arabic, right-to-left ride-hailing prototype for Algiers. The responsive progressive web app includes passenger booking, a driver trip workflow, and an operations dashboard.

## Run locally

Serve this directory over HTTP (service workers do not run from `file://`):

```sh
python3 -m http.server 8000
```

Open [http://localhost:8000](http://localhost:8000). On a phone, use the browser's **Add to Home Screen** option to install the PWA.

## Prototype features

- Passenger booking form with pickup and destination, vehicle selection, estimated fares in DZD, and cash, BaridiMob, bank-card, and e-wallet payment choices.
- Driver view with availability toggle, sample incoming request, accept/skip actions, and a sample trip completion flow.
- Admin dashboard with sample ride and driver metrics, recent trips, and driver application review actions.
- Responsive Arabic RTL layout and offline app-shell caching.

## Production work still required

This repository currently contains a front-end prototype. Booking, prices, accounts, driver verification, and dashboard data are demo-only; no ride is sent to a dispatch service. The map is illustrative, and the payment methods are selectable UI options only. A production launch needs a secure backend and database, live mapping and location services, identity and driver verification, dispatch/realtime updates, and payment-provider integrations (including provider approval and credentials). Do not collect or store payment credentials in this client.
