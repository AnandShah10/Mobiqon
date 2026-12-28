import * as vscode from 'vscode';
import * as path from 'path';
import * as fs from 'fs';
import { CreateProjectRequest, CreateProjectResult, FrameworkId } from './types';
import { getTemplate } from './templates';
import { runCommand } from '../utilities/process';
import { Logger } from '../utilities/Logger';
import { EnvironmentDetector } from '../diagnostics/EnvironmentDetector';

/**
 * Creates mobile projects using official CLIs when available,
 * otherwise generates a clean, documented scaffold.
 */
export class ProjectCreator {
  private readonly logger = Logger.getInstance();

  constructor(private readonly detector: EnvironmentDetector) {}

  async create(request: CreateProjectRequest): Promise<CreateProjectResult> {
    const log: string[] = [];
    const template = getTemplate(request.templateId);
    if (!template) {
      return { success: false, message: `Unknown template: ${request.templateId}`, usedOfficialCli: false };
    }

    const targetDir = path.join(request.directory, request.name);
    if (fs.existsSync(targetDir)) {
      return {
        success: false,
        message: `Directory already exists: ${targetDir}`,
        usedOfficialCli: false
      };
    }

    log.push(`Creating ${template.framework} project "${request.name}" at ${targetDir}`);

    try {
      switch (request.framework) {
        case 'flutter':
          return await this.createFlutter(request, targetDir, log);
        case 'react-native':
          return await this.createReactNative(request, targetDir, log);
        case 'expo':
          return await this.createExpo(request, targetDir, log);
        case 'android':
          return await this.createAndroidScaffold(request, targetDir, log);
        case 'maui':
          return await this.createMaui(request, targetDir, log);
        case 'ios':
          return await this.createIosScaffold(request, targetDir, log);
        default:
          return {
            success: false,
            message: `Framework "${request.framework}" is not yet supported for project creation.`,
            usedOfficialCli: false,
            log
          };
      }
    } catch (err: any) {
      this.logger.error('Project creation failed', err);
      return {
        success: false,
        message: err?.message || String(err),
        usedOfficialCli: false,
        log
      };
    }
  }

  private async createFlutter(
    req: CreateProjectRequest,
    targetDir: string,
    log: string[]
  ): Promise<CreateProjectResult> {
    const report = this.detector.getReport();
    const flutter = report.find(t => t.id === 'flutter' && t.status === 'installed');

    if (flutter) {
      log.push('Using official Flutter CLI…');
      const org = this.orgFromPackageId(req.packageId);
      const result = await runCommand('flutter', [
        'create',
        '--org', org,
        '--project-name', this.sanitizeDartName(req.name),
        targetDir
      ], { timeout: 120000 });

      log.push(result.stdout);
      if (result.stderr) log.push(result.stderr);

      if (result.code === 0 && fs.existsSync(targetDir)) {
        // Optional: enrich with template-specific files for non-empty templates
        if (req.templateId !== 'flutter-empty') {
          await this.writeFlutterExtra(req, targetDir, log);
        }
        return {
          success: true,
          projectPath: targetDir,
          message: `Flutter project created successfully at ${targetDir}`,
          usedOfficialCli: true,
          log
        };
      }
      log.push('Flutter CLI failed or returned non-zero. Falling back to scaffold.');
    } else {
      log.push('Flutter SDK not detected. Generating scaffold instead.');
    }

    return this.scaffoldFlutter(req, targetDir, log);
  }

  private async createReactNative(
    req: CreateProjectRequest,
    targetDir: string,
    log: string[]
  ): Promise<CreateProjectResult> {
    const report = this.detector.getReport();
    const node = report.find(t => t.id === 'node' && t.status === 'installed');
    const npx = node; // npx comes with npm

    if (npx) {
      log.push('Using @react-native-community/cli via npx…');
      const parent = path.dirname(targetDir);
      const name = path.basename(targetDir);
      const args = [
        '--yes',
        '@react-native-community/cli@latest',
        'init',
        name,
        '--directory', name,
        '--skip-install' // user can npm install later
      ];
      if (req.useTypeScript || req.templateId === 'rn-typescript') {
        args.push('--template', 'react-native-template-typescript');
      }

      const result = await runCommand('npx', args, {
        cwd: parent,
        timeout: 180000
      });
      log.push(result.stdout);
      if (result.stderr) log.push(result.stderr);

      if (result.code === 0 && fs.existsSync(targetDir)) {
        return {
          success: true,
          projectPath: targetDir,
          message: `React Native project created at ${targetDir}. Run npm install inside the folder.`,
          usedOfficialCli: true,
          log
        };
      }
      log.push('RN CLI failed. Falling back to scaffold.');
    }

    return this.scaffoldReactNative(req, targetDir, log);
  }

