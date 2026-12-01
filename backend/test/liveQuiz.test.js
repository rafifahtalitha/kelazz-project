import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  calculateLiveQuizScore,
  calculateVerifiedQuizResult,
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

test('menghitung XP kuis mandiri dari jawaban dan kunci yang ditandatangani server', () => {
  assert.deepEqual(
    calculateVerifiedQuizResult([2, 1, 0], [2, 3, 0]),
    { correctCount: 2, xpEarned: 20 }
  );
  assert.throws(
    () => calculateVerifiedQuizResult([2, 1], [2]),
    /Jawaban yang dikirim tidak sesuai/
  );
  assert.throws(
    () => calculateVerifiedQuizResult([4], [4]),
    /Jawaban yang dikirim tidak sesuai/
  );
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
