import { expect, it } from 'vitest';
import { dcos, dsin } from './dmath';

it('matches host trigonometry over twenty full cycles at pilot accuracy', () => {
	let error = 0;
	for (let i = 0; i <= 10000; i++) {
		const angle = Math.PI * ((40 * i) / 10000 - 20);
		error = Math.max(
			error,
			Math.abs(dsin(angle) - Math.sin(angle)),
			Math.abs(dcos(angle) - Math.cos(angle)),
		);
	}
	expect(error).toBeLessThan(1e-6);
});
