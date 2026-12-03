# Google services integration

User approved 2026-12-03: official native SDK integration, dedicated Firebase project and GA property, AdMob rewarded ads for rewind and double payout, consent handling, verification and TestFlight distribution.

Use Firebase Analytics and Google Mobile Ads/UMP through a local Capacitor Swift bridge. Alternative community plugins add a version/dependency layer; native official packages were recommended and approved. Preserve Planck physics, saves, economy and web/Poki behavior. No banners, forced interstitials, purchases, cloud saves or accounts.

Register com.interest.overloaddelivery in overload-delivery and create its GA iOS stream. Analytics records level start/end, upgrade purchase and rewarded result using numeric/game metadata only, no user IDs. Default analytics disabled until user opts in through settings; allow revocation. Ads follow UMP and cannot request without canRequestAds. Expose privacy options. No ATT/IDFA request or personalized-ad opt-in in this implementation.

Reward completion is only Google's earned-reward callback, returned after dismissal. Concurrent calls, cancellation, no fill, errors and backgrounding cannot issue a false reward. SDK dialogs pause/mute gameplay. Debug/simulator/TestFlight use test ad units; production unit stored separately. No real-ad traffic testing.

Verify unit/browser gates, native build and simulator launch, SDK test rewarded callback and analytics DebugView where available. Report actual verification gaps; never equate compilation with live ads or device testing. Update obsolete no-analytics/no-ads documentation and privacy declarations before release. Existing TestFlight upload authorized.
