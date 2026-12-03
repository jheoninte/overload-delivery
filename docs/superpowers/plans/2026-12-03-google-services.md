# Google services implementation plan

Goal: integrate native AdMob rewarded ads, UMP and Firebase Analytics and distribute a verified TestFlight build.
Architecture: official Swift packages and one local Capacitor plugin; existing PokiBridge wraps native rewarded results. Analytics remains native and consent gated.
Spec: docs/superpowers/specs/2026-12-03-google-services-design.md

## Global constraints
- Keep com.interest.overloaddelivery, team 79978S7426, version 1.0.0, existing save origin and 1/60 physics.
- Preserve web behavior and economy; no unearned rewards or test-only false completions.
- No external-account credentials in repository. TestFlight uses test ads.

## Review focus
Cancellation and concurrent ads; consent failure/revocation; background transitions; SDK unavailability/offline startup; arbitrary analytics parameters and duplicate economy events.

## Tasks
- [x] 1. Register Firebase/GA iOS app and AdMob rewarded unit; save public identifiers/config. Verify console identity and GA link.
- [x] 2. Write failing native-adapter tests, implement adapter and game event hooks. Verify denial, concurrent request, completion and unavailable handling.
- [x] 3. Add official native packages and consent/reward/analytics plugin; register plugin and config. Verify simulator and archive compile, runtime SDK flow.
- [x] 4. Add settings controls and accurate privacy/release docs. Verify unit, package, browser and smoke tests.
- [x] 5. Review full diff, archive build 3 and upload TestFlight. Verify processing and existing internal group distribution.

Execution ledger: docs/superpowers/plans/2026-12-03-google-services-progress.md. Work on existing codex/ios-release branch to retain the signed release workspace and generated validation artifacts; user requested in-place continuation. No cleanup of prior artifacts.
