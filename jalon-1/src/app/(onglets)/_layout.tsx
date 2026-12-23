import Tabs from 'expo-router/js-tabs';
import { BarreOnglets } from '../../ui/BarreOnglets';
import { C } from '../../ui/theme';

export default function Onglets() {
  return (
    <Tabs
      tabBar={(p) => <BarreOnglets {...p} />}
      screenOptions={{ headerShown: false, sceneStyle: { backgroundColor: C.fond }, animation: 'fade' }}
    >
      <Tabs.Screen name="index" />
      <Tabs.Screen name="actions" />
      <Tabs.Screen name="matieres" />
      <Tabs.Screen name="cryptos" />
      <Tabs.Screen name="agenda" />
    </Tabs>
  );
}
