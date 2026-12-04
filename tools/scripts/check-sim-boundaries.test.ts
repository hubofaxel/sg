import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { expect, test } from 'vitest';

test('the sim boundary rejects host and nondeterministic operations in executable syntax', () => {
	const root = mkdtempSync(join(tmpdir(), 'sg-sim-boundary-'));
	const probe = join(root, 'probe.ts');
	const run = () =>
		spawnSync(process.execPath, ['tools/scripts/check-sim-boundaries.mjs', root], {
			encoding: 'utf8',
		});
	try {
		writeFileSync(
			probe,
			"import type { T } from '@sg/contracts';\n// Date.now() and Math.sin are examples\nconst text = 'Math.random';",
		);
		expect(run().status).toBe(0);
		writeFileSync(
			probe,
			"import Phaser from 'phaser';\nDate.now(); performance.now(); setTimeout(f);\nMath.random(); Math.sin(1); Math.pow(2,3); value **= 2;",
		);
		const result = run();
		expect(result.status).toBe(1);
		for (const message of [
			'disallowed dependency phaser',
			'Date',
			'performance',
			'setTimeout',
			'Math.random',
			'Math.sin',
			'Math.pow',
			'exponent operator',
		])
			expect(result.stderr).toContain(message);
	} finally {
		rmSync(root, { recursive: true, force: true });
	}
});
