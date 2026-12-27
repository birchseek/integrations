import {
	NodeConnectionTypes,
	type ICredentialsDecrypted,
	type ICredentialTestFunctions,
	type IDataObject,
	type INodeCredentialTestResult,
	type INodeType,
	type INodeTypeDescription,
	type IWebhookFunctions,
	type IWebhookResponseData,
} from 'n8n-workflow';

import { isSignatureValid } from './signature';

const DELIVERIES_KEPT = 100;

interface Options {
	publicUrl?: string;
	testEvents?: boolean;
}

export class BirchSeekTrigger implements INodeType {
	description: INodeTypeDescription = {
		displayName: 'BirchSeek Trigger',
		name: 'birchSeekTrigger',
		icon: { light: 'file:../../icons/birchseek.svg', dark: 'file:../../icons/birchseek.svg' },
		group: ['trigger'],
		version: 1,
		subtitle: 'article published',
		description: 'Starts the workflow when BirchSeek publishes an article',
		defaults: { name: 'BirchSeek Trigger' },
		inputs: [],
		outputs: [NodeConnectionTypes.Main],
		credentials: [
			{ name: 'birchSeekWebhookApi', required: true, testedBy: 'birchSeekSecretTest' },
		],
		webhooks: [
			{
				name: 'default',
				httpMethod: 'POST',
				responseMode: 'onReceived',
				path: 'birchseek',
				rawBody: true,
			},
		],
		properties: [
			{
				displayName:
					'In BirchSeek, add a <b>Webhook</b> connector with the production URL of this node. BirchSeek shows the signing secret once: save it in the credential. Then activate the workflow and click <b>Send a test</b>.',
				name: 'notice',
				type: 'notice',
				default: '',
			},
			{
				displayName: 'Options',
				name: 'options',
				type: 'collection',
				placeholder: 'Add option',
				default: {},
				options: [
					{
						displayName: 'Public URL',
						name: 'publicUrl',
						type: 'string',
						default: '',
						placeholder: 'e.g. https://example.com/blog/{slug}',
						description:
							'The address that the article gets when this workflow publishes it at once. {slug} stands for the slug. BirchSeek then checks that the page is live and in search results.',
					},
					{
						displayName: 'Run on Test Events',
						name: 'testEvents',
						type: 'boolean',
						default: false,
						description:
							'Whether a test event from BirchSeek starts the active workflow. While you listen for a test event in the editor, it always does.',
					},
				],
			},
		],
	};

	methods = {
		credentialTest: {
			async birchSeekSecretTest(
				this: ICredentialTestFunctions,
				credential: ICredentialsDecrypted,
			): Promise<INodeCredentialTestResult> {
				// BirchSeek has no address to test a signing secret against, so only its form is checked.
				const secret = String(credential.data?.signingSecret ?? '').trim();
				return /^whsec_[\w-]{20,}$/.test(secret)
					? { status: 'OK', message: 'The secret has the correct form' }
					: { status: 'Error', message: 'A signing secret starts with "whsec_"' };
			},
		},
	};

	// A person adds the connector in BirchSeek, so there is nothing to register or remove here.
	webhookMethods = {
		default: {
			async checkExists(): Promise<boolean> {
				return true;
			},
			async create(): Promise<boolean> {
				return true;
			},
			async delete(): Promise<boolean> {
				return true;
			},
		},
	};

	async webhook(this: IWebhookFunctions): Promise<IWebhookResponseData> {
		const request = this.getRequestObject();
		const answer = (status: number, body: IDataObject): IWebhookResponseData => {
			this.getResponseObject().status(status).json(body);
			return { noWebhookResponse: true };
		};

		const { signingSecret } = await this.getCredentials<{ signingSecret: string }>(
			'birchSeekWebhookApi',
		);
		if (!request.rawBody) await request.readRawBody();
		const signature = request.headers['x-birchseek-signature'];
		if (!isSignatureValid(request.rawBody, String(signature ?? ''), signingSecret.trim())) {
			return answer(401, { ok: false, error: 'The signature is not valid.' });
		}

		const event = parseEvent(request.rawBody);
		if (event?.event === 'ping') return answer(200, { ok: true, receiver: 'n8n-nodes-birchseek' });
		const article = event?.article as IDataObject | undefined;
		if (event?.event !== 'article.published' || typeof article?.id !== 'string') {
			return answer(400, { ok: false, error: 'The body is not a known event.' });
		}

		const options = this.getNodeParameter('options', {}) as Options;
		const isTest = event.test === true;
		if (isTest && this.getMode() !== 'manual' && !options.testEvents) {
			return answer(200, { ok: true, test: true });
		}

		const result: IDataObject = isTest
			? { ok: true, test: true }
			: { ok: true, id: article.id, ...status(options.publicUrl, article.slug) };
		const deliveryId = String(request.headers['x-birchseek-delivery-id'] ?? '');
		if (deliveryId && !isTest) {
			const memory = this.getWorkflowStaticData('node') as { deliveries?: string[] };
			const handled = memory.deliveries ?? [];
			// BirchSeek sends a delivery again when it did not get the first answer.
			if (handled.includes(deliveryId)) return answer(200, result);
			memory.deliveries = [...handled, deliveryId].slice(-DELIVERIES_KEPT);
		}

		return {
			...answer(200, result),
			workflowData: [
				this.helpers.returnJsonArray({ ...article, site: event.site, test: isTest, deliveryId }),
			],
		};
	}
}

function parseEvent(rawBody: Buffer): IDataObject | null {
	try {
		const body: unknown = JSON.parse(rawBody.toString('utf8'));
		return typeof body === 'object' ? (body as IDataObject | null) : null;
	} catch {
		// The caller answers 400.
		return null;
	}
}

function status(publicUrl: string | undefined, slug: unknown): IDataObject {
	if (!publicUrl) return { status: 'draft' };
	return {
		status: 'published',
		url: publicUrl.replace('{slug}', encodeURIComponent(String(slug))),
	};
}
