import { IFrameworkAdapter } from './IFrameworkAdapter';
import { FlutterAdapter } from './flutter/FlutterAdapter';
import { AndroidAdapter } from './android/AndroidAdapter';
import { ReactNativeAdapter } from './reactnative/ReactNativeAdapter';
import { ExpoAdapter } from './expo/ExpoAdapter';
import { MauiAdapter } from './maui/MauiAdapter';
import { IosAdapter } from './ios/IosAdapter';
import { FrameworkId } from '../project/types';
import { Logger } from '../utilities/Logger';

/**
 * Central registry of framework adapters.
 * Keeps core extension decoupled from individual toolchains.
 */
export class FrameworkRegistry {
  private static instance: FrameworkRegistry;
  private readonly adapters = new Map<string, IFrameworkAdapter>();
  private readonly logger = Logger.getInstance();

  private constructor() {
    this.register(new FlutterAdapter());
    this.register(new AndroidAdapter());
    this.register(new ReactNativeAdapter());
    this.register(new ExpoAdapter());
    this.register(new MauiAdapter());
    this.register(new IosAdapter());
    this.logger.info(`FrameworkRegistry: ${this.adapters.size} adapters loaded.`);
  }

  static getInstance(): FrameworkRegistry {
    if (!FrameworkRegistry.instance) {
      FrameworkRegistry.instance = new FrameworkRegistry();
    }
    return FrameworkRegistry.instance;
  }

  register(adapter: IFrameworkAdapter): void {
    this.adapters.set(adapter.id, adapter);
  }

  get(id: string): IFrameworkAdapter | undefined {
    return this.adapters.get(id);
  }

  getByFrameworkId(framework: FrameworkId): IFrameworkAdapter | undefined {
    // Map project FrameworkId to adapter id
    const map: Record<string, string> = {
      flutter: 'flutter',
      android: 'android',
      'react-native': 'react-native',
      expo: 'expo',
      maui: 'maui',
      ios: 'ios'
    };
    const adapterId = map[framework];
    return adapterId ? this.adapters.get(adapterId) : undefined;
  }

  all(): IFrameworkAdapter[] {
    return Array.from(this.adapters.values());
  }

  ids(): string[] {
    return Array.from(this.adapters.keys());
  }
}
