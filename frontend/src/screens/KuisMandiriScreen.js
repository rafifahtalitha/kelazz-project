import React, { useState, useContext, useEffect, useRef } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  Image,
  Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AuthContext } from '../context/AuthContext';
import ModalDetailAkurasi from '../components/ModalDetailAkurasi';
import { colors } from '../theme/colors';
import { mascots } from '../theme/images';

export default function KuisMandiriScreen({ route, navigation }) {
  const { recordQuizAttempt } = useContext(AuthContext);

  const soalList = route.params?.soalList || [];
  const kuisAttemptToken = route.params?.kuisAttemptToken;
  const judulMateri = route.params?.materi?.judul || 'Latihan Kuis';
  const mataKuliah = route.params?.materi?.mataKuliah || 'Materi Kuliah';

  const [currentIndex, setCurrentIndex] = useState(0);
  const [selectedOption, setSelectedOption] = useState(null);
  const [isAnswerChecked, setIsAnswerChecked] = useState(false);
  const [scoreBenar, setScoreBenar] = useState(0);
  const [submittedAnswers, setSubmittedAnswers] = useState([]);
  const [submittedDurations, setSubmittedDurations] = useState([]);
  const [isFinished, setIsFinished] = useState(false);
  const [showAccuracyModal, setShowAccuracyModal] = useState(false);
  const [verifiedXpEarned, setVerifiedXpEarned] = useState(null);

  const hasRecordedRef = useRef(false);
  const questionStartTimeRef = useRef(Date.now());

  useEffect(() => {
    questionStartTimeRef.current = Date.now();
  }, [currentIndex]);

  if (!soalList || soalList.length === 0) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', padding: 24, gap: 12 }}>
          <Text style={{ fontSize: 44 }}>📝</Text>
          <Text style={{ fontSize: 18, fontWeight: '800', color: colors.textPrimary, textAlign: 'center' }}>
            Belum Ada Butir Soal Kuis
          </Text>
          <Text style={{ fontSize: 13, color: colors.textSecondary, textAlign: 'center', lineHeight: 20 }}>
            Catatan materi ini belum memiliki butir soal kuis AI. Impor materi baru untuk menghasilkan butir soal otomatis!
          </Text>
          <TouchableOpacity
            style={[styles.btnPrimary, { marginTop: 16 }]}
            onPress={() => navigation.goBack()}
          >
            <Text style={styles.btnPrimaryText}>‹ Kembali ke Arena</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  const currentSoal = soalList[currentIndex];
  const totalSoal = soalList.length;
  const progressPercent = ((currentIndex + 1) / totalSoal) * 100;

  const xpEarned = scoreBenar * 10;

  // Catat riwayat kuis dan update XP & Akurasi saat kuis selesai
  useEffect(() => {
    if (isFinished && !hasRecordedRef.current) {
      hasRecordedRef.current = true;
      if (typeof recordQuizAttempt === 'function') {
        recordQuizAttempt({
          materiJudul: judulMateri,
          mataKuliah,
          totalSoal,
          benar: scoreBenar,
          salah: totalSoal - scoreBenar,
          xpEarned,
          answers: submittedAnswers,
          answerDurationsMs: submittedDurations,
          kuisAttemptToken,
        }).then((result) => {
          setVerifiedXpEarned(result?.success ? Number(result.xpEarned) || 0 : 0);
          if (!result?.success) {
            Alert.alert('Hasil belum tersimpan', result.message || 'Poin belum dapat diverifikasi.');
          }
        }).catch((error) => {
          setVerifiedXpEarned(0);
          Alert.alert('Hasil belum tersimpan', error.message || 'Poin belum dapat diverifikasi.');
        });
      } else {
        setVerifiedXpEarned(0);
      }
    }
  }, [
    isFinished,
    scoreBenar,
    totalSoal,
    xpEarned,
    judulMateri,
    mataKuliah,
    submittedAnswers,
    kuisAttemptToken,
    recordQuizAttempt,
  ]);

  const handleSelectOption = (index) => {
    if (isAnswerChecked) return;
    setSelectedOption(index);
  };

  const handleCheckAnswer = () => {
    if (selectedOption === null) {
      Alert.alert('Perhatian', 'Pilih salah satu jawaban terlebih dahulu!');
      return;
    }

    const isCorrect = selectedOption === currentSoal.jawabanBenar;
    const durationMs = Math.max(0, Date.now() - questionStartTimeRef.current);
    setSubmittedAnswers((previous) => {
      const updated = [...previous];
      updated[currentIndex] = selectedOption;
      return updated;
    });
    setSubmittedDurations((previous) => {
      const updated = [...previous];
      updated[currentIndex] = durationMs;
      return updated;
    });
    if (isCorrect) {
      setScoreBenar((prev) => prev + 1);
    }
    setIsAnswerChecked(true);
  };

  const handleNextQuestion = () => {
    if (currentIndex + 1 < totalSoal) {
      setCurrentIndex((prev) => prev + 1);
      setSelectedOption(null);
      setIsAnswerChecked(false);
    } else {
      setIsFinished(true);
    }
  };

  // ========================================================
  // TAMPILAN SESI KUIS SELESAI
  // ========================================================
  if (isFinished) {
    return (
      <SafeAreaView style={styles.container}>
        <ScrollView contentContainerStyle={styles.resultContainer}>
          <Image
            source={scoreBenar >= totalSoal / 2 ? mascots.mengangkatPiala : mascots.belajar}
            style={styles.resultMascot}
            resizeMode="contain"
          />

          <View style={styles.resultBadge}>
            <Text style={styles.resultBadgeText}>SESI KUIS MANDIRI SELESAI</Text>
          </View>

          <Text style={styles.resultTitle}>
            {scoreBenar === totalSoal
              ? 'Luar Biasa, Sempurna! 🌟'
              : scoreBenar >= totalSoal / 2
                ? 'Kerja Bagus, Terus Tingkatkan! 🎉'
                : 'Tetap Semangat, Yuk Review Lagi! 💪'}
          </Text>

          <Text style={styles.resultSubtitle}>
            Kamu telah menyelesaikan latihan mandiri materi "{judulMateri}".
          </Text>

          {/* Reward Card Real-time */}
          <View style={styles.rewardCard}>
            <View style={styles.rewardRow}>
              <View style={styles.rewardItem}>
                <Text style={styles.rewardIcon}>⭐</Text>
                <Text style={styles.rewardValue}>
                  {verifiedXpEarned === null ? 'Memverifikasi…' : `+${verifiedXpEarned} XP`}
                </Text>
                <Text style={styles.rewardLabel}>Total Poin</Text>
              </View>

              <View style={styles.rewardDivider} />

              <View style={styles.rewardItem}>
                <Text style={styles.rewardIcon}>🎯</Text>
                <Text style={styles.rewardValue}>
                  {scoreBenar}/{totalSoal}
                </Text>
                <Text style={styles.rewardLabel}>Jawaban Benar</Text>
              </View>

              <View style={styles.rewardDivider} />

              <View style={styles.rewardItem}>
                <Text style={styles.rewardIcon}>🔥</Text>
                <Text style={styles.rewardValue}>+1 Hari</Text>
                <Text style={styles.rewardLabel}>Streak Harian</Text>
              </View>
            </View>
          </View>

          {/* Tombol Detail Akurasi Menjawab (Interactive Feature) */}
          <TouchableOpacity
            style={styles.btnAccuracy}
            onPress={() => setShowAccuracyModal(true)}
          >
            <Text style={styles.btnAccuracyText}>📊 Cek Detail Akurasi Menjawab Saya</Text>
          </TouchableOpacity>

          {/* Action Buttons */}
          <TouchableOpacity
            style={styles.btnPrimary}
            onPress={() => navigation.navigate('MainApp', { screen: 'Beranda' })}
          >
            <Text style={styles.btnPrimaryText}>Kembali ke Beranda 🏠</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.btnSecondary}
            onPress={() => {
              hasRecordedRef.current = false;
              setCurrentIndex(0);
              setSelectedOption(null);
              setIsAnswerChecked(false);
              setScoreBenar(0);
              setSubmittedAnswers([]);
              setSubmittedDurations([]);
              setVerifiedXpEarned(null);
              questionStartTimeRef.current = Date.now();
              setIsFinished(false);
            }}
          >
            <Text style={styles.btnSecondaryText}>Ulangi Kuis Mandiri 🔄</Text>
          </TouchableOpacity>
        </ScrollView>

        <ModalDetailAkurasi
          visible={showAccuracyModal}
          onClose={() => setShowAccuracyModal(false)}
        />
      </SafeAreaView>
    );
  }

  // ========================================================
  // TAMPILAN PERTANYAAN KUIS
  // ========================================================
  const isCorrect = selectedOption === currentSoal.jawabanBenar;

  return (
    <SafeAreaView style={styles.container}>
      {/* Top Navigation Bar */}
      <View style={styles.header}>
        <TouchableOpacity
          style={styles.backBtn}
          onPress={() => {
            Alert.alert(
              'Keluar Kuis?',
              'Progres kuis saat ini tidak akan disimpan jika kamu keluar sekarang.',
              [
                { text: 'Batal', style: 'cancel' },
                { text: 'Keluar', onPress: () => navigation.goBack(), style: 'destructive' },
              ]
            );
          }}
        >
          <Text style={styles.backBtnText}>✕</Text>
        </TouchableOpacity>

        {/* Progress Bar */}
        <View style={styles.progressBarWrapper}>
          <View style={styles.progressBarTrack}>
            <View style={[styles.progressBarFill, { width: `${progressPercent}%` }]} />
          </View>
        </View>

        <View style={styles.headerScoreBadge}>
          <Text style={styles.headerScoreText}>⭐ +{scoreBenar * 10} XP</Text>
        </View>
      </View>

      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        {/* Info Topik & Nomor */}
        <View style={styles.metaRow}>
          <View style={styles.topicBadge}>
            <Text style={styles.topicBadgeText}>{judulMateri}</Text>
          </View>
          <Text style={styles.counterText}>
            Soal {currentIndex + 1} dari {totalSoal}
          </Text>
        </View>

        {/* Pertanyaan Card */}
        <View style={styles.questionCard}>
          <Text style={styles.questionText}>{currentSoal.pertanyaan}</Text>
        </View>

        {/* Pilihan Jawaban */}
        <View style={styles.optionsList}>
          {currentSoal.pilihan.map((opsi, idx) => {
            const isSelected = selectedOption === idx;
            let btnStyle = styles.optionBtn;
            let textStyle = styles.optionText;

            if (isSelected) {
              btnStyle = [styles.optionBtn, styles.optionBtnSelected];
              textStyle = [styles.optionText, styles.optionTextSelected];
            }

            if (isAnswerChecked) {
              if (idx === currentSoal.jawabanBenar) {
                btnStyle = [styles.optionBtn, styles.optionBtnCorrect];
                textStyle = [styles.optionText, styles.optionTextCorrect];
              } else if (isSelected && !isCorrect) {
                btnStyle = [styles.optionBtn, styles.optionBtnWrong];
                textStyle = [styles.optionText, styles.optionTextWrong];
              }
            }

            return (
              <TouchableOpacity
                key={idx}
                style={btnStyle}
                disabled={isAnswerChecked}
                onPress={() => handleSelectOption(idx)}
              >
                <Text style={textStyle}>{opsi}</Text>
              </TouchableOpacity>
            );
          })}
        </View>

        {/* Kotak Pembahasan & Feedback Instan */}
        {isAnswerChecked && (
          <View
            style={[
              styles.feedbackCard,
              isCorrect ? styles.feedbackCardCorrect : styles.feedbackCardWrong,
            ]}
          >
            <View style={styles.feedbackHeader}>
              <Image
                source={isCorrect ? mascots.jawabanBenar : mascots.jawabanSalah}
                style={styles.mascotFeedback}
                resizeMode="contain"
              />
              <View style={{ flex: 1 }}>
                <Text
                  style={[
                    styles.feedbackStatus,
                    isCorrect ? styles.textSuccess : styles.textDanger,
                  ]}
                >
                  {isCorrect ? 'Jawaban Benar! 🎉 (+10 XP)' : 'Jawaban Kurang Tepat! 💡'}
                </Text>
                <Text style={styles.feedbackLabel}>Pembahasan Gemini AI:</Text>
              </View>
            </View>

            <Text style={styles.pembahasanText}>{currentSoal.pembahasan}</Text>
          </View>
        )}
      </ScrollView>

      {/* Bottom Sticky Action Button */}
      <View style={styles.bottomBar}>
        {!isAnswerChecked ? (
          <TouchableOpacity
            style={[styles.btnAction, selectedOption === null && styles.btnActionDisabled]}
            disabled={selectedOption === null}
            onPress={handleCheckAnswer}
          >
            <Text style={styles.btnActionText}>Periksa Jawaban</Text>
          </TouchableOpacity>
        ) : (
          <TouchableOpacity style={styles.btnAction} onPress={handleNextQuestion}>
            <Text style={styles.btnActionText}>
              {currentIndex + 1 === totalSoal ? 'Lihat Hasil Akhir ›' : 'Soal Berikutnya ›'}
            </Text>
          </TouchableOpacity>
        )}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 12,
    gap: 12,
    backgroundColor: colors.card,
    borderBottomWidth: 1,
    borderColor: colors.border,
  },
  backBtn: {
    padding: 6,
  },
  backBtnText: {
    fontSize: 18,
    fontWeight: '800',
    color: colors.textSecondary,
  },
  progressBarWrapper: {
    flex: 1,
  },
  progressBarTrack: {
    height: 8,
    backgroundColor: colors.background,
    borderRadius: 4,
    overflow: 'hidden',
  },
  progressBarFill: {
    height: '100%',
    backgroundColor: colors.primary,
    borderRadius: 4,
  },
  headerScoreBadge: {
    backgroundColor: colors.primaryLight,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 10,
  },
  headerScoreText: {
    fontSize: 12,
    fontWeight: '800',
    color: colors.primary,
  },
  scrollContent: {
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: 100,
    gap: 16,
  },
  metaRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  topicBadge: {
    backgroundColor: colors.card,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: colors.border,
  },
  topicBadgeText: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  counterText: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.textSecondary,
  },
  questionCard: {
    backgroundColor: colors.card,
    borderRadius: 16,
    padding: 18,
    borderWidth: 1,
    borderColor: colors.border,
  },
  questionText: {
    fontSize: 15,
    fontWeight: '700',
    color: colors.textPrimary,
    lineHeight: 22,
  },
  optionsList: {
    gap: 10,
  },
  optionBtn: {
    backgroundColor: colors.card,
    borderRadius: 14,
    padding: 14,
    borderWidth: 1.5,
    borderColor: colors.border,
  },
  optionBtnSelected: {
    borderColor: colors.primary,
    backgroundColor: colors.primaryLight,
  },
  optionBtnCorrect: {
    borderColor: colors.success,
    backgroundColor: colors.successLight,
  },
  optionBtnWrong: {
    borderColor: colors.danger,
    backgroundColor: colors.dangerLight,
  },
  optionText: {
    fontSize: 14,
    color: colors.textPrimary,
    fontWeight: '600',
  },
  optionTextSelected: {
    color: colors.primary,
    fontWeight: '700',
  },
  optionTextCorrect: {
    color: colors.success,
    fontWeight: '700',
  },
  optionTextWrong: {
    color: colors.danger,
    fontWeight: '700',
  },
  feedbackCard: {
    borderRadius: 16,
    padding: 16,
    borderWidth: 1.5,
    gap: 10,
  },
  feedbackCardCorrect: {
    backgroundColor: '#F0FDF4',
    borderColor: colors.success,
  },
  feedbackCardWrong: {
    backgroundColor: '#FEF2F2',
    borderColor: colors.danger,
  },
  feedbackHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  mascotFeedback: {
    width: 44,
    height: 44,
  },
  feedbackStatus: {
    fontSize: 14,
    fontWeight: '800',
  },
  textSuccess: {
    color: colors.success,
  },
  textDanger: {
    color: colors.danger,
  },
  feedbackLabel: {
    fontSize: 11,
    color: colors.textSecondary,
    marginTop: 2,
  },
  pembahasanText: {
    fontSize: 13,
    color: colors.textPrimary,
    lineHeight: 18,
  },
  bottomBar: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    paddingHorizontal: 20,
    paddingVertical: 14,
    backgroundColor: colors.card,
    borderTopWidth: 1,
    borderColor: colors.border,
  },
  btnAction: {
    backgroundColor: colors.primary,
    borderRadius: 14,
    paddingVertical: 14,
    alignItems: 'center',
  },
  btnActionDisabled: {
    opacity: 0.5,
  },
  btnActionText: {
    color: 'white',
    fontSize: 15,
    fontWeight: '800',
  },
  resultContainer: {
    paddingHorizontal: 24,
    paddingTop: 30,
    paddingBottom: 40,
    alignItems: 'center',
  },
  resultMascot: {
    width: 150,
    height: 150,
    marginBottom: 16,
  },
  resultBadge: {
    backgroundColor: colors.primaryLight,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 10,
    marginBottom: 8,
  },
  resultBadgeText: {
    fontSize: 11,
    fontWeight: '800',
    color: colors.primary,
  },
  resultTitle: {
    fontSize: 20,
    fontWeight: '800',
    color: colors.textPrimary,
    textAlign: 'center',
    marginBottom: 6,
  },
  resultSubtitle: {
    fontSize: 13,
    color: colors.textSecondary,
    textAlign: 'center',
    marginBottom: 20,
  },
  rewardCard: {
    backgroundColor: colors.card,
    borderRadius: 18,
    padding: 16,
    width: '100%',
    borderWidth: 1,
    borderColor: colors.border,
    marginBottom: 16,
  },
  rewardRow: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    alignItems: 'center',
  },
  rewardItem: {
    alignItems: 'center',
    flex: 1,
  },
  rewardIcon: {
    fontSize: 22,
    marginBottom: 4,
  },
  rewardValue: {
    fontSize: 15,
    fontWeight: '800',
    color: colors.textPrimary,
  },
  rewardLabel: {
    fontSize: 10,
    color: colors.textSecondary,
    marginTop: 2,
  },
  rewardDivider: {
    width: 1,
    height: 36,
    backgroundColor: colors.border,
  },
  btnAccuracy: {
    width: '100%',
    backgroundColor: colors.primaryLight,
    borderRadius: 14,
    paddingVertical: 12,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: colors.primary,
    marginBottom: 10,
  },
  btnAccuracyText: {
    fontSize: 13,
    fontWeight: '800',
    color: colors.primary,
  },
  btnPrimary: {
    width: '100%',
    backgroundColor: colors.primary,
    borderRadius: 14,
    paddingVertical: 14,
    alignItems: 'center',
    marginBottom: 10,
  },
  btnPrimaryText: {
    color: 'white',
    fontSize: 14,
    fontWeight: '800',
  },
  btnSecondary: {
    width: '100%',
    backgroundColor: colors.background,
    borderRadius: 14,
    paddingVertical: 14,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: colors.border,
  },
  btnSecondaryText: {
    color: colors.textPrimary,
    fontSize: 14,
    fontWeight: '700',
  },
});