  private async createExpo(
    req: CreateProjectRequest,
    targetDir: string,
    log: string[]
  ): Promise<CreateProjectResult> {
    const report = this.detector.getReport();
    const node = report.find(t => t.id === 'node' && t.status === 'installed');

    if (node) {
      log.push('Using create-expo-app via npx…');
      const parent = path.dirname(targetDir);
      const name = path.basename(targetDir);
      const template = req.templateId === 'expo-tabs' ? 'tabs' : 'blank';

      const result = await runCommand('npx', [
        '--yes',
        'create-expo-app@latest',
        name,
        '--template', template
      ], { cwd: parent, timeout: 180000 });

      log.push(result.stdout);
      if (result.stderr) log.push(result.stderr);

      if (result.code === 0 && fs.existsSync(targetDir)) {
        return {
          success: true,
          projectPath: targetDir,
          message: `Expo project created at ${targetDir}`,
          usedOfficialCli: true,
          log
        };
      }
      log.push('create-expo-app failed. Falling back to scaffold.');
    }

    return this.scaffoldExpo(req, targetDir, log);
  }

  private async createMaui(
    req: CreateProjectRequest,
    targetDir: string,
    log: string[]
  ): Promise<CreateProjectResult> {
    const report = this.detector.getReport();
    const dotnet = report.find(t => t.id === 'dotnet' && t.status === 'installed');

    if (dotnet) {
      log.push('Using dotnet CLI…');
      const parent = path.dirname(targetDir);
      const name = path.basename(targetDir);

      const result = await runCommand('dotnet', [
        'new', 'maui',
        '-n', name,
        '-o', name
      ], { cwd: parent, timeout: 120000 });

      log.push(result.stdout);
      if (result.stderr) log.push(result.stderr);

      if (result.code === 0 && fs.existsSync(targetDir)) {
        return {
          success: true,
          projectPath: targetDir,
          message: `.NET MAUI project created at ${targetDir}`,
          usedOfficialCli: true,
          log
        };
      }
      log.push('dotnet new maui failed. Falling back to minimal scaffold.');
    }

    return this.scaffoldMaui(req, targetDir, log);
  }

