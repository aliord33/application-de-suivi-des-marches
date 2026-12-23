import { DMSans_400Regular, DMSans_500Medium, DMSans_700Bold, useFonts } from '@expo-google-fonts/dm-sans';
import { DarkTheme, Stack, ThemeProvider } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { Magasin } from '../store/Magasin';
import { C, POLICE } from '../ui/theme';

const theme = { ...DarkTheme, colors: { ...DarkTheme.colors, background: C.fond, card: C.carte, text: C.texte, border: C.separateur, primary: C.texte } };

export default function Racine() {
  const [polices] = useFonts({ DMSans_400Regular, DMSans_500Medium, DMSans_700Bold });
  if (!polices) return <View style={{ flex: 1, backgroundColor: C.fond }} />;
  const feuille = {
    presentation: 'formSheet' as const,
    sheetAllowedDetents: [0.75, 1] as number[],
    sheetGrabberVisible: true,
    headerShown: true,
    headerStyle: { backgroundColor: C.carte },
    headerTitleStyle: { fontFamily: POLICE.gras, color: C.texte },
    contentStyle: { backgroundColor: C.carte },
  };
  return (
    <SafeAreaProvider>
      <ThemeProvider value={theme}>
        <Magasin>
          <StatusBar style="light" />
          <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: C.fond } }}>
            <Stack.Screen name="(onglets)" />
            <Stack.Screen name="nouvelle-tache" options={{ ...feuille, title: 'Nouvelle tâche' }} />
            <Stack.Screen name="nouvel-evenement" options={{ ...feuille, title: 'Nouveau rendez-vous' }} />
            <Stack.Screen name="prix-manuel" options={{ ...feuille, sheetAllowedDetents: [0.5, 1], title: 'Prix manuel' }} />
            <Stack.Screen name="reglages" options={{ ...feuille, sheetAllowedDetents: [1], title: 'Réglages' }} />
          </Stack>
        </Magasin>
      </ThemeProvider>
    </SafeAreaProvider>
  );
}
