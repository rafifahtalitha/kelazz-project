import { Router } from 'express';
import crypto from 'crypto';
import jwt from 'jsonwebtoken';
import { pool } from '../db.js';
import { wajibLogin } from '../middleware/auth.js';
import { kirimNotifikasiKeUser } from '../services/pushService.js';
import {
  hasilkanCatatanDanKuis,
  hasilkanMateriBelajar,
  hasilkanPenjelasanStep,
} from '../services/geminiService.js';

const router = Router();
const MAX_SOURCE_BYTES = 15 * 1024 * 1024;
const MIME_PPTX = 'application/vnd.openxmlformats-officedocument.presentationml.presentation';

function isYoutubeUrl(value) {
  try {
    const parsed = new URL(value);
    const host = parsed.hostname.toLowerCase();
    const youtubeHost =
      host === 'youtube.com' ||
      host === 'www.youtube.com' ||
      host === 'm.youtube.com' ||
      host === 'youtu.be';
    const videoId =
      host === 'youtu.be'
        ? parsed.pathname.slice(1)
        : parsed.pathname === '/watch'
        ? parsed.searchParams.get('v')
        : parsed.pathname.match(/^\/(?:shorts|embed)\/([^/]+)/)?.[1];
    return parsed.protocol === 'https:' && youtubeHost && Boolean(videoId);
  } catch (error) {
    return false;
  }
}

// ==========================================
// 1. BUAT FOLDER MATERI BARU (Mata Kuliah)
// ==========================================
router.post('/', wajibLogin, async (req, res) => {
  const { nama_materi, deskripsi, is_favorite } = req.body;

  if (!nama_materi) {
    return res.status(400).json({ pesan: 'Nama materi wajib diisi' });
  }

  try {
    const idMateri = crypto.randomUUID();
    await pool.query(
      'INSERT INTO MATERI (ID_MATERI, ID_PENGGUNA, NAMA_MATERI, DESKRIPSI, IS_FAVORITE) VALUES (?, ?, ?, ?, ?)',
      [idMateri, req.user.sub, nama_materi.trim(), deskripsi || '', is_favorite ? 1 : 0]
    );

    res.status(201).json({
      pesan: 'Folder materi berhasil dibuat',
      materi: { id_materi: idMateri, nama_materi, deskripsi, is_favorite: Boolean(is_favorite) },
    });
  } catch (e) {
    console.error('Error Buat Materi:', e);
    res.status(500).json({ pesan: 'Gagal membuat folder materi' });
  }
});

// ==========================================
// 1b. TOGGLE STATUS FAVORIT FOLDER MATERI
// ==========================================
router.patch('/:id_materi/favorite', wajibLogin, async (req, res) => {
  const { id_materi } = req.params;
  const { is_favorite } = req.body;

  try {
    let newStatus = is_favorite;
    if (newStatus === undefined) {
      // Toggle current value
      const [rows] = await pool.query(
        'SELECT IS_FAVORITE FROM MATERI WHERE ID_MATERI = ? AND ID_PENGGUNA = ?',
        [id_materi, req.user.sub]
      );
      if (rows.length === 0) {
        return res.status(404).json({ pesan: 'Folder materi tidak ditemukan' });
      }
      newStatus = !rows[0].IS_FAVORITE;
    }

    await pool.query(
      'UPDATE MATERI SET IS_FAVORITE = ? WHERE ID_MATERI = ? AND ID_PENGGUNA = ?',
      [newStatus ? 1 : 0, id_materi, req.user.sub]
    );

    res.json({
      pesan: newStatus ? 'Ditambahkan ke favorit ⭐' : 'Dihapus dari favorit',
      id_materi,
      is_favorite: Boolean(newStatus),
    });
  } catch (e) {
    console.error('Error Toggle Favorite:', e);
    res.status(500).json({ pesan: 'Gagal mengubah status favorit materi' });
  }
});

