const test = require('node:test');
const assert = require('node:assert');
const { buildZumperRequest, STANDBY_URL, RUN_SYNC_URL } = require('../dist/nodes/ZumperRental/input.js');

test('searchStandby builds Standby GET query clamped to 20 rows and 5 cities', () => {
	const req = buildZumperRequest({
		operation: 'searchStandby',
		locations: 'Austin TX, denver-co, miami-fl, chicago-il, seattle-wa, boston-ma',
		propertyType: 'apartments-for-rent',
		maxListings: 50,
		minPrice: 1200,
		maxPrice: 3000,
		minBeds: 1,
		maxBeds: 2,
		airbnbFriendly: true,
		includePhotos: false,
	});
	assert.strictEqual(req.method, 'GET');
	assert.strictEqual(req.url, STANDBY_URL);
	assert.strictEqual(req.qs.locations, 'austin-tx,denver-co,miami-fl,chicago-il,seattle-wa');
	assert.strictEqual(req.qs.maxListings, 20);
	assert.strictEqual(req.qs.minPrice, 1200);
	assert.strictEqual(req.qs.maxPrice, 3000);
	assert.strictEqual(req.qs.minBeds, 1);
	assert.strictEqual(req.qs.maxBeds, 2);
	assert.strictEqual(req.qs.airbnbFriendly, true);
	assert.strictEqual(req.qs.includePhotos, false);
});

test('monitorChanges builds run-sync POST payload with stateful rent-drop flags and spend cap', () => {
	const req = buildZumperRequest({
		operation: 'monitorChanges',
		locations: 'austin-tx\ndenver-co',
		propertyType: 'houses-for-rent',
		maxListings: 50,
		maxPages: 10,
		onlyPriceDrops: true,
		monitorId: 'sunbelt-drops',
		firstRunMode: 'seedOnly',
		maxTotalChargeUsd: 0.75,
	});
	assert.strictEqual(req.method, 'POST');
	assert.strictEqual(req.url, RUN_SYNC_URL);
	assert.strictEqual(req.qs.maxTotalChargeUsd, 0.75);
	assert.deepStrictEqual(req.body.locations, ['austin-tx', 'denver-co']);
	assert.strictEqual(req.body.onlyChanges, true);
	assert.strictEqual(req.body.onlyPriceDrops, true);
	assert.strictEqual(req.body.firstRunMode, 'seedOnly');
	assert.strictEqual(req.body.monitorId, 'sunbelt-drops');
});

test('directUrls filters non-URL lines and sets direct_urls mode', () => {
	const req = buildZumperRequest({
		operation: 'directUrls',
		listingUrls: 'https://www.zumper.com/apartment-buildings/p11626/mueller-flats\nnot-a-url',
		maxListings: 5,
		includePhotos: true,
		maxTotalChargeUsd: 0.2,
	});
	assert.strictEqual(req.method, 'POST');
	assert.strictEqual(req.body.mode, 'direct_urls');
	assert.deepStrictEqual(req.body.listingUrls, ['https://www.zumper.com/apartment-buildings/p11626/mueller-flats']);
	assert.strictEqual(req.body.includePhotos, true);
});
