/**
 * Platform capability matrix for Mobiqon features.
 */
export type HostOs = 'win32' | 'darwin' | 'linux' | 'other';

export function getHostOs(): HostOs {
  const p = process.platform;
  if (p === 'win32' || p === 'darwin' || p === 'linux') return p;
  return 'other';
}

export interface FeatureSupport {
  feature: string;
  windows: boolean;
  macos: boolean;
  linux: boolean;
  notes?: string;
}

export const FEATURE_SUPPORT: FeatureSupport[] = [
  { feature: 'Android development', windows: true, macos: true, linux: true },
  { feature: 'Flutter', windows: true, macos: true, linux: true },
  { feature: 'React Native / Expo', windows: true, macos: true, linux: true },
  { feature: '.NET MAUI', windows: true, macos: true, linux: false, notes: 'Linux support limited' },
  {
    feature: 'Native iOS / Simulator',
    windows: false,
    macos: true,
    linux: false,
    notes: 'Requires Xcode on macOS'
  },
  { feature: 'Android Emulator (AVD)', windows: true, macos: true, linux: true },
  { feature: 'adb devices / logcat', windows: true, macos: true, linux: true }
];

export function isFeatureSupported(featureId: string): { supported: boolean; reason?: string } {
  const os = getHostOs();
  const row = FEATURE_SUPPORT.find(f => f.feature.toLowerCase().includes(featureId.toLowerCase()));
  if (!row) return { supported: true };

  const supported =
    (os === 'win32' && row.windows) ||
    (os === 'darwin' && row.macos) ||
    (os === 'linux' && row.linux);

  if (supported) return { supported: true };
  return {
    supported: false,
    reason: row.notes || `${row.feature} is not supported on ${os}`
  };
}

export function assertIosHost(): void {
  if (process.platform !== 'darwin') {
    throw new Error('Native iOS tooling requires macOS and Xcode.');
  }
}
