import { Router } from 'express';
import crypto from 'crypto';
import jwt from 'jsonwebtoken';
import { pool } from '../db.js';
import { wajibLogin } from '../middleware/auth.js';
import { kirimNotifikasiKeUser } from '../services/pushService.js';

const router = Router();
const LIVE_QUIZ_SECONDS = 15;
const LIVE_QUIZ_BASE_POINTS = 1000;
const LIVE_QUIZ_SPEED_BONUS = 60;

export function normalizeLiveQuestions(value) {
  if (!Array.isArray(value) || value.length === 0 || value.length > 30) {
    throw new Error('Kuis harus memiliki 1 sampai 30 soal.');
  }

  return value.map((question) => {
    const options = question.pilihan_jawaban || question.opsi || question.pilihan;
    const correctAnswer = Number(question.jawaban_benar ?? question.jawabanBenar);
    const normalized = {
      id: String(question.id || crypto.randomUUID()),
      pertanyaan: String(question.pertanyaan || '').trim(),
      pilihan_jawaban: Array.isArray(options)
        ? options.map((option) => String(option || '').trim())
        : [],
      jawaban_benar: correctAnswer,
      pembahasan: String(question.pembahasan || '').trim(),
    };

    if (
      !normalized.pertanyaan ||
      normalized.pilihan_jawaban.length !== 4 ||
      normalized.pilihan_jawaban.some((option) => !option) ||
      !Number.isInteger(correctAnswer) ||
      correctAnswer < 0 ||
      correctAnswer > 3
    ) {
      throw new Error('Format salah satu soal tidak valid.');
    }

    return normalized;
  });
}

function parseAnswerLog(value) {
  if (!value) return [];
  try {
    const parsed = JSON.parse(value);
    if (!Array.isArray(parsed)) throw new Error('Invalid answer log');
    return parsed;
  } catch (error) {
    throw new Error('Data jawaban ruang kuis rusak dan tidak dapat dibaca.');
  }
}

function parseRoomState(room) {
  try {
    const state = JSON.parse(room.LOG_SOAL);
    if (!state || !Array.isArray(state.questions) || !state.questions.length) {
      throw new Error('Invalid room state');
    }
    return state;
  } catch (error) {
    throw new Error('Data soal ruang kuis rusak dan tidak dapat dibaca.');
  }
}

function getTimeLeft(questionStartedAt, now = Date.now()) {
  if (!questionStartedAt) return LIVE_QUIZ_SECONDS;
  return Math.max(
    0,
    Math.ceil((Number(questionStartedAt) + LIVE_QUIZ_SECONDS * 1000 - now) / 1000)
  );
}

export function calculateLiveQuizScore(question, optionIndex, questionStartedAt, now = Date.now()) {
  const timedOut = now >= Number(questionStartedAt) + LIVE_QUIZ_SECONDS * 1000;
  const submittedOption = timedOut ? -1 : optionIndex;
  const isCorrect = submittedOption >= 0 && submittedOption === question.jawaban_benar;
  const secondsLeft = Math.max(
    0,
    Math.floor((Number(questionStartedAt) + LIVE_QUIZ_SECONDS * 1000 - now) / 1000)
  );
  const points = isCorrect
    ? LIVE_QUIZ_BASE_POINTS + secondsLeft * LIVE_QUIZ_SPEED_BONUS
    : 0;

  return {
    option_index: submittedOption,
    is_correct: isCorrect,
    points,
    timed_out: timedOut || optionIndex === -1,
  };
}

export function calculateVerifiedQuizResult(correctAnswers, answers) {
  if (
    !Array.isArray(correctAnswers) ||
    !Array.isArray(answers) ||
    correctAnswers.length === 0 ||
    correctAnswers.length !== answers.length ||
    correctAnswers.some((answer) => !Number.isInteger(answer) || answer < 0 || answer > 3) ||
    answers.some((answer) => !Number.isInteger(answer) || answer < 0 || answer > 3)
  ) {
    throw new Error('Jawaban yang dikirim tidak sesuai dengan soal.');
  }

  const correctCount = answers.reduce(
    (count, answer, index) => count + (answer === correctAnswers[index] ? 1 : 0),
    0
  );
  return { correctCount, xpEarned: correctCount * 10 };
}

export function serializeLiveQuestion(question, revealAnswer) {
  if (!question) return null;
  return {
    id: question.id,
    pertanyaan: question.pertanyaan,
    pilihan_jawaban: question.pilihan_jawaban,
    ...(revealAnswer
      ? {
          correct_answer: question.jawaban_benar,
          explanation: question.pembahasan,
        }
      : {}),
  };
}

