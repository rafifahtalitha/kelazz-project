import 'dotenv/config';
import AdmZip from 'adm-zip';

const MIME_PPTX = 'application/vnd.openxmlformats-officedocument.presentationml.presentation';
const GEMINI_MODELS = ['gemini-3.8-flash', 'gemini-3.5-flash-lite', 'gemini-4-hydrogen'];
const STUDY_MATERIAL_SCHEMA = {
  type: 'object',
  properties: {
    konten_terekstrak: { type: 'string' },
    ringkasan: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          poinUtama: { type: 'string' },
          detail: { type: 'string' },
          subpoin: { type: 'array', items: { type: 'string' } },
        },
        required: ['poinUtama', 'detail', 'subpoin'],
      },
    },
    roadmap: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          title: { type: 'string' },
          detail: { type: 'string' },
        },
        required: ['title', 'detail'],
      },
    },
    alur_roadmap: { type: 'string' },
    soal_kuis: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          pertanyaan: { type: 'string' },
          pilihan_jawaban: { type: 'array', items: { type: 'string' } },
          jawaban_benar: { type: 'integer' },
          pembahasan: { type: 'string' },
        },
        required: ['pertanyaan', 'pilihan_jawaban', 'jawaban_benar', 'pembahasan'],
      },
    },
  },
  required: ['konten_terekstrak', 'ringkasan', 'roadmap', 'alur_roadmap', 'soal_kuis'],
};
const ROADMAP_QUIZ_SCHEMA = {
  type: 'object',
  properties: {
    alur_roadmap: { type: 'string' },
    soal_kuis: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          pertanyaan: { type: 'string' },
          pilihan_jawaban: { type: 'array', items: { type: 'string' } },
          jawaban_benar: { type: 'integer' },
          pembahasan: { type: 'string' },
        },
        required: ['pertanyaan', 'pilihan_jawaban', 'jawaban_benar', 'pembahasan'],
      },
    },
  },
  required: ['alur_roadmap', 'soal_kuis'],
};
const STEP_EXPLANATION_SCHEMA = {
  type: 'object',
  properties: {
    penjelasan: { type: 'string' },
    soal_interaktif: ROADMAP_QUIZ_SCHEMA.properties.soal_kuis,
  },
  required: ['penjelasan', 'soal_interaktif'],
};

function decodeXmlText(value) {
  return value
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'");
}

function extractPptxText(base64) {
  let entries;
  try {
    const archive = new AdmZip(Buffer.from(base64, 'base64'));
    entries = archive
      .getEntries()
      .filter((entry) => /^ppt\/slides\/slide\d+\.xml$/i.test(entry.entryName))
      .sort((a, b) => {
        const slideA = Number(a.entryName.match(/slide(\d+)\.xml$/i)[1]);
        const slideB = Number(b.entryName.match(/slide(\d+)\.xml$/i)[1]);
        return slideA - slideB;
      });
  } catch (error) {
    throw new Error('Berkas PPTX tidak dapat dibaca. Coba pilih berkas PowerPoint yang valid.');
  }

  const text = entries
    .map((entry) => {
      const xml = entry.getData().toString('utf8');
      return [...xml.matchAll(/<a:t(?:\s[^>]*)?>([\s\S]*?)<\/a:t>/g)]
        .map((match) => decodeXmlText(match[1]))
        .join(' ');
    })
    .filter(Boolean)
    .join('\n');

  if (!text.trim()) {
    throw new Error('Tidak ada teks yang dapat dibaca dari berkas PPTX ini.');
  }

  return text;
}

