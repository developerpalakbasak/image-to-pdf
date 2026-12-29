import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { View, useColorScheme } from 'react-native';

import { Colors } from '@/constants/theme';

SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  const colorScheme = useColorScheme();
  const isDark = colorScheme === 'dark';
  const palette = isDark ? Colors.dark : Colors.light;

  useEffect(() => {
    SplashScreen.hideAsync().catch(() => {});
  }, []);

  return (
    <ThemeProvider value={isDark ? DarkTheme : DefaultTheme}>
      <StatusBar style={isDark ? 'light' : 'dark'} />
      <View style={{ flex: 1, backgroundColor: palette.background }}>
        <Stack
          screenOptions={{
            headerStyle: { backgroundColor: palette.background },
            headerTintColor: palette.text,
            headerTitleStyle: { fontWeight: '700' },
            headerShadowVisible: false,
            contentStyle: { backgroundColor: palette.background },
          }}>
          <Stack.Screen
            name="index"
            options={{ title: 'Image to PDF', headerShown: false }}
          />
          <Stack.Screen
            name="image-to-pdf"
            options={{ title: 'Images to PDF' }}
          />
          <Stack.Screen
            name="merge-pdf"
            options={{ title: 'Merge PDFs' }}
          />
          <Stack.Screen
            name="result"
            options={{ title: 'Export Result' }}
          />
        </Stack>
      </View>
    </ThemeProvider>
  );
}