// ==========================================
// 2. DAPATKAN SEMUA MATERI MILIK PENGGUNA
// ==========================================
router.get('/', wajibLogin, async (req, res) => {
  try {
    const [rows] = await pool.query(
      'SELECT * FROM MATERI WHERE ID_PENGGUNA = ? ORDER BY MATERI_DIBUAT_PADA DESC',
      [req.user.sub]
    );
    res.json(rows);
  } catch (e) {
    console.error('Error Get Materi:', e);
    res.status(500).json({ pesan: 'Gagal mengambil daftar materi' });
  }
});

// ==========================================
// 3. TAMBAH CATATAN & GENERATE AI (Roadmap + Kuis)
// ==========================================
router.post('/generate', wajibLogin, async (req, res) => {
  const {
    judul,
    jenis_sumber,
    isi_catatan,
    file_base64,
    mime_type,
    nama_berkas,
    url,
    generate_kuis,
  } = req.body;

  if (!judul?.trim()) {
    return res.status(400).json({ pesan: 'Judul materi wajib diisi' });
  }

  let effectiveMimeType = mime_type;
  if (jenis_sumber === 'file') {
    if (!effectiveMimeType && nama_berkas?.toLowerCase().endsWith('.pdf')) {
      effectiveMimeType = 'application/pdf';
    } else if (!effectiveMimeType && nama_berkas?.toLowerCase().endsWith('.pptx')) {
      effectiveMimeType = MIME_PPTX;
    }

    if (!['application/pdf', MIME_PPTX].includes(effectiveMimeType)) {
      return res.status(400).json({ pesan: 'Format dokumen harus PDF atau PPTX' });
    }
  }
  if (jenis_sumber === 'photo' && !['image/jpeg', 'image/png', 'image/webp'].includes(effectiveMimeType)) {
    return res.status(400).json({ pesan: 'Foto harus berformat JPEG, PNG, atau WEBP' });
  }

  if (!['text', 'file', 'photo', 'url'].includes(jenis_sumber)) {
    return res.status(400).json({ pesan: 'Jenis sumber materi tidak didukung' });
  }

  if (jenis_sumber === 'text' && !isi_catatan?.trim()) {
    return res.status(400).json({ pesan: 'Isi materi teks wajib diisi' });
  }
  if ((jenis_sumber === 'file' || jenis_sumber === 'photo') && !file_base64) {
    return res.status(400).json({ pesan: 'Berkas materi tidak ditemukan. Silakan pilih ulang berkas.' });
  }
  if (file_base64) {
    const estimatedBytes = Math.floor((file_base64.length * 3) / 4);
    if (estimatedBytes > MAX_SOURCE_BYTES) {
      return res.status(413).json({ pesan: 'Ukuran berkas maksimal 15 MB' });
    }
    if (!/^[A-Za-z0-9+/]+={0,2}$/.test(file_base64)) {
      return res.status(400).json({ pesan: 'Data berkas tidak valid. Silakan pilih ulang berkas.' });
    }
  }
  if (jenis_sumber === 'url' && !isYoutubeUrl(url)) {
    return res.status(400).json({ pesan: 'Masukkan tautan video YouTube publik yang valid' });
  }

  try {
    const hasil = await hasilkanMateriBelajar({
      judul: judul.trim(),
      jenisSumber: jenis_sumber,
      isiMateri: isi_catatan || '',
      fileBase64: file_base64,
      mimeType: effectiveMimeType,
      url,
      generateQuiz: generate_kuis !== false,
    });
    const correctAnswers = (hasil.soal_kuis || []).map((question) => {
      const answer = Number(question.jawaban_benar ?? question.jawabanBenar);
      if (!Number.isInteger(answer) || answer < 0 || answer > 3) {
        throw new Error('Kunci jawaban kuis AI tidak valid.');
      }
      return answer;
    });
    const kuisAttemptToken = correctAnswers.length > 0
      ? jwt.sign(
          { correct_answers: correctAnswers },
          process.env.JWT_SECRET,
          {
            subject: req.user.sub,
            jwtid: crypto.randomUUID(),
            expiresIn: '24h',
            issuer: 'kelazz-api',
            audience: 'kelazz-app',
            algorithm: 'HS256',
          }
        )
      : null;

    // Notifikasi push asynchronous ke pengguna bahwa catatan sudah siap
    kirimNotifikasiKeUser(req.user.sub, {
      title: 'Catatan AI Siap! 📚',
      body: `Materi "${judul}" berhasil dianalisis oleh AI. Ringkasan & roadmap sudah siap dipelajari!`,
      data: {
        screen: 'DetailMateriScreen',
        judul: judul.trim(),
      },
    }).catch((err) => console.warn('[Notif AI Error]', err.message));

    res.json({
      pesan: 'Materi berhasil dianalisis',
      konten_terekstrak: hasil.konten_terekstrak,
      ringkasan: hasil.ringkasan,
      roadmap: hasil.roadmap,
      alur_roadmap: hasil.alur_roadmap,
      soal_kuis: hasil.soal_kuis,
      kuis_attempt_token: kuisAttemptToken,
    });
  } catch (error) {
    console.error('Error Generate Materi AI:', error);
    res.status(502).json({
      pesan: error.message || 'Materi gagal diproses oleh AI. Silakan coba lagi.',
    });
  }
});