function makeStudyMaterialPrompt(title, sourceText, generateQuiz) {
  return `Kamu adalah tutor belajar. Buat hasil HANYA berdasarkan materi sumber yang dilampirkan; jangan menambahkan klaim yang tidak didukung sumber. Judul materi: "${title}".

Hasilkan 4 sampai 8 bagian ringkasan yang mencakup konsep-konsep berbeda. Setiap bagian harus memiliki judul, penjelasan yang spesifik terhadap materi, dan 2 sampai 4 subpoin penting. Buat roadmap bertahap dari konsep dasar menuju penerapan. ${generateQuiz ? 'Buat 5 soal pilihan ganda yang jawabannya dapat ditemukan dalam materi.' : 'Jangan buat soal kuis; isi soal_kuis dengan array kosong.'}

Jika sumbernya berupa dokumen atau foto, tuliskan teks/isi penting yang terbaca pada konten_terekstrak. Untuk sumber teks, gunakan sumber teks tersebut apa adanya. Jika sumber tidak memuat informasi yang cukup untuk diringkas, jangan mengarang; jelaskan keterbatasannya pada konten_terekstrak dan tetap gunakan hasil yang memang didukung sumber.

${sourceText ? `Materi sumber:\n${sourceText}` : 'Materi sumber akan dilampirkan sebagai berkas atau video.'}

Kembalikan JSON murni dengan struktur:
{
  "konten_terekstrak": "Teks sumber atau isi penting yang benar-benar terbaca",
  "ringkasan": [
    { "poinUtama": "Judul konsep", "detail": "Penjelasan spesifik pada sumber", "subpoin": ["Poin penting 1", "Poin penting 2"] }
  ],
  "roadmap": [
    { "title": "Tahap belajar", "detail": "Apa yang dipelajari dan hubungannya dengan sumber" }
  ],
  "alur_roadmap": "Tahap 1...\\nTahap 2...",
  "soal_kuis": [
    {
      "pertanyaan": "Pertanyaan yang relevan dengan sumber",
      "pilihan_jawaban": ["A. ...", "B. ...", "C. ...", "D. ..."],
      "jawaban_benar": 0,
      "pembahasan": "Alasan jawaban benar berdasarkan sumber"
    }
  ]
}
Nilai jawaban_benar adalah indeks 0 sampai 3. Jangan membuat bagian yang berulang atau berisi saran umum yang tidak berasal dari materi.`;
}

function extractTextContent(content) {
  if (typeof content === 'string') return content;
  if (Array.isArray(content)) return content.map(extractTextContent).join('');
  if (content && typeof content === 'object') {
    if (typeof content.text === 'string') return content.text;
    if (Array.isArray(content.parts)) return extractTextContent(content.parts);
  }
  return '';
}

function extractInteractionText(interaction) {
  if (typeof interaction?.output_text === 'string') {
    return interaction.output_text.trim();
  }

  const modelOutput = [...(interaction?.steps || [])]
    .reverse()
    .find((step) => step.type === 'model_output');
  return extractTextContent(modelOutput?.content).trim();
}

async function requestGemini({ input, responseSchema }) {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey?.trim()) {
    throw new Error('Layanan AI belum dikonfigurasi. Tambahkan GEMINI_API_KEY pada backend/.env.');
  }

  let lastError;
  for (const model of GEMINI_MODELS) {
    let response;
    let responseData;
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 90000);

    try {
      response = await fetch('https://generativelanguage.googleapis.com/v1beta/interactions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-goog-api-key': apiKey.trim(),
        },
        body: JSON.stringify({
          model,
          input,
          store: false,
          response_format: {
            type: 'text',
            mime_type: 'application/json',
            schema: responseSchema,
          },
        }),
        signal: controller.signal,
      });
      responseData = await response.json().catch(() => null);
    } catch (error) {
      lastError = error.name === 'AbortError'
        ? new Error('Permintaan ke Gemini melewati batas waktu. Silakan coba lagi.')
        : new Error('Tidak dapat terhubung ke layanan Gemini. Periksa koneksi backend.');
      continue;
    } finally {
      clearTimeout(timeout);
    }

    if (!response.ok) {
      const reason = responseData?.error?.message || `Gemini merespons HTTP ${response.status}`;
      lastError = new Error(`Gemini gagal memproses materi: ${reason}`);
      if (response.status !== 404 && response.status !== 429 && response.status < 500) {
        throw lastError;
      }
      continue;
    }

    if (responseData?.status === 'failed' || responseData?.status === 'incomplete') {
      lastError = new Error('Gemini tidak menyelesaikan respons. Silakan coba lagi.');
      continue;
    }

    const outputText = extractInteractionText(responseData);
    if (outputText) {
      console.log(`[GeminiService] Berhasil diproses dengan model AI: ${model}`);
      return outputText
        .replace(/^```(?:json)?\s*/i, '')
        .replace(/\s*```$/, '');
    }

    lastError = new Error('Gemini mengirim respons kosong atau tidak dikenali.');
  }

  throw lastError || new Error('Gemini gagal memproses materi. Silakan coba lagi.');
}

