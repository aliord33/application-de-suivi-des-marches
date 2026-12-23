import ScoreCore
import SwiftUI

struct SettingsView: View {
    @EnvironmentObject private var model: AppModel

    var body: some View {
        ScrollView {
            VStack(spacing: 16) {
                SettingCard(title: "Coût par km", note: "Énergie, entretien, pneus.", value: Format.euros(model.settings.costPerKm)) {
                    Stepper("Coût par km", value: $model.settings.costPerKm, in: 0...2, step: 0.01)
                }
                SettingCard(
                    title: "Attente entre deux offres",
                    note: "Plus elle est longue, moins il faut refuser.",
                    value: "\(model.settings.waitMinutes.formatted()) min"
                ) {
                    Stepper("Attente entre deux offres", value: $model.settings.waitMinutes, in: 0...60, step: 0.5)
                }
                SettingCard(title: "Marge fixe", value: Format.minutes(model.settings.fixedMarginMinutes)) {
                    Stepper("Marge fixe", value: $model.settings.fixedMarginMinutes, in: 0...30)
                }
                SettingCard(
                    title: "Durée des trajets",
                    note: "Uber ne l'affiche pas : elle est estimée. Augmentez si vos trajets durent plus.",
                    value: Format.percent(model.settings.durationFactor * 100)
                ) {
                    Stepper("Durée des trajets", value: $model.settings.durationFactor, in: 0.5...2, step: 0.05)
                }
                SettingCard(title: "Cotisations", note: "21,7 % en micro-entreprise.", value: Format.percent(model.settings.contributionsPercent)) {
                    Stepper("Cotisations", value: $model.settings.contributionsPercent, in: 0...60, step: 0.1)
                }
                SettingCard(
                    title: "Commission",
                    note: "Ignorée si Uber affiche « Montant net de frais ».",
                    value: Format.percent(model.settings.commissionPercent)
                ) {
                    Stepper("Commission", value: $model.settings.commissionPercent, in: 0...100, step: 0.5)
                }
                SettingCard(title: "Objectif ⭐️ horaire", value: Format.hourlyRate(model.settings.targetHourlyRate)) {
                    Stepper("Objectif horaire", value: $model.settings.targetHourlyRate, in: 0...100, step: 1)
                }
                SettingCard(
                    title: "Objectif ⭐️ par minute de trajet",
                    note: "Le plus exigeant des deux objectifs s'applique.",
                    value: "\(Format.euros(model.settings.targetPerTripMinute))/min"
                ) {
                    Stepper("Objectif par minute", value: $model.settings.targetPerTripMinute, in: 0...5, step: 0.05)
                }
                Button(action: model.testBanner) {
                    Text("Tester la bannière").font(.headline).frame(maxWidth: .infinity)
                }
                .card()
            }
            .padding(16)
        }
        .background(Theme.background)
        .navigationTitle("Réglages")
    }
}

private struct SettingCard<Control: View>: View {
    let title: String
    var note: String?
    let value: String
    @ViewBuilder let control: Control

    var body: some View {
        HStack {
            VStack(alignment: .leading, spacing: 2) {
                Text(title).foregroundStyle(.secondary)
                Text(value).font(.system(size: 34, weight: .bold))
                if let note { Text(note).font(.footnote).foregroundStyle(.secondary) }
            }
            Spacer()
            control.labelsHidden()
        }
        .card()
    }
}
