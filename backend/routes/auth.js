import { Router } from 'express';
import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import crypto from 'crypto';
import { pool } from '../db.js';
import { wajibLogin } from '../middleware/auth.js';

const router = Router();

// ==========================================
// 1. ENDPOINT REGISTER (Pendaftaran Akun)
// ==========================================
router.post('/register', async (req, res) => {
  const { nama, email, password, bio } = req.body;

  if (!nama || !email || !password) {
    return res.status(400).json({ pesan: 'Nama, email, dan password wajib diisi' });
  }

  if (password.length < 8) {
    return res.status(400).json({ pesan: 'Password minimal 8 karakter' });
  }

  const emailBersih = email.trim().toLowerCase();
  const bioFinal = (bio && bio.trim()) ? bio.trim() : 'Mahasiswa Aktif • Semester 3';

  try {
    // Hash password agar tidak tersimpan sebagai teks biasa di MySQL
    const passwordHash = await bcrypt.hash(password, 12);

    // Generate UUID versi 36 karakter menggunakan fungsi bawaan Node.js
    const idPengguna = crypto.randomUUID();

    await pool.query(
      `INSERT INTO PENGGUNA (ID_PENGGUNA, NAMA_PENGGUNA, EMAIL, PASSWORD_HASH, TOTAL_XP, STREAK_HARIAN, BIO, AVATAR) 
       VALUES (?, ?, ?, ?, 0, 0, ?, '👨‍🎓')`,
      [idPengguna, nama.trim(), emailBersih, passwordHash, bioFinal]
    );

    return res.status(201).json({
      pesan: 'Pendaftaran akun berhasil',
      user: {
        id_pengguna: idPengguna,
        nama_pengguna: nama.trim(),
        email: emailBersih,
        total_xp: 0,
        streak_harian: 0,
        bio: bioFinal,
        avatar: '👨‍🎓',
      },
    });
  } catch (e) {
    if (e.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({ pesan: 'Email sudah terdaftar' });
    }
    console.error('Error Register:', e);
    return res.status(500).json({ pesan: 'Gagal membuat akun' });
  }
});

// ==========================================
// 2. ENDPOINT LOGIN
// ==========================================
router.post('/login', async (req, res) => {
  const { email, password } = req.body;

  if (!email || !password) {
    return res.status(400).json({ pesan: 'Email dan password wajib diisi' });
  }

  try {
    const [rows] = await pool.query(
      'SELECT ID_PENGGUNA, NAMA_PENGGUNA, EMAIL, PASSWORD_HASH, TOTAL_XP, STREAK_HARIAN, BIO, AVATAR FROM PENGGUNA WHERE EMAIL = ? LIMIT 1',
      [email.trim().toLowerCase()]
    );

    if (rows.length === 0) {
      return res.status(401).json({ pesan: 'Email atau password salah' });
    }

    const user = rows[0];

    // Cek kecocokan password dengan hash
    const cocok = await bcrypt.compare(password, user.PASSWORD_HASH);
    if (!cocok) {
      return res.status(401).json({ pesan: 'Email atau password salah' });
    }

    // Buat JSON Web Token (JWT)
    const token = jwt.sign(
      { email: user.EMAIL, nama: user.NAMA_PENGGUNA },
      process.env.JWT_SECRET,
      {
        subject: user.ID_PENGGUNA,
        expiresIn: process.env.JWT_EXPIRES_IN || '1h',
        issuer: 'kelazz-api',
        audience: 'kelazz-app',
        algorithm: 'HS256',
      }
    );

    return res.json({
      pesan: 'Login berhasil',
      token,
      user: {
        id_pengguna: user.ID_PENGGUNA,
        nama_pengguna: user.NAMA_PENGGUNA,
        email: user.EMAIL,
        total_xp: user.TOTAL_XP,
        streak_harian: user.STREAK_HARIAN,
        bio: user.BIO || 'Mahasiswa Aktif • Semester 3',
        avatar: user.AVATAR || '👨‍🎓',
      },
    });
  } catch (e) {
    console.error('Error Login:', e);
    return res.status(500).json({ pesan: 'Gagal login' });
  }
});

// ==========================================
// 3. ENDPOINT PROFIL PENGGUNA (Protected Route)
// ==========================================
router.get('/me', wajibLogin, async (req, res) => {
  try {
    const [rows] = await pool.query(
      'SELECT ID_PENGGUNA, NAMA_PENGGUNA, EMAIL, TOTAL_XP, STREAK_HARIAN, BIO, AVATAR, TANGGAL_TERAKHIR_AKTIF, AKUN_DIBUAT_PADA FROM PENGGUNA WHERE ID_PENGGUNA = ?',
      [req.user.sub]
    );

    if (rows.length === 0) {
      return res.status(404).json({ pesan: 'Pengguna tidak ditemukan' });
    }

    const u = rows[0];
    res.json({
      id_pengguna: u.ID_PENGGUNA,
      nama_pengguna: u.NAMA_PENGGUNA,
      email: u.EMAIL,
      total_xp: u.TOTAL_XP,
      streak_harian: u.STREAK_HARIAN,
      bio: u.BIO || 'Mahasiswa Aktif • Semester 3',
      avatar: u.AVATAR || '👨‍🎓',
      tanggal_terakhir_aktif: u.TANGGAL_TERAKHIR_AKTIF,
      akun_dibuat_pada: u.AKUN_DIBUAT_PADA,
    });
  } catch (e) {
    console.error('Error Get Profile:', e);
    res.status(500).json({ pesan: 'Gagal mengambil data profil' });
  }
});

