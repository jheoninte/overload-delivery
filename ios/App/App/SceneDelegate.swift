import UIKit
import Capacitor

class SceneDelegate: UIResponder, UIWindowSceneDelegate {
    var window: UIWindow?

    func scene(_ scene: UIScene, willConnectTo session: UISceneSession, options connectionOptions: UIScene.ConnectionOptions) {
        guard let windowScene = scene as? UIWindowScene else { return }

        window = UIWindow(windowScene: windowScene)
        window?.rootViewController = GameViewController()
        window?.makeKeyAndVisible()

        SceneDelegateProxy.shared.scene(scene, willConnectTo: session, options: connectionOptions)
    }

    func scene(_ scene: UIScene, openURLContexts URLContexts: Set<UIOpenURLContext>) {
        SceneDelegateProxy.shared.scene(scene, openURLContexts: URLContexts)
    }

    func scene(_ scene: UIScene, continue userActivity: NSUserActivity) {
        SceneDelegateProxy.shared.scene(scene, continue: userActivity)
    }
}

// Local Capacitor bridge. Kept in an existing source unit so older Xcode project
// layouts and cap sync cannot drop the plugin from the native target.
import FirebaseCore
import FirebaseAnalytics
import GoogleMobileAds
import UserMessagingPlatform

class GameViewController: CAPBridgeViewController {
    override func capacitorDidLoad() {
        bridge?.registerPluginInstance(GameServicesPlugin())
    }
}

