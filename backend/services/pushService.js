import { pool } from '../db.js';

/**
 * Mengirim notifikasi push tunggal ke Expo Push Service
 * @param {string} expoPushToken - Format: ExponentPushToken[...]
 * @param {Object} pesan - { title: string, body: string, data?: Object }
 */
export async function kirimExpoPush(expoPushToken, { title, body, data = {} }) {
  if (!expoPushToken || (!expoPushToken.startsWith('ExponentPushToken[') && !expoPushToken.startsWith('ExpoPushToken['))) {
    console.warn('[PushService] Token tidak valid atau format bukan Expo:', expoPushToken);
    return null;
  }

  try {
    const response = await fetch('https://exp.host/--/api/v2/push/send', {
      method: 'POST',
      headers: {
        Accept: 'application/json',
        'Accept-Encoding': 'gzip, deflate',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        to: expoPushToken,
        sound: 'default',
        title,
        body,
        data,
      }),
    });

    const result = await response.json();
    return result;
  } catch (error) {
    console.error('[PushService] Gagal kirim ke Expo Push Service:', error.message);
    return null;
  }
}

/**
 * Mengirim notifikasi ke satu pengguna berdasarkan ID_PENGGUNA
 * Mengirim ke semua perangkat yang didaftarkan oleh pengguna tersebut.
 */
export async function kirimNotifikasiKeUser(idPengguna, { title, body, data = {} }) {
  if (!idPengguna) return [];

  try {
    const [rows] = await pool.query(
      'SELECT EXPO_PUSH_TOKEN FROM PUSH_TOKENS WHERE ID_PENGGUNA = ?',
      [idPengguna]
    );

    if (!rows || rows.length === 0) {
      console.log(`[PushService] User ${idPengguna} belum mendaftarkan push token`);
      return [];
    }

    const hasil = [];
    for (const row of rows) {
      const res = await kirimExpoPush(row.EXPO_PUSH_TOKEN, { title, body, data });
      if (res) hasil.push(res);
    }
    return hasil;
  } catch (err) {
    console.error('[PushService] Error kirimNotifikasiKeUser:', err.message);
    return [];
  }
}

/**
 * Mengirim notifikasi ke banyak pengguna sekaligus (misal teman yang diundang)
 */
export async function kirimNotifikasiKeBanyakUser(idPenggunaList, { title, body, data = {} }) {
  if (!Array.isArray(idPenggunaList) || idPenggunaList.length === 0) return [];
  const hasil = [];
  for (const id of idPenggunaList) {
    const res = await kirimNotifikasiKeUser(id, { title, body, data });
    hasil.push(...res);
  }
  return hasil;
}
