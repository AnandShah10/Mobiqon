import { ProjectTemplate, FrameworkId } from './types';

export const PROJECT_TEMPLATES: ProjectTemplate[] = [
  // Flutter
  {
    id: 'flutter-empty',
    name: 'Flutter Empty',
    description: 'Minimal Flutter counter app (official template)',
    framework: 'flutter',
    category: 'Starter',
    platforms: ['android', 'ios'],
    minOsHint: 'Android 21+ / iOS 12+'
  },
  {
    id: 'flutter-ecommerce',
    name: 'E-commerce Starter',
    description: 'Product list, cart, and basic navigation (Flutter)',
    framework: 'flutter',
    category: 'E-commerce',
    platforms: ['android', 'ios']
  },
  {
    id: 'flutter-auth',
    name: 'Auth Starter',
    description: 'Login / register screens with form validation',
    framework: 'flutter',
    category: 'Authentication',
    platforms: ['android', 'ios']
  },

  // React Native
  {
    id: 'rn-empty',
    name: 'React Native Empty',
    description: 'Bare React Native app (official CLI template)',
    framework: 'react-native',
    category: 'Starter',
    platforms: ['android', 'ios']
  },
  {
    id: 'rn-typescript',
    name: 'React Native + TypeScript',
    description: 'RN app with TypeScript template',
    framework: 'react-native',
    category: 'Starter',
    platforms: ['android', 'ios']
  },

  // Expo
  {
    id: 'expo-blank',
    name: 'Expo Blank',
    description: 'Expo managed workflow blank template',
    framework: 'expo',
    category: 'Starter',
    platforms: ['android', 'ios', 'web']
  },
  {
    id: 'expo-tabs',
    name: 'Expo Tabs',
    description: 'Expo app with tab navigation',
    framework: 'expo',
    category: 'Starter',
    platforms: ['android', 'ios', 'web']
  },

  // Android native
  {
    id: 'android-kotlin-empty',
    name: 'Android Kotlin Empty',
    description: 'Empty Activity (Kotlin) via Android project structure',
    framework: 'android',
    category: 'Starter',
    platforms: ['android'],
    minOsHint: 'API 24+'
  },
  {
    id: 'android-compose',
    name: 'Jetpack Compose Empty',
    description: 'Empty Compose Activity starter',
    framework: 'android',
    category: 'Starter',
    platforms: ['android'],
    minOsHint: 'API 24+'
  },

  // .NET MAUI
  {
    id: 'maui-blank',
    name: '.NET MAUI Blank',
    description: 'Blank MAUI multi-platform app',
    framework: 'maui',
    category: 'Starter',
    platforms: ['android', 'ios'],
    minOsHint: '.NET 8+'
  },

  // iOS (scaffold only – requires Xcode)
  {
    id: 'ios-swiftui',
    name: 'SwiftUI App',
    description: 'Minimal SwiftUI app structure (macOS + Xcode required to build)',
    framework: 'ios',
    category: 'Starter',
    platforms: ['ios'],
    minOsHint: 'iOS 15+'
  }
];

export function templatesForFramework(framework: FrameworkId): ProjectTemplate[] {
  return PROJECT_TEMPLATES.filter(t => t.framework === framework);
}

export function getTemplate(id: string): ProjectTemplate | undefined {
  return PROJECT_TEMPLATES.find(t => t.id === id);
}
