# Mobiqon Developer Documentation

## Setup

```bash
git clone https://github.com/AnandShah10/Mobiqon.git
cd Mobiqon
npm install
npm run compile
```

Press **F5** (launch config: Run Extension).

## Layout

| Path | Role |
|------|------|
| `src/extension.ts` | Activation |
| `src/commands/` | All command registrations |
| `src/project/` | Detection, wizard, creator |
| `src/frameworks/` | Adapters + `FrameworkRegistry` |
| `src/devices/` | DeviceManager, tree |
| `src/build/` | BuildManager |
| `src/ai/` | AI providers + AiService |
| `src/testing/` | TestingCenter |
| `src/deployment/` | DeploymentCenter |
| `tests/unit/` | Mocha-style unit tests |
| `docs/` | SECURITY, PACKAGING, this file |

## Adding a framework adapter

1. Implement `IFrameworkAdapter` under `src/frameworks/<name>/`
2. Register in `FrameworkRegistry`
3. Extend `ProjectDetector` markers if needed
4. Add commands in `frameworkCommands.ts` as appropriate

## Coding standards

- Strict TypeScript
- `runCommand` / `execFile` — no shell string concatenation for user input
- Secrets only via `ConfigurationManager` → SecretStorage
- Log with `Logger.getInstance()`
- Document platform restrictions (especially iOS)

## Tests

```bash
npm run compile
# Unit tests compile against src; full host tests need test runner setup in CI
```

## Packaging

See [PACKAGING.md](PACKAGING.md).

## Security

See [SECURITY.md](SECURITY.md).
