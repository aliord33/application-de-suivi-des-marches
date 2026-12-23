import ReplayKit
import SwiftUI

/// Bouton système de diffusion d'écran, seul moyen autorisé par iOS de démarrer ou d'arrêter la lecture.
/// Il est rendu transparent, pour se poser sur l'habillage de l'appli.
struct BroadcastButton: UIViewRepresentable {
    let label: String

    func makeUIView(context: Context) -> PickerContainer { PickerContainer() }

    func updateUIView(_ view: PickerContainer, context: Context) {
        view.button?.accessibilityLabel = label
    }

    final class PickerContainer: UIView {
        private let picker = RPSystemBroadcastPickerView()

        var button: UIButton? { picker.subviews.compactMap { $0 as? UIButton }.first }

        init() {
            super.init(frame: .zero)
            picker.preferredExtension = Bundle.main.bundleIdentifier.map { "\($0).broadcast" }
            picker.showsMicrophoneButton = false
            button?.setImage(nil, for: .normal)
            addSubview(picker)
        }

        @available(*, unavailable)
        required init?(coder: NSCoder) { fatalError("init(coder:) non utilisé") }

        override func layoutSubviews() {
            super.layoutSubviews()
            picker.frame = bounds
            button?.frame = picker.bounds
        }
    }
}
