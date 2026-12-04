// Inspect syntax rather than comments or strings. The sim has no runtime dependencies.
import { readdirSync, readFileSync } from 'node:fs';
import { dirname, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';

const root = process.argv[2]
	? resolve(process.argv[2])
	: fileURLToPath(new URL('../../packages/sim/src/', import.meta.url));
const host = new Set(['Date', 'performance', 'setTimeout', 'setInterval', 'requestAnimationFrame']);
const math = new Set([
	'random',
	'sin',
	'cos',
	'tan',
	'asin',
	'acos',
	'atan',
	'atan2',
	'pow',
	'exp',
	'log',
	'log2',
	'log10',
	'hypot',
	'cbrt',
	'sinh',
	'cosh',
	'tanh',
	'asinh',
	'acosh',
	'atanh',
]);

function checkFile(file) {
	const source = ts.createSourceFile(
		file,
		readFileSync(file, 'utf8'),
		ts.ScriptTarget.Latest,
		true,
	);
	function reject(node, message) {
		const { line } = source.getLineAndCharacterOfPosition(node.getStart(source));
		console.error(`${file}:${line + 1} simulation boundary: ${message}`);
		process.exitCode = 1;
	}
	function checkModule(node, specifier, typeOnly) {
		const local =
			specifier?.startsWith('.') &&
			resolve(dirname(file), specifier).startsWith(resolve(root) + sep);
		if (!local && !(specifier === '@sg/contracts' && typeOnly))
			reject(node, `disallowed dependency ${specifier ?? '(dynamic)'}`);
	}
	function visit(node) {
		if (ts.isImportDeclaration(node) || (ts.isExportDeclaration(node) && node.moduleSpecifier)) {
			const typeOnly = ts.isImportDeclaration(node)
				? node.importClause?.isTypeOnly
				: node.isTypeOnly;
			checkModule(node, node.moduleSpecifier.text, typeOnly);
		} else if (ts.isImportTypeNode(node)) {
			checkModule(node, node.argument.literal?.text, true);
		} else if (ts.isImportEqualsDeclaration(node)) {
			reject(node, 'import assignments are unsupported');
		} else if (
			ts.isCallExpression(node) &&
			(node.expression.kind === ts.SyntaxKind.ImportKeyword ||
				node.expression.getText(source) === 'require')
		) {
			reject(node, 'load dependencies through static imports');
		} else if (ts.isIdentifier(node) && host.has(node.text)) {
			reject(node, node.text);
		} else if (ts.isIdentifier(node) && node.text === 'Math') {
			const parent = node.parent;
			// Aliasing Math or dynamic access would bypass the host-math check.
			if (
				!ts.isPropertyAccessExpression(parent) ||
				parent.expression !== node ||
				math.has(parent.name.text)
			)
				reject(node, parent.getText(source));
		} else if (
			node.kind === ts.SyntaxKind.AsteriskAsteriskToken ||
			node.kind === ts.SyntaxKind.AsteriskAsteriskEqualsToken
		) {
			reject(node, 'exponent operator');
		}
		ts.forEachChild(node, visit);
	}
	visit(source);
}

function scan(dir) {
	for (const entry of readdirSync(dir, { withFileTypes: true })) {
		const path = resolve(dir, entry.name);
		if (entry.isDirectory()) scan(path);
		else if (entry.name.endsWith('.ts') && !entry.name.endsWith('.test.ts')) checkFile(path);
	}
}
scan(root);
