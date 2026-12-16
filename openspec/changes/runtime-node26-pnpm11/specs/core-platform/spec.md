# Spec Delta

## Purpose

The runtime and the core packages resurse.dev is built with, and what an install and an audit of them must show.

## MODIFIED Requirements

### Requirement: The site builds on supported major versions

The site SHALL build with Astro 7, on Node 26 or newer. The manifest SHALL state the Node floor and the pnpm version, and the host SHALL install with that pnpm version.

#### Scenario: Installed versions

- **WHEN** `pnpm ls astro typescript vitest --depth 0` runs after a locked install
- **THEN** it lists `astro` 7, `typescript` 6 and `vitest` 5

#### Scenario: Declared runtime

- **WHEN** `package.json` is read
- **THEN** `engines.node` is `^26.15.0` (changed from `^24.16.0` on 2026-12-16 in `runtime-node26-pnpm11`, Node 26 being the Active LTS line)
- **AND** `packageManager` names one exact pnpm version
- **AND** `.nvmrc` holds `26`

#### Scenario: The host installs with the pinned pnpm

- **WHEN** `vercel.json` is read
- **THEN** its `installCommand` runs the exact pnpm version that `packageManager` names, with a frozen lockfile