  private async createAndroidScaffold(
    req: CreateProjectRequest,
    targetDir: string,
    log: string[]
  ): Promise<CreateProjectResult> {
    // Full Android Studio project generation requires the Android SDK templates.
    // We produce a clean, recognizable Gradle Kotlin structure that Android Studio / AGP can open.
    log.push('Generating Android (Kotlin) project scaffold…');
    fs.mkdirSync(targetDir, { recursive: true });

    const packagePath = req.packageId.replace(/\./g, '/');
    const isCompose = req.templateId === 'android-compose';
    const appName = req.name;

    // settings.gradle.kts
    fs.writeFileSync(path.join(targetDir, 'settings.gradle.kts'), `pluginManagement {
    repositories {
        google()
        mavenCentral()
        gradlePluginPortal()
    }
}
dependencyResolutionManagement {
    repositoriesMode.set(RepositoriesMode.FAIL_ON_PROJECT_REPOS)
    repositories {
        google()
        mavenCentral()
    }
}
rootProject.name = "${appName}"
include(":app")
`);

    // root build.gradle.kts
    fs.writeFileSync(path.join(targetDir, 'build.gradle.kts'), `plugins {
    id("com.android.application") version "8.2.0" apply false
    id("org.jetbrains.kotlin.android") version "1.9.20" apply false
${isCompose ? '    id("org.jetbrains.kotlin.plugin.compose") version "1.9.20" apply false\n' : ''}}
`);

    // gradle.properties
    fs.writeFileSync(path.join(targetDir, 'gradle.properties'), `org.gradle.jvmargs=-Xmx2048m -Dfile.encoding=UTF-8
android.useAndroidX=true
kotlin.code.style=official
android.nonTransitiveRClass=true
`);

    // app/build.gradle.kts
    const appGradle = `plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
${isCompose ? '    id("org.jetbrains.kotlin.plugin.compose")\n' : ''}}

android {
    namespace = "${req.packageId}"
    compileSdk = 34

    defaultConfig {
        applicationId = "${req.packageId}"
        minSdk = 24
        targetSdk = 34
        versionCode = 1
        versionName = "1.0"
    }

    buildTypes {
        release {
            isMinifyEnabled = false
            proguardFiles(
                getDefaultProguardFile("proguard-android-optimize.txt"),
                "proguard-rules.pro"
            )
        }
    }
    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
    kotlinOptions {
        jvmTarget = "17"
    }
${isCompose ? `    buildFeatures {
        compose = true
    }
    composeOptions {
        kotlinCompilerExtensionVersion = "1.5.4"
    }
` : ''}}

dependencies {
    implementation("androidx.core:core-ktx:1.12.0")
    implementation("androidx.appcompat:appcompat:1.6.1")
    implementation("com.google.android.material:material:1.11.0")
${isCompose ? `    implementation(platform("androidx.compose:compose-bom:2023.10.01"))
    implementation("androidx.compose.ui:ui")
    implementation("androidx.compose.material3:material3")
    implementation("androidx.activity:activity-compose:1.8.1")
` : '    implementation("androidx.constraintlayout:constraintlayout:2.1.4")\n'}}
`;
    fs.mkdirSync(path.join(targetDir, 'app'), { recursive: true });
    fs.writeFileSync(path.join(targetDir, 'app', 'build.gradle.kts'), appGradle);
    fs.writeFileSync(path.join(targetDir, 'app', 'proguard-rules.pro'), '# Proguard rules\n');

    // Manifest
    const manifestDir = path.join(targetDir, 'app', 'src', 'main');
    fs.mkdirSync(manifestDir, { recursive: true });
    fs.writeFileSync(path.join(manifestDir, 'AndroidManifest.xml'), `<?xml version="1.0" encoding="utf-8"?>
<manifest xmlns:android="http://schemas.android.com/apk/res/android">
    <application
        android:allowBackup="true"
        android:label="${appName}"
        android:supportsRtl="true"
        android:theme="@style/Theme.AppCompat.Light.NoActionBar">
        <activity
            android:name=".MainActivity"
            android:exported="true">
            <intent-filter>
                <action android:name="android.intent.action.MAIN" />
                <category android:name="android.intent.category.LAUNCHER" />
            </intent-filter>
        </activity>
    </application>
</manifest>
`);

    // MainActivity
    const srcDir = path.join(manifestDir, 'java', packagePath);
    fs.mkdirSync(srcDir, { recursive: true });

    if (isCompose) {
      fs.writeFileSync(path.join(srcDir, 'MainActivity.kt'), `package ${req.packageId}

import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.tooling.preview.Preview

class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContent {
            MaterialTheme {
                Surface(modifier = Modifier.fillMaxSize()) {
                    Greeting("${appName}")
                }
            }
        }
    }
}

@Composable
fun Greeting(name: String) {
    Text(text = "Hello, $name!")
}

@Preview(showBackground = true)
@Composable
fun GreetingPreview() {
    MaterialTheme {
        Greeting("${appName}")
    }
}
`);
    } else {
      fs.writeFileSync(path.join(srcDir, 'MainActivity.kt'), `package ${req.packageId}

import android.os.Bundle
import androidx.appcompat.app.AppCompatActivity

class MainActivity : AppCompatActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContentView(R.layout.activity_main)
    }
}
`);
      const layoutDir = path.join(manifestDir, 'res', 'layout');
      fs.mkdirSync(layoutDir, { recursive: true });
      fs.writeFileSync(path.join(layoutDir, 'activity_main.xml'), `<?xml version="1.0" encoding="utf-8"?>
<androidx.constraintlayout.widget.ConstraintLayout
    xmlns:android="http://schemas.android.com/apk/res/android"
    xmlns:app="http://schemas.android.com/apk/res-auto"
    android:layout_width="match_parent"
    android:layout_height="match_parent">

    <TextView
        android:layout_width="wrap_content"
        android:layout_height="wrap_content"
        android:text="Hello, ${appName}!"
        app:layout_constraintBottom_toBottomOf="parent"
        app:layout_constraintEnd_toEndOf="parent"
        app:layout_constraintStart_toStartOf="parent"
        app:layout_constraintTop_toTopOf="parent" />
</androidx.constraintlayout.widget.ConstraintLayout>
`);
    }

    // README
    fs.writeFileSync(path.join(targetDir, 'README.md'), `# ${appName}

Android project generated by **Mobiqon**.

## Open in Android Studio

1. Open Android Studio
2. File → Open → select this folder
3. Let Gradle sync

Or from the command line (with Android SDK configured):

\`\`\`bash
./gradlew assembleDebug
\`\`\`

Package ID: \`${req.packageId}\`
`);

    log.push('Android scaffold written.');
    return {
      success: true,
      projectPath: targetDir,
      message: `Android project scaffold created at ${targetDir}. Open it in Android Studio to sync Gradle.`,
      usedOfficialCli: false,
      log
    };
  }

