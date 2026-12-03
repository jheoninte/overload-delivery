# Progress — 2026-12-03-google-services.md
- Approved native SDK approach. AdMob app ca-app-pub-6762072012517736~3734020319 and rewarded unit ca-app-pub-6762072012517736/8794775303 created.
- Firebase overload-delivery creation running; GA comino account 177405608 selected (Default Account lacked linking permission).
- Ruling: execute in existing release checkout to preserve signed native build environment; artifacts from prior validation remain untouched.

- Remote 27a295f fetched and fast-forward merged; prior local validation screenshots preserved in stash.
- Firebase app 1:629417784496:ios:ca95a358b40a5d834ab775, GA property 567059735 under account 177405608; AdMob Firebase link confirmed. CLI jheoninte account lacks access; downloaded exact config through logged-in novelapp01 console.
- UMP European message published for this app only, English fallback with equal do-not-consent option.
- RED: missing adapter test failed; GREEN: native adapter 3 tests passed; whole unit suite 50 passed, iOS browser 4 passed.
- Simulator iPhone 16 Pro iOS18.6: plugin registered, analytics default off, settings opt-in true; real first-course delivery generated level_start/end. Real Google TEST ad earned callback after viewing; dismissal returned true and wallet 30->60, claimed UI disabled.
- Firebase DebugView confirms actual level_start, level_end, reward_result, ad_reward, ad_impression reception at 17:29–17:30 JST. No live-ad traffic used.
- Ruling: FirebaseAnalyticsCore product chosen (same imported module) to avoid advertising identity and on-device conversion modules.

- Final archive succeeded after replacing string content rating with SDK typed `.general`. Signature check passed, 18 manifests and 50 SKAdNetwork entries bundled. Upload succeeded 17:41 JST; vendor binary dSYM warnings retained in local upload.log. Apple processed build3 and Owner Internal shows Testing.
- App Privacy draft replaced Data Not Collected with seven data types, purposes/linkage/no-tracking consistent with current manifest; unpublished.
- Final 50 unit tests, ios:check and production preview smoke pass; original smoke attempt lacked preview server, then server started and gate passed.
