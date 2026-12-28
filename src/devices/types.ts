export type DeviceKind = 'device' | 'emulator' | 'simulator' | 'browser' | 'unknown';
export type DevicePlatform = 'android' | 'ios' | 'web' | 'windows' | 'macos' | 'linux' | 'unknown';
export type DeviceState = 'online' | 'offline' | 'booting' | 'unauthorized' | 'unknown';

export interface MobileDevice {
  id: string;
  name: string;
  kind: DeviceKind;
  platform: DevicePlatform;
  state: DeviceState;
  source: 'adb' | 'flutter' | 'simctl' | 'manual';
  model?: string;
  apiLevel?: string;
  runtime?: string;
  raw?: string;
}

export interface AvdInfo {
  name: string;
  path?: string;
  target?: string;
}
