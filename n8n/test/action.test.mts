import assert from 'node:assert/strict';
import { test } from 'node:test';

import { idempotencyKey } from '../nodes/BirchSeek/run/idempotency.ts';
import { toDay, toInstant } from '../nodes/BirchSeek/time.ts';

test('a time without an offset is in the time zone of the workflow', () => {
	assert.equal(toInstant('2027-01-15T09:00:00', 'America/New_York'), '2027-01-15T14:00:00.000Z');
	assert.equal(toInstant('2027-07-15 09:00:00', 'America/New_York'), '2027-07-15T13:00:00.000Z');
	assert.equal(toInstant('2027-01-15T09:00:00.000', 'Asia/Kolkata'), '2027-01-15T03:30:00.000Z');
	// One hour after New York changes to summer time.
	assert.equal(toInstant('2027-03-14T03:30:00', 'America/New_York'), '2027-03-14T07:30:00.000Z');
});

test('a time with an offset keeps it', () => {
	assert.equal(toInstant('2027-01-15T09:00:00Z', 'Asia/Kolkata'), '2027-01-15T09:00:00.000Z');
	assert.equal(toInstant('2027-01-15T09:00:00.000+02:00', 'UTC'), '2027-01-15T07:00:00.000Z');
	assert.equal(toDay('2027-01-15T09:00:00'), '2027-01-15');
});

test('a key names one start', () => {
	const context = (execution: string, run = 0) =>
		({
			getInstanceId: () => 'instance',
			getWorkflow: () => ({ id: 'workflow' }),
			getNode: () => ({ id: 'node' }),
			getExecutionId: () => execution,
			getWorkflowDataProxy: () => ({ $runIndex: run }),
		}) as never;
	const key = idempotencyKey(context('1'), 0, { topic: 'a' });
	assert.match(key, /^n8n-[\da-f]{64}$/);
	assert.equal(idempotencyKey(context('1'), 0, { topic: 'a' }), key);
	const others = [
		idempotencyKey(context('2'), 0, { topic: 'a' }),
		idempotencyKey(context('1', 1), 0, { topic: 'a' }),
		idempotencyKey(context('1'), 1, { topic: 'a' }),
		idempotencyKey(context('1'), 0, { topic: 'b' }),
	];
	assert.equal(new Set([key, ...others]).size, 5);
});
