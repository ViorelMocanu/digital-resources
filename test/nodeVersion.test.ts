// The Node version Vercel builds with, and the pnpm it installs with. Vercel turns engines.node into one major
// version: an open range such as >=24.16 becomes the newest Node it offers, while the CI tests run on the major in
// .nvmrc. A caret range keeps both on the same major and keeps the minimum. Node 26 (Active LTS since 2026-10-28)
// replaced 24 on 2026-12-16 (OpenSpec change runtime-node26-pnpm11); 26.15.0 is a security release. Node 26 has no
// corepack, so Vercel cannot read packageManager by itself: vercel.json names the pnpm to install, and it must be the
// same exact version.
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';

const { engines, packageManager } = JSON.parse(readFileSync('package.json', 'utf8')) as { engines: { node: string }; packageManager: string };
const nvmrc = readFileSync('.nvmrc', 'utf8').trim();
const { installCommand } = JSON.parse(readFileSync('vercel.json', 'utf8')) as { installCommand?: string };

describe('Node version', () => {
	it('pins engines.node to Node 26 from 26.15 with a caret range', () => {
		expect(engines.node).toBe('^26.15.0');
	});

	it('names the same major as .nvmrc, which the CI uses', () => {
		expect(engines.node.match(/^\^(\d+)\./)?.[1]).toBe(nvmrc);
	});
});

describe('pnpm on Vercel', () => {
	it('pins one exact pnpm version in packageManager', () => {
		expect(packageManager).toMatch(/^pnpm@\d+\.\d+\.\d+$/);
	});

	it('installs with exactly that pnpm and a frozen lockfile', () => {
		expect(installCommand).toBe(`npm exec --yes --package=${packageManager} -- pnpm install --frozen-lockfile`);
	});
});