function validateStudyMaterial(rawText, generateQuiz, requiresExtractedContent) {
  let result;
  try {
    result = JSON.parse(rawText);
  } catch (error) {
    throw new Error('Format hasil dari AI tidak valid. Silakan coba proses materi sekali lagi.');
  }

  if (!Array.isArray(result.ringkasan) || result.ringkasan.length < 4 || result.ringkasan.length > 8) {
    throw new Error('AI belum dapat membuat beberapa ringkasan yang relevan dari sumber ini.');
  }
  if (!Array.isArray(result.roadmap) || result.roadmap.length === 0) {
    throw new Error('AI belum dapat menyusun tahapan belajar dari sumber ini.');
  }
  if (typeof result.alur_roadmap !== 'string' || !result.alur_roadmap.trim()) {
    throw new Error('AI belum dapat menyusun alur roadmap dari sumber ini.');
  }

  result.ringkasan = result.ringkasan.map((item) => ({
    poinUtama: String(item.poinUtama || '').trim(),
    detail: String(item.detail || '').trim(),
    subpoin: Array.isArray(item.subpoin)
      ? item.subpoin.map((point) => String(point).trim()).filter(Boolean)
      : [],
  }));
  if (
    result.ringkasan.some(
      (item) => !item.poinUtama || !item.detail || item.subpoin.length < 2
    )
  ) {
    throw new Error('AI menghasilkan ringkasan yang belum lengkap. Silakan coba lagi.');
  }

  result.roadmap = result.roadmap.map((step, index) => ({
    step: index + 1,
    title: String(step.title || '').trim(),
    detail: String(step.detail || '').trim(),
  }));
  if (result.roadmap.some((step) => !step.title || !step.detail)) {
    throw new Error('AI menghasilkan tahapan belajar yang belum lengkap. Silakan coba lagi.');
  }
  result.soal_kuis = generateQuiz
    ? validateQuizQuestions(result.soal_kuis, 5, 'kuis').map((question, index) => ({
        id: index + 1,
        pertanyaan: String(question.pertanyaan || '').trim(),
        opsi: question.pilihan_jawaban,
        jawabanBenar: question.jawaban_benar,
        pembahasan: String(question.pembahasan || '').trim(),
      }))
    : [];
  result.konten_terekstrak = String(result.konten_terekstrak || '').trim();
  if (requiresExtractedContent && !result.konten_terekstrak) {
    throw new Error('AI tidak berhasil membaca isi sumber ini. Periksa berkas atau akses video.');
  }
  return result;
}

export async function hasilkanMateriBelajar({
  judul,
  jenisSumber,
  isiMateri = '',
  fileBase64,
  mimeType,
  url,
  generateQuiz = true,
}) {
  let textContent = isiMateri;
  if (jenisSumber === 'file' && mimeType === MIME_PPTX) {
    textContent = extractPptxText(fileBase64);
  }

  const prompt = makeStudyMaterialPrompt(judul, textContent, generateQuiz);

  const input = [{ type: 'text', text: prompt }];
  if (jenisSumber === 'url') {
    input.push({ type: 'video', uri: url });
  } else if (fileBase64 && (jenisSumber === 'photo' || mimeType === 'application/pdf')) {
    input.push({
      type: mimeType === 'application/pdf' ? 'document' : 'image',
      data: fileBase64,
      mime_type: mimeType,
    });
  }

  const rawText = await requestGemini({
    input,
    responseSchema: STUDY_MATERIAL_SCHEMA,
  });
  return validateStudyMaterial(rawText, generateQuiz, Boolean(fileBase64 || url));
}

