import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  calculateLiveQuizScore,
  calculateLiveQuizXp,
  calculateVerifiedQuizResult,
  normalizeInviteUsernames,
  normalizeLiveQuestions,
  serializeLiveQuestion,
} from '../routes/kuis.js';

test('menormalisasi format soal dari catatan frontend', () => {
  const [question] = normalizeLiveQuestions([{
    id: 'question-1',
    pertanyaan: 'Pilih jawaban yang benar?',
    opsi: ['A', 'B', 'C', 'D'],
    jawabanBenar: 2,
  }]);

  assert.deepEqual(question.pilihan_jawaban, ['A', 'B', 'C', 'D']);
  assert.equal(question.jawaban_benar, 2);
});

test('menolak soal yang tidak memiliki empat opsi atau jawaban valid', () => {
  assert.throws(
    () => normalizeLiveQuestions([{
      pertanyaan: 'Pertanyaan tidak lengkap',
      opsi: ['A', 'B'],
      jawabanBenar: 0,
    }]),
    /Format salah satu soal tidak valid/
  );
  assert.throws(() => normalizeLiveQuestions([]), /1 sampai 30 soal/);
});

test('menghitung skor dari ketepatan dan sisa waktu pada server', () => {
  const question = { jawaban_benar: 1 };
  const startedAt = 1000;

  assert.deepEqual(calculateLiveQuizScore(question, 1, startedAt, 8000), {
    option_index: 1,
    is_correct: true,
    points: 1480,
    timed_out: false,
  });
  assert.equal(calculateLiveQuizScore(question, 2, startedAt, 8000).points, 0);
  assert.deepEqual(calculateLiveQuizScore(question, 1, startedAt, 16000), {
    option_index: -1,
    is_correct: false,
    points: 0,
    timed_out: true,
  });
});

test('menghitung XP kuis mandiri dari jawaban, partisipasi, dan kecepatan menjawab', () => {
  // 2 benar tanpa durasi (2*10) + 1 salah (2) = 22 XP
  assert.deepEqual(
    calculateVerifiedQuizResult([2, 1, 0], [2, 3, 0]),
    { correctCount: 2, xpEarned: 22 }
  );
  // Semua salah tetap mendapat XP partisipasi (3*2 = 6 XP), lebih rendah dari jawaban benar
  assert.deepEqual(
    calculateVerifiedQuizResult([2, 1, 0], [0, 0, 1]),
    { correctCount: 0, xpEarned: 6 }
  );
  // Jawaban benar cepat (<= 5s -> +5 bonus, <= 10s -> +3 bonus) mendapat XP lebih tinggi
  const fastResult = calculateVerifiedQuizResult([2, 1, 0], [2, 3, 0], [3000, 4000, 8000]);
  const slowResult = calculateVerifiedQuizResult([2, 1, 0], [2, 3, 0], [20000, 4000, 20000]);
  assert.equal(fastResult.xpEarned, 30); // (10+5) + 2 + (10+3)
  assert.equal(slowResult.xpEarned, 22); // 10 + 2 + 10
  assert.ok(fastResult.xpEarned > slowResult.xpEarned);

  assert.throws(
    () => calculateVerifiedQuizResult([2, 1], [2]),
    /Jawaban yang dikirim tidak sesuai/
  );
  assert.throws(
    () => calculateVerifiedQuizResult([4], [4]),
    /Jawaban yang dikirim tidak sesuai/
  );
});

test('menghitung XP live quiz untuk peserta (benar, salah, dan kecepatan)', () => {
  const fastCorrectXp = calculateLiveQuizXp(
    [
      { question_index: 0, is_correct: true, points: 1780 },
      { question_index: 1, is_correct: false, points: 0 },
    ],
    2
  );
  const slowCorrectXp = calculateLiveQuizXp(
    [
      { question_index: 0, is_correct: true, points: 1060 },
      { question_index: 1, is_correct: false, points: 0 },
    ],
    2
  );
  const allWrongXp = calculateLiveQuizXp(
    [
      { question_index: 0, is_correct: false, points: 0 },
      { question_index: 1, is_correct: false, points: 0 },
    ],
    2
  );

  assert.ok(allWrongXp > 0);
  assert.ok(slowCorrectXp > allWrongXp);
  assert.ok(fastCorrectXp > slowCorrectXp);
});

test('hanya mengungkap kunci dan pembahasan setelah soal live ditutup', () => {
  const question = {
    id: 'question-1',
    pertanyaan: 'Pilih jawaban yang benar?',
    pilihan_jawaban: ['A', 'B', 'C', 'D'],
    jawaban_benar: 2,
    pembahasan: 'Penjelasan singkat.',
  };

  assert.deepEqual(serializeLiveQuestion(question, false), {
    id: 'question-1',
    pertanyaan: 'Pilih jawaban yang benar?',
    pilihan_jawaban: ['A', 'B', 'C', 'D'],
  });
  assert.equal(serializeLiveQuestion(question, true).correct_answer, 2);
  assert.equal(serializeLiveQuestion(null, false), null);
});

test('menormalisasi daftar username undangan kuis tanpa duplikat', () => {
  assert.deepEqual(
    normalizeInviteUsernames({
      username: ' @Budi , ani, budi ',
      usernames: ['Citra', '@Ani', ''],
    }),
    ['Budi', 'ani', 'Citra']
  );
  assert.deepEqual(normalizeInviteUsernames({}), []);
});
