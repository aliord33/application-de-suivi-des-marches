import Foundation

/// Mise en forme française des nombres, commune à la bannière et à l'interface.
public enum Format {
    private static let french = Locale(identifier: "fr_FR")

    /// Arrondi au plus proche, la moitié vers le haut (13,975 → 13,98), comme dans le raccourci.
    private static func rounded(_ value: Double, to unit: Double) -> Double {
        (value * unit + 0.5 + 1e-7).rounded(.down) / unit
    }

    public static func hourlyRate(_ value: Double) -> String { "\(Int(value.rounded())) €/h" }

    public static func euros(_ value: Double) -> String {
        String(format: "%.2f €", locale: french, rounded(value, to: 100))
    }

    public static func perKm(_ value: Double) -> String { "\(euros(value))/km" }

    public static func km(_ value: Double) -> String {
        String(format: "%.1f km", locale: french, rounded(value, to: 10))
    }

    public static func minutes(_ value: Int) -> String { "\(value) min" }

    public static func percent(_ value: Double) -> String {
        value == value.rounded() ? "\(Int(value)) %" : String(format: "%.1f %%", locale: french, value)
    }
}
