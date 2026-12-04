// MurmurHash3's 32-bit finalizer. Each structural key gets its own mix.
function mix(word: number): number {
	let n = Math.imul(word ^ (word >>> 16), 0x85ebca6b);
	n = Math.imul(n ^ (n >>> 13), 0xc2b2ae35);
	return (n ^ (n >>> 16)) >>> 0;
}

export function hash32(seed: number, domain: number, ...keys: number[]): number {
	let hash = mix(seed ^ 0x9e3779b9);
	hash = mix(hash ^ domain);
	for (const key of keys) hash = mix(hash ^ key);
	return hash;
}

export function rand01(seed: number, domain: number, ...keys: number[]): number {
	return hash32(seed, domain, ...keys) / 0x100000000;
}