// ==========================================
// 4. ENDPOINT UPDATE PROFIL PENGGUNA (Protected Route)
// ==========================================
router.put('/profile', wajibLogin, async (req, res) => {
  const { nama_pengguna, email, bio, avatar, password_lama, password_baru } = req.body;
  const userId = req.user.sub;

  if (!nama_pengguna || !email) {
    return res.status(400).json({ pesan: 'Nama dan email wajib diisi' });
  }

  const emailBersih = email.trim().toLowerCase();

  try {
    // 1. Cek apakah pengguna ada di DB
    const [existing] = await pool.query(
      'SELECT ID_PENGGUNA, PASSWORD_HASH FROM PENGGUNA WHERE ID_PENGGUNA = ? LIMIT 1',
      [userId]
    );

    if (existing.length === 0) {
      return res.status(404).json({ pesan: 'Pengguna tidak ditemukan' });
    }

    // 2. Cek apakah email sudah digunakan akun lain
    const [emailCheck] = await pool.query(
      'SELECT ID_PENGGUNA FROM PENGGUNA WHERE EMAIL = ? AND ID_PENGGUNA != ? LIMIT 1',
      [emailBersih, userId]
    );

    if (emailCheck.length > 0) {
      return res.status(409).json({ pesan: 'Email sudah digunakan oleh akun lain' });
    }

    // 3. Jika pengguna ingin ganti password
    let passwordHash = existing[0].PASSWORD_HASH;
    if (password_baru) {
      if (password_baru.length < 8) {
        return res.status(400).json({ pesan: 'Password baru minimal 8 karakter' });
      }

      if (password_lama) {
        const cocok = await bcrypt.compare(password_lama, existing[0].PASSWORD_HASH);
        if (!cocok) {
          return res.status(400).json({ pesan: 'Password lama salah' });
        }
      }
      passwordHash = await bcrypt.hash(password_baru, 12);
    }

    // 3b. Validasi avatar (emoji atau foto base64/URL)
    let avatarFinal = '👨‍🎓';
    if (typeof avatar === 'string' && avatar.trim()) {
      const avatarTrimmed = avatar.trim();
      if (/^data:image\//i.test(avatarTrimmed)) {
        if (!/^data:image\/(jpeg|jpg|png|webp);base64,[A-Za-z0-9+/=]+$/i.test(avatarTrimmed)) {
          return res.status(400).json({ pesan: 'Format foto avatar harus JPEG, PNG, atau WEBP' });
        }
        if (avatarTrimmed.length > 2000000) {
          return res.status(400).json({ pesan: 'Ukuran foto avatar terlalu besar (maksimal ~1.5 MB)' });
        }
        avatarFinal = avatarTrimmed;
      } else {
        avatarFinal = avatarTrimmed.slice(0, 50);
      }
    }

    // 4. Update data di database
    await pool.query(
      `UPDATE PENGGUNA 
       SET NAMA_PENGGUNA = ?, 
           EMAIL = ?, 
           BIO = ?, 
           AVATAR = ?, 
           PASSWORD_HASH = ?
       WHERE ID_PENGGUNA = ?`,
      [
        nama_pengguna.trim(),
        emailBersih,
        bio !== undefined ? bio.trim() : 'Mahasiswa Aktif • Semester 3',
        avatarFinal,
        passwordHash,
        userId,
      ]
    );

    // 5. Ambil data pengguna terbaru
    const [updatedRows] = await pool.query(
      'SELECT ID_PENGGUNA, NAMA_PENGGUNA, EMAIL, TOTAL_XP, STREAK_HARIAN, BIO, AVATAR FROM PENGGUNA WHERE ID_PENGGUNA = ?',
      [userId]
    );

    const user = updatedRows[0];
    return res.json({
      pesan: 'Profil berhasil diperbarui 🎉',
      user: {
        id_pengguna: user.ID_PENGGUNA,
        nama_pengguna: user.NAMA_PENGGUNA,
        email: user.EMAIL,
        total_xp: user.TOTAL_XP,
        streak_harian: user.STREAK_HARIAN,
        bio: user.BIO,
        avatar: user.AVATAR,
      },
    });
  } catch (e) {
    console.error('Error Update Profile:', e);
    return res.status(500).json({ pesan: 'Gagal memperbarui profil pengguna' });
  }
});

export default router;