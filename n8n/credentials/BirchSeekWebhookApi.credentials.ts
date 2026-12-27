import type { Icon, ICredentialType, INodeProperties } from 'n8n-workflow';

export class BirchSeekWebhookApi implements ICredentialType {
	name = 'birchSeekWebhookApi';

	displayName = 'BirchSeek Webhook API';

	icon: Icon = { light: 'file:../icons/birchseek.svg', dark: 'file:../icons/birchseek.svg' };

	documentationUrl = 'https://birchseek.com/docs/webhook/';

	testedBy = 'birchSeekSecretTest';

	properties: INodeProperties[] = [
		{
			displayName: 'Signing Secret',
			name: 'signingSecret',
			type: 'string',
			typeOptions: { password: true },
			default: '',
			required: true,
			placeholder: 'whsec_...',
			description:
				'BirchSeek shows it once, when you create the Webhook connector with the URL of the trigger node',
		},
	];
}
