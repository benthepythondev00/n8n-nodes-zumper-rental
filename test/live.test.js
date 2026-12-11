// Executes the built n8n node against the live Zumper Rental Scraper Standby API (requires APIFY_TOKEN).
const test = require('node:test');
const assert = require('node:assert');
const { ZumperRental } = require('../dist/nodes/ZumperRental/ZumperRental.node.js');
const { ZumperRentalApi } = require('../dist/credentials/ZumperRentalApi.credentials.js');

test('live: searchStandby returns real Austin TX rental rows', { skip: !process.env.APIFY_TOKEN, timeout: 90000 }, async () => {
	const params = {
		operation: 'searchStandby',
		locations: 'austin-tx',
		propertyType: 'apartments-for-rent',
		maxListings: 3,
		filters: { includePhotos: false },
	};
	const auth = new ZumperRentalApi().authenticate.properties.headers.Authorization;
	assert.strictEqual(auth, '=Bearer {{$credentials.apiToken}}');

	const ctx = {
		getInputData: () => [{ json: {} }],
		getNodeParameter: (name, _idx, fallback) => (name in params ? params[name] : fallback),
		getNode: () => ({ name: 'Zumper Rental Scraper', type: 'zumperRental' }),
		continueOnFail: () => false,
		helpers: {
			async httpRequestWithAuthentication(cred, opts) {
				assert.strictEqual(cred, 'zumperRentalApi');
				const url = new URL(opts.url);
				if (opts.qs) {
					for (const [k, v] of Object.entries(opts.qs)) {
						url.searchParams.set(k, String(v));
					}
				}
				const res = await fetch(url, {
					method: opts.method,
					headers: {
						Authorization: `Bearer ${process.env.APIFY_TOKEN}`,
						'Content-Type': 'application/json',
					},
					body: opts.body ? JSON.stringify(opts.body) : undefined,
				});
				const raw = await res.text();
				assert.ok(res.ok, `HTTP ${res.status}: ${raw.slice(0, 300)}`);
				return JSON.parse(raw);
			},
		},
	};

	const [rows] = await new ZumperRental().execute.call(ctx);
	assert.ok(rows.length >= 1, 'expected at least 1 real Zumper listing');
	const first = rows[0].json;
	assert.ok(first.listing_id, 'missing listing_id');
	assert.ok(first.url && String(first.url).includes('zumper.com'), 'missing zumper url');
	assert.strictEqual(typeof first.price_min, 'number', 'expected numeric price_min');
	assert.ok(first.city, 'missing city');
});
