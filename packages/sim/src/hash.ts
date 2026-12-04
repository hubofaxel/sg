// Tagged, length-delimited data with sorted object keys. Hash numbers by their
// binary64 encoding so checkpoint comparisons can detect a one-bit divergence.
export function hashData(value: unknown): string {
	let first = 0x811c9dc5;
	let second = 0x9e3779b9;
	const bits = new DataView(new ArrayBuffer(8));
	function word(n: number) {
		first = Math.imul(first ^ n, 0x01000193);
		second = Math.imul(second ^ n, 0x85ebca6b);
		second ^= second >>> 13;
	}
	function visit(v: unknown) {
		if (v === null) {
			word(0);
			return;
		}
		switch (typeof v) {
			case 'boolean':
				word(v ? 1 : 2);
				break;
			case 'number':
				if (!Number.isFinite(v)) throw new TypeError('Expected a finite checkpoint number');
				word(3);
				bits.setFloat64(0, v, false);
				word(bits.getUint32(0, false));
				word(bits.getUint32(4, false));
				break;
			case 'string':
				word(4);
				word(v.length);
				for (let i = 0; i < v.length; i++) word(v.charCodeAt(i));
				break;
			case 'object': {
				if (Array.isArray(v)) {
					word(5);
					word(v.length);
					for (const item of v) visit(item);
				} else {
					const proto = Object.getPrototypeOf(v);
					if (proto !== null && proto !== Object.prototype)
						throw new TypeError('Expected plain checkpoint data');
					const obj = v as Record<string, unknown>;
					const keys = Object.keys(obj).sort();
					word(6);
					word(keys.length);
					for (const key of keys) {
						visit(key);
						visit(obj[key]);
					}
				}
				break;
			}
			default:
				throw new TypeError('Unsupported checkpoint value');
		}
	}
	visit(value);
	return (first >>> 0).toString(16).padStart(8, '0') + (second >>> 0).toString(16).padStart(8, '0');
}