router.post('/catatan', wajibLogin, async (req, res) => {
  const { id_materi, judul, jenis_sumber, url_berkas, isi_catatan } = req.body;

  if (!id_materi || !judul || !isi_catatan) {
    return res.status(400).json({ pesan: 'ID Materi, judul, dan isi catatan wajib diisi' });
  }

  try {
    // 1. Minta Gemini AI mengolah isi catatan menjadi Roadmap & Kuis
    let hasilAI;
    try {
      hasilAI = await hasilkanCatatanDanKuis(isi_catatan);
    } catch (error) {
      console.error('Error Generate Catatan AI:', error);
      return res.status(502).json({
        pesan: error.message || 'Gemini gagal mengolah catatan. Silakan coba lagi.',
      });
    }

    const idCatatan = crypto.randomUUID();

    // 2. Simpan Catatan + Roadmap AI ke Database MySQL
    await pool.query(
      `INSERT INTO CATATAN (ID_CATATAN, ID_MATERI, JUDUL, JENIS_SUMBER, URL_BERKAS, ISI_CATATAN, ALUR_ROADMAP) 
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [
        idCatatan,
        id_materi,
        judul,
        jenis_sumber || 'manual',
        url_berkas || null,
        isi_catatan,
        hasilAI.alur_roadmap,
      ]
    );

    // 3. Simpan Butir Soal Kuis dari AI ke Database MySQL
    if (Array.isArray(hasilAI.soal_kuis)) {
      for (const soal of hasilAI.soal_kuis) {
        const idSoal = crypto.randomUUID();
        await pool.query(
          `INSERT INTO BUTIR_SOAL (ID_SOAL, ID_CATATAN, PERTANYAAN, PILIHAN_JAWABAN, JAWABAN_BENAR, PEMBAHASAN) 
           VALUES (?, ?, ?, ?, ?, ?)`,
          [
            idSoal,
            idCatatan,
            soal.pertanyaan,
            JSON.stringify(soal.pilihan_jawaban),
            soal.jawaban_benar,
            soal.pembahasan,
          ]
        );
      }
    }

    // Notifikasi push ke pengguna bahwa catatan & kuis selesai dibuat
    kirimNotifikasiKeUser(req.user.sub, {
      title: 'Catatan AI Selesai Dibuat! 🎉',
      body: `Catatan "${judul}" beserta ${hasilAI.soal_kuis?.length || 0} soal kuis siap dibuka.`,
      data: {
        screen: 'DetailMateriScreen',
        id_catatan: idCatatan,
        id_materi: id_materi,
      },
    }).catch((err) => console.warn('[Notif Catatan Error]', err.message));

    res.status(201).json({
      pesan: 'Catatan dan Kuis AI berhasil digenerate',
      id_catatan: idCatatan,
      alur_roadmap: hasilAI.alur_roadmap,
      total_soal: hasilAI.soal_kuis?.length || 0,
      soal_kuis: hasilAI.soal_kuis || [],
    });
  } catch (e) {
    console.error('Error Generate Catatan AI:', e);
    res.status(500).json({ pesan: 'Gagal mengolah catatan dengan AI' });
  }
});

// ==========================================
// 4. BUKA DETAIL CATATAN & SOAL KUIS MANDIRI
// ==========================================
router.get('/catatan/:id_catatan', wajibLogin, async (req, res) => {
  try {
    const [catatan] = await pool.query(
      'SELECT * FROM CATATAN WHERE ID_CATATAN = ?',
      [req.params.id_catatan]
    );

    if (catatan.length === 0) {
      return res.status(404).json({ pesan: 'Catatan tidak ditemukan' });
    }

    const [soal] = await pool.query(
      'SELECT ID_SOAL, PERTANYAAN, PILIHAN_JAWABAN, JAWABAN_BENAR, PEMBAHASAN FROM BUTIR_SOAL WHERE ID_CATATAN = ?',
      [req.params.id_catatan]
    );

    // Parse string JSON pilihan_jawaban kembali menjadi array JS yang aman
    const soalFormatted = soal.map((s) => {
      let pilihanArray = s.PILIHAN_JAWABAN;
      if (typeof s.PILIHAN_JAWABAN === 'string') {
        try {
          pilihanArray = JSON.parse(s.PILIHAN_JAWABAN);
        } catch (err) {
          console.warn('Gagal parse JSON PILIHAN_JAWABAN:', err);
        }
      }
      return {
        ...s,
        PILIHAN_JAWABAN: pilihanArray,
      };
    });

    res.json({
      catatan: catatan[0],
      soal_kuis: soalFormatted,
    });
  } catch (e) {
    console.error('Error Get Catatan Detail:', e);
    res.status(500).json({ pesan: 'Gagal mengambil detail catatan' });
  }
});

// ==========================================
// ROADMAP STEP DETAIL — Penjelasan Mendalam + Soal Interaktif per Langkah
// ==========================================
router.post('/roadmap-step-explain', wajibLogin, async (req, res) => {
  const { id_catatan, step_index, step_title, step_detail, isi_catatan } = req.body;

  if (!step_title) {
    return res.status(400).json({ pesan: 'step_title wajib diisi' });
  }

  try {
    // Ambil isi catatan dari DB jika ada id_catatan
    let isiCatatan = isi_catatan || '';
    let judulMateri = step_title;

    if (id_catatan) {
      try {
        const [rows] = await pool.query(
          'SELECT ISI_CATATAN, JUDUL FROM CATATAN WHERE ID_CATATAN = ? AND ID_MATERI IN (SELECT ID_MATERI FROM MATERI WHERE ID_PENGGUNA = ?)',
          [id_catatan, req.user.sub]
        );
        if (rows.length > 0) {
          isiCatatan = rows[0].ISI_CATATAN || isiCatatan;
          judulMateri = rows[0].JUDUL || judulMateri;
        }
      } catch (dbErr) {
        console.warn('Gagal ambil catatan dari DB:', dbErr.message);
        // Lanjut dengan isi_catatan dari body
      }
    }

    console.log(`📖 Generate penjelasan step "${step_title}" (step ${step_index + 1})`);
    const hasil = await hasilkanPenjelasanStep(judulMateri, step_title, step_detail || '', isiCatatan);

    res.json({
      penjelasan: hasil.penjelasan,
      soal_interaktif: hasil.soal_interaktif || [],
    });
  } catch (e) {
    console.error('Error Roadmap Step Explain:', e);
    res.status(502).json({
      pesan: e.message || 'Gemini gagal menghasilkan penjelasan langkah roadmap.',
    });
  }
});

export default router;