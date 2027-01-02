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

    View(BleedrSelectableTextView.self) {
      ViewName("SelectableText")
      Events("onLinkPress")
      Prop("payload") { (view: BleedrSelectableTextView, payload: String) in
        view.setPayload(payload)
      }
    }

    View(BleedrSymbolView.self) {
      ViewName("Symbol")
      Prop("name") { (view: BleedrSymbolView, name: String) in
        view.setSymbolName(name)
      }
      Prop("size") { (view: BleedrSymbolView, size: Double) in
        view.setSymbolSize(CGFloat(size))
      }
      Prop("color") { (view: BleedrSymbolView, argb: UInt32) in
        view.setSymbolColor(argb)
      }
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

private struct SelectableRunPayload: Decodable {
  let text: String
  let url: String
  let bold: Bool?
  let italic: Bool?
  let code: Bool?
}

private struct SelectableBlockPayload: Decodable {
  let kind: String
  let runs: [SelectableRunPayload]
}

private struct SelectableSectionPayload: Decodable {
  let font: String
  let size: Double
  let ink: UInt32
  let muted: UInt32
  let link: UInt32
  let blocks: [SelectableBlockPayload]
}

public final class BleedrSelectableTextView: ExpoView, UITextViewDelegate {
  let onLinkPress = EventDispatcher()

  private let textView = UITextView()
  private var lastPayload: String = ""
  private var lastReportedHeight: CGFloat = -1
  private var lastMeasuredWidth: CGFloat = -1

  public required init(appContext: AppContext? = nil) {
    super.init(appContext: appContext)
    backgroundColor = .clear

    textView.isEditable = false
    textView.isSelectable = true
    textView.isScrollEnabled = false
    textView.backgroundColor = .clear
    textView.textContainerInset = .zero
    textView.textContainer.lineFragmentPadding = 0
    textView.dataDetectorTypes = []
    textView.showsVerticalScrollIndicator = false
    textView.showsHorizontalScrollIndicator = false
    textView.adjustsFontForContentSizeCategory = true
    textView.delegate = self

    addSubview(textView)

    registerForTraitChanges([UITraitPreferredContentSizeCategory.self]) { (self: BleedrSelectableTextView, _: UITraitCollection) in
      let current = self.lastPayload
      if !current.isEmpty {
        self.lastPayload = ""
        self.setPayload(current)
      }
    }
  }

  public override func layoutSubviews() {
    super.layoutSubviews()
    textView.frame = bounds
    updatePreferredHeight()
  }

  func setPayload(_ payload: String) {
    guard payload != lastPayload else { return }
    lastPayload = payload

    guard let data = payload.data(using: .utf8),
          let section = try? JSONDecoder().decode(SelectableSectionPayload.self, from: data) else {
      textView.attributedText = nil
      lastReportedHeight = -1
      return
    }

    let inkColor = Self.uiColor(argb: section.ink)
    let bodyInkColor = inkColor.withAlphaComponent(inkColor.cgColor.alpha * 0.92)
    let mutedColor = Self.uiColor(argb: section.muted)
    let linkColor = Self.uiColor(argb: section.link)
    let baseSize = CGFloat(max(section.size, 10.0))

    let attributed = NSMutableAttributedString()
    let blockCount = section.blocks.count

    for (idx, block) in section.blocks.enumerated() {
      let blockFamily: String
      let blockSize: CGFloat
      let blockBold: Bool
      let blockItalic: Bool
      let color: UIColor
      let lineHeight: CGFloat
      let textStyle: UIFont.TextStyle
      let isBullet = block.kind == "bullet"
      let spacingBefore: CGFloat = (block.kind == "heading" && idx > 0) ? 10.0 : 0.0
      let endSpacing: CGFloat = (idx < blockCount - 1) ? 14.0 : 0.0

      switch block.kind {
      case "title":
        blockFamily = "serif"
        blockSize = 26.0
        blockBold = true
        blockItalic = false
        color = inkColor
        lineHeight = 33.0
        textStyle = .title2
      case "meta":
        blockFamily = "sans"
        blockSize = 13.0
        blockBold = false
        blockItalic = false
        color = mutedColor
        lineHeight = 18.0
        textStyle = .footnote
      case "heading":
        blockFamily = section.font
        blockSize = baseSize + 4.0
        blockBold = true
        blockItalic = false
        color = inkColor
        lineHeight = blockSize * 1.32
        textStyle = .title3
      case "quote":
        blockFamily = section.font
        blockSize = max(baseSize - 0.5, 11.0)
        blockBold = false
        blockItalic = true
        color = mutedColor
        lineHeight = blockSize * 1.5
        textStyle = .body
      case "code":
        blockFamily = "mono"
        blockSize = 13.0
        blockBold = false
        blockItalic = false
        color = inkColor
        lineHeight = 20.0
        textStyle = .footnote
      case "bullet":
        blockFamily = section.font
        blockSize = baseSize
        blockBold = false
        blockItalic = false
        color = bodyInkColor
        lineHeight = baseSize * 1.52
        textStyle = .body
      default:
        blockFamily = section.font
        blockSize = baseSize
        blockBold = false
        blockItalic = false
        color = bodyInkColor
        lineHeight = baseSize * 1.56
        textStyle = .body
      }

      let metrics = UIFontMetrics(forTextStyle: textStyle)
      let scaledLineHeight = metrics.scaledValue(for: lineHeight)
      let blockAttr = NSMutableAttributedString()

      if isBullet {
        let bulletFont = Self.makeFont(family: "sans", size: baseSize, bold: true, italic: false, textStyle: .body)
        let bulletBaseline = max(0.0, (scaledLineHeight - bulletFont.lineHeight) / 4.0)
        let bulletAttrs: [NSAttributedString.Key: Any] = [
          .font: bulletFont,
          .foregroundColor: linkColor,
          .baselineOffset: bulletBaseline
        ]
        blockAttr.append(NSAttributedString(string: "• ", attributes: bulletAttrs))
      }

      var lastFont = Self.makeFont(family: blockFamily, size: blockSize, bold: blockBold, italic: blockItalic, textStyle: textStyle)
      for run in block.runs {
        if run.text.isEmpty { continue }
        let isInlineCode = (run.code ?? false) && block.kind != "code"
        let runBold = blockBold || (run.bold ?? false)
        let runItalic = blockItalic || (run.italic ?? false)
        let runFamily = isInlineCode ? "mono" : blockFamily
        let runSize = isInlineCode ? max(baseSize - 2.0, 12.0) : blockSize
        let runFont = Self.makeFont(family: runFamily, size: runSize, bold: runBold, italic: runItalic, textStyle: textStyle)
        lastFont = runFont
        let runBaseline = max(0.0, (scaledLineHeight - runFont.lineHeight) / 4.0)
        var attrs: [NSAttributedString.Key: Any] = [
          .font: runFont,
          .foregroundColor: color,
          .baselineOffset: runBaseline
        ]
        if isInlineCode {
          attrs[.backgroundColor] = mutedColor.withAlphaComponent(0.14)
        }
        if !run.url.isEmpty, let parsedUrl = URL(string: run.url) {
          attrs[.link] = parsedUrl
          attrs[.foregroundColor] = linkColor
          attrs[.underlineStyle] = NSUnderlineStyle.single.rawValue
        }
        blockAttr.append(NSAttributedString(string: run.text, attributes: attrs))
      }

      if idx < blockCount - 1 {
        let nlBaseline = max(0.0, (scaledLineHeight - lastFont.lineHeight) / 4.0)
        blockAttr.append(NSAttributedString(string: "\n", attributes: [
          .font: lastFont,
          .foregroundColor: color,
          .baselineOffset: nlBaseline
        ]))
      }

      let nsStr = blockAttr.string as NSString
      let totalLen = nsStr.length
      if totalLen > 0 {
        var lineRanges: [NSRange] = []
        var cursor = 0
        while cursor < totalLen {
          let range = nsStr.lineRange(for: NSRange(location: cursor, length: 0))
          lineRanges.append(range)
          let next = range.location + range.length
          if next <= cursor { break }
          cursor = next
        }
        let lineCount = lineRanges.count
        for (lineIdx, lineRange) in lineRanges.enumerated() {
          let pStyle = NSMutableParagraphStyle()
          pStyle.minimumLineHeight = scaledLineHeight
          pStyle.maximumLineHeight = scaledLineHeight
          pStyle.paragraphSpacingBefore = (lineIdx == 0) ? spacingBefore : 0.0
          pStyle.paragraphSpacing = (lineIdx == lineCount - 1) ? endSpacing : 0.0
          if isBullet {
            pStyle.firstLineHeadIndent = (lineIdx == 0) ? 4.0 : 18.0
            pStyle.headIndent = 18.0
          }
          blockAttr.addAttribute(.paragraphStyle, value: pStyle, range: lineRange)
        }
      }

      attributed.append(blockAttr)
    }

    textView.tintColor = linkColor
    textView.linkTextAttributes = [
      .foregroundColor: linkColor,
      .underlineStyle: NSUnderlineStyle.single.rawValue
    ]
    textView.attributedText = attributed
    lastReportedHeight = -1
    updatePreferredHeight()
  }

  private func updatePreferredHeight() {
    let width = bounds.width
    guard width > 0 else { return }
    let fit = textView.sizeThatFits(CGSize(width: width, height: .greatestFiniteMagnitude))
    let targetHeight = ceil(max(fit.height, 1.0))
    if abs(targetHeight - lastReportedHeight) > 0.5 || abs(width - lastMeasuredWidth) > 0.5 {
      lastReportedHeight = targetHeight
      lastMeasuredWidth = width
      setStyleSize(nil, height: NSNumber(value: Double(targetHeight)))
    }
  }

  public func textView(
    _ textView: UITextView,
    primaryActionFor textItem: UITextItem,
    defaultAction: UIAction
  ) -> UIAction? {
    if case .link(let url) = textItem.content {
      return UIAction { [weak self] _ in
        self?.onLinkPress(["url": url.absoluteString])
      }
    }
    return defaultAction
  }

  fileprivate static func uiColor(argb: UInt32) -> UIColor {
    let a = CGFloat((argb >> 24) & 0xFF) / 255.0
    let r = CGFloat((argb >> 16) & 0xFF) / 255.0
    let g = CGFloat((argb >> 8) & 0xFF) / 255.0
    let b = CGFloat(argb & 0xFF) / 255.0
    return UIColor(red: r, green: g, blue: b, alpha: a)
  }

  private static func makeFont(family: String, size: CGFloat, bold: Bool, italic: Bool, textStyle: UIFont.TextStyle) -> UIFont {
    let base: UIFont
    if family == "mono" {
      base = UIFont.monospacedSystemFont(ofSize: size, weight: bold ? .bold : .regular)
    } else if family == "serif" {
      let baseDesc = UIFontDescriptor.preferredFontDescriptor(withTextStyle: .body).withDesign(.serif)
        ?? UIFont.systemFont(ofSize: size).fontDescriptor
      var traits = baseDesc.symbolicTraits
      if bold { traits.insert(.traitBold) } else { traits.remove(.traitBold) }
      if italic { traits.insert(.traitItalic) } else { traits.remove(.traitItalic) }
      let finalDesc = baseDesc.withSymbolicTraits(traits) ?? baseDesc
      base = UIFont(descriptor: finalDesc, size: size)
    } else {
      let sysFont = UIFont.systemFont(ofSize: size, weight: bold ? .bold : .regular)
      if italic, let desc = sysFont.fontDescriptor.withSymbolicTraits(sysFont.fontDescriptor.symbolicTraits.union(.traitItalic)) {
        base = UIFont(descriptor: desc, size: size)
      } else {
        base = sysFont
      }
    }
    return UIFontMetrics(forTextStyle: textStyle).scaledFont(for: base)
  }
}

public final class BleedrSymbolView: ExpoView {
  private let imageView = UIImageView()
  private var symbolName: String = ""
  private var symbolSize: CGFloat = 18.0
  private var symbolColor: UInt32 = 0xFF18181B

  public required init(appContext: AppContext? = nil) {
    super.init(appContext: appContext)
    backgroundColor = .clear
    isAccessibilityElement = false
    imageView.contentMode = .scaleAspectFit
    imageView.isAccessibilityElement = false
    addSubview(imageView)
  }

  public override func layoutSubviews() {
    super.layoutSubviews()
    imageView.frame = bounds
  }

  func setSymbolName(_ name: String) {
    guard name != symbolName else { return }
    symbolName = name
    refreshSymbol()
  }

  func setSymbolSize(_ size: CGFloat) {
    let clamped = max(size, 10.0)
    guard abs(clamped - symbolSize) > 0.1 else { return }
    symbolSize = clamped
    refreshSymbol()
  }

  func setSymbolColor(_ argb: UInt32) {
    guard argb != symbolColor else { return }
    symbolColor = argb
    imageView.tintColor = BleedrSelectableTextView.uiColor(argb: argb)
  }

  private func refreshSymbol() {
    guard !symbolName.isEmpty else {
      imageView.image = nil
      return
    }
    let config = UIImage.SymbolConfiguration(pointSize: symbolSize, weight: .semibold, scale: .medium)
    imageView.image = UIImage(systemName: symbolName, withConfiguration: config)
    imageView.tintColor = BleedrSelectableTextView.uiColor(argb: symbolColor)
  }
}
