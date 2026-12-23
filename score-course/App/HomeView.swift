import ScoreCore
import SwiftUI

struct HomeView: View {
    @EnvironmentObject private var model: AppModel
    @State private var measuredRide: RideRecord?
    @State private var minutesText = ""
    @State private var showsSettings = ProcessInfo.processInfo.arguments.contains("-settings")

    var body: some View {
        NavigationStack {
            ScrollView {
                VStack(spacing: 16) {
                    if !model.notificationsAllowed { permissionCard }
                    ReadingCard(isReading: model.isReading)
                    if let last = model.history.first {
                        LastRideCard(record: last)
                        historyCard
                    } else {
                        emptyCard
                    }
                }
                .padding(16)
            }
            .background(Theme.background)
            .navigationTitle("Score Course")
            .toolbar {
                Button { showsSettings = true } label: { Image(systemName: "gearshape.fill") }
                    .accessibilityLabel("Réglages")
            }
            .navigationDestination(isPresented: $showsSettings) { SettingsView() }
        }
        .alert("Durée réelle du trajet", isPresented: Binding(
            get: { measuredRide != nil },
            set: { if !$0 { measuredRide = nil } }
        ), presenting: measuredRide) { record in
            TextField("minutes", text: $minutesText).keyboardType(.numberPad)
            Button("Enregistrer") {
                if let minutes = Int(minutesText), (1...600).contains(minutes) {
                    model.setActualTripMinutes(minutes, for: record)
                }
            }
            Button("Annuler", role: .cancel) {}
        } message: { _ in
            Text("En minutes, client à bord, sans l'approche.")
        }
        .task { await model.watchStore() }
    }

    private var permissionCard: some View {
        VStack(alignment: .leading, spacing: 12) {
            Text("Autorisez les notifications").font(.title3.bold())
            Text("Le score s'affiche en haut de l'écran, par-dessus Uber.").foregroundStyle(.secondary)
            Button(action: model.requestNotifications) {
                Text("Autoriser").font(.headline).frame(maxWidth: .infinity).padding(.vertical, 6)
            }
            .buttonStyle(.borderedProminent)
        }
        .card()
    }

    private var emptyCard: some View {
        VStack(alignment: .leading, spacing: 6) {
            Text("Aucune course").font(.title3.bold())
            Text("Démarrez la lecture, puis ouvrez Uber Driver.").foregroundStyle(.secondary)
        }
        .card()
    }

    private var historyCard: some View {
        VStack(alignment: .leading, spacing: 0) {
            Text("Historique").font(.title3.bold())
            Text("Touchez une course faite pour saisir sa durée réelle.")
                .font(.footnote).foregroundStyle(.secondary).padding(.bottom, 8)
            ForEach(model.history) { record in
                Button {
                    minutesText = ""
                    measuredRide = record
                } label: {
                    HistoryRow(record: record, isMeasured: model.measures.contains { $0.rideID == record.id })
                }
                .buttonStyle(.plain)
                .disabled(!record.score.isEstimated)
                if record.id != model.history.last?.id { Divider() }
            }
        }
        .card()
    }
}

private struct ReadingCard: View {
    let isReading: Bool

    var body: some View {
        VStack(alignment: .leading, spacing: 14) {
            HStack(spacing: 10) {
                Dot(color: isReading ? Theme.green : Color(uiColor: .systemGray3))
                Text(isReading ? "Lecture active" : "Lecture arrêtée").font(.title3.bold())
            }
            Text(isReading ? "Arrêter" : "Démarrer la lecture")
                .font(.headline)
                .foregroundStyle(.white)
                .frame(maxWidth: .infinity)
                .frame(height: 50)
                .background(isReading ? Theme.red : Theme.blue, in: RoundedRectangle(cornerRadius: 14, style: .continuous))
                .accessibilityHidden(true)
                .overlay { BroadcastButton(label: isReading ? "Arrêter la lecture" : "Démarrer la lecture") }
        }
        .card()
    }
}

private struct LastRideCard: View {
    let record: RideRecord

    var body: some View {
        let score = record.score
        VStack(alignment: .leading, spacing: 6) {
            HStack(spacing: 8) {
                Dot(color: score.level.color, size: 18)
                Text(score.level.label + (score.meetsTarget ? " ⭐️" : "")).font(.headline)
                Spacer()
                Text(record.date, style: .time).foregroundStyle(.secondary)
            }
            Text(Format.euros(score.net))
                .font(.system(size: 72, weight: .bold))
                .minimumScaleFactor(0.5)
                .lineLimit(1)
            Text(BannerContent(score: score).details).font(.title3.weight(.semibold))
            Text("Course à \(Format.euros(score.price)) · \(Format.km(score.km)) · marché \(Format.hourlyRate(score.marketRate))")
                .foregroundStyle(.secondary)
        }
        .card()
        .accessibilityElement(children: .combine)
    }
}

private struct HistoryRow: View {
    let record: RideRecord
    let isMeasured: Bool

    var body: some View {
        let score = record.score
        HStack(spacing: 12) {
            Dot(color: score.level.color)
            VStack(alignment: .leading, spacing: 2) {
                Text(Format.euros(score.price) + (isMeasured ? " ✓" : "")).font(.headline)
                Text("\(Format.euros(score.net)) net").font(.subheadline).foregroundStyle(.secondary)
            }
            Spacer()
            Text(Format.hourlyRate(score.hourlyRate)).font(.title2.bold())
        }
        .padding(.vertical, 10)
        .contentShape(Rectangle())
        .accessibilityElement(children: .combine)
        .accessibilityValue(score.level.label)
    }
}
