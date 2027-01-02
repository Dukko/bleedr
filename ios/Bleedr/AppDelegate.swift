internal import Expo
import React
import ReactAppDependencyProvider
import UIKit

@main
class AppDelegate: ExpoAppDelegate, ExpoReactNativeFactoryProvider {
  var window: UIWindow?

  var reactNativeDelegate: ExpoReactNativeFactoryDelegate?
  var reactNativeFactory: RCTReactNativeFactory?

  public override var keyCommands: [UIKeyCommand]? {
    var commands: [UIKeyCommand] = [
      makeKeyCommand(title: "Refresh Stack", input: "r", modifiers: .command, actionName: "refresh"),
      makeKeyCommand(title: "Stack", input: "1", modifiers: .command, actionName: "tab_stack"),
      makeKeyCommand(title: "Discover", input: "2", modifiers: .command, actionName: "tab_discover"),
      makeKeyCommand(title: "Insights", input: "3", modifiers: .command, actionName: "tab_insights"),
      makeKeyCommand(title: "Settings", input: "4", modifiers: .command, actionName: "tab_settings")
    ]
    if !Self.isEditingText() {
      commands.append(contentsOf: [
        makeKeyCommand(title: "Skip Article", input: UIKeyCommand.inputLeftArrow, modifiers: [], actionName: "skip"),
        makeKeyCommand(title: "", input: "j", modifiers: [], actionName: "skip"),
        makeKeyCommand(title: "Save Article", input: UIKeyCommand.inputRightArrow, modifiers: [], actionName: "save"),
        makeKeyCommand(title: "", input: "k", modifiers: [], actionName: "save"),
        makeKeyCommand(title: "Mark Read", input: "m", modifiers: [], actionName: "mark_read"),
        makeKeyCommand(title: "Expand Reader", input: "o", modifiers: [], actionName: "reader"),
        makeKeyCommand(title: "Close", input: UIKeyCommand.inputEscape, modifiers: [], actionName: "close"),
        makeKeyCommand(title: "Undo Swipe", input: "z", modifiers: .command, actionName: "undo")
      ])
    }
    return commands
  }

  private func makeKeyCommand(
    title: String,
    input: String,
    modifiers: UIKeyModifierFlags,
    actionName: String
  ) -> UIKeyCommand {
    UIKeyCommand(
      title: title,
      action: #selector(handleKeyCommand(_:)),
      input: input,
      modifierFlags: modifiers,
      propertyList: actionName
    )
  }

  @objc private func handleKeyCommand(_ sender: UIKeyCommand) {
    guard let actionName = sender.propertyList as? String, !actionName.isEmpty else { return }
    NotificationCenter.default.post(
      name: Notification.Name("BleedrKeyCommand"),
      object: nil,
      userInfo: ["action": actionName]
    )
  }

  private static func findFirstResponder(in view: UIView) -> UIView? {
    if view.isFirstResponder { return view }
    for subview in view.subviews {
      if let found = findFirstResponder(in: subview) { return found }
    }
    return nil
  }

  private static func isEditingText() -> Bool {
    let windows = UIApplication.shared.connectedScenes
      .compactMap { $0 as? UIWindowScene }
      .filter { $0.activationState == .foregroundActive }
      .flatMap(\.windows)
    guard let keyWindow = windows.first(where: \.isKeyWindow),
          let responder = findFirstResponder(in: keyWindow) else {
      return false
    }
    return responder is UITextField || responder is UITextView
  }

  public override func application(
    _ application: UIApplication,
    didFinishLaunchingWithOptions launchOptions: [UIApplication.LaunchOptionsKey: Any]? = nil
  ) -> Bool {
    let delegate = ReactNativeDelegate()
    let factory = ExpoReactNativeFactory(delegate: delegate)
    delegate.dependencyProvider = RCTAppDependencyProvider()

    reactNativeDelegate = delegate
    reactNativeFactory = factory

    // The window is created and React Native is started by `SceneDelegate` under the
    // scene-based life cycle (required by the iOS 27 SDK).
    #if targetEnvironment(simulator)
    if let links = ProcessInfo.processInfo.environment["BLEEDR_SIM_LINKS"], !links.isEmpty {
      let urls = links.split(separator: ",").compactMap { URL(string: String($0)) }
      for (idx, url) in urls.enumerated() {
        DispatchQueue.main.asyncAfter(deadline: .now() + 2.5 + Double(idx) * 1.2) {
          NotificationCenter.default.post(
            name: Notification.Name("RCTOpenURLNotification"),
            object: nil,
            userInfo: ["url": url.absoluteString]
          )
        }
      }
    }
    #endif
    return super.application(application, didFinishLaunchingWithOptions: launchOptions)
  }
}

class ReactNativeDelegate: ExpoReactNativeFactoryDelegate {
  // Extension point for config-plugins

  override func sourceURL(for bridge: RCTBridge) -> URL? {
    // needed to return the correct URL for expo-dev-client.
    bridge.bundleURL ?? bundleURL()
  }

  override func bundleURL() -> URL? {
    if let embedded = Bundle.main.url(forResource: "main", withExtension: "jsbundle") {
      return embedded
    }
#if DEBUG
    return RCTBundleURLProvider.sharedSettings().jsBundleURL(forBundleRoot: ".expo/.virtual-metro-entry")
#else
    return nil
#endif
  }
}
