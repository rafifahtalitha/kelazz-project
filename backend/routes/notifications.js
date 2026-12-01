import { Router } from 'express';
import { pool } from '../db.js';
import { wajibLogin } from '../middleware/auth.js';
import { kirimNotifikasiKeUser, kirimExpoPush } from '../services/pushService.js';

const router = Router();

// ==========================================
// 1. DAFTARKAN / SIMPAN EXPO PUSH TOKEN USER
// ==========================================
router.post('/token', wajibLogin, async (req, res) => {
  const { expoPushToken } = req.body;
  const idPengguna = req.user.sub;

  if (!expoPushToken || typeof expoPushToken !== 'string') {
    return res.status(400).json({ pesan: 'Push token tidak valid' });
  }

  try {
    await pool.query(
      `INSERT INTO PUSH_TOKENS (ID_PENGGUNA, EXPO_PUSH_TOKEN)
       VALUES (?, ?)
       ON DUPLICATE KEY UPDATE
         ID_PENGGUNA = VALUES(ID_PENGGUNA),
         DIPERBARUI_PADA = CURRENT_TIMESTAMP`,
      [idPengguna, expoPushToken]
    );

    res.status(201).json({ pesan: 'Push token tersimpan dengan baik' });
  } catch (e) {
    console.error('Error simpan push token:', e);
    res.status(500).json({ pesan: 'Gagal menyimpan push token' });
  }
});

// ==========================================
// 2. TEST NOTIFIKASI KE DIRI SENDIRI (Praktikum)
// ==========================================
router.post('/test', wajibLogin, async (req, res) => {
  const idPengguna = req.user.sub;

  try {
    const hasil = await kirimNotifikasiKeUser(idPengguna, {
      title: 'Uji Push Notifikasi 🚀',
      body: 'Login JWT dan push notification terintegrasi dengan baik!',
      data: { screen: 'ProfileScreen' },
    });

    if (hasil.length === 0) {
      return res.status(404).json({
        pesan: 'Perangkat belum mendaftarkan push token',
      });
    }

    res.json({ pesan: 'Notifikasi berhasil dikirim', hasil });
  } catch (e) {
    console.error('Error test notifikasi:', e);
    res.status(500).json({ pesan: 'Gagal mengirim notifikasi uji' });
  }
});

// ==========================================
// 3. TRIGGER MANUAL PENGINGAT STREAK (Untuk Demo / Pengujian)
// ==========================================
router.post('/remind-streak', wajibLogin, async (req, res) => {
  try {
    const today = new Date().toISOString().slice(0, 10);
    const [users] = await pool.query(
      `SELECT ID_PENGGUNA, NAMA_PENGGUNA, STREAK_HARIAN 
       FROM PENGGUNA 
       WHERE (TANGGAL_TERAKHIR_AKTIF IS NULL OR TANGGAL_TERAKHIR_AKTIF < ?) 
       AND STREAK_HARIAN > 0`,
      [today]
    );

    let jumlahTerkirim = 0;
    for (const u of users) {
      const resKirim = await kirimNotifikasiKeUser(u.ID_PENGGUNA, {
        title: 'Pertahankan Streak-mu! 🔥',
        body: `Hai ${u.NAMA_PENGGUNA}, jangan biarkan streak ${u.STREAK_HARIAN} harimu terputus! Buka catatan dan kuis 5 menit hari ini.`,
        data: { screen: 'HomeScreen' },
      });
      if (resKirim.length > 0) jumlahTerkirim++;
    }

    res.json({
      pesan: `Pemeriksaan streak selesai. ${jumlahTerkirim} pengguna diberi notifikasi.`,
      target_pengguna: users.length,
    });
  } catch (e) {
    console.error('Error remind-streak:', e);
    res.status(500).json({ pesan: 'Gagal menjalankan pengingat streak' });
  }
});

export default router;
