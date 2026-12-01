import React, { useState, useEffect, useContext, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AuthContext } from '../context/AuthContext';
import { colors } from '../theme/colors';
import apiClient from '../api/client';

export default function RoadmapStepDetailScreen({ route, navigation }) {
  const { completeRoadmapStep, isRoadmapStepCompleted, recordQuizAttempt, userData } =
    useContext(AuthContext);

  const {
    stepItem,     // { title, detail/desc, step, id }
    stepIndex,    // nomor urut (0-based)
    stepKey,      // key untuk completeRoadmapStep
    materiData,   // { judul, mataKuliah, isi_catatan, id_catatan }
    totalSteps,   // total langkah roadmap
    allSteps,     // array semua step (untuk navigasi prev/next)
  } = route.params;

  const [phase, setPhase] = useState('loading'); // 'loading' | 'explain' | 'quiz' | 'done'
  const [penjelasan, setPenjelasan] = useState('');
  const [soalInteraktif, setSoalInteraktif] = useState([]);
  const [currentSoalIdx, setCurrentSoalIdx] = useState(0);
  const [selectedOption, setSelectedOption] = useState(null);
  const [showAnswer, setShowAnswer] = useState(false);
  const [benarCount, setBenarCount] = useState(0);

  const isDone = isRoadmapStepCompleted(stepKey);

  useEffect(() => {
    fetchPenjelasan();
  }, []);

  const fetchPenjelasan = async () => {
    setPhase('loading');
    try {
      const res = await apiClient.post('/api/materi/roadmap-step-explain', {
        id_catatan: materiData?.id_catatan || null,
        step_index: stepIndex,
        step_title: stepItem?.title || stepItem?.judul || `Langkah ${stepIndex + 1}`,
        step_detail: stepItem?.detail || stepItem?.desc || '',
        isi_catatan: materiData?.isi_catatan || materiData?.judul || '',
      });
      const { penjelasan: p, soal_interaktif: soal } = res.data;
      setPenjelasan(p || 'Penjelasan tidak tersedia.');
      setSoalInteraktif(Array.isArray(soal) ? soal : []);
      setPhase('explain');
    } catch (err) {
      console.error('Error fetch penjelasan roadmap:', err?.message);
      // Fallback offline
      const stepTitle = stepItem?.title || `Langkah ${stepIndex + 1}`;
      const stepDetail = stepItem?.detail || stepItem?.desc || '';
      setPenjelasan(
        `📚 ${stepTitle}\n\n${stepDetail}\n\nTopik ini merupakan bagian penting dari "${materiData?.judul}". ` +
        `Pastikan kamu memahami konsep dasar terlebih dahulu sebelum melanjutkan ke langkah berikutnya. ` +
        `Luangkan waktu untuk membaca, mencatat poin-poin kunci, dan kerjakan soal latihan di bawah ini.`
      );
      setSoalInteraktif([
        {
          pertanyaan: `Berdasarkan langkah "${stepItem?.title || 'ini'}", apa yang paling penting untuk dipahami?`,
          pilihan_jawaban: [
            'A. Memahami konsep dasar dan tujuan langkah ini',
            'B. Menghafal istilah tanpa memahami konteks',
            'C. Melewati langkah ini dan lanjut ke berikutnya',
            'D. Tidak ada yang perlu dipahami',
          ],
          jawaban_benar: 0,
          pembahasan: 'Pemahaman konsep dasar adalah fondasi utama dalam menguasai setiap langkah pembelajaran.',
        },
      ]);
      setPhase('explain');
    }
  };

  const handleMulaiSoal = () => {
    if (soalInteraktif.length === 0) {
      // Tidak ada soal, langsung selesai
      handleSelesaiLangkah();
      return;
    }
    setCurrentSoalIdx(0);
    setSelectedOption(null);
    setShowAnswer(false);
    setBenarCount(0);
    setPhase('quiz');
  };

  const handlePilihJawaban = (optIdx) => {
    if (showAnswer) return;
    setSelectedOption(optIdx);
  };

  const handleCekJawaban = () => {
    if (selectedOption === null) {
      Alert.alert('Perhatian', 'Pilih jawaban terlebih dahulu!');
      return;
    }
    setShowAnswer(true);
    const soal = soalInteraktif[currentSoalIdx];
    if (selectedOption === soal.jawaban_benar) {
      setBenarCount((prev) => prev + 1);
    }
  };

  const handleLanjutSoal = () => {
    if (currentSoalIdx < soalInteraktif.length - 1) {
      setCurrentSoalIdx((prev) => prev + 1);
      setSelectedOption(null);
      setShowAnswer(false);
    } else {
      // Semua soal selesai
      handleSelesaiLangkah();
    }
  };

  const handleSelesaiLangkah = () => {
    if (!isDone) {
      completeRoadmapStep(stepKey, 20);
      if (typeof recordQuizAttempt === 'function' && soalInteraktif.length > 0) {
        recordQuizAttempt({
          materiJudul: `Roadmap: ${stepItem?.title || 'Langkah'}`,
          mataKuliah: materiData?.mataKuliah || 'Materi Kuliah',
          totalSoal: soalInteraktif.length,
          benar: benarCount,
          salah: soalInteraktif.length - benarCount,
          xpEarned: 20,
        });
      }
    }
    setPhase('done');
  };

  const handleLanjutStep = () => {
    if (allSteps && stepIndex < allSteps.length - 1) {
      const nextStep = allSteps[stepIndex + 1];
      const nextKey = nextStep.id || `${materiData.judul}_step_${nextStep.step || stepIndex + 2}`;
      navigation.replace('RoadmapStepDetail', {
        stepItem: nextStep,
        stepIndex: stepIndex + 1,
        stepKey: nextKey,
        materiData,
        totalSteps,
        allSteps,
      });
    } else {
      navigation.goBack();
    }
  };

  const soalSekarang = soalInteraktif[currentSoalIdx];

  return (
    <SafeAreaView style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity style={styles.backBtn} onPress={() => navigation.goBack()}>
          <Text style={styles.backBtnText}>‹ Kembali</Text>
        </TouchableOpacity>
        <View style={{ flex: 1 }}>
          <Text style={styles.headerTitle} numberOfLines={1}>
            {stepItem?.title || `Langkah ${stepIndex + 1}`}
          </Text>
          <Text style={styles.headerSub}>
            Langkah {stepIndex + 1} dari {totalSteps || '?'} • {materiData?.judul}
          </Text>
        </View>
      </View>

      {/* Progress Bar */}
      <View style={styles.progressBarBg}>
        <View
          style={[
            styles.progressBarFill,
            { width: `${((stepIndex + 1) / (totalSteps || 1)) * 100}%` },
          ]}
        />
      </View>

      {/* Phase: Loading */}
      {phase === 'loading' && (
        <View style={styles.loadingBox}>
          <ActivityIndicator size="large" color={colors.primary} />
          <Text style={styles.loadingText}>🤖 Gemini AI sedang menyiapkan penjelasan...</Text>
          <Text style={styles.loadingSubText}>
            Materi akan dijelaskan dari awal secara mendalam
          </Text>
        </View>
      )}

      {/* Phase: Explain */}
      {phase === 'explain' && (
        <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
          {/* Step Badge */}
          <View style={styles.stepBadgeRow}>
            <View style={[styles.stepBadge, isDone && styles.stepBadgeDone]}>
              <Text style={styles.stepBadgeText}>
                {isDone ? '✅ Sudah Dikuasai' : `📖 Langkah ${stepIndex + 1}`}
              </Text>
            </View>
            {isDone && (
              <View style={styles.xpBadge}>
                <Text style={styles.xpBadgeText}>+20 XP ✓</Text>
              </View>
            )}
          </View>

          {/* Judul Langkah */}
          <Text style={styles.stepTitle}>{stepItem?.title}</Text>

          {/* Penjelasan AI */}
          <View style={styles.penjelasanCard}>
            <View style={styles.penjelasanHeader}>
              <Text style={styles.penjelasanHeaderText}>🤖 Penjelasan Gemini AI</Text>
            </View>
            <Text style={styles.penjelasanText}>{penjelasan}</Text>
          </View>

          {/* Info soal interaktif */}
          {soalInteraktif.length > 0 && (
            <View style={styles.soalInfoCard}>
              <Text style={styles.soalInfoText}>
                💡 {soalInteraktif.length} soal interaktif tersedia untuk menguji pemahamanmu
              </Text>
            </View>
          )}

          {/* Tombol Mulai Soal */}
          <TouchableOpacity
            style={[styles.primaryBtn, isDone && styles.primaryBtnDone]}
            onPress={isDone ? handleSelesaiLangkah : handleMulaiSoal}
          >
            <Text style={[styles.primaryBtnText, isDone && styles.primaryBtnTextDone]}>
              {isDone
                ? '✅ Langkah Sudah Dikuasai'
                : soalInteraktif.length > 0
                ? '🎯 Mulai Soal Interaktif'
                : '✨ Tandai Paham & Klaim +20 XP'}
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.secondaryBtn}
            onPress={() => navigation.goBack()}
          >
            <Text style={styles.secondaryBtnText}>← Kembali ke Roadmap</Text>
          </TouchableOpacity>
        </ScrollView>
      )}

      {/* Phase: Quiz */}
      {phase === 'quiz' && soalSekarang && (
        <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
          {/* Soal Header */}
          <View style={styles.quizHeaderCard}>
            <Text style={styles.quizHeaderSub}>
              Soal {currentSoalIdx + 1} dari {soalInteraktif.length}
            </Text>
            <Text style={styles.quizHeaderTitle}>{soalSekarang.pertanyaan}</Text>
          </View>

          {/* Pilihan Jawaban */}
          <View style={styles.opsiGroup}>
            {(soalSekarang.pilihan_jawaban || []).map((opt, optIdx) => {
              const isSelected = selectedOption === optIdx;
              const isCorrect = showAnswer && optIdx === soalSekarang.jawaban_benar;
              const isWrong = showAnswer && isSelected && optIdx !== soalSekarang.jawaban_benar;

              let btnStyle = styles.opsiBtn;
              let textStyle = styles.opsiText;

              if (isSelected && !showAnswer) {
                btnStyle = [styles.opsiBtn, styles.opsiBtnSelected];
                textStyle = [styles.opsiText, styles.opsiTextSelected];
              }
              if (isCorrect) {
                btnStyle = [styles.opsiBtn, styles.opsiBtnCorrect];
                textStyle = [styles.opsiText, styles.opsiTextCorrect];
              }
              if (isWrong) {
                btnStyle = [styles.opsiBtn, styles.opsiBtnWrong];
                textStyle = [styles.opsiText, styles.opsiTextWrong];
              }

              return (
                <TouchableOpacity
                  key={optIdx}
                  style={btnStyle}
                  disabled={showAnswer}
                  onPress={() => handlePilihJawaban(optIdx)}
                >
                  <Text style={textStyle}>{opt}</Text>
                </TouchableOpacity>
              );
            })}
          </View>

          {/* Pembahasan */}
          {showAnswer && soalSekarang.pembahasan && (
            <View style={styles.pembahasanBox}>
              <Text style={styles.pembahasanTitle}>💡 Pembahasan:</Text>
              <Text style={styles.pembahasanText}>{soalSekarang.pembahasan}</Text>
            </View>
          )}

          {/* Tombol Aksi */}
          {!showAnswer ? (
            <TouchableOpacity style={styles.primaryBtn} onPress={handleCekJawaban}>
              <Text style={styles.primaryBtnText}>Cek Jawaban</Text>
            </TouchableOpacity>
          ) : (
            <TouchableOpacity style={styles.primaryBtn} onPress={handleLanjutSoal}>
              <Text style={styles.primaryBtnText}>
                {currentSoalIdx < soalInteraktif.length - 1
                  ? 'Soal Berikutnya →'
                  : '✅ Selesai & Klaim +20 XP'}
              </Text>
            </TouchableOpacity>
          )}
        </ScrollView>
      )}

      {/* Phase: Done */}
      {phase === 'done' && (
        <View style={styles.doneBox}>
          <Text style={styles.doneEmoji}>🎉</Text>
          <Text style={styles.doneTitle}>Langkah Dikuasai!</Text>
          <Text style={styles.doneSub}>
            Kamu telah menyelesaikan langkah "{stepItem?.title}".
          </Text>
          {soalInteraktif.length > 0 && (
            <View style={styles.scoreCard}>
              <Text style={styles.scoreText}>
                Jawaban Benar: {benarCount} / {soalInteraktif.length}
              </Text>
              <Text style={styles.scoreXP}>+20 XP berhasil ditambahkan! ⭐</Text>
            </View>
          )}

          {stepIndex < (totalSteps || 1) - 1 ? (
            <TouchableOpacity style={styles.primaryBtn} onPress={handleLanjutStep}>
              <Text style={styles.primaryBtnText}>Langkah Berikutnya →</Text>
            </TouchableOpacity>
          ) : (
            <View style={styles.allDoneCard}>
              <Text style={styles.allDoneText}>🏆 Semua langkah roadmap selesai dikuasai!</Text>
            </View>
          )}

          <TouchableOpacity style={styles.secondaryBtn} onPress={() => navigation.goBack()}>
            <Text style={styles.secondaryBtnText}>← Kembali ke Roadmap</Text>
          </TouchableOpacity>
        </View>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  header: {
    paddingHorizontal: 20,
    paddingVertical: 12,
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
    backgroundColor: colors.card,
    borderBottomWidth: 1,
    borderColor: colors.border,
  },
  backBtn: { paddingVertical: 4, paddingRight: 8, paddingTop: 2 },
  backBtnText: { fontSize: 16, fontWeight: '700', color: colors.primary },
  headerTitle: { fontSize: 15, fontWeight: '800', color: colors.textPrimary },
  headerSub: { fontSize: 11, color: colors.textSecondary, marginTop: 2, fontWeight: '600' },
  progressBarBg: { height: 4, backgroundColor: colors.border },
  progressBarFill: { height: '100%', backgroundColor: colors.primary },
  loadingBox: {
    flex: 1, justifyContent: 'center', alignItems: 'center', padding: 32, gap: 16,
  },
  loadingText: { fontSize: 16, fontWeight: '700', color: colors.textPrimary, textAlign: 'center' },
  loadingSubText: { fontSize: 13, color: colors.textSecondary, textAlign: 'center' },
  scrollContent: { paddingHorizontal: 20, paddingTop: 20, paddingBottom: 60, gap: 14 },
  stepBadgeRow: { flexDirection: 'row', gap: 8, alignItems: 'center' },
  stepBadge: {
    alignSelf: 'flex-start',
    backgroundColor: colors.primaryLight,
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 10,
  },
  stepBadgeDone: { backgroundColor: '#D1FAE5' },
  stepBadgeText: { fontSize: 12, fontWeight: '800', color: colors.primary },
  xpBadge: {
    backgroundColor: '#FEF3C7',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 10,
  },
  xpBadgeText: { fontSize: 11, fontWeight: '800', color: '#A16207' },
  stepTitle: { fontSize: 20, fontWeight: '900', color: colors.textPrimary, lineHeight: 28 },
  penjelasanCard: {
    backgroundColor: colors.card,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.border,
    overflow: 'hidden',
  },
  penjelasanHeader: {
    backgroundColor: colors.primary,
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  penjelasanHeaderText: { fontSize: 13, fontWeight: '800', color: 'white' },
  penjelasanText: {
    fontSize: 14,
    color: colors.textPrimary,
    lineHeight: 24,
    padding: 16,
  },
  soalInfoCard: {
    backgroundColor: '#FEF3C7',
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: '#FDE68A',
  },
  soalInfoText: { fontSize: 13, color: '#92400E', fontWeight: '600' },
  primaryBtn: {
    backgroundColor: colors.primary,
    paddingVertical: 14,
    borderRadius: 16,
    alignItems: 'center',
  },
  primaryBtnDone: {
    backgroundColor: '#D1FAE5',
    borderWidth: 1.5,
    borderColor: colors.success,
  },
  primaryBtnText: { color: 'white', fontSize: 15, fontWeight: '800' },
  primaryBtnTextDone: { color: colors.success },
  secondaryBtn: {
    paddingVertical: 12,
    borderRadius: 16,
    alignItems: 'center',
    borderWidth: 1.5,
    borderColor: colors.border,
    backgroundColor: colors.card,
  },
  secondaryBtnText: { color: colors.textSecondary, fontSize: 14, fontWeight: '700' },
  quizHeaderCard: {
    backgroundColor: colors.card,
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: colors.border,
    gap: 8,
  },
  quizHeaderSub: { fontSize: 11, color: colors.primary, fontWeight: '800' },
  quizHeaderTitle: { fontSize: 15, fontWeight: '800', color: colors.textPrimary, lineHeight: 22 },
  opsiGroup: { gap: 10 },
  opsiBtn: {
    backgroundColor: colors.card,
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: colors.border,
  },
  opsiBtnSelected: { borderColor: colors.primary, backgroundColor: colors.primaryLight },
  opsiBtnCorrect: { borderColor: colors.success, backgroundColor: '#D1FAE5' },
  opsiBtnWrong: { borderColor: colors.danger, backgroundColor: '#FEF2F2' },
  opsiText: { fontSize: 14, color: colors.textPrimary, lineHeight: 20 },
  opsiTextSelected: { color: colors.primary, fontWeight: '700' },
  opsiTextCorrect: { color: colors.success, fontWeight: '700' },
  opsiTextWrong: { color: colors.danger, fontWeight: '700' },
  pembahasanBox: {
    backgroundColor: colors.primaryLight,
    borderRadius: 14,
    padding: 14,
    gap: 6,
    borderWidth: 1,
    borderColor: colors.primaryBorder,
  },
  pembahasanTitle: { fontSize: 12, fontWeight: '800', color: colors.primary },
  pembahasanText: { fontSize: 13, color: colors.textPrimary, lineHeight: 20 },
  doneBox: {
    flex: 1, justifyContent: 'center', alignItems: 'center',
    padding: 32, gap: 16,
  },
  doneEmoji: { fontSize: 64 },
  doneTitle: { fontSize: 24, fontWeight: '900', color: colors.textPrimary },
  doneSub: {
    fontSize: 14, color: colors.textSecondary,
    textAlign: 'center', lineHeight: 22,
  },
  scoreCard: {
    backgroundColor: '#FEF3C7',
    borderRadius: 16,
    padding: 16,
    alignItems: 'center',
    gap: 4,
    width: '100%',
  },
  scoreText: { fontSize: 15, fontWeight: '800', color: '#92400E' },
  scoreXP: { fontSize: 13, fontWeight: '700', color: '#A16207' },
  allDoneCard: {
    backgroundColor: '#D1FAE5',
    borderRadius: 14,
    padding: 14,
    width: '100%',
  },
  allDoneText: {
    textAlign: 'center', fontSize: 14,
    fontWeight: '800', color: colors.success,
  },
});