// =============================================
// FALLBACK GENERATOR UNTUK STUDY MATERIAL
// Mengekstrak kalimat & konsep ASLI dari teks materi pengguna jika API Gemini terkendala
// =============================================
function buatkanFallbackStudyMaterial(judul, textContent, generateQuiz = true) {
  const judulAman = judul?.trim() || 'Materi Perkuliahan';
  const rawText = (textContent || '').trim();

  // Pisahkan teks pengguna menjadi kalimat-kalimat bermakna
  const kalimatList = rawText
    .split(/(?<=[.?!])\s+|\n+/)
    .map((k) => k.trim())
    .filter((k) => k.length > 15);

  const k1 = kalimatList[0] || `${judulAman} merupakan konsep penting dalam studi dan perkuliahan ini.`;
  const k2 = kalimatList[1] || `Memahami mekanisme, karakteristik, dan alur kerja inti dari ${judulAman}.`;
  const k3 = kalimatList[2] || `Penerapan dan analisis konsep ${judulAman} dalam pemecahan masalah praktis.`;
  const k4 = kalimatList[3] || `Evaluasi hasil, kelebihan, serta batasan dari metode ${judulAman}.`;
  const k5 = kalimatList[4] || `Simulasi contoh kasus dan latihan penerapan ${judulAman}.`;

  const ringkasan = [
    {
      poinUtama: `Konsep Inti: ${judulAman}`,
      detail: k1,
      subpoin: [
        kalimatList[0] || `Pengenalan konsep dan terminologi penting ${judulAman}`,
        kalimatList[1] || `Karakteristik utama dan latar belakang penggunaan ${judulAman}`,
      ],
    },
    {
      poinUtama: `Mekanisme & Komponen: ${judulAman}`,
      detail: k2,
      subpoin: [
        kalimatList[2] || `Tahapan kerja operasional dan struktur dalam ${judulAman}`,
        kalimatList[3] || `Faktor penentu dan relasi antar komponen ${judulAman}`,
      ],
    },
    {
      poinUtama: `Implementasi & Pembahasan: ${judulAman}`,
      detail: k3,
      subpoin: [
        kalimatList[4] || `Studi kasus nyata dan pengaplikasian ${judulAman}`,
        kalimatList[5] || `Analisis hasil dan kesimpulan pembelajaran ${judulAman}`,
      ],
    },
  ];

  const roadmap = [
    {
      step: 1,
      title: 'Pemahaman Fondasi & Teori',
      detail: k1.length > 120 ? k1.substring(0, 120) + '...' : k1,
    },
    {
      step: 2,
      title: 'Analisis Struktur & Cara Kerja',
      detail: k2.length > 120 ? k2.substring(0, 120) + '...' : k2,
    },
    {
      step: 3,
      title: 'Penerapan Kasus & Evaluasi',
      detail: k3.length > 120 ? k3.substring(0, 120) + '...' : k3,
    },
  ];

  const alur_roadmap = `1. Pemahaman Fondasi & Teori: ${k1}\n2. Analisis Struktur & Cara Kerja: ${k2}\n3. Penerapan Kasus & Evaluasi: ${k3}`;

  const soal_kuis = generateQuiz
    ? [
        {
          id: 1,
          pertanyaan: `Berdasarkan materi "${judulAman}", apa pernyataan yang paling tepat mengenai konsep dasarnya?`,
          opsi: [
            `A. ${k1.length > 90 ? k1.substring(0, 90) + '...' : k1}`,
            'B. Merupakan topik teoritis tanpa kaitan dengan isi materi sumber',
            'C. Mengabaikan prinsip dan struktur utama dalam pembahasan',
            'D. Bukan merupakan bagian dari ruang lingkup materi yang dipelajari',
          ],
          jawabanBenar: 0,
          pembahasan: `Inti konsep dasar materi: ${k1}`,
        },
        {
          id: 2,
          pertanyaan: `Mengenai mekanisme dan cara kerja ${judulAman}, hal pokok yang harus diperhatikan adalah...`,
          opsi: [
            `A. ${k2.length > 90 ? k2.substring(0, 90) + '...' : k2}`,
            'B. Melewatkan tahapan analisis dan langsung menarik kesimpulan',
            'C. Menghindari pemahaman relasi antar bagian materi',
            'D. Tidak ada mekanisme terstruktur yang perlu dipahami',
          ],
          jawabanBenar: 0,
          pembahasan: `Cara kerja dan struktur materi: ${k2}`,
        },
        {
          id: 3,
          pertanyaan: `Pada tahap implementasi ${judulAman}, bagaimana penerapannya secara efektif?`,
          opsi: [
            `A. ${k3.length > 90 ? k3.substring(0, 90) + '...' : k3}`,
            'B. Mengandalkan asumsi tanpa pengujian data',
            'C. Menghapus komponen penting agar lebih sederhana tanpa alasan',
            'D. Menggunakan metode acak tanpa acuan teori',
          ],
          jawabanBenar: 0,
          pembahasan: `Penerapan praktis materi: ${k3}`,
        },
      ]
    : [];

  return {
    konten_terekstrak: rawText || `Materi perkuliahan mengenai ${judulAman}`,
    ringkasan,
    roadmap,
    alur_roadmap,
    soal_kuis,
  };
}

