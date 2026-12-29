import ExpoModulesCore
import Security
import StoreKit
import UIKit

public final class BleedrStoreModule: Module {
  private static let keychainService = "com.drukhal.bleedr.icloud.credentials"
  private static let keychainAccount = "credentials_v1"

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

    AsyncFunction("loadCloudCredentials") { () -> [String: Any] in
      let query: [String: Any] = [
        kSecClass as String: kSecClassGenericPassword,
        kSecAttrService as String: Self.keychainService,
        kSecAttrAccount as String: Self.keychainAccount,
        kSecAttrSynchronizable as String: kCFBooleanTrue!,
        kSecReturnData as String: kCFBooleanTrue!,
        kSecMatchLimit as String: kSecMatchLimitOne
      ]
      var item: CFTypeRef?
      let status = SecItemCopyMatching(query as CFDictionary, &item)
      if status == errSecSuccess {
        let data = item as? Data ?? Data()
        let payload = String(data: data, encoding: .utf8) ?? ""
        return ["ok": true, "available": true, "found": true, "payload": payload, "error": ""]
      }
      if status == errSecItemNotFound {
        return ["ok": true, "available": true, "found": false, "payload": "", "error": ""]
      }
      if status == errSecMissingEntitlement {
        return ["ok": false, "available": false, "found": false, "payload": "", "error": "Keychain unavailable in this build."]
      }
      return ["ok": false, "available": true, "found": false, "payload": "", "error": Self.keychainErrorMessage(status)]
    }

    AsyncFunction("saveCloudCredentials") { (payload: String) -> [String: Any] in
      guard let data = payload.data(using: .utf8) else {
        return ["ok": false, "available": true, "error": "Could not encode credentials."]
      }
      let matchQuery: [String: Any] = [
        kSecClass as String: kSecClassGenericPassword,
        kSecAttrService as String: Self.keychainService,
        kSecAttrAccount as String: Self.keychainAccount,
        kSecAttrSynchronizable as String: kCFBooleanTrue!
      ]
      let attrsToUpdate: [String: Any] = [
        kSecValueData as String: data,
        kSecAttrAccessible as String: kSecAttrAccessibleAfterFirstUnlock,
        kSecAttrLabel as String: "Bleedr Credentials"
      ]
      var status = SecItemUpdate(matchQuery as CFDictionary, attrsToUpdate as CFDictionary)
      if status == errSecItemNotFound {
        var addQuery = matchQuery
        for (k, v) in attrsToUpdate {
          addQuery[k] = v
        }
        status = SecItemAdd(addQuery as CFDictionary, nil)
      }
      if status == errSecSuccess {
        return ["ok": true, "available": true, "error": ""]
      }
      if status == errSecMissingEntitlement {
        return ["ok": false, "available": false, "error": "Keychain unavailable in this build."]
      }
      return ["ok": false, "available": true, "error": Self.keychainErrorMessage(status)]
    }

    AsyncFunction("clearCloudCredentials") { () -> [String: Any] in
      let matchQuery: [String: Any] = [
        kSecClass as String: kSecClassGenericPassword,
        kSecAttrService as String: Self.keychainService,
        kSecAttrAccount as String: Self.keychainAccount,
        kSecAttrSynchronizable as String: kCFBooleanTrue!
      ]
      let status = SecItemDelete(matchQuery as CFDictionary)
      if status == errSecSuccess || status == errSecItemNotFound {
        return ["ok": true, "available": true, "error": ""]
      }
      return ["ok": false, "available": status != errSecMissingEntitlement, "error": Self.keychainErrorMessage(status)]
    }
  }

  private static func keychainErrorMessage(_ status: OSStatus) -> String {
    if let msg = SecCopyErrorMessageString(status, nil) as String?, !msg.isEmpty {
      return msg
    }
    return "Keychain error \(status)"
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
