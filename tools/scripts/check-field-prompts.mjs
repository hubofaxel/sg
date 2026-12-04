// Inspect field instructions. Settings, input bindings and accessible control names
// can name keys independently of the primary pointer.
import { readdirSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';

const root = fileURLToPath(new URL('../../', import.meta.url));
const { parse } = createRequire(join(root, 'apps/web/package.json'))('svelte/compiler');
const gesture =
	/\b(?:tap|click|press)\s+(?:the field|anywhere|here|to\b|or\b|(?:the )?space(?:bar)?\b|enter\b|any key|the screen)/i;

function check(file, raw, offset, value) {
	if (typeof value !== 'string' || !gesture.test(value)) return;
	const line = raw.slice(0, offset).split('\n').length;
	console.error(`${file}:${line} Use fieldPrompt() for flight instructions.`);
	process.exitCode = 1;
}

function checkFile(file) {
	const raw = readFileSync(join(root, file), 'utf8');
	if (file.endsWith('.ts')) {
		const source = ts.createSourceFile(file, raw, ts.ScriptTarget.Latest, true);
		function visit(node) {
			if (ts.isStringLiteralLike(node) || ts.isTemplateLiteralToken(node))
				check(file, raw, node.getStart(), node.text);
			ts.forEachChild(node, visit);
		}
		visit(source);
	} else {
		function visit(node) {
			if (!node || typeof node !== 'object' || node.type === 'Attribute') return;
			if (node.type === 'Text' || node.type === 'Literal') {
				check(file, raw, node.start, node.type === 'Text' ? node.data : node.value);
			} else if (node.type === 'TemplateElement') {
				check(file, raw, node.start, node.value.cooked);
			} else {
				for (const value of Object.values(node)) visit(value);
			}
		}
		const ast = parse(raw, { modern: true, filename: file });
		visit(ast.fragment);
		visit(ast.instance);
	}
}
function scan(dir) {
	for (const entry of readdirSync(join(root, dir), { withFileTypes: true })) {
		const path = `${dir}/${entry.name}`;
		if (entry.isDirectory()) scan(path);
		else if (
			/\.(ts|svelte)$/.test(path) &&
			!path.endsWith('.test.ts') &&
			path !== 'packages/game/src/systems/fieldPrompt.ts'
		)
			checkFile(path);
	}
}
for (const dir of ['packages/game/src', 'apps/web/src/routes/play', 'apps/web/src/lib/components'])
	scan(dir);