  private async createIosScaffold(
    req: CreateProjectRequest,
    targetDir: string,
    log: string[]
  ): Promise<CreateProjectResult> {
    if (process.platform !== 'darwin') {
      return {
        success: false,
        message: 'Native iOS project creation requires macOS and Xcode.',
        usedOfficialCli: false,
        log
      };
    }

    log.push('Generating SwiftUI scaffold (Xcode project structure)…');
    fs.mkdirSync(targetDir, { recursive: true });
    const appName = req.name.replace(/[^a-zA-Z0-9]/g, '');

    const srcDir = path.join(targetDir, appName);
    fs.mkdirSync(srcDir, { recursive: true });

    fs.writeFileSync(path.join(srcDir, `${appName}App.swift`), `import SwiftUI

@main
struct ${appName}App: App {
    var body: some Scene {
        WindowGroup {
            ContentView()
        }
    }
}
`);

    fs.writeFileSync(path.join(srcDir, 'ContentView.swift'), `import SwiftUI

struct ContentView: View {
    var body: some View {
        VStack {
            Image(systemName: "globe")
                .imageScale(.large)
                .foregroundStyle(.tint)
            Text("Hello, ${req.name}!")
        }
        .padding()
    }
}

#Preview {
    ContentView()
}
`);

    fs.writeFileSync(path.join(targetDir, 'README.md'), `# ${req.name}

SwiftUI starter generated by **Mobiqon**.

## Next steps

1. Open Xcode
2. File → New → Project → App (SwiftUI)
3. Or create an Xcode project that includes the sources in \`${appName}/\`

Bundle identifier suggestion: \`${req.packageId}\`

Building and running requires Xcode and an Apple Developer account for device deployment.
`);

    log.push('SwiftUI source scaffold written.');
    return {
      success: true,
      projectPath: targetDir,
      message: `iOS SwiftUI scaffold created at ${targetDir}. Open/create an Xcode project to build.`,
      usedOfficialCli: false,
      log
    };
  }

  // ---------- Scaffolds when CLI unavailable ----------