// ==========================================
// 1. DAPATKAN DATA LEADERBOARD MAHASISWA REAL-TIME
//    (Harian, Bulanan, Sepanjang Waktu / Keseluruhan)
// ==========================================
router.get('/leaderboard', wajibLogin, async (req, res) => {
  const periode = (req.query.periode || 'harian').toLowerCase();

  try {
    let query = '';

    if (periode === 'harian') {
      // XP yang didapat HARI INI
      query = `
        SELECT 
          p.ID_PENGGUNA, 
          p.NAMA_PENGGUNA, 
          p.EMAIL, 
          COALESCE(p.AVATAR, '👨‍🎓') AS AVATAR,
          COALESCE(p.BIO, 'Mahasiswa Aktif • Semester 3') AS BIO,
          p.STREAK_HARIAN,
          CAST(COALESCE(SUM(l.JUMLAH_XP), 0) AS SIGNED) AS XP_PERIODE,
          p.TOTAL_XP
        FROM PENGGUNA p
        LEFT JOIN LOG_XP l 
          ON p.ID_PENGGUNA = l.ID_PENGGUNA 
          AND DATE(l.LOG_DIBUAT_PADA) = CURRENT_DATE()
        GROUP BY p.ID_PENGGUNA, p.NAMA_PENGGUNA, p.EMAIL, p.AVATAR, p.BIO, p.STREAK_HARIAN, p.TOTAL_XP
        ORDER BY XP_PERIODE DESC, p.TOTAL_XP DESC
        LIMIT 30
      `;
    } else if (periode === 'bulanan') {
      // XP yang didapat BULAN INI
      query = `
        SELECT 
          p.ID_PENGGUNA, 
          p.NAMA_PENGGUNA, 
          p.EMAIL, 
          COALESCE(p.AVATAR, '👨‍🎓') AS AVATAR,
          COALESCE(p.BIO, 'Mahasiswa Aktif • Semester 3') AS BIO,
          p.STREAK_HARIAN,
          CAST(COALESCE(SUM(l.JUMLAH_XP), 0) AS SIGNED) AS XP_PERIODE,
          p.TOTAL_XP
        FROM PENGGUNA p
        LEFT JOIN LOG_XP l 
          ON p.ID_PENGGUNA = l.ID_PENGGUNA 
          AND MONTH(l.LOG_DIBUAT_PADA) = MONTH(CURRENT_DATE())
          AND YEAR(l.LOG_DIBUAT_PADA) = YEAR(CURRENT_DATE())
        GROUP BY p.ID_PENGGUNA, p.NAMA_PENGGUNA, p.EMAIL, p.AVATAR, p.BIO, p.STREAK_HARIAN, p.TOTAL_XP
        ORDER BY XP_PERIODE DESC, p.TOTAL_XP DESC
        LIMIT 30
      `;
    } else if (periode === 'mingguan') {
      // XP yang didapat MINGGU INI
      query = `
        SELECT 
          p.ID_PENGGUNA, 
          p.NAMA_PENGGUNA, 
          p.EMAIL, 
          COALESCE(p.AVATAR, '👨‍🎓') AS AVATAR,
          COALESCE(p.BIO, 'Mahasiswa Aktif • Semester 3') AS BIO,
          p.STREAK_HARIAN,
          CAST(COALESCE(SUM(l.JUMLAH_XP), 0) AS SIGNED) AS XP_PERIODE,
          p.TOTAL_XP
        FROM PENGGUNA p
        LEFT JOIN LOG_XP l 
          ON p.ID_PENGGUNA = l.ID_PENGGUNA 
          AND YEARWEEK(l.LOG_DIBUAT_PADA, 1) = YEARWEEK(CURRENT_DATE(), 1)
        GROUP BY p.ID_PENGGUNA, p.NAMA_PENGGUNA, p.EMAIL, p.AVATAR, p.BIO, p.STREAK_HARIAN, p.TOTAL_XP
        ORDER BY XP_PERIODE DESC, p.TOTAL_XP DESC
        LIMIT 30
      `;
    } else {
      // 'sepanjang_waktu' atau 'keseluruhan'
      query = `
        SELECT 
          p.ID_PENGGUNA, 
          p.NAMA_PENGGUNA, 
          p.EMAIL, 
          COALESCE(p.AVATAR, '👨‍🎓') AS AVATAR,
          COALESCE(p.BIO, 'Mahasiswa Aktif • Semester 3') AS BIO,
          p.STREAK_HARIAN,
          p.TOTAL_XP AS XP_PERIODE,
          p.TOTAL_XP
        FROM PENGGUNA p
        ORDER BY p.TOTAL_XP DESC
        LIMIT 30
      `;
    }

    const [rows] = await pool.query(query);
    res.json(rows);
  } catch (e) {
    console.error('Error Get Leaderboard:', e);
    res.status(500).json({ pesan: 'Gagal mengambil data peringkat' });
  }
});

