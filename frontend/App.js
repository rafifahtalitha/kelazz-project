import React, { useEffect } from 'react';
import { StatusBar } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { AuthProvider } from './src/context/AuthContext';
import { MateriProvider } from './src/context/MateriContext';
import AppNavigator from './src/navigation/AppNavigator';
import { ensureDefaultChannel, registerPushToken, pasangNotificationListener } from './src/utils/notificationHelper';

export default function App() {
  useEffect(() => {
    // Buat channel (aman di semua runtime) dan dapatkan token push
    ensureDefaultChannel();
    registerPushToken();
    const unsub = pasangNotificationListener((data) => {
      console.log('[App] Notifikasi diklik dengan data payload:', data);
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
