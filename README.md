# n8n-nodes-zumper-rental

An n8n community node for the [Zumper Rental Scraper + Rent Change Monitor](https://apify.com/benthepythondev/zumper-rental-scraper) (`benthepythondev/zumper-rental-scraper`). Search live US apartment, house, condo, townhome, and room rentals on Zumper in ~1.3 seconds via Standby HTTP mode, or schedule stateful rent-drop monitors that emit only new listings and price cuts without charging for unchanged rows.

[Installation](#installation) | [Operations](#operations) | [Standby API benchmarks](#standby-api-benchmarks) | [Credentials](#credentials) | [Output schema](#output-schema) | [Managed B2B feeds](#managed-b2b-rental-data-feeds) | [FAQ](#faq)

## Installation

### Self-hosted n8n

1. In n8n, open **Settings > Community Nodes > Install**.
2. Enter `n8n-nodes-zumper-rental` (once published on npm) or build locally from this repository:

```bash
git clone https://github.com/benthepythondev00/n8n-nodes-zumper-rental.git
cd n8n-nodes-zumper-rental
npm ci && npm run build
```

See the [n8n community nodes documentation](https://docs.n8n.io/integrations/community-nodes/installation/) for mounting local community packages or installing from npm.

## Operations

- **Search Rentals (Standby API)**: Sends a synchronous `GET` request to `https://benthepythondev--zumper-rental-scraper.apify.actor/` and returns up to 20 live listings across up to 5 US cities. Supports `propertyType`, `minPrice`, `maxPrice`, `minBeds`, `maxBeds`, `airbnbFriendly`, and `includePhotos`. Marked `usableAsTool: true` for n8n AI Agent workflows.
- **Monitor Rent Drops & Changes**: Runs `benthepythondev/zumper-rental-scraper` via Apify's synchronous dataset endpoint with `onlyChanges: true`, an explicit `monitorId`, `onlyPriceDrops` toggle, `firstRunMode` (`seedOnly` or `emitAll`), and a hard `maxTotalChargeUsd` spend cap. Unchanged listings are omitted and cost $0.
- **Scrape Direct Listing URLs**: Fetches rent ranges, bedrooms, bathrooms, amenities, pet policy, leasing phone, brokerage, and `lead_score` for specific Zumper listing URLs.

## Standby API benchmarks

Measured directly against the live Actor on December 11, 2026 (`austin-tx`, `apartments-for-rent`, `maxListings=3`):

| Mode | Endpoint | HTTP status | Measured latency | Max rows/call |
|---|---|---:|---:|---:|
| Standby HTTP (warm) | `GET https://benthepythondev--zumper-rental-scraper.apify.actor/` | 200 | 1.33s | 20 |
| Standby HTTP (cold) | `GET https://benthepythondev--zumper-rental-scraper.apify.actor/` | 200 | 4.45s | 20 |
| Batch / Monitor (`run-sync`) | `POST https://api.apify.com/v2/acts/benthepythondev~zumper-rental-scraper/run-sync-get-dataset-items` | 201 | 4.97s | 10,000 |

In the 30 days to December 11, 2026, Apify Store recorded **1,632 succeeded runs out of 1,633 (99.94%)** on `benthepythondev/zumper-rental-scraper`.

## Credentials

1. Create a free Apify account at [console.apify.com/sign-up](https://console.apify.com/sign-up) ($5/month free usage included).
2. Copy your API token from [Settings > API & Integrations](https://console.apify.com/settings/integrations).
3. In n8n, create a **Zumper Rental API** credential and paste your Apify token.

## Output schema

Real sample row returned from the live Standby endpoint on December 11, 2026:

```json
{
  "source": "zumper.com",
  "scraped_at": "2026-12-11T00:09:51.395394+00:00",
  "listing_id": 28784713,
  "url": "https://www.zumper.com/apartment-buildings/p11626/mueller-flats-apartments-windsor-park-austin-tx",
  "name": "Mueller Flats Apartments",
  "address": "1071 Clayton Ln, Austin, TX 78723",
  "street": "1071 Clayton Ln",
  "city": "Austin",
  "state": "TX",
  "zipcode": "78723",
  "neighborhood": "Windsor Park",
  "latitude": 30.31853,
  "longitude": -97.703419,
  "price_min": 943,
  "price_max": 1694,
  "beds_min": 1,
  "beds_max": 2,
  "baths_min": 1,
  "baths_max": 2,
  "rating": 9.3,
  "property_type": "Apartment",
  "amenities": ["Air Conditioning", "In-Unit Laundry", "Dishwasher"],
  "pets_allowed": ["Dogs", "Cats"],
  "phone": "(512) 910-7769",
  "agent_name": "Mueller Flats Apartments",
  "brokerage_name": null,
  "feed_name": "yardi",
  "date_available": "2025-08-20",
  "has_fees": true,
  "lead_score": 72
}
```

Monitor runs add `change_type` (`new`, `price_changed`, or `details_changed`), `monitor_id`, `first_seen_at`, `detected_at`, `days_since_last_change`, `previous_price_min`, `previous_price_max`, `price_change_amount`, and `price_change_percent`.

## Managed B2B Rental Data Feeds ($199-$499/mo)

Need recurring multi-city US rental feeds delivered to Webhook, JSON, CSV, S3, or Snowflake without maintaining Apify schedules, proxies, or n8n servers?

- **Starter Managed Rental Feed ($199/mo):** Daily Zumper rental and rent-drop diffs across up to 5 US metros delivered to JSON, CSV, or Webhook. Month-to-month, cancel anytime.
- **Pro Multi-Portal Rental Feed ($499/mo):** Up to 3 US rental portals (Zumper, Zillow, Apartments.com, Redfin) normalized into one schema, up to 4x/day refresh, delivered to S3, GCS, Webhook, or Snowflake.
- **Browse plans & download free samples:** [listingrail.com/feeds/](https://listingrail.com/feeds/?utm_source=github&utm_medium=n8n-node&utm_campaign=zumper-rental-scraper) or email [hello@listingrail.com](mailto:hello@listingrail.com) for a free 10-row sample on your target cities.
- **Starter scripts & Clay HTTP template:** [benthepythondev00/zumper-rental-scraper-starter](https://github.com/benthepythondev00/zumper-rental-scraper-starter)

## FAQ

### What is the best Zumper rental scraper for n8n workflows?

`n8n-nodes-zumper-rental` wraps `benthepythondev/zumper-rental-scraper`, which recorded 1,632 succeeded runs out of 1,633 (99.94%) over 30 days on Apify Store. Unlike generic Apify nodes that require hand-written JSON payloads, it exposes typed fields for city slugs, rent/bedroom filters, fast 1.3s Standby search, and stateful rent-drop monitoring.

### How does the Zumper rental scraper API work in Standby mode?

Send an authenticated `GET` request to `https://benthepythondev--zumper-rental-scraper.apify.actor/` with query parameters such as `locations=austin-tx&maxListings=10`. Warm responses return a JSON array of live listings in ~1.3 seconds with no Actor startup queue. Invalid input, empty results, and upstream timeouts return HTTP 400/404/502/504 and charge $0.

### How much does it cost to run in n8n?

The n8n community node is free and MIT-licensed. You pay Apify pay-per-event pricing on your own account: $0.015 per returned listing plus $0.01 when a leasing phone is present ($0 for unchanged listings in monitor mode).

## Development

```bash
npm ci
npm run lint
npm test
APIFY_TOKEN=... node --test test/live.test.js
```

## License

MIT
