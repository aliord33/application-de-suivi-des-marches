import Foundation

/// Mise en forme française des nombres, commune à la bannière et à l'interface.
public enum Format {
    private static let french = Locale(identifier: "fr_FR")

    public static func hourlyRate(_ value: Double) -> String { "\(Int(value.rounded())) €/h" }

    public static func euros(_ value: Double) -> String {
        String(format: "%.2f €", locale: french, value)
    }

    public static func km(_ value: Double) -> String {
        String(format: "%.1f km", locale: french, value)
    }

    public static func minutes(_ value: Int) -> String { "\(value) min" }

    public static func speed(_ value: Double) -> String { "\(Int(value.rounded())) km/h" }

    public static func percent(_ value: Double) -> String {
        value == value.rounded() ? "\(Int(value)) %" : String(format: "%.1f %%", locale: french, value)
    }
}
