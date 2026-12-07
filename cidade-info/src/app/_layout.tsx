import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { cores } from '../theme/tema';

export default function RootLayout() {
  return (
    <>
      <StatusBar style="dark" />
      <Stack
        screenOptions={{
          headerTintColor: cores.primaria,
          headerStyle: { backgroundColor: cores.fundo },
          headerTitleStyle: { fontWeight: '700', color: cores.texto },
          headerShadowVisible: false,
          contentStyle: { backgroundColor: cores.fundo },
        }}
      >
        <Stack.Screen name="index" options={{ headerShown: false }} />
        <Stack.Screen name="resultado" options={{ title: 'Cidade' }} />
      </Stack>
    </>
  );
}
