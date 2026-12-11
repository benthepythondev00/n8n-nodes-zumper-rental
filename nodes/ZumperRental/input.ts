export const STANDBY_URL = 'https://benthepythondev--zumper-rental-scraper.apify.actor/';
export const RUN_SYNC_URL =
	'https://api.apify.com/v2/acts/benthepythondev~zumper-rental-scraper/run-sync-get-dataset-items';

export const PROPERTY_TYPES = [
	'apartments-for-rent',
	'houses-for-rent',
	'condos-for-rent',
	'townhomes-for-rent',
	'rooms-for-rent',
] as const;

export interface ZumperNodeParams {
	operation: string;
	locations?: string;
	listingUrls?: string;
	propertyType?: string;
	maxListings?: number;
	maxPages?: number;
	minPrice?: number;
	maxPrice?: number;
	minBeds?: number;
	maxBeds?: number;
	airbnbFriendly?: boolean;
	includePhotos?: boolean;
	onlyPriceDrops?: boolean;
	monitorId?: string;
	firstRunMode?: string;
	resetState?: boolean;
	maxTotalChargeUsd?: number;
}

export interface BuiltRequest {
	method: 'GET' | 'POST';
	url: string;
	qs?: Record<string, string | number | boolean>;
	body?: Record<string, unknown>;
	timeout: number;
}

export function parseList(raw: string | undefined): string[] {
	return (raw ?? '')
		.split(/[\n,]+/)
		.map((s) => s.trim())
		.filter(Boolean);
}

function clampInt(value: number | undefined, fallback: number, min: number, max: number): number {
	const num = typeof value === 'number' && Number.isFinite(value) ? Math.trunc(value) : fallback;
	return Math.min(Math.max(num, min), max);
}

function optionalPositiveInt(value: number | undefined, min: number, max: number): number | undefined {
	if (typeof value !== 'number' || !Number.isFinite(value) || value < min) return undefined;
	return Math.min(Math.trunc(value), max);
}

export function buildZumperRequest(p: ZumperNodeParams): BuiltRequest {
	const propertyType = (p.propertyType || 'apartments-for-rent').trim().toLowerCase();
	const includePhotos = Boolean(p.includePhotos);

	if (p.operation === 'searchStandby') {
		const cities = parseList(p.locations)
			.map((c) => c.toLowerCase().replace(/\s+/g, '-'))
			.slice(0, 5);
		const qs: Record<string, string | number | boolean> = {
			locations: (cities.length ? cities : ['san-francisco-ca']).join(','),
			propertyType,
			maxListings: clampInt(p.maxListings, 10, 1, 20),
			includePhotos,
		};
		if (p.airbnbFriendly) qs.airbnbFriendly = true;
		const minPrice = optionalPositiveInt(p.minPrice, 1, 100000);
		const maxPrice = optionalPositiveInt(p.maxPrice, 1, 100000);
		if (minPrice !== undefined) qs.minPrice = minPrice;
		if (maxPrice !== undefined) qs.maxPrice = maxPrice;
		if (typeof p.minBeds === 'number' && p.minBeds >= 0 && p.minBeds <= 5) {
			qs.minBeds = Math.trunc(p.minBeds);
		}
		if (typeof p.maxBeds === 'number' && p.maxBeds >= 0 && p.maxBeds <= 5) {
			qs.maxBeds = Math.trunc(p.maxBeds);
		}
		return {
			method: 'GET',
			url: STANDBY_URL,
			qs,
			timeout: 60000,
		};
	}

	const runQs: Record<string, string | number | boolean> = {
		memory: 512,
		timeout: 240,
	};
	if (typeof p.maxTotalChargeUsd === 'number' && Number.isFinite(p.maxTotalChargeUsd) && p.maxTotalChargeUsd > 0) {
		runQs.maxTotalChargeUsd = Number(p.maxTotalChargeUsd.toFixed(4));
	}

	if (p.operation === 'directUrls') {
		const listingUrls = parseList(p.listingUrls).filter((u) => /^https?:\/\//i.test(u));
		return {
			method: 'POST',
			url: RUN_SYNC_URL,
			qs: runQs,
			body: {
				mode: 'direct_urls',
				listingUrls,
				maxListings: clampInt(p.maxListings, Math.max(listingUrls.length, 1), 1, 1000),
				includePhotos,
				useApifyProxy: true,
			},
			timeout: 300000,
		};
	}

	// Default: monitorChanges (batch or stateful rent-drop monitor)
	const cities = parseList(p.locations).map((c) => c.toLowerCase().replace(/\s+/g, '-'));
	const body: Record<string, unknown> = {
		mode: 'search',
		locations: cities.length ? cities : ['austin-tx'],
		propertyType,
		maxListings: clampInt(p.maxListings, 25, 1, 10000),
		maxPages: clampInt(p.maxPages, 20, 1, 1000),
		includePhotos,
		useApifyProxy: true,
		onlyChanges: true,
		onlyPriceDrops: Boolean(p.onlyPriceDrops),
		firstRunMode: p.firstRunMode === 'emitAll' ? 'emitAll' : 'seedOnly',
		resetState: Boolean(p.resetState),
	};
	const monitorId = (p.monitorId ?? '').trim();
	if (monitorId) body.monitorId = monitorId.slice(0, 80);
	if (p.airbnbFriendly) body.airbnbFriendly = true;
	const minPrice = optionalPositiveInt(p.minPrice, 1, 100000);
	const maxPrice = optionalPositiveInt(p.maxPrice, 1, 100000);
	if (minPrice !== undefined) body.minPrice = minPrice;
	if (maxPrice !== undefined) body.maxPrice = maxPrice;
	if (typeof p.minBeds === 'number' && p.minBeds >= 0 && p.minBeds <= 5) {
		body.minBeds = Math.trunc(p.minBeds);
	}
	if (typeof p.maxBeds === 'number' && p.maxBeds >= 0 && p.maxBeds <= 5) {
		body.maxBeds = Math.trunc(p.maxBeds);
	}
	return {
		method: 'POST',
		url: RUN_SYNC_URL,
		qs: runQs,
		body,
		timeout: 300000,
	};
}
