import ExpoModulesCore
import StoreKit
import UIKit

public final class BleedrStoreModule: Module {
  private var updatesTask: Task<Void, Never>?
  private var keyObserver: NSObjectProtocol?

  public func definition() -> ModuleDefinition {
    Name("BleedrStore")

    Events("entitlementChanged", "keyCommand")

    OnStartObserving {
      if self.keyObserver == nil {
        self.keyObserver = NotificationCenter.default.addObserver(
          forName: Notification.Name("BleedrKeyCommand"),
          object: nil,
          queue: .main
        ) { [weak self] note in
          guard let action = note.userInfo?["action"] as? String, !action.isEmpty else { return }
          self?.sendEvent("keyCommand", ["action": action])
        }
      }
      guard self.updatesTask == nil else { return }
      self.updatesTask = Task.detached(priority: .background) { [weak self] in
        for await result in Transaction.updates {
          guard case .verified(let transaction) = result else { continue }
          await transaction.finish()
          self?.sendEvent("entitlementChanged", [
            "productId": transaction.productID,
            "unlocked": transaction.revocationDate == nil,
            "jws": result.jwsRepresentation
          ])
        }
      }
    }

    OnStopObserving {
      self.updatesTask?.cancel()
      self.updatesTask = nil
      if let observer = self.keyObserver {
        NotificationCenter.default.removeObserver(observer)
        self.keyObserver = nil
      }
    }

    OnDestroy {
      self.updatesTask?.cancel()
      self.updatesTask = nil
      if let observer = self.keyObserver {
        NotificationCenter.default.removeObserver(observer)
        self.keyObserver = nil
      }
    }

    AsyncFunction("loadProduct") { (productId: String) async throws -> [String: Any] in
      let products = try await Product.products(for: [productId])
      guard let product = products.first else {
        return [
          "available": false,
          "id": productId,
          "price": "$1.99"
        ]
      }
      return [
        "available": true,
        "id": product.id,
        "title": product.displayName,
        "description": product.description,
        "price": product.displayPrice
      ]
    }

    AsyncFunction("checkEntitlement") { (productId: String) async throws -> [String: Any] in
      let (unlocked, jws) = await Self.entitlementInfo(to: productId)
      return ["unlocked": unlocked, "productId": productId, "jws": jws]
    }

    AsyncFunction("purchase") { (productId: String) async throws -> [String: Any] in
      let products = try await Product.products(for: [productId])
      guard let product = products.first else {
        throw NSError(
          domain: "BleedrStore",
          code: 404,
          userInfo: [NSLocalizedDescriptionKey: "Product is currently unavailable from the App Store."]
        )
      }
      let result = try await product.purchase()
      switch result {
      case .success(let verification):
        switch verification {
        case .verified(let transaction):
          await transaction.finish()
          return [
            "unlocked": transaction.revocationDate == nil,
            "status": "purchased",
            "jws": verification.jwsRepresentation
          ]
        case .unverified:
          return ["unlocked": false, "status": "unverified"]
        }
      case .userCancelled:
        return ["unlocked": false, "status": "cancelled"]
      case .pending:
        return ["unlocked": false, "status": "pending"]
      @unknown default:
        return ["unlocked": false, "status": "unknown"]
      }
    }

    AsyncFunction("restore") { (productId: String) async throws -> [String: Any] in
      try await AppStore.sync()
      let (unlocked, jws) = await Self.entitlementInfo(to: productId)
      return ["unlocked": unlocked, "productId": productId, "jws": jws]
    }

    AsyncFunction("getAppIcon") { () async -> [String: Any] in
      let current = await MainActor.run {
        UIApplication.shared.alternateIconName ?? "default"
      }
      return ["ok": true, "icon": current]
    }

    AsyncFunction("setAppIcon") { (name: String) async throws -> [String: Any] in
      let supported = await MainActor.run { UIApplication.shared.supportsAlternateIcons }
      guard supported else {
        return ["ok": false, "icon": "default", "error": "Alternate app icons are not supported on this device."]
      }
      let target: String? = (name.isEmpty || name == "default") ? nil : name
      try await Self.applyAlternateIcon(target)
      let current = await MainActor.run {
        UIApplication.shared.alternateIconName ?? "default"
      }
      return ["ok": true, "icon": current]
    }
  }

  @MainActor
  private static func applyAlternateIcon(_ target: String?) async throws {
    try await UIApplication.shared.setAlternateIconName(target)
  }

  private static func entitlementInfo(to productId: String) async -> (Bool, String) {
    for await result in Transaction.currentEntitlements {
      guard case .verified(let transaction) = result else { continue }
      if transaction.productID == productId && transaction.revocationDate == nil {
        return (true, result.jwsRepresentation)
      }
    }
    return (false, "")
  }
}
