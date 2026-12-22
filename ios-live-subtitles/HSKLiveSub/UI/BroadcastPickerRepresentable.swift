import ReplayKit
import SwiftUI
import UIKit

/// SwiftUI wrapper around `RPSystemBroadcastPickerView` pre-targeted to `HSKLiveSubBroadcast`.
/// Uses the main app's bundle identifier + `.Broadcast` so renaming the bundle prefix works automatically.
struct BroadcastPickerButton: UIViewRepresentable {
    let isConnected: Bool

    func makeUIView(context: Context) -> BroadcastPickerContainerView {
        BroadcastPickerContainerView()
    }

    func updateUIView(_ uiView: BroadcastPickerContainerView, context: Context) {
        uiView.updateAppearance(isConnected: isConnected)
    }
}

final class BroadcastPickerContainerView: UIView {
    private let picker: RPSystemBroadcastPickerView
    private let label = UILabel()

    override init(frame: CGRect) {
        self.picker = RPSystemBroadcastPickerView(frame: .zero)
        super.init(frame: frame)

        let mainBundleID = Bundle.main.bundleIdentifier ?? "com.focusultamo.hsklivesub"
        picker.preferredExtension = "\(mainBundleID).Broadcast"
        picker.showsMicrophoneButton = false
        picker.translatesAutoresizingMaskIntoConstraints = false

        // Hide the tiny built-in ReplayKit glyph while keeping its internal UIButton tappable full-bleed.
        for subview in picker.subviews {
            if let button = subview as? UIButton {
                button.setImage(nil, for: .normal)
                button.setTitle(nil, for: .normal)
            }
        }

        layer.cornerRadius = 12
        clipsToBounds = true

        label.font = UIFont.systemFont(ofSize: 15, weight: .semibold)
        label.textColor = .white
        label.textAlignment = .center
        label.isUserInteractionEnabled = false
        label.translatesAutoresizingMaskIntoConstraints = false

        addSubview(label)
        addSubview(picker)

        NSLayoutConstraint.activate([
            label.leadingAnchor.constraint(equalTo: leadingAnchor, constant: 14),
            label.trailingAnchor.constraint(equalTo: trailingAnchor, constant: -14),
            label.topAnchor.constraint(equalTo: topAnchor, constant: 10),
            label.bottomAnchor.constraint(equalTo: bottomAnchor, constant: -10),
            picker.leadingAnchor.constraint(equalTo: leadingAnchor),
            picker.trailingAnchor.constraint(equalTo: trailingAnchor),
            picker.topAnchor.constraint(equalTo: topAnchor),
            picker.bottomAnchor.constraint(equalTo: bottomAnchor)
        ])

        updateAppearance(isConnected: false)
    }

    required init?(coder: NSCoder) {
        fatalError("init(coder:) has not been implemented")
    }

    func updateAppearance(isConnected: Bool) {
        if isConnected {
            backgroundColor = UIColor(red: 0.122, green: 0.431, blue: 0.353, alpha: 1.0) // Jade #1f6e5a
            label.text = "● กำลังดักฟังหน้าจอ (แตะเพื่อหยุด)"
        } else {
            backgroundColor = UIColor(red: 0.714, green: 0.227, blue: 0.180, alpha: 1.0) // Cinnabar #b63a2e
            label.text = "▶ เริ่มฟังเสียง/หน้าจอ Douyin"
        }
    }
}