  private scaffoldFlutter(req: CreateProjectRequest, targetDir: string, log: string[]): CreateProjectResult {
    fs.mkdirSync(path.join(targetDir, 'lib'), { recursive: true });
    fs.mkdirSync(path.join(targetDir, 'android'), { recursive: true });
    fs.mkdirSync(path.join(targetDir, 'ios'), { recursive: true });

    const dartName = this.sanitizeDartName(req.name);
    fs.writeFileSync(path.join(targetDir, 'pubspec.yaml'), `name: ${dartName}
description: A Flutter project created with Mobiqon.
publish_to: 'none'
version: 1.0.0+1

environment:
  sdk: '>=3.0.0 <4.0.0'

dependencies:
  flutter:
    sdk: flutter
  cupertino_icons: ^1.0.6

dev_dependencies:
  flutter_test:
    sdk: flutter
  flutter_lints: ^3.0.0

flutter:
  uses-material-design: true
`);

    fs.writeFileSync(path.join(targetDir, 'lib', 'main.dart'), `import 'package:flutter/material.dart';

void main() {
  runApp(const MyApp());
}

class MyApp extends StatelessWidget {
  const MyApp({super.key});

  @override
  Widget build(BuildContext context) {
    return MaterialApp(
      title: '${req.name}',
      theme: ThemeData(
        colorScheme: ColorScheme.fromSeed(seedColor: Colors.deepPurple),
        useMaterial3: true,
      ),
      home: const MyHomePage(title: '${req.name}'),
    );
  }
}

class MyHomePage extends StatefulWidget {
  const MyHomePage({super.key, required this.title});
  final String title;

  @override
  State<MyHomePage> createState() => _MyHomePageState();
}

class _MyHomePageState extends State<MyHomePage> {
  int _counter = 0;

  void _incrementCounter() {
    setState(() {
      _counter++;
    });
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(
        backgroundColor: Theme.of(context).colorScheme.inversePrimary,
        title: Text(widget.title),
      ),
      body: Center(
        child: Column(
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            const Text('You have pushed the button this many times:'),
            Text(
              '$_counter',
              style: Theme.of(context).textTheme.headlineMedium,
            ),
          ],
        ),
      ),
      floatingActionButton: FloatingActionButton(
        onPressed: _incrementCounter,
        tooltip: 'Increment',
        child: const Icon(Icons.add),
      ),
    );
  }
}
`);

    fs.writeFileSync(path.join(targetDir, 'README.md'), `# ${req.name}

Flutter project scaffold created by **Mobiqon** (Flutter SDK was not detected on PATH).

## Finish setup

1. Install Flutter: https://docs.flutter.dev/get-started/install
2. From this folder run:
   \`\`\`bash
   flutter create . --project-name ${dartName} --org ${this.orgFromPackageId(req.packageId)}
   flutter pub get
   flutter run
   \`\`\`

Or open the folder in VS Code / Android Studio after installing the Flutter extension.
`);

    log.push('Flutter scaffold written (CLI not available).');
    return {
      success: true,
      projectPath: targetDir,
      message: `Flutter scaffold created at ${targetDir}. Install Flutter SDK and run "flutter create ." to complete platform folders.`,
      usedOfficialCli: false,
      log
    };
  }

  private scaffoldReactNative(req: CreateProjectRequest, targetDir: string, log: string[]): CreateProjectResult {
    fs.mkdirSync(targetDir, { recursive: true });
    const useTs = req.useTypeScript || req.templateId === 'rn-typescript';

    fs.writeFileSync(path.join(targetDir, 'package.json'), JSON.stringify({
      name: req.name.toLowerCase().replace(/[^a-z0-9-]/g, '-'),
      version: '0.0.1',
      private: true,
      scripts: {
        android: 'react-native run-android',
        ios: 'react-native run-ios',
        start: 'react-native start'
      },
      dependencies: {
        react: '18.2.0',
        'react-native': '0.73.0'
      },
      devDependencies: useTs ? {
        typescript: '^5.0.0',
        '@types/react': '^18.0.0'
      } : {}
    }, null, 2));

    const entry = useTs ? 'App.tsx' : 'App.js';
    fs.writeFileSync(path.join(targetDir, entry), `import React from 'react';
import { SafeAreaView, Text, StyleSheet } from 'react-native';

export default function App() {
  return (
    <SafeAreaView style={styles.container}>
      <Text style={styles.title}>Hello, ${req.name}!</Text>
      <Text>Created with Mobiqon</Text>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  title: { fontSize: 22, fontWeight: '600', marginBottom: 8 }
});
`);

    if (useTs) {
      fs.writeFileSync(path.join(targetDir, 'tsconfig.json'), JSON.stringify({
        extends: '@react-native/typescript-config/tsconfig.json',
        compilerOptions: { strict: true }
      }, null, 2));
    }

    fs.writeFileSync(path.join(targetDir, 'index.js'), `import { AppRegistry } from 'react-native';
import App from './${useTs ? 'App' : 'App'}';
import { name as appName } from './app.json';
AppRegistry.registerComponent(appName, () => App);
`);

    fs.writeFileSync(path.join(targetDir, 'app.json'), JSON.stringify({
      name: req.name,
      displayName: req.name
    }, null, 2));

    fs.writeFileSync(path.join(targetDir, 'README.md'), `# ${req.name}

React Native scaffold from **Mobiqon**.

## Finish setup

\`\`\`bash
npx @react-native-community/cli@latest init ${req.name} --directory .
# or
npm install
npx pod-install   # macOS
npm run android   # / npm run ios
\`\`\`
`);

    log.push('React Native scaffold written.');
    return {
      success: true,
      projectPath: targetDir,
      message: `React Native scaffold created at ${targetDir}. Run the official CLI or npm install to complete.`,
      usedOfficialCli: false,
      log
    };
  }

