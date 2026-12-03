# Google services — iOS

2026-12-03. User authorized official SDK integration, native rewarded ads and analytics, TestFlight deployment and GitHub push. Web/Poki behavior, game saves and economy remain unchanged.

## Registered identities

| Service | Identity |
|---|---|
| Bundle / App Store | `com.interest.overloaddelivery` / `6842263887` |
| Firebase project | `overload-delivery` (number `629417784496`) |
| Firebase iOS app | `1:629417784496:ios:ca95a358b40a5d834ab775` |
| GA4 account / property | `comino` `177405608` / `567059735` |
| AdMob app | `ca-app-pub-6762072012517736~3734020319` |
| Production rewarded unit | `ca-app-pub-6762072012517736/8794775303` |
| Google test rewarded unit | `ca-app-pub-3940256099942544/1712485313` |

Firebase project, iOS app and GA property were created in the logged-in `novelapp01` console. AdMob–Firebase app link confirmed in UI. Public iOS Firebase configuration is bundled; it is not an Admin/service-account credential. No databases, sign-in, purchases, cloud saves or paid Firebase plan were enabled.

## Implementation

Official SPM dependencies: Firebase 13.2.0 (`FirebaseCore`, `FirebaseAnalyticsCore`), GoogleMobileAds 13.13.0 and transitive UserMessagingPlatform 3.1.0. `Package.resolved` records exact resolutions. Native `GameServicesPlugin` registers through `GameViewController`; the scene and storyboard use that controller. `cap sync` cannot remove this local plugin.

Existing PokiBridge wraps the native earned callback. Rewind and result double are voluntary rewarded placements sharing the unit. Only the SDK earned callback sets success; the promise resolves after dismissal. Concurrent requests, no fill, errors, loading timeout and stale loads cannot grant a reward. Existing receipt single-claim logic prevents double payment. Loading deadlines stop before visible dialogs; gameplay/input/audio stay gated during ads. No banners or automatic interstitials were added.

`OverloadAdsTestMode=true` in Info.plist deliberately makes this TestFlight build use Google TEST advertisements. Before an App Store production release, change this flag to false, rearchive and verify the production unit/app approval. This is not a claim that live advertising was validated. AdMob currently requires store linkage/review after public App Store release; an account-level AdSense payment warning also remains outside this code task.

## Privacy and consent

Analytics defaults OFF. Settings offers a translated, reversible usage analytics checkbox. Native UserDefaults stores that choice; disabling turns collection off and resets Analytics data. `analyticsStorage` follows the choice; ad storage/user data/personalization are denied for Analytics. IDFV collection and automatic screen reporting are disabled. FirebaseAnalyticsCore excludes identity-support and on-device conversion products.

AdMob uses UMP consent information refreshed each launch and again before a reward request, presents any required consent form, and checks `canRequestAds`. Privacy choices appear in settings whenever UMP requires them. A dedicated European regulations message is published for this app with Consent, Do not consent and Manage options. Its configured fallback language is English. Console publication can take up to an hour to propagate. UMP governs regional forms; this run did not force or claim an EEA-specific device validation.

Ad requests use non-personalized treatment, `npa=1`, publisher first-party ID disabled, location-permission collection disabled, and general-audience content rating G. No ATT request is made. This does not mean zero SDK data: Google may process IP-derived coarse location, app-bounded identifiers, ad interactions and diagnostics. See IOS_PRIVACY_REVIEW.md and the included SDK privacy manifests.

## Authored events

| Event | Parameters |
|---|---|
| `level_start` | level, cargo |
| `level_end` | level, success, cargo or reason |
| `upgrade_purchase` | part, upgrade_level, remaining coins |
| `reward_result` | placement (`double`/`rewind`), outcome |

Parameter allowlists exist on both JS and native sides; no email, account/user ID or free-text payload is sent. Firebase/AdMob may automatically record session/ad events after the respective consent gates. Failed-run analytics settles once per attempt; rewinding the same attempt does not create another attempt event.

## Observed verification

- Unit suite: 50 passed, including callback denial/malformed response/concurrent calls/event allowlist tests.
- iOS browser suite: 4 passed, covering real delivery, upgrade persistence, layouts and simulated safe areas. It does not execute native SDKs.
- Native iPhone 16 Pro simulator, iOS 18.6: plugin registered, default analytics false, settings opt-in true, actual first-course delivery; official Google TEST rewarded ad displayed; SDK earned callback received; dismissal changed wallet 30 to 60 and disabled a second claim.
- Firebase DebugView property 567059735 received `level_start`, `level_end`, `reward_result`, `ad_impression`, `ad_reward` from that run. Native log retained under artifacts/ios-release/build-3.
- Physical iPhone/iPad, real ads, EEA/US regional consent branches and long-run performance remain untested. Store approval and production fill are not guaranteed.

## Official references

- https://firebase.google.com/docs/analytics/ios/get-started
- https://firebase.google.com/docs/analytics/ios/configure-data-collection
- https://developers.google.com/admob/ios/quick-start
- https://developers.google.com/admob/ios/rewarded
- https://developers.google.com/admob/ios/privacy
- https://developers.google.com/admob/ios/privacy/data-disclosure
- https://firebase.google.com/docs/ios/app-store-data-collection

## Distribution result

TestFlight 1.0.0 (3), Apple build `acd4c357-816a-40d8-8679-3eff453f71cc`, uploaded 2026-12-03 17:41 JST. Apple processing completed; Owner Internal group (existing one tester) shows Testing. Archive signature verified, Firebase config bundled, 18 privacy manifests and 50 official SKAdNetwork entries present. Export succeeded with vendor binary dSYM warnings for FirebaseAnalytics, GoogleAppMeasurement, GoogleMobileAds and UMP; app upload/distribution succeeded, but SDK crash symbolication may be limited.

Final unit suite 50/50; iOS package check passed; browser runtime smoke passed (3s idle, 6s input). Independent code review found no critical/important issues. App Store Connect App Privacy draft updated to seven types with advertising/analytics purposes and no tracking, aligned with the manifest; draft is saved and not published.
