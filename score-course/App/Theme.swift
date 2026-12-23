import ScoreCore
import SwiftUI

enum Theme {
    static let green = Color(hex: 0x34C759)
    static let orange = Color(hex: 0xFF9500)
    static let red = Color(hex: 0xFF3B30)
    static let blue = Color(hex: 0x007AFF)
    /// #F2F2F7 en clair, #000000 en sombre.
    static let background = Color(uiColor: .systemGroupedBackground)
    static let card = Color(uiColor: .secondarySystemGroupedBackground)
}

extension Color {
    init(hex: UInt32) {
        self.init(
            red: Double(hex >> 16 & 0xFF) / 255,
            green: Double(hex >> 8 & 0xFF) / 255,
            blue: Double(hex & 0xFF) / 255
        )
    }
}

extension Level {
    var color: Color {
        switch self {
        case .green: return Theme.green
        case .orange: return Theme.orange
        case .red: return Theme.red
        }
    }

    var label: String {
        switch self {
        case .green: return "Rentable"
        case .orange: return "Moyen"
        case .red: return "Peu rentable"
        }
    }
}

struct Dot: View {
    let color: Color
    var size: CGFloat = 14

    var body: some View {
        Circle().fill(color).frame(width: size, height: size)
    }
}

extension View {
    func card() -> some View {
        padding(20)
            .frame(maxWidth: .infinity, alignment: .leading)
            .background(Theme.card, in: RoundedRectangle(cornerRadius: 20, style: .continuous))
    }
}
