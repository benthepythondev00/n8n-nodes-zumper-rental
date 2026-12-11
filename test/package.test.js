const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

const root = path.join(__dirname, '..');

test('npm pack ships compiled node and credentials without tsbuildinfo', () => {
	const [pack] = JSON.parse(execFileSync('npm', ['pack', '--dry-run', '--json', '--ignore-scripts'], { cwd: root }));
	const files = pack.files.map((f) => f.path);
	assert.ok(files.includes('dist/nodes/ZumperRental/ZumperRental.node.js'), files.join(', '));
	assert.ok(files.includes('dist/credentials/ZumperRentalApi.credentials.js'), files.join(', '));
	assert.ok(!files.some((f) => f.endsWith('.tsbuildinfo')), files.join(', '));
});

test('package metadata satisfies n8n community node and provenance workflow checks', () => {
	const pkg = require('../package.json');
	assert.ok(pkg.name.startsWith('n8n-nodes-'));
	assert.ok(pkg.keywords.includes('n8n-community-node-package'));
	for (const wf of ['ci.yml', 'publish.yml']) {
		const text = fs.readFileSync(path.join(root, '.github/workflows', wf), 'utf8');
		assert.match(text, /node-version: '24'/, wf);
	}
	const publishYml = fs.readFileSync(path.join(root, '.github/workflows/publish.yml'), 'utf8');
	assert.match(publishYml, /id-token: write/);
});
