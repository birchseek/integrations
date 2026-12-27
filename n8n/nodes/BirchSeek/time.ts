/** An RFC 3339 time. A value without an offset is a time in the workflow's time zone. */
export function toInstant(value: string, timeZone: string): string {
	if (/(?:Z|[+-]\d{2}:?\d{2})$/i.test(value)) return new Date(value).toISOString();
	const asUtc = new Date(`${value.replace(' ', 'T')}Z`).getTime();
	// The second pass is for a time near a change of the offset.
	const first = asUtc - offsetAt(asUtc, timeZone);
	return new Date(asUtc - offsetAt(first, timeZone)).toISOString();
}

/** The day of a date field, `YYYY-MM-DD`. */
export function toDay(value: string): string {
	return value.slice(0, 10);
}

function offsetAt(time: number, timeZone: string): number {
	const parts = new Intl.DateTimeFormat('en-US', {
		timeZone,
		hourCycle: 'h23',
		year: 'numeric',
		month: 'numeric',
		day: 'numeric',
		hour: 'numeric',
		minute: 'numeric',
		second: 'numeric',
	}).formatToParts(time);
	const part = (type: string) => Number(parts.find((p) => p.type === type)?.value);
	const local = Date.UTC(
		part('year'),
		part('month') - 1,
		part('day'),
		part('hour'),
		part('minute'),
		part('second'),
	);
	return local - Math.floor(time / 1000) * 1000;
}