async function panggilGemini(promptText, responseSchema) {
  return requestGemini({
    input: [{ type: 'text', text: promptText }],
    responseSchema,
  });
}

function parseGeminiJson(rawText, description) {
  try {
    const parsed = JSON.parse(rawText);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      throw new Error('Bentuk respons bukan objek JSON.');
    }
    return parsed;
  } catch (error) {
    throw new Error(`Gemini mengirim format ${description} yang tidak valid. Silakan coba lagi.`);
  }
}

function validateQuizQuestions(questions, minimumCount, description) {
  if (!Array.isArray(questions) || questions.length < minimumCount) {
    throw new Error(`Gemini belum menghasilkan jumlah soal ${description} yang cukup.`);
  }

  const validatedQuestions = questions.map((question) => {
    const options = Array.isArray(question.pilihan_jawaban)
      ? question.pilihan_jawaban.map((option) => String(option || '').trim())
      : [];
    const correctAnswer = Number(question.jawaban_benar);
    const validated = {
      ...question,
      pertanyaan: String(question.pertanyaan || '').trim(),
      pilihan_jawaban: options,
      jawaban_benar: correctAnswer,
      pembahasan: String(question.pembahasan || '').trim(),
    };
    if (
      !validated.pertanyaan ||
      options.length !== 4 ||
      options.some((option) => !option) ||
      !Number.isInteger(correctAnswer) ||
      correctAnswer < 0 ||
      correctAnswer > 3 ||
      !validated.pembahasan
    ) {
      throw new Error(`Gemini menghasilkan soal ${description} yang belum lengkap.`);
    }
    return validated;
  });

  return validatedQuestions;
}

// =============================================
// 1. HASILKAN CATATAN DAN KUIS dari Materi
// =============================================
/**
 * Mengolah isi materi menjadi alur roadmap dan kuis interaktif menggunakan Gemini REST API
 * @param {string} isiMateriText - Isi materi perkuliahan
 * @returns {Promise<{alur_roadmap: string, soal_kuis: Array}>}
 */
