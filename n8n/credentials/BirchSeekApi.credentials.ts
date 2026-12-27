import type {
	IAuthenticateGeneric,
	Icon,
	ICredentialTestRequest,
	ICredentialType,
	INodeProperties,
} from 'n8n-workflow';

export class BirchSeekApi implements ICredentialType {
	name = 'birchSeekApi';

	displayName = 'BirchSeek API';

	icon: Icon = { light: 'file:../icons/birchseek.svg', dark: 'file:../icons/birchseek.svg' };

	documentationUrl = 'https://birchseek.com/docs/api/';

	properties: INodeProperties[] = [
		{
			displayName: 'API Token',
			name: 'apiToken',
			type: 'string',
			typeOptions: { password: true },
			default: '',
			required: true,
			placeholder: 'bsk_mcp_...',
			description:
				'In BirchSeek, open Settings > Account > API tokens. The token needs the scopes of the operations you use.',
		},
	];

	authenticate: IAuthenticateGeneric = {
		type: 'generic',
		properties: { headers: { Authorization: '=Bearer {{$credentials.apiToken}}' } },
	};

	test: ICredentialTestRequest = {
		request: { baseURL: 'https://api.birchseek.com/v1/api', url: '/me' },
	};
}
