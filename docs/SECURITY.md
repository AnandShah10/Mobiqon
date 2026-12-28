# Mobiqon Security Notes

## Principles

1. **No hardcoded secrets** — API keys use VS Code `SecretStorage` only.
2. **No silent installs** — environment detection reports missing tools; never installs SDKs without the user.
3. **No auto-publish** — Deployment Center provides guidance only.
4. **Safe process execution** — prefer `execFile` / `spawn` with argument arrays (no shell interpolation).
5. **User consent** — AI actions ask before sending code/context to a provider.
6. **Workspace trust** — respect VS Code workspace trust for future destructive operations.
7. **Least privilege** — no admin/root requirements for the extension itself.

## Credential handling

| Secret | Storage | Notes |
|--------|---------|--------|
| AI API keys | `context.secrets` | Per-provider key; clearable via command |
| Android keystores | Not stored | User / CI responsibility |
| Apple certificates | Not stored | Xcode / CI responsibility |

## Command execution

- Device, build, and CLI integrations use argument arrays.
- Long-running tools (emulators, Metro, Expo) run in integrated terminals or detached processes.
- Timeouts are set on short diagnostic commands to avoid hanging the extension host.

## Data transmission

- AI features are **opt-in** (`mobiqon.enableAI`).
- Content is sent only to the user-configured provider endpoint.
- Mobiqon does not implement telemetry or analytics backends.

## Reporting issues

Report security concerns via the GitHub repository:
https://github.com/AnandShah10/Mobiqon/issues

Please do not include real API keys or keystore material in issues.
