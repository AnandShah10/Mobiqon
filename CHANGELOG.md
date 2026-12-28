# Changelog

All notable changes to Mobiqon will be documented in this file.

## [0.6.0] - 2026-12-24

### Added (Phase 6 — Production readiness)

- Unit test suites for templates, FrameworkRegistry, and naming helpers
- **docs/SECURITY.md** — credential handling, consent, execution safety
- **docs/PACKAGING.md** — compile, vsce package, install from VSIX checklist
- Final README with platform matrix, commands, settings, architecture
- Version **0.6.0**; packaging scripts confirmed

### Notes

- Full integration tests against a real VS Code instance require CI with `@vscode/test-electron`
- Continue expanding templates and debugger UX in post-1.0 iterations

## [0.5.0] - 2026-12-24

### Added (Phase 5 — AI, Testing, Deployment)

- **AI Development Assistant** (optional, off by default)
  - Providers: OpenAI, xAI Grok, Anthropic Claude, Google Gemini, Local OpenAI-compatible
  - API keys via VS Code **SecretStorage** only
  - Actions: Explain, Fix, Refactor, Generate, Tests, Review, Docs, Explain Build Error
  - User consent before sending context to provider
  - Results shown in a side editor — **never auto-applied** to project files
- **Testing Center**
  - Run unit / integration commands for Flutter, RN/Expo, Android Gradle, MAUI
  - Testing guide document
- **Deployment Center**
  - Play Store, App Store, Firebase, EAS guidance and checklists
  - Open console links
  - Explicitly does **not** auto-publish or handle signing secrets

### Security

- No hardcoded API keys
- Consent prompt before AI transmission
- Deployment docs emphasize keystores stay offline / in CI secrets

## [0.4.0] - 2026-12-24

### Added (Phase 4 — Devices, Emulators & Build Manager)

- **DeviceManager**: unified discovery via ADB, Flutter devices, and iOS simctl
- **Devices TreeView** (activity bar):
  - Connected devices with platform / kind / state
  - Android Virtual Devices (AVD) list with click-to-start
  - Quick actions: Refresh, Start Emulator, Boot Simulator
- Start Android emulator (`emulator -avd`) in background
- Boot / shutdown iOS Simulator (macOS)
- **BuildManager**: interactive build flow + in-memory build history
- Commands: Refresh Devices, Start Android Emulator, Boot/Shutdown iOS Simulator, Build (Interactive), Show Build History

### Notes

- Emulator binary must be on PATH (Android SDK `emulator`)
- iOS Simulator features remain macOS-only
- Build history is session-scoped (not persisted to disk yet)

## [0.3.0] - 2026-12-24

### Added (Phase 3 — Framework Adapters)

- **FrameworkRegistry** with pluggable adapters implementing `IFrameworkAdapter`
- Adapters:
  - **Flutter** — detect, pub get, doctor, run, build (apk/aab/ios/web), devices, debug config
  - **Android** — detect, adb devices, Gradle assemble/bundle, logcat, install APK, debug config
  - **React Native** — detect, Metro/run-android/run-ios terminals, Gradle build, devices
  - **Expo** — detect, `expo start`, EAS/export guidance, devices
  - **.NET MAUI** — detect, `dotnet build` per TFM, debug config
  - **iOS** — detect, simctl device list/boot (macOS), xcodebuild guidance
- Commands:
  - `Mobiqon: Build Project`
  - `Mobiqon: List Devices`
  - `Mobiqon: Start Debug Session`
  - Flutter: Pub Get, Doctor, Run
  - Android: Logcat
  - React Native / Expo: Run Android, Run iOS, Expo Start
  - iOS: List / Boot Simulator
- Long-running tasks (run/start) open integrated terminals rather than blocking the extension host

### Notes

- Debug configurations depend on the corresponding VS Code extensions (Dart/Flutter, React Native Tools, C#, etc.) being installed.
- Build and device features gracefully report missing SDKs instead of failing silently.

## [0.2.0] - 2026-12-24

### Added (Phase 2 — Project Recognition & Creator)

- **Project detection** for workspace folders:
  - Flutter (`pubspec.yaml`)
  - React Native / Expo (`package.json` + deps / app.json)
  - Android Gradle (`settings.gradle` / `build.gradle(.kts)`)
  - iOS (`.xcodeproj` / `.xcworkspace` / Podfile)
  - .NET MAUI (`.csproj` with UseMaui)
  - Ionic / Capacitor config markers
- **Projects** activity-bar TreeView with confidence, package ID, and markers
- **Universal Project Creator wizard** (multi-step QuickPick / InputBox flow):
  - Framework → Template → Name → Package ID → Parent folder → Confirm
- **Official CLI integration** when tools are detected:
  - `flutter create`
  - `npx @react-native-community/cli init`
  - `npx create-expo-app`
  - `dotnet new maui`
- **Documented scaffolds** when CLIs are missing (Android Kotlin/Compose, Flutter, RN, Expo, MAUI, SwiftUI)
- Templates catalog: empty, auth, e-commerce (Flutter), TypeScript RN, Expo blank/tabs, Compose, etc.
- Command: `Mobiqon: Refresh Detected Projects`
- Auto re-scan on workspace folder changes

### Notes

- Project creation never claims a successful native build; it reports CLI success or scaffold generation clearly.
- iOS native creation remains platform-restricted (macOS + Xcode).

## [0.1.0] - 2026-12-24

### Added (Phase 1 — Foundation)

- Extension scaffolding and activation on startup
- Activity bar container with Dashboard, Environment, and Devices views
- Webview-based Dashboard
- Environment detection for major mobile toolchains
- Commands, settings, SecretStorage-ready config, Logger
- MIT license and packaging scripts