  private scaffoldExpo(req: CreateProjectRequest, targetDir: string, log: string[]): CreateProjectResult {
    fs.mkdirSync(targetDir, { recursive: true });
    fs.writeFileSync(path.join(targetDir, 'package.json'), JSON.stringify({
      name: req.name.toLowerCase().replace(/[^a-z0-9-]/g, '-'),
      version: '1.0.0',
      main: 'expo-router/entry',
      scripts: {
        start: 'expo start',
        android: 'expo start --android',
        ios: 'expo start --ios',
        web: 'expo start --web'
      },
      dependencies: {
        expo: '~50.0.0',
        react: '18.2.0',
        'react-native': '0.73.0'
      }
    }, null, 2));

    fs.writeFileSync(path.join(targetDir, 'App.js'), `import { StatusBar } from 'expo-status-bar';
import { StyleSheet, Text, View } from 'react-native';

export default function App() {
  return (
    <View style={styles.container}>
      <Text>Hello, ${req.name}!</Text>
      <Text>Expo project from Mobiqon</Text>
      <StatusBar style="auto" />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center' }
});
`);

    fs.writeFileSync(path.join(targetDir, 'app.json'), JSON.stringify({
      expo: {
        name: req.name,
        slug: req.name.toLowerCase().replace(/[^a-z0-9-]/g, '-'),
        version: '1.0.0',
        orientation: 'portrait',
        platforms: ['ios', 'android', 'web']
      }
    }, null, 2));

    fs.writeFileSync(path.join(targetDir, 'README.md'), `# ${req.name}

Expo scaffold from **Mobiqon**.

\`\`\`bash
npx create-expo-app@latest . --template blank
npm start
\`\`\`
`);

    log.push('Expo scaffold written.');
    return {
      success: true,
      projectPath: targetDir,
      message: `Expo scaffold created at ${targetDir}`,
      usedOfficialCli: false,
      log
    };
  }

  private scaffoldMaui(req: CreateProjectRequest, targetDir: string, log: string[]): CreateProjectResult {
    fs.mkdirSync(targetDir, { recursive: true });
    const name = req.name.replace(/[^a-zA-Z0-9]/g, '');
    fs.writeFileSync(path.join(targetDir, `${name}.csproj`), `<Project Sdk="Microsoft.NET.Sdk">
  <PropertyGroup>
    <TargetFrameworks>net8.0-android;net8.0-ios</TargetFrameworks>
    <OutputType>Exe</OutputType>
    <RootNamespace>${name}</RootNamespace>
    <UseMaui>true</UseMaui>
    <SingleProject>true</SingleProject>
    <ImplicitUsings>enable</ImplicitUsings>
    <Nullable>enable</Nullable>
    <ApplicationTitle>${req.name}</ApplicationTitle>
    <ApplicationId>${req.packageId}</ApplicationId>
    <ApplicationDisplayVersion>1.0</ApplicationDisplayVersion>
    <ApplicationVersion>1</ApplicationVersion>
  </PropertyGroup>
  <ItemGroup>
    <MauiIcon Include="Resources\\AppIcon\\appicon.svg" ForegroundFile="Resources\\AppIcon\\appiconfg.svg" Color="#512BD4" />
  </ItemGroup>
</Project>
`);

    fs.writeFileSync(path.join(targetDir, 'MauiProgram.cs'), `namespace ${name};

public static class MauiProgram
{
    public static MauiApp CreateMauiApp()
    {
        var builder = MauiApp.CreateBuilder();
        builder
            .UseMauiApp<App>()
            .ConfigureFonts(fonts =>
            {
                fonts.AddFont("OpenSans-Regular.ttf", "OpenSansRegular");
            });
        return builder.Build();
    }
}
`);

    fs.writeFileSync(path.join(targetDir, 'App.xaml'), `<?xml version="1.0" encoding="UTF-8" ?>
<Application xmlns="http://schemas.microsoft.com/dotnet/2021/maui"
             xmlns:x="http://schemas.microsoft.com/winfx/2009/xaml"
             x:Class="${name}.App">
    <Application.Resources>
    </Application.Resources>
</Application>
`);

    fs.writeFileSync(path.join(targetDir, 'App.xaml.cs'), `namespace ${name};

public partial class App : Application
{
    public App()
    {
        InitializeComponent();
        MainPage = new MainPage();
    }
}
`);

    fs.writeFileSync(path.join(targetDir, 'MainPage.xaml'), `<?xml version="1.0" encoding="utf-8" ?>
<ContentPage xmlns="http://schemas.microsoft.com/dotnet/2021/maui"
             xmlns:x="http://schemas.microsoft.com/winfx/2009/xaml"
             x:Class="${name}.MainPage">
    <VerticalStackLayout Padding="30" Spacing="20" VerticalOptions="Center">
        <Label Text="Hello, ${req.name}!" FontSize="24" HorizontalOptions="Center" />
        <Label Text="Created with Mobiqon" HorizontalOptions="Center" />
    </VerticalStackLayout>
</ContentPage>
`);

    fs.writeFileSync(path.join(targetDir, 'MainPage.xaml.cs'), `namespace ${name};

public partial class MainPage : ContentPage
{
    public MainPage()
    {
        InitializeComponent();
    }
}
`);

    fs.writeFileSync(path.join(targetDir, 'README.md'), `# ${req.name}

.NET MAUI scaffold from **Mobiqon**.

\`\`\`bash
dotnet new maui -n ${name}
dotnet build
\`\`\`
`);

    log.push('MAUI scaffold written.');
    return {
      success: true,
      projectPath: targetDir,
      message: `MAUI scaffold created at ${targetDir}`,
      usedOfficialCli: false,
      log
    };
  }

