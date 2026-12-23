internal import Foundation
internal import NitroModules
internal import UIKit

/// Runs `body` on the main thread and returns its result.
///
/// NitroUI runs JavaScript on the main thread, so `body` normally runs in place. A call from any other
/// thread waits for the main thread instead of crashing.
private func onMainThread<T: Sendable>(_ body: @MainActor () -> T) -> T {
  if Thread.isMainThread {
    return MainActor.assumeIsolated(body)
  }
  return DispatchQueue.main.sync { MainActor.assumeIsolated(body) }
}

final class HybridDynamicAppIcon: HybridDynamicAppIconSpec {
  static var isSupported: Bool {
    return onMainThread { UIApplication.shared.supportsAlternateIcons }
  }

  static func getAvailableIcons() throws -> [String] {
    return onMainThread { Bundle.main.alternateIconNames }
  }

  static func getCurrentIcon() throws -> String? {
    return onMainThread { UIApplication.shared.alternateIconName }
  }

  static func setIcon(name: String, options: SetIconOptions?) throws -> any Promise<Void> {
    return onMainThread {
      guard UIApplication.shared.supportsAlternateIcons else {
        return .rejected(with: DynamicAppIconError.unsupported)
      }
      guard !name.isEmpty, Bundle.main.alternateIconNames.contains(name) else {
        return .rejected(with: DynamicAppIconError.iconNotFound(name))
      }
      return AlternateIconChangeQueue.shared.enqueue(name: name)
    }
  }

  static func resetIcon(options: SetIconOptions?) throws -> any Promise<Void> {
    return onMainThread {
      guard UIApplication.shared.supportsAlternateIcons else {
        return .rejected(with: DynamicAppIconError.unsupported)
      }
      return AlternateIconChangeQueue.shared.enqueue(name: nil)
    }
  }
}
