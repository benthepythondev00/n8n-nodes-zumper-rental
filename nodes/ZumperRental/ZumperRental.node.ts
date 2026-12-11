import type {
	IDataObject,
	IExecuteFunctions,
	IHttpRequestOptions,
	INodeExecutionData,
	INodeType,
	INodeTypeDescription,
	JsonObject,
} from 'n8n-workflow';
import { NodeApiError, NodeConnectionTypes, NodeOperationError } from 'n8n-workflow';
import { buildZumperRequest } from './input';

const propertyTypeOptions = [
	{ name: 'Apartments', value: 'apartments-for-rent' },
	{ name: 'Condos', value: 'condos-for-rent' },
	{ name: 'Houses', value: 'houses-for-rent' },
	{ name: 'Rooms', value: 'rooms-for-rent' },
	{ name: 'Townhomes', value: 'townhomes-for-rent' },
];

export class ZumperRental implements INodeType {
	description: INodeTypeDescription = {
		displayName: 'Zumper Rental Scraper',
		name: 'zumperRental',
		icon: { light: 'file:zumperRental.svg', dark: 'file:zumperRental.svg' },
		group: ['input'],
		version: 1,
		subtitle: '={{$parameter["operation"]}}',
		description:
			'Search US apartment and house rentals on Zumper via Standby HTTP API or run stateful rent-drop monitors',
		defaults: { name: 'Zumper Rental Scraper' },
		usableAsTool: true,
		inputs: [NodeConnectionTypes.Main],
		outputs: [NodeConnectionTypes.Main],
		credentials: [{ name: 'zumperRentalApi', required: true }],
		properties: [
			{
				displayName: 'Operation',
				name: 'operation',
				type: 'options',
				noDataExpression: true,
				options: [
					{
						name: 'Search Rentals (Standby API)',
						value: 'searchStandby',
						action: 'Search zumper rentals via fast standby http api',
						description: 'Fast synchronous search returning up to 20 live listings per request',
					},
					{
						name: 'Monitor Rent Drops & Changes',
						value: 'monitorChanges',
						action: 'Monitor zumper for new listings and rent drops',
						description:
							'Stateful scheduled feed returning only new listings, rent cuts, or detail changes',
					},
					{
						name: 'Scrape Direct Listing URLs',
						value: 'directUrls',
						action: 'Extract data from specific zumper listing ur ls',
						description: 'Fetch structured rent, amenities, and leasing contact details for URLs',
					},
				],
				default: 'searchStandby',
			},
			{
				displayName: 'Locations (City Slugs)',
				name: 'locations',
				type: 'string',
				default: 'austin-tx',
				required: true,
				placeholder: 'austin-tx, denver-co',
				description:
					'One or more Zumper city-state slugs separated by commas or new lines (max 5 for Standby API)',
				displayOptions: { show: { operation: ['searchStandby', 'monitorChanges'] } },
			},
			{
				displayName: 'Listing URLs',
				name: 'listingUrls',
				type: 'string',
				typeOptions: { rows: 4 },
				default: '',
				required: true,
				placeholder: 'https://www.zumper.com/apartment-buildings/p11626/mueller-flats-apartments-windsor-park-austin-tx',
				description: 'Direct Zumper listing URLs, one per line or comma-separated',
				displayOptions: { show: { operation: ['directUrls'] } },
			},
			{
				displayName: 'Property Type',
				name: 'propertyType',
				type: 'options',
				options: propertyTypeOptions,
				default: 'apartments-for-rent',
				description: 'Zumper rental category to search',
				displayOptions: { show: { operation: ['searchStandby', 'monitorChanges'] } },
			},
			{
				displayName: 'Max Listings',
				name: 'maxListings',
				type: 'number',
				typeOptions: { minValue: 1, maxValue: 20 },
				default: 10,
				description: 'Maximum listings returned per Standby API call (1 to 20)',
				displayOptions: { show: { operation: ['searchStandby'] } },
			},
			{
				displayName: 'Max Listings Per City',
				name: 'maxListingsBatch',
				type: 'number',
				typeOptions: { minValue: 1, maxValue: 10000 },
				default: 25,
				description: 'Maximum listings collected per city in monitor or direct-URL runs',
				displayOptions: { show: { operation: ['monitorChanges', 'directUrls'] } },
			},
			{
				displayName: 'Monitor ID',
				name: 'monitorId',
				type: 'string',
				default: 'zumper-rent-drops',
				placeholder: 'austin-rent-drops-under-3000',
				description: 'Stable state key for this saved search in your Apify account',
				displayOptions: { show: { operation: ['monitorChanges'] } },
			},
			{
				displayName: 'Only Rent Drops (Price Cuts)',
				name: 'onlyPriceDrops',
				type: 'boolean',
				default: true,
				description:
					'Whether to emit only listings whose minimum asking rent dropped compared to the saved baseline',
				displayOptions: { show: { operation: ['monitorChanges'] } },
			},
			{
				displayName: 'First Run Mode',
				name: 'firstRunMode',
				type: 'options',
				options: [
					{ name: 'Seed Baseline Silently', value: 'seedOnly' },
					{ name: 'Emit Current Listings', value: 'emitAll' },
				],
				default: 'seedOnly',
				description: 'Whether the first run stores the baseline quietly or emits every current row',
				displayOptions: { show: { operation: ['monitorChanges'] } },
			},
			{
				displayName: 'Filters & Options',
				name: 'filters',
				type: 'collection',
				placeholder: 'Add Filter',
				default: {},
				options: [
					{
						displayName: 'Airbnb-Friendly Only',
						name: 'airbnbFriendly',
						type: 'boolean',
						default: false,
						description: 'Whether to apply Zumper verified Airbnb-friendly filter',
					},
					{
						displayName: 'Include Photo IDs',
						name: 'includePhotos',
						type: 'boolean',
						default: false,
						description: 'Whether to include Zumper image IDs and photo counts on each row',
					},
					{
						displayName: 'Max Bedrooms',
						name: 'maxBeds',
						type: 'number',
						typeOptions: { minValue: 0, maxValue: 5 },
						default: -1,
						description: 'Maximum bedrooms (0 to 5; leave -1 for no upper bound)',
					},
					{
						displayName: 'Max Pages (Batch Monitor)',
						name: 'maxPages',
						type: 'number',
						typeOptions: { minValue: 1, maxValue: 1000 },
						default: 20,
						description: 'Result pages read per city (10 listings per page)',
					},
					{
						displayName: 'Max Rent (USD/mo)',
						name: 'maxPrice',
						type: 'number',
						typeOptions: { minValue: 0, maxValue: 100000 },
						default: 0,
						description: 'Maximum monthly asking rent (0 means no cap)',
					},
					{
						displayName: 'Max Total Charge (USD)',
						name: 'maxTotalChargeUsd',
						type: 'number',
						typeOptions: { minValue: 0, numberPrecision: 2 },
						default: 0.75,
						description: 'Hard Apify spend cap for batch monitor or direct-URL runs (0 means default)',
					},
					{
						displayName: 'Min Bedrooms',
						name: 'minBeds',
						type: 'number',
						typeOptions: { minValue: 0, maxValue: 5 },
						default: -1,
						description: 'Minimum bedrooms (0 for studio; leave -1 for no lower bound)',
					},
					{
						displayName: 'Min Rent (USD/mo)',
						name: 'minPrice',
						type: 'number',
						typeOptions: { minValue: 0, maxValue: 100000 },
						default: 0,
						description: 'Minimum monthly asking rent (0 means no floor)',
					},
					{
						displayName: 'Reset Monitor State',
						name: 'resetState',
						type: 'boolean',
						default: false,
						description: 'Whether to clear the saved baseline for this Monitor ID once before running',
					},
				],
			},
		],
	};

