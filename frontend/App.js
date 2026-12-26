import React, { useEffect } from 'react';
import { StatusBar } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { AuthProvider } from './src/context/AuthContext';
import { MateriProvider } from './src/context/MateriContext';
import AppNavigator, { navigateFromOutside } from './src/navigation/AppNavigator';
import {
  configureForegroundNotifications,
  ensureDefaultChannel,
  registerPushToken,
  pasangNotificationListener,
} from './src/utils/notificationHelper';

export default function App() {
  useEffect(() => {
    // Buat channel (aman di semua runtime) dan dapatkan token push
    configureForegroundNotifications();
    ensureDefaultChannel();
    registerPushToken();
    const unsub = pasangNotificationListener((data) => {
      if (data?.screen === 'LiveQuizJoin' || data?.screen === 'LobbyKuisScreen' || data?.kode_game || data?.id_undangan) {
        navigateFromOutside('LiveQuizJoin', {
          kode_game: data.kode_game,
          id_undangan: data.id_undangan,
        });
      }
    });
    return () => {
      if (typeof unsub === 'function') unsub();
    };
  }, []);

  return (
    <SafeAreaProvider>
      <AuthProvider>
        <MateriProvider>
          <StatusBar barStyle="dark-content" backgroundColor="#F8FAFC" />
          <AppNavigator />
        </MateriProvider>
      </AuthProvider>
    </SafeAreaProvider>
  );
}
