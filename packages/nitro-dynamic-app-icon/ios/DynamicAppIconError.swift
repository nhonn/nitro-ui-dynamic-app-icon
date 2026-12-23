internal import Foundation

enum DynamicAppIconError: LocalizedError, CustomStringConvertible {
  case unsupported
  case iconNotFound(String)
  case changeFailed(any Error)

  // Nitro builds the JavaScript error message from `description`, not from `errorDescription`.
  var description: String {
    switch self {
    case .unsupported:
      return "This app does not support alternate icons."
    case .iconNotFound(let name):
      return "No alternate icon named \"\(name)\" is declared in CFBundleAlternateIcons."
    case .changeFailed(let error):
      return "The app icon could not be changed: \(error.localizedDescription)"
    }
  }

  var errorDescription: String? {
    return description
  }
}
