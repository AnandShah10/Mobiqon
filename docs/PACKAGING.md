# Packaging Mobiqon as a VSIX

## Prerequisites

- Node.js 18+
- npm
- VS Code or `code` CLI optional for install test

```bash
npm install -g @vscode/vsce
```

## Build

```bash
cd Mobiqon
npm install
npm run compile
```

Confirm `out/extension.js` exists and TypeScript reported no errors.

## Package

```bash
npx vsce package
```

Produces `mobiqon-0.x.x.vsix` (version from `package.json`).

### vsce login (Marketplace publish only)

```bash
npx vsce login AnandShah
npx vsce publish
```

Publishing is optional. Local/private distribution only needs the `.vsix` file.

## Install from VSIX

```bash
code --install-extension mobiqon-0.5.0.vsix
```

Or in VS Code: Extensions view → `…` → **Install from VSIX…**

## Checklist before packaging

- [ ] `npm run compile` succeeds
- [ ] Version bumped in `package.json` and `CHANGELOG.md`
- [ ] README describes current phase accurately
- [ ] `.vscodeignore` excludes `src/`, tests, maps (ships `out/`)
- [ ] No secrets in source or settings defaults
- [ ] LICENSE present (MIT)

## Development host

Press **F5** with the launch config in `.vscode/launch.json` to run the Extension Development Host without packaging.