	async execute(this: IExecuteFunctions): Promise<INodeExecutionData[][]> {
		const items = this.getInputData();
		const out: INodeExecutionData[] = [];

		for (let i = 0; i < items.length; i++) {
			const operation = this.getNodeParameter('operation', i) as string;
			const filters = (this.getNodeParameter('filters', i, {}) ?? {}) as IDataObject;
			const locations =
				operation === 'directUrls' ? '' : (this.getNodeParameter('locations', i) as string);
			const listingUrls =
				operation === 'directUrls' ? (this.getNodeParameter('listingUrls', i) as string) : '';
			const propertyType =
				operation === 'directUrls'
					? 'apartments-for-rent'
					: (this.getNodeParameter('propertyType', i) as string);
			const maxListings =
				operation === 'searchStandby'
					? (this.getNodeParameter('maxListings', i) as number)
					: (this.getNodeParameter('maxListingsBatch', i) as number);

			const built = buildZumperRequest({
				operation,
				locations,
				listingUrls,
				propertyType,
				maxListings,
				maxPages: filters.maxPages as number | undefined,
				minPrice: filters.minPrice as number | undefined,
				maxPrice: filters.maxPrice as number | undefined,
				minBeds:
					typeof filters.minBeds === 'number' && filters.minBeds >= 0
						? filters.minBeds
						: undefined,
				maxBeds:
					typeof filters.maxBeds === 'number' && filters.maxBeds >= 0
						? filters.maxBeds
						: undefined,
				airbnbFriendly: Boolean(filters.airbnbFriendly),
				includePhotos: Boolean(filters.includePhotos),
				onlyPriceDrops:
					operation === 'monitorChanges'
						? (this.getNodeParameter('onlyPriceDrops', i) as boolean)
						: false,
				monitorId:
					operation === 'monitorChanges'
						? (this.getNodeParameter('monitorId', i) as string)
						: '',
				firstRunMode:
					operation === 'monitorChanges'
						? (this.getNodeParameter('firstRunMode', i) as string)
						: 'seedOnly',
				resetState: Boolean(filters.resetState),
				maxTotalChargeUsd: filters.maxTotalChargeUsd as number | undefined,
			});

			if (
				operation === 'directUrls' &&
				(!built.body || !Array.isArray(built.body.listingUrls) || built.body.listingUrls.length === 0)
			) {
				throw new NodeOperationError(this.getNode(), 'Provide at least one valid Zumper listing URL', {
					itemIndex: i,
				});
			}

			try {
				const request: IHttpRequestOptions = {
					method: built.method,
					url: built.url,
					qs: built.qs,
					body: built.body,
					json: true,
					timeout: built.timeout,
				};
				const response = await this.helpers.httpRequestWithAuthentication.call(
					this,
					'zumperRentalApi',
					request,
				);
				const rows = Array.isArray(response) ? (response as IDataObject[]) : [response as IDataObject];
				for (const row of rows) {
					out.push({ json: row, pairedItem: { item: i } });
				}
			} catch (error) {
				if (this.continueOnFail()) {
					out.push({ json: { error: (error as Error).message }, pairedItem: { item: i } });
					continue;
				}
				throw new NodeApiError(this.getNode(), error as JsonObject, { itemIndex: i });
			}
		}

		return [out];
	}
}
