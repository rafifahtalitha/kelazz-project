// notificationHelper.js – utilities for Expo notifications
// -----------------------------------------------------------
// Semua fungsi di sini aman dijalankan di Expo Go maupun Development Build.
// Jika modul native tidak tersedia (Expo Go), fungsi akan mengembalikan null
// tanpa menyebabkan crash.

import * as Notifications from 'expo-notifications';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';

/**
 * Buat Android notification channel default.
 * Di Expo Go, modul native tidak tersedia sehingga fungsi ini di-skip.
 */
export async function ensureDefaultChannel() {
  if (Platform.OS !== 'android') return;
  if (typeof Notifications.setNotificationChannelAsync !== 'function') return;
  try {
    await Notifications.setNotificationChannelAsync('default', {
      name: 'Default',
      importance: Notifications.AndroidImportance?.DEFAULT ?? 3,
      vibrationPattern: [0, 250, 250, 250],
      lightColor: '#FF231F7C',
    });
  } catch (e) {
    // Expo Go melempar NullPointerException – abaikan saja
    console.warn('[Notif] Gagal membuat channel (normal di Expo Go):', e?.message);
  }
}

/**
 * Daftarkan push token Expo.
 * Mengembalikan token string, atau null jika izin ditolak / API tidak tersedia.
 */
export async function registerPushToken() {
  // Guard: semua fungsi yang dibutuhkan harus ada
  if (
    typeof Notifications.getPermissionsAsync !== 'function' ||
    typeof Notifications.requestPermissionsAsync !== 'function' ||
    typeof Notifications.getExpoPushTokenAsync !== 'function'
  ) {
    console.warn('[Notif] Notifications API tidak tersedia (normal di Expo Go)');
    return null;
  }
  try {
    const { status: existingStatus } = await Notifications.getPermissionsAsync();
    let finalStatus = existingStatus;
    if (existingStatus !== 'granted') {
      const { status } = await Notifications.requestPermissionsAsync();
      finalStatus = status;
    }
    if (finalStatus !== 'granted') {
      console.warn('[Notif] Izin notifikasi tidak diberikan');
      return null;
    }
    const tokenData = await Notifications.getExpoPushTokenAsync();
    const token = tokenData?.data;
    if (!token) {
      console.warn('[Notif] Token tidak tersedia (normal di Expo Go)');
      return null;
    }
    await AsyncStorage.setItem('expoPushToken', token).catch(() => {});
    console.log('[Notif] Got token:', token);

    // Otomatis kirim token ke backend agar HP ini bisa menerima notifikasi push
    try {
      const apiClient = (await import('../api/client')).default;
      await apiClient.post('/api/notifications/token', {
        expo_push_token: token,
      });
      console.log('[Notif] Berhasil mendaftarkan push token ke backend database');
    } catch (apiErr) {
      console.log('[Notif] Kirim token ke backend ditunda/gagal:', apiErr?.message);
    }

    return token;
  } catch (e) {
    console.warn('[Notif] Error mendapatkan push token (normal di Expo Go):', e?.message);
    return null;
  }
}

/**
 * Alias untuk kompatibilitas dengan AuthContext.js
 */
export const daftarkanPushToken = registerPushToken;

/**
 * Pasang listener ketika user mengetuk notifikasi.
 * Mengembalikan fungsi unsubscribe, atau fungsi kosong jika API tidak tersedia.
 */
export function pasangNotificationListener(callback) {
  // Guard: cek dulu apakah fungsi listener tersedia
  if (typeof Notifications.addNotificationResponseReceivedListener !== 'function') {
    console.warn('[Notif] addNotificationResponseReceivedListener tidak tersedia (normal di Expo Go)');
    return () => {}; // kembalikan no-op agar caller tidak crash
  }
  try {
    const subscription = Notifications.addNotificationResponseReceivedListener((response) => {
      const data = response?.notification?.request?.content?.data || {};
      if (typeof callback === 'function') callback(data);
    });
    // Expo mengembalikan subscription object – bungkus ke fungsi agar caller bisa unsubscribe
    return () => {
      try {
        subscription?.remove?.();
      } catch (_) {}
    };
  } catch (e) {
    console.warn('[Notif] Gagal pasang listener:', e?.message);
    return () => {};
  }
}
