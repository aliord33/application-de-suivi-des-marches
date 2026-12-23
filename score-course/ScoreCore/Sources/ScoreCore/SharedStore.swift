import Foundation

public struct RideRecord: Codable, Equatable, Identifiable {
    public let id: UUID
    public let date: Date
    public let score: RideScore

    public init(date: Date, score: RideScore) {
        id = UUID()
        self.date = date
        self.score = score
    }
}

/// Réglages, historique et état de la lecture, partagés entre l'appli et l'extension.
/// Tout reste dans le conteneur de l'App Group, sur l'appareil.
public final class SharedStore {
    public static let appGroup = "group.fr.scorecourse"
    public static let historyLimit = 20

    /// L'extension signale qu'elle vit à chaque lecture ; au-delà de ce délai, on la considère arrêtée
    /// (iOS peut la tuer sans prévenir).
    private static let heartbeatTimeout: TimeInterval = 10

    private enum Key {
        static let settings = "settings"
        static let history = "history"
        static let seenOffers = "seenOffers"
        static let measures = "measures"
        static let heartbeat = "heartbeat"
    }

    private let defaults: UserDefaults

    /// AltStore renomme le groupe à l'installation et indique le nouveau nom dans Info.plist.
    public static var installedGroup: String {
        (Bundle.main.object(forInfoDictionaryKey: "ALTAppGroups") as? [String])?.first ?? appGroup
    }

    public init(defaults: UserDefaults? = UserDefaults(suiteName: SharedStore.installedGroup)) {
        self.defaults = defaults ?? .standard
    }

    public var settings: RideSettings {
        get { read(Key.settings) ?? RideSettings() }
        set { write(newValue, Key.settings) }
    }

    /// Du plus récent au plus ancien.
    public private(set) var history: [RideRecord] {
        get { read(Key.history) ?? [] }
        set { write(newValue, Key.history) }
    }

    /// Offres du dernier mois, qui servent à la référence du marché.
    public private(set) var seenOffers: [SeenOffer] {
        get { read(Key.seenOffers) ?? [] }
        set { write(newValue, Key.seenOffers) }
    }

    /// Durées réelles saisies, les 50 dernières.
    public private(set) var measures: [TripMeasure] {
        get { read(Key.measures) ?? [] }
        set { write(newValue, Key.measures) }
    }

    public func setActualTripMinutes(_ minutes: Int, for record: RideRecord) {
        let measure = TripMeasure(rideID: record.id, estimated: record.score.rawTripMinutes, actual: minutes)
        measures = Array((measures.filter { $0.rideID != record.id } + [measure]).suffix(50))
    }

    public func add(_ record: RideRecord) {
        history = Array(([record] + history).prefix(Self.historyLimit))
        let oldest = record.date.addingTimeInterval(-30 * 24 * 3600)
        let seen = SeenOffer(date: record.date, net: record.score.net, minutes: record.score.minutes)
        seenOffers = Array((seenOffers.filter { $0.date > oldest } + [seen]).suffix(200))
    }

    public func markReading(at date: Date?) {
        defaults.set(date, forKey: Key.heartbeat)
    }

    public func isReading(at date: Date) -> Bool {
        guard let last = defaults.object(forKey: Key.heartbeat) as? Date else { return false }
        return date.timeIntervalSince(last) < Self.heartbeatTimeout
    }

    private func read<T: Decodable>(_ key: String) -> T? {
        defaults.data(forKey: key).flatMap { try? JSONDecoder().decode(T.self, from: $0) }
    }

    private func write<T: Encodable>(_ value: T, _ key: String) {
        defaults.set(try? JSONEncoder().encode(value), forKey: key)
    }
}