// ==========================================
// 2. SIMPAN HASIL KUIS MANDIRI (+XP & STREAK & LOG_XP)
// ==========================================
router.post('/mandiri/selesai', wajibLogin, async (req, res) => {
  const { attempt_token, answers, materi_judul } = req.body;
  let claims;
  try {
    claims = jwt.verify(attempt_token, process.env.JWT_SECRET, {
      issuer: 'kelazz-api',
      audience: 'kelazz-app',
      algorithms: ['HS256'],
    });
  } catch (error) {
    return res.status(401).json({ pesan: 'Token percobaan kuis tidak valid atau sudah kedaluwarsa' });
  }

  if (claims.sub !== req.user.sub) {
    return res.status(403).json({ pesan: 'Token percobaan kuis bukan milik akun ini' });
  }
  const correctAnswers = claims.correct_answers;
  if (
    typeof claims.jti !== 'string' ||
    !Array.isArray(correctAnswers) ||
    correctAnswers.length === 0 ||
    correctAnswers.length > 30 ||
    correctAnswers.some((answer) => !Number.isInteger(answer) || answer < 0 || answer > 3)
  ) {
    return res.status(401).json({ pesan: 'Token percobaan kuis tidak valid' });
  }

  if (
    !Array.isArray(answers) ||
    answers.length !== correctAnswers.length ||
    answers.some((answer) => !Number.isInteger(answer) || answer < 0 || answer > 3)
  ) {
    return res.status(400).json({ pesan: 'Jawaban yang dikirim tidak sesuai dengan jumlah soal' });
  }

  const { correctCount: jumlahBenar, xpEarned: xpDitambahkan } =
    calculateVerifiedQuizResult(correctAnswers, answers);
  const judulKuis = typeof materi_judul === 'string' ? materi_judul.trim().slice(0, 100) : '';
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();
    await connection.query(
      'INSERT INTO LOG_XP (ID_LOG, ID_PENGGUNA, JUMLAH_XP, KETERANGAN) VALUES (?, ?, ?, ?)',
      [claims.jti, req.user.sub, xpDitambahkan, `Kuis Mandiri: ${judulKuis || 'Latihan'}`]
    );
    await connection.query(
      `UPDATE PENGGUNA
       SET TOTAL_XP = TOTAL_XP + ?,
           STREAK_HARIAN = IF(TANGGAL_TERAKHIR_AKTIF = CURRENT_DATE(), STREAK_HARIAN, STREAK_HARIAN + 1),
           TANGGAL_TERAKHIR_AKTIF = CURRENT_DATE()
       WHERE ID_PENGGUNA = ?`,
      [xpDitambahkan, req.user.sub]
    );
    const [users] = await connection.query(
      `SELECT ID_PENGGUNA AS id_pengguna, NAMA_PENGGUNA AS nama_pengguna,
              TOTAL_XP AS total_xp, STREAK_HARIAN AS streak_harian, BIO AS bio, AVATAR AS avatar
       FROM PENGGUNA WHERE ID_PENGGUNA = ?`,
      [req.user.sub]
    );
    await connection.commit();
    return res.json({
      pesan: 'Hasil kuis mandiri berhasil diverifikasi dan disimpan',
      xp_earned: xpDitambahkan,
      jumlah_benar: jumlahBenar,
      user: users[0],
    });
  } catch (error) {
    await connection.rollback();
    if (error.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({ pesan: 'Percobaan kuis ini sudah pernah diberi poin' });
    }
    console.error('Error Selesai Kuis Mandiri:', error);
    return res.status(500).json({ pesan: 'Gagal menyimpan hasil kuis terverifikasi' });
  } finally {
    connection.release();
  }
});

