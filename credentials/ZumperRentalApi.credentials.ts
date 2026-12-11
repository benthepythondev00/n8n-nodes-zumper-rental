import type {
	IAuthenticateGeneric,
	ICredentialTestRequest,
	ICredentialType,
	INodeProperties,
} from 'n8n-workflow';

export class ZumperRentalApi implements ICredentialType {
	name = 'zumperRentalApi';

	displayName = 'Zumper Rental API';

	icon = 'file:../nodes/ZumperRental/zumperRental.svg' as const;

	documentationUrl = 'https://github.com/benthepythondev00/n8n-nodes-zumper-rental#credentials';

	properties: INodeProperties[] = [
		{
			displayName: 'Apify API Token',
			name: 'apiToken',
			type: 'string',
			typeOptions: { password: true },
			required: true,
			default: '',
			description: 'Your API token from https://console.apify.com/settings/integrations',
		},
	];

	authenticate: IAuthenticateGeneric = {
		type: 'generic',
		properties: {
			headers: {
				Authorization: '=Bearer {{$credentials.apiToken}}',
			},
		},
	};

	test: ICredentialTestRequest = {
		request: {
			baseURL: 'https://api.apify.com/v2',
			url: '/users/me',
		},
	};
}