  private async writeFlutterExtra(req: CreateProjectRequest, targetDir: string, log: string[]): Promise<void> {
    // Lightweight enrichment for non-empty templates – keep official structure intact
    if (req.templateId === 'flutter-auth') {
      const lib = path.join(targetDir, 'lib');
      fs.mkdirSync(path.join(lib, 'screens'), { recursive: true });
      fs.writeFileSync(path.join(lib, 'screens', 'login_screen.dart'), `import 'package:flutter/material.dart';

class LoginScreen extends StatefulWidget {
  const LoginScreen({super.key});

  @override
  State<LoginScreen> createState() => _LoginScreenState();
}

class _LoginScreenState extends State<LoginScreen> {
  final _formKey = GlobalKey<FormState>();
  final _email = TextEditingController();
  final _password = TextEditingController();

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: const Text('Sign in')),
      body: Padding(
        padding: const EdgeInsets.all(24),
        child: Form(
          key: _formKey,
          child: Column(
            children: [
              TextFormField(
                controller: _email,
                decoration: const InputDecoration(labelText: 'Email'),
                validator: (v) => (v == null || !v.contains('@')) ? 'Enter a valid email' : null,
              ),
              const SizedBox(height: 12),
              TextFormField(
                controller: _password,
                obscureText: true,
                decoration: const InputDecoration(labelText: 'Password'),
                validator: (v) => (v == null || v.length < 6) ? 'Min 6 characters' : null,
              ),
              const SizedBox(height: 24),
              FilledButton(
                onPressed: () {
                  if (_formKey.currentState!.validate()) {
                    ScaffoldMessenger.of(context).showSnackBar(
                      const SnackBar(content: Text('Signed in (demo)')),
                    );
                  }
                },
                child: const Text('Sign in'),
              ),
            ],
          ),
        ),
      ),
    );
  }
}
`);
      log.push('Added login_screen.dart for auth template.');
    }
  }

  private orgFromPackageId(packageId: string): string {
    const parts = packageId.split('.');
    if (parts.length >= 2) return `${parts[0]}.${parts[1]}`;
    return packageId || 'com.example';
  }

  private sanitizeDartName(name: string): string {
    return name
      .toLowerCase()
      .replace(/[^a-z0-9_]/g, '_')
      .replace(/^_+/, '')
      .replace(/_+/g, '_') || 'my_app';
  }
}