// ==========================================
// 2c. DAPATKAN DATA KALENDER STREAK & HARI AKTIF XP REAL-TIME
// ==========================================
router.get('/streak-calendar', wajibLogin, async (req, res) => {
  const userId = req.user.sub;

  try {
    const [rows] = await pool.query(
      `SELECT 
         DATE_FORMAT(LOG_DIBUAT_PADA, '%Y-%m-%d') AS tanggal, 
         CAST(SUM(JUMLAH_XP) AS SIGNED) AS total_xp,
         COUNT(*) AS total_aktivitas
       FROM LOG_XP
       WHERE ID_PENGGUNA = ?
       GROUP BY DATE_FORMAT(LOG_DIBUAT_PADA, '%Y-%m-%d')
       ORDER BY tanggal ASC`,
      [userId]
    );

    const [user] = await pool.query(
      'SELECT STREAK_HARIAN, TOTAL_XP, TANGGAL_TERAKHIR_AKTIF FROM PENGGUNA WHERE ID_PENGGUNA = ?',
      [userId]
    );

    res.json({
      streak_harian: user[0]?.STREAK_HARIAN || 0,
      total_xp: user[0]?.TOTAL_XP || 0,
      tanggal_terakhir_aktif: user[0]?.TANGGAL_TERAKHIR_AKTIF,
      total_hari_aktif: rows.length,
      hari_aktif: rows,
    });
  } catch (e) {
    console.error('Error Get Streak Calendar:', e);
    res.status(500).json({ pesan: 'Gagal mengambil data kalender streak' });
  }
});

