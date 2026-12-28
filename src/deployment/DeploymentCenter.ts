import * as vscode from 'vscode';
import { ProjectDetector } from '../project/ProjectDetector';
import { DetectedProject } from '../project/types';

/**
 * Deployment Center — guidance and checklist only.
 * Never auto-publishes or exposes signing credentials.
 */
export class DeploymentCenter {
  constructor(private readonly projectDetector: ProjectDetector) {}

  async showGuide(): Promise<void> {
    const projects = await this.projectDetector.detectInWorkspace();
    const framework = projects[0]?.framework || 'general';

    const content = `# Mobiqon Deployment Center

**Important:** Mobiqon never publishes apps or uploads signing keys automatically.
You must confirm every release action in the official consoles / CLIs.

Detected context: **${framework}** (${projects.length} project(s) in workspace)

---

## Google Play Store

1. Create a Play Console account and app listing
2. Generate an upload keystore (keep offline backups)
3. Build an **AAB** (Android App Bundle) — release configuration
4. Use Play App Signing as recommended by Google
5. Complete store listing, content rating, and privacy policy
6. Upload via Play Console or \`fastlane supply\` / Gradle Play Publisher

\`\`\`bash
# Flutter example
flutter build appbundle --release

# Android Gradle
./gradlew bundleRelease
\`\`\`

## Apple App Store / TestFlight

1. Apple Developer Program membership
2. Configure signing in Xcode (Automatic or manual profiles)
3. Archive the app (Product → Archive)
4. Upload with Organizer or \`xcrun altool\` / Transporter / fastlane
5. TestFlight for internal/external testing
6. Submit for review with privacy nutrition labels

Requires **macOS + Xcode**.

## Firebase App Distribution

- Useful for internal testers before store release
- Configure Firebase project + \`appdistribution\` Gradle plugin or CLI
- Never commit service account JSON to git

## Expo / EAS

\`\`\`bash
npx eas-cli login
npx eas build --platform android
npx eas build --platform ios
npx eas submit
\`\`\`

## Checklist before any release

- [ ] Version / build number bumped
- [ ] Release notes prepared
- [ ] ProGuard / R8 rules verified (Android)
- [ ] No debug API endpoints or keys in release builds
- [ ] Signing configs use env vars or CI secrets — not committed files
- [ ] Privacy policy and permissions justified
- [ ] Crash reporting configured (optional)

## Security

Mobiqon does not store or transmit your keystores.
Use OS keychain / CI secret stores for credentials.
`;

    const doc = await vscode.workspace.openTextDocument({ content, language: 'markdown' });
    await vscode.window.showTextDocument(doc, { preview: true });
  }

  async openStoreLinks(): Promise<void> {
    const pick = await vscode.window.showQuickPick(
      [
        { label: 'Google Play Console', url: 'https://play.google.com/console' },
        { label: 'App Store Connect', url: 'https://appstoreconnect.apple.com' },
        { label: 'Firebase Console', url: 'https://console.firebase.google.com' },
        { label: 'Expo EAS', url: 'https://expo.dev' }
      ],
      { placeHolder: 'Open deployment console' }
    );
    if (pick) {
      await vscode.env.openExternal(vscode.Uri.parse(pick.url));
    }
  }
}