@objc(GameServicesPlugin)
public class GameServicesPlugin: CAPPlugin, CAPBridgedPlugin, FullScreenContentDelegate {
    public let identifier = "GameServicesPlugin"
    public let jsName = "GameServices"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "initialize", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "showRewarded", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "getSettings", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "setAnalytics", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "logEvent", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "showPrivacyOptions", returnType: CAPPluginReturnPromise)
    ]
    private var pendingCall: CAPPluginCall?
    private var rewardedAd: RewardedAd?
    private var earned = false
    private var adsStarted = false
    private var privacyBusy = false
    private var requestID: UUID?
    private var loadDeadline: DispatchWorkItem?
    private let analyticsKey = "overload.analytics.enabled"
    private var analyticsEnabled: Bool { UserDefaults.standard.bool(forKey: analyticsKey) }
    private var testAds: Bool { Bundle.main.object(forInfoDictionaryKey: "OverloadAdsTestMode") as? Bool ?? true }

    @objc func initialize(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            let configuration = MobileAds.shared.requestConfiguration
            configuration.publisherPrivacyPersonalizationState = .disabled
            configuration.setPublisherFirstPartyIDEnabled(false)
            configuration.coarseLocationCollectionEnabled = false
            configuration.maxAdContentRating = .general
            // Consent info is refreshed on each launch. Forms are presented only
            // after the player requests an ad, while gameplay is paused/muted.
            ConsentInformation.shared.requestConsentInfoUpdate(with: RequestParameters()) { error in
                if let error = error { NSLog("[GameServices] consent update failed: %@", error.localizedDescription) }
            }
            call.resolve(["ready": FirebaseApp.app() != nil])
        }
    }
    @objc func getSettings(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            call.resolve(["analyticsEnabled": self.analyticsEnabled,
                          "privacyRequired": ConsentInformation.shared.privacyOptionsRequirementStatus == .required,
                          "testAds": self.testAds])
        }
    }
    @objc func setAnalytics(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            let enabled = call.getBool("enabled") ?? false
            UserDefaults.standard.set(enabled, forKey: self.analyticsKey)
            Analytics.setConsent([.analyticsStorage: enabled ? .granted : .denied,
                                  .adStorage: .denied, .adUserData: .denied, .adPersonalization: .denied])
            Analytics.setAnalyticsCollectionEnabled(enabled)
            if !enabled { Analytics.resetAnalyticsData() }
            NSLog("[GameServices] analytics collection %@", enabled ? "enabled" : "disabled")
            call.resolve()
        }
    }
    @objc func logEvent(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            guard self.analyticsEnabled, let name = call.getString("name"),
                  ["level_start", "level_end", "upgrade_purchase", "reward_result"].contains(name) else { call.resolve(); return }
            let allowed = Set(["level", "success", "coins", "cargo", "reason", "part", "upgrade_level", "placement", "outcome"])
            var parameters: [String: Any] = [:]
            for (key, value) in call.getObject("parameters") ?? [:] where allowed.contains(key) {
                if let number = value as? NSNumber, number.doubleValue.isFinite { parameters[key] = number }
                else if let string = value as? String, string.range(of: "^[a-z_0-9-]{1,40}$", options: .regularExpression) != nil { parameters[key] = string }
            }
            Analytics.logEvent(name, parameters: parameters)
            NSLog("[GameServices] analytics event %@", name)
            call.resolve()
        }
    }
    @objc func showPrivacyOptions(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            guard self.pendingCall == nil, !self.privacyBusy, let controller = self.bridge?.viewController else { call.reject("A dialog is already open"); return }
            guard ConsentInformation.shared.privacyOptionsRequirementStatus == .required else { call.resolve(); return }
            self.privacyBusy = true
            Task { @MainActor in
                defer { self.privacyBusy = false }
                do { try await ConsentForm.presentPrivacyOptionsForm(from: controller); call.resolve() }
                catch { call.reject("Privacy choices could not be loaded") }
            }
        }
    }
    @objc func showRewarded(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            guard self.pendingCall == nil, !self.privacyBusy,
                  let controller = self.bridge?.viewController,
                  UIApplication.shared.applicationState == .active else { call.resolve(["rewarded": false]); return }
            self.pendingCall = call
            self.earned = false
            let id = UUID(); self.requestID = id
            // Only loading gets a deadline; a visible consent/ad dialog must not
            // resolve early and allow the game to resume underneath it.
            let deadline = DispatchWorkItem { [weak self] in
                guard let self = self, self.requestID == id else { return }
                self.finishReward(false)
            }
            self.loadDeadline = deadline
            DispatchQueue.main.asyncAfter(deadline: .now() + 25, execute: deadline)
            ConsentInformation.shared.requestConsentInfoUpdate(with: RequestParameters()) { error in
                guard self.requestID == id else { return }
                // Stop the loading deadline before UMP can show a user-owned form.
                self.loadDeadline?.cancel()
                Task { @MainActor in
                    do {
                        if error != nil && !ConsentInformation.shared.canRequestAds { self.finishReward(false); return }
                        try await ConsentForm.loadAndPresentIfRequired(from: controller)
                        guard self.requestID == id, ConsentInformation.shared.canRequestAds,
                              UIApplication.shared.applicationState == .active else { self.finishReward(false); return }
                        let timer = DispatchWorkItem { [weak self] in
                            guard let self = self, self.requestID == id else { return }
                            self.finishReward(false)
                        }
                        self.loadDeadline = timer
                        DispatchQueue.main.asyncAfter(deadline: .now() + 25, execute: timer)
                        if !self.adsStarted {
                            await MobileAds.shared.start()
                            guard self.requestID == id else { return }
                            self.adsStarted = true
                        }
                        let unit = self.testAds ? "ca-app-pub-3940256099942544/1712485313" : "ca-app-pub-6762072012517736/8794775303"
                        let request = Request()
                        let extras = Extras(); extras.additionalParameters = ["npa": "1"]; request.register(extras)
                        let ad = try await RewardedAd.load(with: unit, request: request)
                        guard self.requestID == id, UIApplication.shared.applicationState == .active else {
                            if self.requestID == id { self.finishReward(false) }; return
                        }
                        self.loadDeadline?.cancel()
                        self.rewardedAd = ad; ad.fullScreenContentDelegate = self
                        try ad.canPresent(from: controller)
                        NSLog("[GameServices] presenting %@ rewarded ad", self.testAds ? "TEST" : "production")
                        ad.present(from: controller) { [weak self] in
                            guard let self = self, self.requestID == id else { return }
                            self.earned = true
                            NSLog("[GameServices] SDK earned-reward callback")
                        }
                    } catch {
                        if self.requestID == id { self.finishReward(false) }
                        NSLog("[GameServices] rewarded ad failed: %@", error.localizedDescription)
                    }
                }
            }
        }
    }
    private func finishReward(_ rewarded: Bool) {
        loadDeadline?.cancel(); loadDeadline = nil
        let call = pendingCall
        pendingCall = nil; requestID = nil; rewardedAd = nil; earned = false
        call?.resolve(["rewarded": rewarded])
    }
    public func adDidDismissFullScreenContent(_ ad: FullScreenPresentingAd) {
        if let current = rewardedAd, current === (ad as AnyObject) { finishReward(earned) }
    }
    public func ad(_ ad: FullScreenPresentingAd, didFailToPresentFullScreenContentWithError error: Error) {
        if let current = rewardedAd, current === (ad as AnyObject) { finishReward(false) }
    }
}