export async function hasilkanCatatanDanKuis(isiMateriText, jumlahSoal = 5) {
  const promptText = `
  Kamu adalah asisten dosen dan tutor belajar perkuliahan yang ahli.
  Analisis dan olah materi kuliah berikut:

  "${isiMateriText}"

  TUGASMU:
  1. Buatkan ringkasan alur pembelajaran bertahap (learning path / step-by-step roadmap) dari materi dasar ke tingkat pemahaman tinggi berdasarkan materi di atas.
  2. Buatkan MINIMAL ${jumlahSoal} butir soal kuis pilihan ganda yang sangat relevan dengan materi di atas. WAJIB tepat ${jumlahSoal} soal atau lebih.

  KEMBALIKAN DALAM FORMAT JSON MURNI SESUAI STRUKTUR BERIKUT:
  {
    "alur_roadmap": "1. Langkah dasar... \\n2. Tahap pemahaman... \\n3. Penerapan...",
    "soal_kuis": [
      {
        "pertanyaan": "String pertanyaan kuis?",
        "pilihan_jawaban": ["A. Opsi A", "B. Opsi B", "C. Opsi C", "D. Opsi D"],
        "jawaban_benar": 0,
        "pembahasan": "Penjelasan singkat jawaban yang benar"
      }
    ]
  }

  Catatan penting: 
  - alur_roadmap HARUS berupa SATU STRING TEKS biasa (boleh memakai newline \\n), BUKAN berupa ARRAY/OBJECT.
  - jawaban_benar berupa angka indeks (0 untuk A, 1 untuk B, 2 untuk C, 3 untuk D).
  `;

  const sanitized = await panggilGemini(promptText, ROADMAP_QUIZ_SCHEMA);
  const parsed = parseGeminiJson(sanitized, 'catatan dan kuis');
  if (typeof parsed.alur_roadmap !== 'string' || !parsed.alur_roadmap.trim()) {
    throw new Error('Gemini belum menghasilkan roadmap yang valid.');
  }
  parsed.soal_kuis = validateQuizQuestions(parsed.soal_kuis, jumlahSoal, 'kuis');
  return parsed;
}

// =============================================
// 2. HASILKAN PENJELASAN MENDALAM PER STEP ROADMAP
// =============================================
/**
 * Generate penjelasan mendalam per step roadmap + soal interaktif
 * @param {string} judulMateri - Judul materi/catatan
 * @param {string} stepTitle   - Judul langkah roadmap
 * @param {string} stepDetail  - Deskripsi singkat langkah
 * @param {string} isiCatatan  - Isi catatan (konteks materi)
 * @returns {Promise<{penjelasan: string, soal_interaktif: Array}>}
 */
export async function hasilkanPenjelasanStep(judulMateri, stepTitle, stepDetail, isiCatatan) {
  const konteks = isiCatatan
    ? `Konteks materi: "${isiCatatan.substring(0, 600)}"`
    : `Judul materi: "${judulMateri}"`;

  const promptText = `
  Kamu adalah dosen dan tutor belajar yang menjelaskan materi kuliah dengan sangat jelas dan terstruktur.

  ${konteks}

  Langkah roadmap yang harus dijelaskan:
  Judul: "${stepTitle}"
  Deskripsi singkat: "${stepDetail}"

  TUGASMU:
  1. Jelaskan langkah ini DARI AWAL secara mendalam (2-4 paragraf), anggap mahasiswa baru mendengar topik ini. Gunakan analogi, contoh nyata, dan bahasa yang mudah dipahami.
  2. Buat 1-2 soal pilihan ganda yang relevan untuk menguji pemahaman langkah ini.

  KEMBALIKAN FORMAT JSON MURNI:
  {
    "penjelasan": "Penjelasan panjang dan mendalam (2-4 paragraf) mengenai langkah ini...",
    "soal_interaktif": [
      {
        "pertanyaan": "Pertanyaan spesifik tentang langkah ini?",
        "pilihan_jawaban": ["A. Opsi A", "B. Opsi B", "C. Opsi C", "D. Opsi D"],
        "jawaban_benar": 0,
        "pembahasan": "Penjelasan mengapa jawaban ini benar"
      }
    ]
  }

  Catatan: jawaban_benar adalah angka indeks (0=A, 1=B, 2=C, 3=D).
  `;

  const sanitized = await panggilGemini(promptText, STEP_EXPLANATION_SCHEMA);
  const parsed = parseGeminiJson(sanitized, 'penjelasan roadmap');
  if (typeof parsed.penjelasan !== 'string' || !parsed.penjelasan.trim()) {
    throw new Error('Gemini belum menghasilkan penjelasan roadmap yang valid.');
  }
  parsed.soal_interaktif = validateQuizQuestions(parsed.soal_interaktif, 1, 'interaktif')
    .map((question, index) => ({
      id: index + 1,
      pertanyaan: question.pertanyaan,
      pilihan_jawaban: question.pilihan_jawaban,
      jawaban_benar: question.jawaban_benar,
      pembahasan: question.pembahasan,
    }));
  return parsed;
}
