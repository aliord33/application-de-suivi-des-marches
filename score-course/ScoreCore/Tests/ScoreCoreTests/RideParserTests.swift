import XCTest
@testable import ScoreCore

final class RideParserTests: XCTestCase {
    func testDeuxMotifsApprochePuisTrajet() {
        XCTAssertEqual(
            RideParser.parse("Nouvelle course : 14,20 € · 3 min (1,2 km) · Trajet 12 min (6,4 km)"),
            RideOffer(price: 14.20, pickup: Leg(minutes: 3, km: 1.2), trip: Leg(minutes: 12, km: 6.4))
        )
        XCTAssertEqual(
            RideParser.parse("Demande de course 22,90 € · 5 min (2,0 km) puis 25 min (13,8 km)"),
            RideOffer(price: 22.90, pickup: Leg(minutes: 5, km: 2), trip: Leg(minutes: 25, km: 13.8))
        )
    }

    func testUnSeulMotifEstLeTrajet() {
        XCTAssertEqual(
            RideParser.parse("Course 8 € · 10 min (4 km)"),
            RideOffer(price: 8, pickup: .none, trip: Leg(minutes: 10, km: 4))
        )
    }

    func testSansPrixOuSansTrajet() {
        XCTAssertNil(RideParser.parse("Nouvelle course · 3 min (1,2 km) · Trajet 12 min (6,4 km)"))
        XCTAssertNil(RideParser.parse("Vous avez gagné 120,50 € cette semaine"))
        XCTAssertNil(RideParser.parse(""))
    }

    func testDecimalesEtEspacesInsecables() {
        let expected = RideOffer(price: 9.75, pickup: .none, trip: Leg(minutes: 7, km: 3.25))
        XCTAssertEqual(RideParser.parse("9,75 € 7 min 3,25 km"), expected)
        XCTAssertEqual(RideParser.parse("9.75€ 7min (3.25km)"), expected)
        XCTAssertEqual(RideParser.parse("9,75\u{00A0}€ 7\u{202F}min (3,25\u{00A0}km)"), expected)
    }

    func testTrajetDePlusDUneHeure() {
        XCTAssertEqual(
            RideParser.parse("80 € · 5 min (2 km) · 1 h 05 min (60 km)"),
            RideOffer(price: 80, pickup: Leg(minutes: 5, km: 2), trip: Leg(minutes: 65, km: 60))
        )
    }
}
