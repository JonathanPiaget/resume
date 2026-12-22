// Usage: webkit-print <url> <out.pdf> [A4|Letter]
// Prints one page through the system WebKit, the engine Safari uses (build it first, see SKILL.md).
import AppKit
import WebKit

let arguments = CommandLine.arguments
guard arguments.count >= 3 else {
  FileHandle.standardError.write("Usage: webkit-print <url> <out.pdf> [A4|Letter]\n".data(using: .utf8)!)
  exit(2)
}
let url = URL(string: arguments[1])!
let output = URL(fileURLWithPath: arguments[2])
let isLetter = arguments.count > 3 && arguments[3] == "Letter"
let paperPoints = isLetter ? NSSize(width: 612, height: 792) : NSSize(width: 595, height: 842)

final class Printer: NSObject {
  let window = NSWindow(
    contentRect: NSRect(x: 0, y: 0, width: 1280, height: 900),
    styleMask: [.titled], backing: .buffered, defer: false)
  let webView = WKWebView(frame: NSRect(x: 0, y: 0, width: 1280, height: 900))

  func start() {
    window.contentView = webView
    webView.load(URLRequest(url: url))
    // A fixed wait: the deferred analytics script can keep the load event from firing.
    DispatchQueue.main.asyncAfter(deadline: .now() + 6) { self.printPage() }
  }

  func printPage() {
    let info = NSPrintInfo()
    info.paperSize = paperPoints
    // Zero margins leave the page's own @page margin in charge.
    info.topMargin = 0
    info.bottomMargin = 0
    info.leftMargin = 0
    info.rightMargin = 0
    info.jobDisposition = .save
    info.dictionary()[NSPrintInfo.AttributeKey.jobSavingURL] = output
    let operation = webView.printOperation(with: info)
    operation.showsPrintPanel = false
    operation.showsProgressPanel = false
    operation.view?.frame = NSRect(origin: .zero, size: paperPoints)
    operation.runModal(for: window, delegate: self, didRun: #selector(finish), contextInfo: nil)
  }

  @objc func finish() { exit(0) }
}

let app = NSApplication.shared
app.setActivationPolicy(.prohibited)
let printer = Printer()
printer.start()
DispatchQueue.main.asyncAfter(deadline: .now() + 40) {
  FileHandle.standardError.write("The print never finished\n".data(using: .utf8)!)
  exit(1)
}
app.run()
