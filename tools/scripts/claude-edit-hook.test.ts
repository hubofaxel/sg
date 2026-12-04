import { execFileSync } from 'node:child_process';
import {
	mkdirSync,
	mkdtempSync,
	readFileSync,
	realpathSync,
	rmSync,
	symlinkSync,
	writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { expect, test } from 'vitest';

test('configured edit hooks format the edited file and record the Claude stdin event', () => {
	const root = realpathSync(mkdtempSync(join(tmpdir(), 'sg-edit-hook-')));
	try {
		execFileSync('git', ['init', '--quiet', '-b', 'fixture'], { cwd: root });
		mkdirSync(join(root, '.claude'));
		symlinkSync(resolve('.claude/hooks'), join(root, '.claude/hooks'));
		symlinkSync(resolve('node_modules'), join(root, 'node_modules'));
		const file = 'quoted "ship".json';
		writeFileSync(join(root, file), '{"lives":3}');
		const input = JSON.stringify({
			tool_name: 'Edit',
			tool_input: { file_path: file },
			cwd: root,
			agent_type: 'fixture',
		});
		const settings = JSON.parse(readFileSync('.claude/settings.json', 'utf8'));
		for (const hook of settings.hooks.PostToolUse.find((group: { matcher: string }) =>
			group.matcher.split('|').includes('Edit'),
		).hooks) {
			execFileSync('bash', ['-c', hook.command], {
				cwd: root,
				env: { ...process.env, CLAUDE_PROJECT_DIR: root },
				input,
				stdio: ['pipe', 'pipe', 'pipe'],
			});
		}
		expect(readFileSync(join(root, file), 'utf8')).toMatch(/"lives": 3/);
		const receipt = JSON.parse(readFileSync(join(root, '.dev-logs/agent-audit.jsonl'), 'utf8'));
		expect(receipt).toMatchObject({ tool: 'Edit', agent: 'fixture', branch: 'fixture', file });
	} finally {
		rmSync(root, { recursive: true, force: true });
	}
});
