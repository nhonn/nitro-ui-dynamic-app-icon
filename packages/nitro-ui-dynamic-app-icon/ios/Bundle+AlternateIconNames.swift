internal import Foundation
internal import UIKit

extension Bundle {
  /// The sorted names of all alternate icons declared in the Info.plist for the current device.
  @MainActor
  var alternateIconNames: [String] {
    let genericIcons = infoDictionary?["CFBundleIcons"]
    let padIcons = infoDictionary?["CFBundleIcons~ipad"]
    // On iPad, the iPad-specific entry replaces the generic one entirely, even if it declares no alternates.
    let isPad = UIDevice.current.userInterfaceIdiom == .pad
    let icons = (isPad ? padIcons ?? genericIcons : genericIcons) as? [String: Any]
    let alternateIcons = icons?["CFBundleAlternateIcons"] as? [String: Any]
    return alternateIcons?.keys.sorted() ?? []
  }
}
