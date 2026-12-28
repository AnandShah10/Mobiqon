# Mobiqon — MobileDev Studio

[![License: MIT](https://img.shields.io/github/license/AnandShah10/Mobiqon)](https://github.com/AnandShah10/Mobiqon/blob/main/LICENSE)
[![GitHub release](https://img.shields.io/github/v/release/AnandShah10/Mobiqon?include_prereleases)](https://github.com/AnandShah10/Mobiqon/releases)
[![GitHub stars](https://img.shields.io/github/stars/AnandShah10/Mobiqon?style=social)](https://github.com/AnandShah10/Mobiqon/stargazers)
[![GitHub issues](https://img.shields.io/github/issues/AnandShah10/Mobiqon)](https://github.com/AnandShah10/Mobiqon/issues)
[![GitHub last commit](https://img.shields.io/github/last-commit/AnandShah10/Mobiqon)](https://github.com/AnandShah10/Mobiqon/commits/main)

**Unified mobile app development inside Visual Studio Code** — Android, iOS, Flutter, React Native, Expo, .NET MAUI, and more.

Made with ❤️ by **Anand Shah** for the developer community.

---

## Why Mobiqon?

Stop switching between Android Studio, Xcode, and scattered CLIs for every task. Mobiqon brings environment detection, project scaffolding, devices/emulators, builds, testing hooks, deployment guidance, and an optional AI assistant into one VS Code sidebar.

## Features

- **Environment detection** — Node, Java, Android SDK, Flutter, Dart, .NET, Xcode (macOS), Git, Docker, and more
- **Project recognition** — Flutter, React Native, Expo, Android Gradle, iOS, .NET MAUI, Capacitor/Ionic
- **Create Project wizard** — official CLIs when installed; clean scaffolds when not
- **Framework adapters** — build, run, devices, and debug config hints per stack
- **Device & emulator manager** — ADB, Flutter devices, iOS Simulator (macOS), start AVDs
- **Build manager** — interactive Debug/Release builds + session history
- **Testing center** — launch unit/integration commands for the active stack
- **Deployment center** — Play Store, App Store, Firebase, EAS checklists (never auto-publishes)
- **Optional AI assistant** — OpenAI, xAI, Anthropic, Gemini, or local models; keys in SecretStorage only

## Platform support

| Capability | Windows | macOS | Linux |
|------------|:-------:|:-----:|:-----:|
| Android | ✓ | ✓ | ✓ |
| Flutter / React Native / Expo | ✓ | ✓ | ✓ |
| .NET MAUI | ✓ | ✓ | Limited |
| Native iOS / Simulator | — | ✓ | — |

## Quick start

### From source

```bash
git clone https://github.com/AnandShah10/Mobiqon.git
cd Mobiqon
npm install
npm run compile
```

Press **F5** in VS Code to open the Extension Development Host.

### From VSIX

```bash
npx vsce package
code --install-extension mobiqon-*.vsix
```

## Commands

Open the Command Palette (`Ctrl+Shift+P` / `Cmd+Shift+P`) and type **Mobiqon**:

| Command | Description |
|---------|-------------|
| Open Dashboard | Main dashboard panel |
| Create New Mobile Project | Multi-step project wizard |
| Refresh Environment Detection | Rescan installed SDKs/tools |
| Refresh Devices | Rescan devices, emulators, simulators |
| Build Project | Interactive build for the active project |
| Flutter / Android / RN / Expo actions | Run, pub get, logcat, Metro, and more |
| AI: Explain / Fix / Generate / … | Optional AI assistance (enable in settings) |
| Testing: Run Unit Tests | Framework-aware test command |
| Deployment: Show Guide | Store release checklists |

## Settings

| Setting | Description |
|---------|-------------|
| `mobiqon.enableAI` | Turn on the AI assistant |
| `mobiqon.aiProvider` | `openai` · `xai` · `anthropic` · `gemini` · `local` |
| `mobiqon.aiModel` | Optional model override |
| `mobiqon.aiLocalBaseUrl` | Local OpenAI-compatible endpoint |
| `mobiqon.androidSdkPath` | Override Android SDK path |
| `mobiqon.flutterSdkPath` | Override Flutter SDK path |
| `mobiqon.javaHome` | Override `JAVA_HOME` |
| `mobiqon.logLevel` | `error` · `warn` · `info` · `debug` |

API keys are stored with VS Code **SecretStorage**, not in `settings.json`.

## Security

- No hardcoded credentials
- AI is opt-in; user consent before sending context
- CLI calls use argument arrays (`execFile`), not shell strings
- Deployment guides only — no automatic store publishing

Details: [docs/SECURITY.md](docs/SECURITY.md)

## Architecture

```text
src/
  extension.ts          Activation & views
  commands/             Command registrations
  project/              Detection, wizard, creator
  frameworks/           Adapters (Flutter, Android, RN, Expo, MAUI, iOS)
  devices/              Device & emulator manager
  build/                Build orchestration
  ai/                   Provider-agnostic AI
  testing/              Test runners
  deployment/           Store guidance
  platforms/            OS capability matrix
  security/             Safe exec & secrets helpers
  debugging/            Debug config helpers
  templates/            Template catalog
  webview/              Dashboard UI
  diagnostics/          Environment detection
  configuration/        Settings
  utilities/            Logger, process helpers
```

## Documentation

- [Development](docs/DEVELOPMENT.md)
- [Packaging (VSIX)](docs/PACKAGING.md)
- [Security](docs/SECURITY.md)
- [Changelog](CHANGELOG.md)

## Requirements

- Visual Studio Code **1.85+**
- Toolchains for the platforms you target (Android SDK, Flutter, Xcode on macOS, etc.)

## Contributing

Issues and PRs are welcome: [github.com/AnandShah10/Mobiqon](https://github.com/AnandShah10/Mobiqon)

## License

[MIT](LICENSE) © Anand Shah

---

Made with ❤️ by **Anand Shah** for the developer community.
