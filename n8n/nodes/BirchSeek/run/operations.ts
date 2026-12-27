import type { IDataObject, IExecuteFunctions } from 'n8n-workflow';

import { request } from '../api';
import { idOf, listed, pick, type Operation } from '../operation';
import { toInstant } from '../time';
import { idempotencyKey } from './idempotency';

const SUMMARY = ['id', 'project_id', 'article_id', 'status', 'current_step', 'error', 'created_at'];

export const runOperations: Record<string, Operation> = {
	async start(item) {
		const { idempotencyKey: ownKey, ...fields } = this.getNodeParameter(
			'additionalFields',
			item,
		) as IDataObject;
		// An empty field is a field that a person added and left blank.
		const body: IDataObject = Object.fromEntries(
			Object.entries(fields).filter(([, value]) => value !== ''),
		);
		const subject = this.getNodeParameter('subject', item);
		if (subject === 'topic') body.topic = this.getNodeParameter('topic', item) as string;
		if (subject === 'keyword') {
			body.opportunity_id = this.getNodeParameter('opportunityId', item) as string;
		}
		const answer = await request.call(
			this,
			'POST',
			`/projects/${idOf(this, 'projectId', item)}/runs`,
			{
				body,
				headers: { 'Idempotency-Key': ownKey || idempotencyKey(this, item, body) },
			},
		);
		return { ...runOf(this, item, answer), created: answer.created };
	},
	async get(item) {
		return runOf(this, item, await request.call(this, 'GET', runPath(this, item)));
	},
	async getAll(item) {
		const path = `/projects/${idOf(this, 'projectId', item)}/runs`;
		const filters = this.getNodeParameter('filters', item) as IDataObject;
		const runs = await listed(this, item, path, 'runs', filters);
		return this.getNodeParameter('simplify', item) ? runs.map((run) => pick(run, SUMMARY)) : runs;
	},
	async approveGate(item) {
		const path = `${runPath(this, item)}/gates/${idOf(this, 'gate', item)}/approve`;
		const body = { payload: approvalPayload(this, item) };
		return runOf(this, item, await request.call(this, 'POST', path, { body }));
	},
	async rejectGate(item) {
		const path = `${runPath(this, item)}/gates/${idOf(this, 'gate', item)}/reject`;
		const note = this.getNodeParameter('note', item) as string;
		return runOf(
			this,
			item,
			await request.call(this, 'POST', path, { body: note ? { note } : {} }),
		);
	},
	async retry(item) {
		return runOf(this, item, await request.call(this, 'POST', `${runPath(this, item)}/retry`));
	},
	async cancel(item) {
		return runOf(this, item, await request.call(this, 'POST', `${runPath(this, item)}/cancel`));
	},
};

function runPath(context: IExecuteFunctions, item: number): string {
	return `/runs/${idOf(context, 'runId', item)}`;
}

function approvalPayload(context: IExecuteFunctions, item: number): IDataObject {
	const gate = context.getNodeParameter('gate', item);
	if (gate === 'topic_approval') {
		return { opportunity_id: context.getNodeParameter('topicOpportunityId', item) as string };
	}
	if (gate !== 'publish_approval') return {};

	const { publishDate, slug } = context.getNodeParameter('publishOptions', item) as IDataObject;
	const payload: IDataObject = {
		connector_id: context.getNodeParameter('connectorId', item) as string,
	};
	if (publishDate) payload.publish_date = toInstant(String(publishDate), context.getTimezone());
	if (slug) payload.slug_override = slug;
	return payload;
}

/** The answer of a run operation. Simplified: the run with its next action, in one object. */
function runOf(context: IExecuteFunctions, item: number, answer: IDataObject): IDataObject {
	if (!context.getNodeParameter('simplify', item)) return answer;
	return {
		...pick(answer.run as IDataObject, SUMMARY),
		next_action: pick(answer.next_action as IDataObject, [
			'kind',
			'gate',
			'reason',
			'blocking_reasons',
		]),
	};
}
