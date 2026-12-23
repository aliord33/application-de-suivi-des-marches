import Foundation

enum DayPart {
    case rush, day, night

    init(_ date: Date, calendar: Calendar) {
        let hour = calendar.component(.hour, from: date)
        let isWeekday = (2...6).contains(calendar.component(.weekday, from: date))
        if hour >= 21 || hour < 6 {
            self = .night
        } else if isWeekday, (7..<10).contains(hour) || (16..<20).contains(hour) {
            self = .rush
        } else {
            self = .day
        }
    }
}

/// Estime ce qu'Uber n'affiche pas : la durée du trajet et le retour à vide. Sources : CALCULS.md.
/// Même calcul que `raccourci/ScoreCourse.js`, vérifié par `cas.json`.
enum DurationEstimator {
    private struct Speeds {
        let paris, suburb, road: Double
    }

    private static let motorwaySpeed = 95.0
    /// Détour et attente à chaque arrêt demandé par le client.
    private static let minutesPerStop = 3.0
    private static let ileDeFrance: Set = ["75", "77", "78", "91", "92", "93", "94", "95"]
    private static let outerSuburbs: Set = ["77", "78", "91", "95"]

    private static func speeds(at date: Date, calendar: Calendar) -> Speeds {
        switch DayPart(date, calendar: calendar) {
        case .rush: return Speeds(paris: 10, suburb: 17, road: 40)
        case .day: return Speeds(paris: 12, suburb: 22, road: 55)
        case .night: return Speeds(paris: 20, suburb: 28, road: 70)
        }
    }

    /// Départ et arrivée en ville, le reste sur route.
    static func tripMinutes(_ offer: RideOffer, at date: Date, calendar: Calendar, factor: Double) -> Int {
        let speeds = Self.speeds(at: date, calendar: calendar)
        func citySpeed(_ department: String?) -> Double { department == "75" ? speeds.paris : speeds.suburb }
        let km = offer.trip.km
        let staysInParis = offer.pickupDepartment == "75" && offer.dropoffDepartment == "75"
        let cityKm = min(km, staysInParis ? 8 : 5)

        // L'approche affichée par Uber tient compte du trafic du moment : elle corrige la vitesse au départ.
        var startSpeed = citySpeed(offer.pickupDepartment)
        if let minutes = offer.pickup.minutes, minutes >= 2, offer.pickup.km >= 0.5 {
            let observed = min(35, max(8, 60 * offer.pickup.km / Double(minutes)))
            startSpeed = (startSpeed + observed) / 2
        }
        let hours = cityKm * 0.6 / startSpeed + cityKm * 0.4 / citySpeed(offer.dropoffDepartment)
            + roadHours(km - cityKm, speed: speeds.road)
        let minutes = (hours * 60 + Double(offer.stops) * minutesPerStop) * factor
        return max(offer.minimumTripMinutes, Int(minutes.rounded()))
    }

    /// Kilomètres à vide probables pour retrouver des clients après la dépose.
    static func returnKm(_ offer: RideOffer) -> Double {
        guard let dropoff = offer.dropoffDepartment, !offer.goesToAirport,
              let pickup = offer.pickupDepartment, ileDeFrance.contains(pickup) else { return 0 }
        if !ileDeFrance.contains(dropoff) { return offer.trip.km * 0.7 }
        // Vers la grande couronne la demande est plus rare, sauf si la course y reste.
        return outerSuburbs.contains(dropoff) && !outerSuburbs.contains(pickup) ? 5 : 0
    }

    static func returnMinutes(_ km: Double, at date: Date, calendar: Calendar) -> Int {
        Int((60 * roadHours(km, speed: Self.speeds(at: date, calendar: calendar).road)).rounded())
    }

    private static func roadHours(_ km: Double, speed: Double) -> Double {
        min(km, 35) / speed + max(0, km - 35) / motorwaySpeed
    }
}
