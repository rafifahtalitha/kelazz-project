import assert from 'node:assert/strict';
import { afterEach, test } from 'node:test';
import { hasilkanMateriBelajar } from '../services/geminiService.js';

const originalFetch = globalThis.fetch;
const originalApiKey = process.env.GEMINI_API_KEY;

afterEach(() => {
  globalThis.fetch = originalFetch;
  if (originalApiKey === undefined) {
    delete process.env.GEMINI_API_KEY;
  } else {
    process.env.GEMINI_API_KEY = originalApiKey;
  }
});

test('mengirim sumber foto ke Interactions API dan mengembalikan ringkasan AI', async () => {
  process.env.GEMINI_API_KEY = 'test-key';
  const generated = {
    konten_terekstrak: 'Isi yang terbaca pada foto.',
    ringkasan: Array.from({ length: 4 }, (_, index) => ({
      poinUtama: `Konsep ${index + 1}`,
      detail: `Penjelasan konsep ${index + 1}.`,
      subpoin: ['Poin pertama', 'Poin kedua'],
    })),
    roadmap: [{ title: 'Memahami dasar', detail: 'Pelajari istilah utama.' }],
    alur_roadmap: '1. Memahami dasar',
    soal_kuis: [],
  };
  let requestUrl;
  let requestOptions;

  globalThis.fetch = async (url, options) => {
    requestUrl = url;
    requestOptions = options;
    return {
      ok: true,
      status: 200,
      json: async () => ({
        status: 'completed',
        steps: [{
          type: 'model_output',
          content: [{ type: 'text', text: JSON.stringify(generated) }],
        }],
      }),
    };
  };

  const result = await hasilkanMateriBelajar({
    judul: 'Fotosintesis',
    jenisSumber: 'photo',
    fileBase64: 'Zm9v',
    mimeType: 'image/png',
    generateQuiz: false,
  });

  const payload = JSON.parse(requestOptions.body);
  assert.equal(requestUrl, 'https://generativelanguage.googleapis.com/v1beta/interactions');
  assert.equal(requestOptions.headers['x-goog-api-key'], 'test-key');
  assert.equal(payload.store, false);
  assert.deepEqual(payload.input[1], {
    type: 'image',
    data: 'Zm9v',
    mime_type: 'image/png',
  });
  assert.equal(result.ringkasan[0].detail, 'Penjelasan konsep 1.');
});

test('mengirim materi teks dan mengembalikan lima soal kuis dari Gemini', async () => {
  process.env.GEMINI_API_KEY = 'test-key';
  const generated = {
    konten_terekstrak: 'Klorofil menyerap cahaya.',
    ringkasan: Array.from({ length: 4 }, (_, index) => ({
      poinUtama: `Konsep ${index + 1}`,
      detail: `Penjelasan konsep ${index + 1}.`,
      subpoin: ['Poin pertama', 'Poin kedua'],
    })),
    roadmap: [{ title: 'Memahami dasar', detail: 'Pelajari istilah utama.' }],
    alur_roadmap: '1. Memahami dasar',
    soal_kuis: Array.from({ length: 5 }, (_, index) => ({
      pertanyaan: `Pertanyaan ${index + 1}?`,
      pilihan_jawaban: ['Opsi A', 'Opsi B', 'Opsi C', 'Opsi D'],
      jawaban_benar: 0,
      pembahasan: 'Jawaban ada di materi.',
    })),
  };
  let payload;
  globalThis.fetch = async (_url, options) => {
    payload = JSON.parse(options.body);
    return {
      ok: true,
      status: 200,
      json: async () => ({ output_text: JSON.stringify(generated) }),
    };
  };

  const result = await hasilkanMateriBelajar({
    judul: 'Fotosintesis',
    jenisSumber: 'text',
    isiMateri: 'Klorofil menyerap cahaya untuk membantu proses fotosintesis.',
  });

  assert.equal(payload.input.length, 1);
  assert.match(payload.input[0].text, /Klorofil menyerap cahaya/);
  assert.equal(result.soal_kuis.length, 5);
  assert.equal(result.soal_kuis[0].opsi.length, 4);
});

test('tidak mengganti kegagalan API Gemini dengan rangkuman buatan lokal', async () => {
  process.env.GEMINI_API_KEY = 'test-key';
  let requestCount = 0;
  globalThis.fetch = async () => {
    requestCount += 1;
    return {
      ok: false,
      status: 403,
      json: async () => ({ error: { message: 'API key tidak valid.' } }),
    };
  };

  await assert.rejects(
    hasilkanMateriBelajar({
      judul: 'Fotosintesis',
      jenisSumber: 'text',
      isiMateri: 'Klorofil menyerap cahaya untuk membantu proses fotosintesis.',
      generateQuiz: false,
    }),
    /API key tidak valid/
  );
  assert.equal(requestCount, 1);
});
