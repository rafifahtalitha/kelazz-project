import express from 'express';
import os from 'os';
import cors from 'cors';
import 'dotenv/config';
import { cekKoneksiDatabase } from './db.js';
import { runMigration } from './migrate.js';
import authRoutes from './routes/auth.js';
import materiRoutes from './routes/materi.js';
import kuisRoutes from './routes/kuis.js';
import notificationRoutes from './routes/notifications.js';
import { pool } from './db.js';
import { kirimNotifikasiKeUser } from './services/pushService.js';

const app = express();
const PORT = Number(process.env.PORT || 3000);

// Middleware Global
app.use(cors());
app.use(express.json({ limit: '24mb' }));

// Rute Default / Uji Coba
app.get('/', (req, res) => {
  res.json({ pesan: '🚀 API Backend Kelazz Berjalan dengan Baik!' });
});

// Mendaftarkan Rute (Disesuaikan dengan /api/auth, /api/materi & /api/kuis)
app.use('/api/auth', authRoutes);
app.use('/api/materi', materiRoutes);
app.use('/api/kuis', kuisRoutes);
app.use('/api/notifications', notificationRoutes);

// Penjadwal Otomatis Pengingat Streak Harian (Setiap jam pada jam 19:00 WIB)
let tanggalTerakhirPengingat = '';
function jadwalkanPengingatStreak() {
  setInterval(async () => {
    try {
      const now = new Date();
      const jamSekarang = now.getHours();
      const hariIni = now.toISOString().slice(0, 10);

      // Jalankan sekali setiap hari ketika jam 19 (atau 20) malam
      if (jamSekarang === 19 && tanggalTerakhirPengingat !== hariIni) {
        tanggalTerakhirPengingat = hariIni;
        console.log(`[StreakScheduler] Memulai pengingat streak untuk tanggal ${hariIni}...`);

        const [users] = await pool.query(
          `SELECT ID_PENGGUNA, NAMA_PENGGUNA, STREAK_HARIAN 
           FROM PENGGUNA 
           WHERE (TANGGAL_TERAKHIR_AKTIF IS NULL OR TANGGAL_TERAKHIR_AKTIF < ?) 
           AND STREAK_HARIAN > 0`,
          [hariIni]
        );

        for (const u of users) {
          await kirimNotifikasiKeUser(u.ID_PENGGUNA, {
            title: 'Pertahankan Streak-mu! 🔥',
            body: `Hai ${u.NAMA_PENGGUNA}, streak ${u.STREAK_HARIAN} harimu masih berjalan! Selesaikan 1 kuis hari ini agar tidak putus.`,
            data: { screen: 'HomeScreen' },
          });
        }
        console.log(`[StreakScheduler] Pengingat dikirim ke ${users.length} pengguna.`);
      }
    } catch (err) {
      console.error('[StreakScheduler] Gagal mengecek streak harian:', err.message);
    }
  }, 10 * 60 * 1000); // Cek setiap 10 menit
}

// Menyalakan Server & Cek Koneksi Database
async function startServer() {
  await cekKoneksiDatabase();
  await runMigration();
  jadwalkanPengingatStreak();
  app.listen(PORT, '0.0.0.0', () => {
    const lan = Object.values(os.networkInterfaces())
      .flat()
      .find(i => !i.internal && i.family === 'IPv4');
    console.log(`🚀 Server listening on http://${lan?.address || '0.0.0.0'}:${PORT}`);
  });
}

startServer();