// ==========================================
// 3. HOST: BUAT RUANG LIVE KUIS BARU
// ==========================================
router.post('/ruang/buat', wajibLogin, async (req, res) => {
  const { soal_kuis, judul_kuis } = req.body;
  let questions;
  try {
    questions = normalizeLiveQuestions(soal_kuis);
  } catch (error) {
    return res.status(400).json({ pesan: error.message });
  }

  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();
    const idRuang = crypto.randomUUID();
    let kodeGame;
    for (let attempt = 0; attempt < 5; attempt += 1) {
      const candidate = `KLZ-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;
      const [existingRooms] = await connection.query(
        'SELECT ID_RUANG_MAIN FROM RUANG_MAIN WHERE KODE_GAME = ? LIMIT 1',
        [candidate]
      );
      if (existingRooms.length === 0) {
        kodeGame = candidate;
        break;
      }
    }
    if (!kodeGame) throw new Error('Gagal menghasilkan kode ruang unik. Silakan coba lagi.');

    const roomState = {
      judul_kuis: String(judul_kuis || 'Kuis Live').trim().slice(0, 100),
      questions,
      current_question_index: 0,
      question_started_at: null,
    };

    await connection.query(
      `INSERT INTO RUANG_MAIN
         (ID_RUANG_MAIN, ID_PENGGUNA, ID_CATATAN, KODE_GAME, STATUS, LOG_SOAL)
       VALUES (?, ?, NULL, ?, 'WAITING', ?)`,
      [idRuang, req.user.sub, kodeGame, JSON.stringify(roomState)]
    );
    await connection.query(
      `INSERT INTO PESERTA_MAIN (ID_PESERTA, ID_RUANG_MAIN, ID_PENGGUNA, SKOR, LOG_JAWABAN)
       VALUES (?, ?, ?, 0, '[]')`,
      [crypto.randomUUID(), idRuang, req.user.sub]
    );
    await connection.commit();

    return res.status(201).json({
      pesan: 'Ruang live kuis berhasil dibuat',
      id_ruang_main: idRuang,
      kode_game: kodeGame,
      status: 'WAITING',
    });
  } catch (error) {
    await connection.rollback();
    console.error('Error Buat Ruang Live:', error);
    return res.status(500).json({ pesan: 'Gagal membuat ruang kuis' });
  } finally {
    connection.release();
  }
});

// ==========================================
// 4. PESERTA: DAFTAR PESERTA RUANG LIVE KUIS
// ==========================================
router.get('/ruang/:id_ruang/peserta', wajibLogin, async (req, res) => {
  try {
    const [membership] = await pool.query(
      'SELECT ID_PESERTA FROM PESERTA_MAIN WHERE ID_RUANG_MAIN = ? AND ID_PENGGUNA = ? LIMIT 1',
      [req.params.id_ruang, req.user.sub]
    );
    if (membership.length === 0) {
      return res.status(403).json({ pesan: 'Anda belum bergabung ke ruang kuis ini' });
    }

    const [peserta] = await pool.query(
      `SELECT pm.ID_PESERTA, pm.ID_PENGGUNA, pm.SKOR,
              p.NAMA_PENGGUNA, COALESCE(p.AVATAR, '👨‍🎓') AS AVATAR
       FROM PESERTA_MAIN pm
       JOIN PENGGUNA p ON pm.ID_PENGGUNA = p.ID_PENGGUNA
       WHERE pm.ID_RUANG_MAIN = ?
       ORDER BY pm.PESERTA_BERGABUNG_PADA ASC`,
      [req.params.id_ruang]
    );
    res.json({ peserta });
  } catch (e) {
    console.error('Error Get Peserta Ruang:', e);
    res.status(500).json({ pesan: 'Gagal mengambil daftar peserta' });
  }
});

// 4b. PESERTA: GABUNG RUANG LIVE KUIS
router.post('/ruang/gabung', wajibLogin, async (req, res) => {
  const { kode_game } = req.body;

  if (typeof kode_game !== 'string' || !kode_game.trim()) {
    return res.status(400).json({ pesan: 'Kode game wajib diisi' });
  }

  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();
    const [ruang] = await connection.query(
      'SELECT ID_RUANG_MAIN, ID_PENGGUNA, KODE_GAME, STATUS FROM RUANG_MAIN WHERE KODE_GAME = ? LIMIT 1 FOR UPDATE',
      [kode_game.trim().toUpperCase()]
    );

    if (ruang.length === 0) {
      await connection.rollback();
      return res.status(404).json({ pesan: 'Kode ruang kuis tidak ditemukan' });
    }

    const room = ruang[0];
    const [existing] = await connection.query(
      'SELECT ID_PESERTA FROM PESERTA_MAIN WHERE ID_RUANG_MAIN = ? AND ID_PENGGUNA = ? LIMIT 1',
      [room.ID_RUANG_MAIN, req.user.sub]
    );

    if (existing.length > 0) {
      await connection.commit();
      return res.json({
        pesan: 'Anda sudah bergabung ke ruang live kuis',
        id_ruang_main: room.ID_RUANG_MAIN,
        kode_game: room.KODE_GAME,
        status: room.STATUS,
      });
    }

    if (room.STATUS !== 'WAITING') {
      await connection.rollback();
      return res.status(409).json({ pesan: 'Permainan sudah dimulai dan tidak menerima peserta baru' });
    }

    await connection.query(
      `INSERT INTO PESERTA_MAIN (ID_PESERTA, ID_RUANG_MAIN, ID_PENGGUNA, SKOR, LOG_JAWABAN)
       VALUES (?, ?, ?, 0, '[]')`,
      [crypto.randomUUID(), room.ID_RUANG_MAIN, req.user.sub]
    );
    await connection.commit();

    return res.status(201).json({
      pesan: 'Berhasil bergabung ke ruang live kuis',
      id_ruang_main: room.ID_RUANG_MAIN,
      kode_game: room.KODE_GAME,
      status: room.STATUS,
    });
  } catch (e) {
    await connection.rollback();
    console.error('Error Gabung Ruang Live:', e);
    return res.status(500).json({ pesan: 'Gagal bergabung ke ruang kuis' });
  } finally {
    connection.release();
  }
});

// ==========================================
// 5. HOST: MULAI PERMAINAN
// ==========================================
router.post('/ruang/:id_ruang/mulai', wajibLogin, async (req, res) => {
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();
    const [rooms] = await connection.query(
      'SELECT * FROM RUANG_MAIN WHERE ID_RUANG_MAIN = ? LIMIT 1 FOR UPDATE',
      [req.params.id_ruang]
    );

    if (rooms.length === 0) {
      await connection.rollback();
      return res.status(404).json({ pesan: 'Ruang kuis tidak ditemukan' });
    }
    const room = rooms[0];
    if (room.ID_PENGGUNA !== req.user.sub) {
      await connection.rollback();
      return res.status(403).json({ pesan: 'Hanya host yang dapat memulai permainan' });
    }
    if (room.STATUS !== 'WAITING') {
      await connection.rollback();
      return res.status(409).json({ pesan: 'Ruang tidak sedang menunggu permainan dimulai' });
    }

    const [participants] = await connection.query(
      'SELECT COUNT(*) AS total FROM PESERTA_MAIN WHERE ID_RUANG_MAIN = ?',
      [room.ID_RUANG_MAIN]
    );
    if (Number(participants[0].total) < 2) {
      await connection.rollback();
      return res.status(409).json({ pesan: 'Minimal satu teman harus bergabung sebelum permainan dimulai' });
    }

    const state = parseRoomState(room);
    state.question_started_at = Date.now();
    await connection.query(
      "UPDATE RUANG_MAIN SET STATUS = 'ACTIVE', LOG_SOAL = ? WHERE ID_RUANG_MAIN = ?",
      [JSON.stringify(state), room.ID_RUANG_MAIN]
    );
    await connection.commit();
    return res.json({ pesan: 'Permainan dimulai', status: 'ACTIVE' });
  } catch (error) {
    await connection.rollback();
    console.error('Error Mulai Live Quiz:', error);
    return res.status(500).json({ pesan: error.message || 'Gagal memulai permainan' });
  } finally {
    connection.release();
  }
});

// 5b. HOST DAN PESERTA: AMBIL STATUS PERMAINAN (polling)
router.get('/ruang/:id_ruang/state', wajibLogin, async (req, res) => {
  try {
    const [rooms] = await pool.query(
      'SELECT ID_RUANG_MAIN, ID_PENGGUNA, KODE_GAME, STATUS, LOG_SOAL FROM RUANG_MAIN WHERE ID_RUANG_MAIN = ? LIMIT 1',
      [req.params.id_ruang]
    );
    if (rooms.length === 0) {
      return res.status(404).json({ pesan: 'Ruang kuis tidak ditemukan' });
    }

    const room = rooms[0];
    const [participants] = await pool.query(
      `SELECT pm.ID_PENGGUNA, pm.SKOR, pm.LOG_JAWABAN,
              p.NAMA_PENGGUNA, COALESCE(p.AVATAR, '👨‍🎓') AS AVATAR
       FROM PESERTA_MAIN pm
       JOIN PENGGUNA p ON p.ID_PENGGUNA = pm.ID_PENGGUNA
       WHERE pm.ID_RUANG_MAIN = ?
       ORDER BY pm.PESERTA_BERGABUNG_PADA ASC`,
      [room.ID_RUANG_MAIN]
    );

    const participant = participants.find((item) => item.ID_PENGGUNA === req.user.sub);
    if (!participant) {
      return res.status(403).json({ pesan: 'Anda belum bergabung ke ruang kuis ini' });
    }

    const state = parseRoomState(room);
    const questionIndex = Number(state.current_question_index) || 0;
    const question = room.STATUS === 'ACTIVE' ? state.questions[questionIndex] : null;
    const answers = participants.map((item) => parseAnswerLog(item.LOG_JAWABAN));
    const answeredCount = answers.filter((log) =>
      log.some((answer) => answer.question_index === questionIndex)
    ).length;
    const myAnswers = parseAnswerLog(participant.LOG_JAWABAN);
    const myAnswerRecord = myAnswers.find((answer) => answer.question_index === questionIndex) || null;
    const timeLeft = room.STATUS === 'ACTIVE'
      ? getTimeLeft(state.question_started_at)
      : LIVE_QUIZ_SECONDS;
    const questionClosed = room.STATUS !== 'ACTIVE' ||
      timeLeft === 0 ||
      (participants.length > 0 && answeredCount === participants.length);
    const myAnswer = questionClosed ? myAnswerRecord : null;

    return res.json({
      room_id: room.ID_RUANG_MAIN,
      room_code: room.KODE_GAME,
      quiz_title: state.judul_kuis,
      status: room.STATUS,
      current_question_index: questionIndex,
      total_questions: state.questions.length,
      time_left_seconds: timeLeft,
      question: serializeLiveQuestion(question, questionClosed),
      has_answered: Boolean(myAnswerRecord),
      my_answer: myAnswer,
      answer_count: answeredCount,
      all_answered: participants.length > 0 && answeredCount === participants.length,
      participants: participants.map((item) => ({
        id: item.ID_PENGGUNA,
        name: item.NAMA_PENGGUNA,
        avatar: item.AVATAR,
        score: Number(item.SKOR) || 0,
        is_you: item.ID_PENGGUNA === req.user.sub,
        is_host: item.ID_PENGGUNA === room.ID_PENGGUNA,
        answered_current: parseAnswerLog(item.LOG_JAWABAN)
          .some((answer) => answer.question_index === questionIndex),
      })),
    });
  } catch (error) {
    console.error('Error Get Live Quiz State:', error);
    return res.status(500).json({ pesan: error.message || 'Gagal mengambil status permainan' });
  }
});

// 5c. PESERTA: KIRIM JAWABAN; skor dan kunci jawaban dihitung server.
router.post('/ruang/:id_ruang/jawab', wajibLogin, async (req, res) => {
  const optionIndex = req.body.option_index;
  if (!Number.isInteger(optionIndex) || optionIndex < -1 || optionIndex > 3) {
    return res.status(400).json({ pesan: 'Indeks jawaban tidak valid' });
  }

  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();
    const [rooms] = await connection.query(
      'SELECT * FROM RUANG_MAIN WHERE ID_RUANG_MAIN = ? LIMIT 1 FOR UPDATE',
      [req.params.id_ruang]
    );
    if (rooms.length === 0) {
      await connection.rollback();
      return res.status(404).json({ pesan: 'Ruang kuis tidak ditemukan' });
    }
    const room = rooms[0];
    if (room.STATUS !== 'ACTIVE') {
      await connection.rollback();
      return res.status(409).json({ pesan: 'Permainan tidak sedang aktif' });
    }

    const state = parseRoomState(room);
    const questionIndex = Number(state.current_question_index) || 0;
    if (!Number.isInteger(req.body.question_index) || req.body.question_index !== questionIndex) {
      await connection.rollback();
      return res.status(409).json({ pesan: 'Soal sudah berubah. Perbarui layar sebelum menjawab.' });
    }
    const question = state.questions[questionIndex];
    if (!question || !state.question_started_at) {
      await connection.rollback();
      return res.status(409).json({ pesan: 'Soal aktif tidak ditemukan' });
    }

    const [participants] = await connection.query(
      'SELECT ID_PESERTA, SKOR, LOG_JAWABAN FROM PESERTA_MAIN WHERE ID_RUANG_MAIN = ? AND ID_PENGGUNA = ? LIMIT 1 FOR UPDATE',
      [room.ID_RUANG_MAIN, req.user.sub]
    );
    if (participants.length === 0) {
      await connection.rollback();
      return res.status(403).json({ pesan: 'Anda belum bergabung ke ruang kuis ini' });
    }

    const participant = participants[0];
    const answerLog = parseAnswerLog(participant.LOG_JAWABAN);
    if (answerLog.some((answer) => answer.question_index === questionIndex)) {
      await connection.rollback();
      return res.status(409).json({ pesan: 'Jawaban untuk soal ini sudah tersimpan' });
    }

    const now = Date.now();
    const result = calculateLiveQuizScore(question, optionIndex, state.question_started_at, now);
    const { option_index: submittedOption, is_correct: isCorrect, points } = result;
    const updatedScore = Number(participant.SKOR || 0) + points;

    answerLog.push({
      question_index: questionIndex,
      option_index: submittedOption,
      is_correct: isCorrect,
      points,
      answered_at: now,
    });
    await connection.query(
      'UPDATE PESERTA_MAIN SET SKOR = ?, LOG_JAWABAN = ? WHERE ID_PESERTA = ?',
      [updatedScore, JSON.stringify(answerLog), participant.ID_PESERTA]
    );
    await connection.commit();

    return res.json({
      saved: true,
    });
  } catch (error) {
    await connection.rollback();
    console.error('Error Simpan Jawaban Live Quiz:', error);
    return res.status(500).json({ pesan: error.message || 'Gagal menyimpan jawaban' });
  } finally {
    connection.release();
  }
});

// 5d. HOST: LANJUT KE SOAL BERIKUTNYA ATAU AKHIRI PERMAINAN
router.post('/ruang/:id_ruang/lanjut', wajibLogin, async (req, res) => {
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();
    const [rooms] = await connection.query(
      'SELECT * FROM RUANG_MAIN WHERE ID_RUANG_MAIN = ? LIMIT 1 FOR UPDATE',
      [req.params.id_ruang]
    );
    if (rooms.length === 0) {
      await connection.rollback();
      return res.status(404).json({ pesan: 'Ruang kuis tidak ditemukan' });
    }

    const room = rooms[0];
    if (room.ID_PENGGUNA !== req.user.sub) {
      await connection.rollback();
      return res.status(403).json({ pesan: 'Hanya host yang dapat melanjutkan soal' });
    }
    if (room.STATUS !== 'ACTIVE') {
      await connection.rollback();
      return res.status(409).json({ pesan: 'Permainan tidak sedang aktif' });
    }

    const state = parseRoomState(room);
    const [participantRows] = await connection.query(
      'SELECT LOG_JAWABAN FROM PESERTA_MAIN WHERE ID_RUANG_MAIN = ?',
      [room.ID_RUANG_MAIN]
    );
    const everyoneAnswered = participantRows.length > 0 && participantRows.every((item) =>
      parseAnswerLog(item.LOG_JAWABAN)
        .some((answer) => answer.question_index === state.current_question_index)
    );
    if (!everyoneAnswered && getTimeLeft(state.question_started_at) > 0) {
      await connection.rollback();
      return res.status(409).json({ pesan: 'Tunggu semua peserta menjawab atau waktu soal habis' });
    }

    state.current_question_index += 1;
    if (state.current_question_index >= state.questions.length) {
      state.finished_at = Date.now();
      await connection.query(
        "UPDATE RUANG_MAIN SET STATUS = 'FINISHED', LOG_SOAL = ? WHERE ID_RUANG_MAIN = ?",
        [JSON.stringify(state), room.ID_RUANG_MAIN]
      );
      await connection.commit();
      return res.json({ status: 'FINISHED' });
    }

    state.question_started_at = Date.now();
    await connection.query(
      'UPDATE RUANG_MAIN SET LOG_SOAL = ? WHERE ID_RUANG_MAIN = ?',
      [JSON.stringify(state), room.ID_RUANG_MAIN]
    );
    await connection.commit();
    return res.json({
      status: 'ACTIVE',
      current_question_index: state.current_question_index,
    });
  } catch (error) {
    await connection.rollback();
    console.error('Error Lanjut Live Quiz:', error);
    return res.status(500).json({ pesan: error.message || 'Gagal melanjutkan soal' });
  } finally {
    connection.release();
  }
});

// ==========================================
// 6. DAFTAR TEMAN / PENGGUNA LAIN UNTUK DIUNDANG
// ==========================================
router.get('/teman', wajibLogin, async (req, res) => {
  try {
    const [teman] = await pool.query(
      `SELECT ID_PENGGUNA, NAMA_PENGGUNA, COALESCE(AVATAR, '👨‍🎓') AS AVATAR, STREAK_HARIAN 
       FROM PENGGUNA 
       WHERE ID_PENGGUNA != ? 
       ORDER BY NAMA_PENGGUNA ASC 
       LIMIT 50`,
      [req.user.sub]
    );
    res.json({ teman });
  } catch (e) {
    console.error('Error Get Teman:', e);
    res.status(500).json({ pesan: 'Gagal mengambil daftar pengguna' });
  }
});

// ==========================================
// 7. UNDANG TEMAN KE RUANG LIVE KUIS (Push Notification)
// ==========================================
router.post('/ruang/undang', wajibLogin, async (req, res) => {
  const { id_teman, id_teman_list, kode_game, nama_kuis } = req.body;
  const idHost = req.user.sub;

  if (!kode_game) {
    return res.status(400).json({ pesan: 'Kode game ruang kuis wajib disertakan' });
  }

  // Gabungkan id_teman tunggal atau array
  const daftarTarget = [];
  if (id_teman) daftarTarget.push(id_teman);
  if (Array.isArray(id_teman_list)) {
    daftarTarget.push(...id_teman_list);
  }

  const targetUnik = [...new Set(daftarTarget)].filter((id) => id && id !== idHost);

  if (targetUnik.length === 0) {
    return res.status(400).json({ pesan: 'Pilih minimal satu teman untuk diundang' });
  }

  try {
    // Ambil nama pengguna yang mengundang
    const [hostRows] = await pool.query(
      'SELECT NAMA_PENGGUNA FROM PENGGUNA WHERE ID_PENGGUNA = ?',
      [idHost]
    );
    const namaHost = hostRows[0]?.NAMA_PENGGUNA || 'Teman Anda';
    const judulKuis = nama_kuis ? `"${nama_kuis}"` : 'bersama';

    let berhasilDikirim = 0;
    for (const idTarget of targetUnik) {
      const hasil = await kirimNotifikasiKeUser(idTarget, {
        title: 'Tantangan Kuis Tim! ⚔️',
        body: `${namaHost} mengundangmu bermain kuis ${judulKuis} (Kode: ${kode_game}). Yuk gabung sekarang!`,
        data: {
          screen: 'LobbyKuisScreen',
          kode_game: kode_game,
        },
      });
      if (hasil.length > 0) berhasilDikirim++;
    }

    res.json({
      pesan: `Undangan kuis terkirim ke ${targetUnik.length} teman (${berhasilDikirim} perangkat menerima notifikasi)`,
      berhasil_terkirim: berhasilDikirim,
    });
  } catch (e) {
    console.error('Error Undang Teman Kuis:', e);
    res.status(500).json({ pesan: 'Gagal mengirim undangan kuis' });
  }
});

export default router;

