import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFile, readdir, stat, mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import config from '../capacitor.config';

// Run after ios:sync; intentionally checks the copied native payload, not only dist-ios.
const native = 'ios/App/App';
const json = async (file: string) => JSON.parse(await readFile(file, 'utf8'));
const copied = await json(`${native}/capacitor.config.json`);
assert.equal(config.appId, 'com.interest.overloaddelivery');
assert.equal(copied.appId, config.appId);
assert.equal(config.webDir, 'dist-ios');
assert.equal(copied.webDir, config.webDir);
assert.equal(copied.server?.url, undefined, 'Remote development server must never ship');
assert.equal(copied.server?.cleartext, undefined);
assert.equal(copied.server?.iosScheme, 'capacitor');
assert.equal(copied.server?.hostname, 'localhost', 'Keep WKWebView storage origin stable');
assert.equal(copied.ios?.webContentsDebuggingEnabled, false);
assert.deepEqual(copied.packageClassList, ['AppPlugin']);
const pkg = await json('package.json');
for (const name of ['core', 'ios']) assert.equal(pkg.dependencies[`@capacitor/${name}`], '8.6.3');
assert.equal(pkg.devDependencies['@capacitor/cli'], pkg.dependencies['@capacitor/core']);
const spm = await readFile('ios/App/CapApp-SPM/Package.swift', 'utf8');
assert.ok(spm.includes('exact: "8.6.3"') && spm.includes('CapacitorApp'));
assert.ok(!spm.includes('C:\\') && !spm.includes('/Users/'), 'SPM paths must stay relative');
const project = await readFile('ios/App/App.xcodeproj/project.pbxproj', 'utf8');
assert.equal(project.match(/PRODUCT_BUNDLE_IDENTIFIER = com\.interest\.overloaddelivery;/g)?.length, 2);
assert.equal(project.match(/DEVELOPMENT_TEAM = 79978S7426;/g)?.length, 2);
assert.ok(project.includes('PrivacyInfo.xcprivacy in Resources'));
const info = await readFile(`${native}/Info.plist`, 'utf8');
assert.ok(!info.includes('NSAllowsArbitraryLoads') && !info.includes('NSUserTrackingUsageDescription'));
assert.ok(info.includes('<string>arm64</string>'));
for (const key of ['UISupportedInterfaceOrientations', 'UISupportedInterfaceOrientations~ipad']) {
  const orientations = info.match(new RegExp(`<key>${key}</key>\\s*<array>([\\s\\S]*?)</array>`))?.[1];
  assert.ok(orientations, `Missing orientation configuration: ${key}`);
  assert.deepEqual([...orientations.matchAll(/<string>(.*?)<\/string>/g)].map((match) => match[1]), ['UIInterfaceOrientationPortrait']);
}
assert.match(info, /<key>UIRequiresFullScreen<\/key>\s*<true\s*\/>/);
const privacy = await readFile(`${native}/PrivacyInfo.xcprivacy`, 'utf8');
assert.match(privacy, /NSPrivacyTracking<\/key>\s*<false\s*\/>/);
assert.ok(privacy.includes('NSPrivacyCollectedDataTypeProductInteraction'));
assert.ok(privacy.includes('NSPrivacyAccessedAPICategoryUserDefaults') && privacy.includes('CA92.1'));
assert.ok(info.includes('ca-app-pub-6762072012517736~3734020319'));
assert.match(info, /<key>FIREBASE_ANALYTICS_COLLECTION_ENABLED<\/key>\s*<false\s*\/>/);
assert.ok(project.includes('FirebaseAnalyticsCore') && project.includes('GoogleMobileAds'));
const firebase = await readFile(`${native}/GoogleService-Info.plist`, 'utf8');
assert.match(firebase, /<key>BUNDLE_ID<\/key>\s*<string>com.interest.overloaddelivery<\/string>/);
assert.match(firebase, /<key>PROJECT_ID<\/key>\s*<string>overload-delivery<\/string>/);
let bytes = 0;
const files = await readdir('dist-ios', { recursive: true });
for (const file of files) {
  if (!(await stat(path.join('dist-ios', file))).isFile()) continue;
  const built = await readFile(path.join('dist-ios', file));
  const bundled = await readFile(path.join(native, 'public', file));
  assert.equal(createHash('sha256').update(built).digest('hex'), createHash('sha256').update(bundled).digest('hex'), `Stale native asset: ${file}`);
  bytes += built.length;
  if (/\.js$/.test(file)) {
    const js = built.toString();
    assert.ok(!js.includes('game-cdn.poki.com'), 'Poki loader must be removed from the iOS bundle');
    assert.ok(!js.includes('__OVERLOAD__'), 'Development probe must not ship');
  }
  if (/\.(html|css|js)$/.test(file)) assert.ok(!built.toString().includes('http://127.0.0.1:5188'));
}
assert.ok(bytes < 5_000_000);
const iconRoot = `${native}/Assets.xcassets/AppIcon.appiconset`;
const iconCatalog = await json(`${iconRoot}/Contents.json`);
assert.ok(iconCatalog.images.some((image: { size: string; platform: string }) => image.platform === 'ios' && image.size === '1024x1024'), 'App Store icon is required');
for (const image of iconCatalog.images) {
  assert.equal(path.basename(image.filename), image.filename);
  const icon = await readFile(`${iconRoot}/${image.filename}`);
  assert.equal(icon.subarray(0, 8).toString('hex'), '89504e470d0a1a0a');
  const [width, height] = image.size.split('x').map(Number);
  const scale = Number.parseFloat(image.scale ?? '1x');
  assert.equal(icon.readUInt32BE(16), width * scale, `Icon width: ${image.filename}`);
  assert.equal(icon.readUInt32BE(20), height * scale, `Icon height: ${image.filename}`);
  assert.equal(icon[25], 2, `App icon must be opaque RGB: ${image.filename}`);
}
const report = { bundleId: config.appId, bytes, files: files.length, checks: 'PASS', nativeCompile: 'NOT RUN: requires macOS/Xcode', deviceTesting: 'NOT RUN' };
await mkdir('artifacts', { recursive: true });
await writeFile('artifacts/ios-package-validation.json', JSON.stringify(report, null, 2) + '\n');
console.log(`PASS: iOS local payload, SDK isolation, identity, privacy resources, SPM and icon; ${bytes} bytes. Xcode/device validation remains required.`);
