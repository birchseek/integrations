import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import { test } from 'node:test';

import { isSignatureValid } from '../nodes/BirchSeekTrigger/signature.ts';

const SECRET = 'whsec_test';
const body = Buffer.from('{"event":"ping"}');
const now = Math.floor(Date.now() / 1000);
const sign = (time: number, secret = SECRET) =>
	createHmac('sha256', secret).update(`${time}.`).update(body).digest('hex');

test('a signature from BirchSeek is valid', () => {
	assert.equal(isSignatureValid(body, `t=${now},v1=${sign(now)}`, SECRET), true);
	assert.equal(isSignatureValid(body, `t=${now}, v1=${'0'.repeat(64)}, v1=${sign(now)}`, SECRET), true);
});

test('all others are not', () => {
	const old = now - 301;
	const headers = [
		undefined,
		'',
		`v1=${sign(now)}`,
		`t=${now}`,
		`t=${now},v1=abc`,
		`t=${now + 1},v1=${sign(now)}`,
		`t=${old},v1=${sign(old)}`,
		`t=${now},v1=${sign(now, 'whsec_other')}`,
	];
	for (const header of headers) assert.equal(isSignatureValid(body, header, SECRET), false, header);
	assert.equal(isSignatureValid(Buffer.from('{}'), `t=${now},v1=${sign(now)}`, SECRET), false);
	assert.equal(isSignatureValid(body, `t=${now},v1=${sign(now, '')}`, ''), false);
});
