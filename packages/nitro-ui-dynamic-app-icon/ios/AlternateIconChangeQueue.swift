internal import Foundation
internal import NitroModules
internal import UIKit

/// Applies icon changes one at a time, in the order they were requested.
///
/// `UIApplication.alternateIconName` only reflects a change once UIKit has completed it, so a request
/// can only be compared against the active icon after every earlier request has finished.
@MainActor
final class AlternateIconChangeQueue {
  static let shared = AlternateIconChangeQueue()

  private var pendingChanges: [(name: String?, promise: any Promise<Void>)] = []
  private var isApplyingChange = false

  /// Requests the given alternate icon, or the default icon if `name` is `nil`.
  func enqueue(name: String?) -> any Promise<Void> {
    let promise = Promise_void.pending()
    pendingChanges.append((name, promise))
    applyPendingChanges()
    return promise
  }

  private func applyPendingChanges() {
    while !isApplyingChange, !pendingChanges.isEmpty {
      let (name, promise) = pendingChanges.removeFirst()
      if UIApplication.shared.alternateIconName == name {
        promise.resolve()
      } else {
        apply(name: name, promise: promise)
      }
    }
  }

  private func apply(name: String?, promise: any Promise<Void>) {
    isApplyingChange = true
    // UIKit calls the completion handler on an arbitrary queue, so it must not inherit the main actor.
    UIApplication.shared.setAlternateIconName(name) { @Sendable error in
      DispatchQueue.main.async {
        self.isApplyingChange = false
        if let error {
          promise.reject(error: DynamicAppIconError.changeFailed(error))
        } else {
          promise.resolve()
        }
        self.applyPendingChanges()
      }
    }
  }
}
