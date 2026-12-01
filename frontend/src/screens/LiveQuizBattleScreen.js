import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  Image,
  ActivityIndicator,
  Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { colors } from '../theme/colors';
import { mascots } from '../theme/images';
import apiClient from '../api/client';

export default function LiveQuizBattleScreen({ route, navigation }) {
  const { idRuang, roomCode: initialRoomCode, isHost } = route.params || {};
  const [gameState, setGameState] = useState(null);
  const [answerResult, setAnswerResult] = useState(null);
  const [pendingAnswer, setPendingAnswer] = useState(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState('');
  const resultNavigationRef = useRef(false);
  const stateRequestRef = useRef(false);
  const questionIndexRef = useRef(null);

  const loadGameState = async () => {
    if (stateRequestRef.current) return;
    stateRequestRef.current = true;
    try {
      const response = await apiClient.get(`/api/kuis/ruang/${idRuang}/state`);
      setGameState(response.data);
      if (questionIndexRef.current !== response.data.current_question_index) {
        questionIndexRef.current = response.data.current_question_index;
        setPendingAnswer(null);
        setAnswerResult(null);
      }
      if (response.data.my_answer) {
        setAnswerResult(response.data.my_answer);
        setPendingAnswer(null);
      }
      setError('');
      if (response.data.status === 'FINISHED' && !resultNavigationRef.current) {
        resultNavigationRef.current = true;
        navigation.replace('LiveQuizResult', {
          roomCode: response.data.room_code || initialRoomCode,
          idRuang,
        });
      }
    } catch (requestError) {
      setError(requestError.response?.data?.pesan || 'Gagal menyambung ke permainan.');
    } finally {
      stateRequestRef.current = false;
    }
  };

  useEffect(() => {
    if (!idRuang) {
      setError('ID ruang tidak tersedia. Kembali ke lobby dan gabung lagi.');
      return undefined;
    }
    loadGameState();
    const interval = setInterval(loadGameState, 1000);
    return () => clearInterval(interval);
  }, [idRuang]);

  const submitAnswer = async (optionIndex) => {
    if (!gameState || gameState.has_answered || isSubmitting) return;
    setIsSubmitting(true);
    setPendingAnswer(optionIndex);
    setAnswerResult(null);
    try {
      await apiClient.post(`/api/kuis/ruang/${idRuang}/jawab`, {
        option_index: optionIndex,
        question_index: gameState.current_question_index,
      });
      await loadGameState();
    } catch (requestError) {
      Alert.alert('Jawaban belum tersimpan', requestError.response?.data?.pesan || 'Coba kirim ulang.');
      setPendingAnswer(null);
      await loadGameState();
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleNext = async () => {
    try {
      await apiClient.post(`/api/kuis/ruang/${idRuang}/lanjut`);
      await loadGameState();
    } catch (requestError) {
      Alert.alert('Belum bisa lanjut', requestError.response?.data?.pesan || 'Coba lagi sebentar.');
      await loadGameState();
    }
  };

  const currentQ = gameState?.question;
  const options = currentQ?.pilihan_jawaban || [];
  const timeLeft = gameState?.time_left_seconds || 0;
  const hasAnswered = Boolean(gameState?.has_answered || pendingAnswer !== null);
  const myScore = gameState?.participants?.find((player) => player.is_you)?.score || 0;
  const competitors = [...(gameState?.participants || [])].sort((a, b) => b.score - a.score);
  const currentIndex = gameState?.current_question_index || 0;
  const totalQ = gameState?.total_questions || 0;
  const selectedAnswer = answerResult?.option_index ?? pendingAnswer;
  const isCorrect = Boolean(answerResult?.is_correct);
  const correctAnswer = currentQ?.correct_answer;

  return (
    <SafeAreaView style={styles.container}>
      {/* Top Bar: Room Code & Question Counter */}
      <View style={styles.topBar}>
        <View style={styles.roomPill}>
          <Text style={styles.roomPillText}>🔴 LIVE • {gameState?.room_code || initialRoomCode}</Text>
        </View>

        <Text style={styles.questionCounter}>
          Soal {Math.min(currentIndex + 1, totalQ)}/{totalQ}
        </Text>

        <View style={styles.scorePill}>
          <Text style={styles.scorePillText}>⭐ {myScore} pts</Text>
        </View>
      </View>

      {/* Mini Real-time Live Rank Ticker */}
      <View style={styles.tickerBar}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.tickerContent}>
          {competitors.map((comp, idx) => (
            <View key={comp.id} style={[styles.tickerChip, comp.is_you && styles.tickerChipYou]}>
              <Text style={styles.tickerRank}>#{idx + 1}</Text>
              <Text style={styles.tickerAvatar}>{comp.avatar || '👤'}</Text>
              <Text style={[styles.tickerName, comp.is_you && styles.tickerNameYou]}>
                {comp.name}
              </Text>
              <Text style={styles.tickerScore}>{comp.score}</Text>
            </View>
          ))}
        </ScrollView>
      </View>

      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        
        {error && <Text style={styles.feedbackSub}>{error}</Text>}
        {!gameState && <ActivityIndicator size="large" color={colors.primary} />}
        {gameState?.status === 'WAITING' && (
          <View style={styles.questionBox}>
            <Text style={styles.questionTitle}>Menunggu host memulai permainan...</Text>
          </View>
        )}
        {currentQ && (
          <>
            <View style={styles.timerContainer}>
              <View style={styles.timerCircle}>
                <Text style={[styles.timerText, timeLeft <= 5 ? styles.timerTextDanger : styles.timerTextNormal]}>
                  {timeLeft}
                </Text>
                <Text style={styles.timerUnit}>detik</Text>
              </View>
            </View>
            <View style={styles.questionBox}>
              <Text style={styles.questionTitle}>{currentQ.pertanyaan}</Text>
            </View>
            <View style={styles.answersGrid}>
              {options.map((option, idx) => {
                const isSelected = selectedAnswer === idx;
                let cardStyle = styles.answerCard;
                let textStyle = styles.answerText;
                if (isSelected) {
                  cardStyle = [styles.answerCard, styles.answerCardSelected];
                  textStyle = [styles.answerText, styles.answerTextSelected];
                }
                if (correctAnswer !== undefined && idx === correctAnswer) {
                  cardStyle = [styles.answerCard, styles.answerCardCorrect];
                  textStyle = [styles.answerText, styles.answerTextCorrect];
                } else if (answerResult && isSelected && !isCorrect) {
                  cardStyle = [styles.answerCard, styles.answerCardWrong];
                  textStyle = [styles.answerText, styles.answerTextWrong];
                }
                return (
                  <TouchableOpacity
                    key={`${currentIndex}-${idx}`}
                    style={cardStyle}
                    disabled={hasAnswered || isSubmitting || timeLeft === 0}
                    onPress={() => submitAnswer(idx)}
                  >
                    <Text style={textStyle}>{option}</Text>
                  </TouchableOpacity>
                );
              })}
            </View>
            {hasAnswered && answerResult && (
              <View style={[styles.feedbackBox, isCorrect ? styles.feedbackCorrect : styles.feedbackWrong]}>
                <Image
                  source={isCorrect ? mascots.jawabanBenar : mascots.jawabanSalah}
                  style={styles.mascotFeedback}
                  resizeMode="contain"
                />
                <View style={{ flex: 1 }}>
                  <Text style={[styles.feedbackTitle, isCorrect ? styles.textSuccess : styles.textDanger]}>
                    {isCorrect ? `Benar! +${answerResult?.points || 0} poin` : 'Jawaban belum tepat'}
                  </Text>
                  <Text style={styles.feedbackSub}>
                    {answerResult?.explanation || 'Menunggu peserta lain menyelesaikan soal.'}
                  </Text>
                </View>
              </View>
            )}
            {hasAnswered && !answerResult && (
              <View style={styles.feedbackBox}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.feedbackTitle}>Jawaban tersimpan</Text>
                  <Text style={styles.feedbackSub}>Hasil akan ditampilkan setelah semua peserta menjawab atau waktu habis.</Text>
                </View>
              </View>
            )}
            {correctAnswer !== undefined && !hasAnswered && (
              <View style={[styles.feedbackBox, styles.feedbackCorrect]}>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.feedbackTitle, styles.textSuccess]}>
                    Jawaban benar: {options[correctAnswer]}
                  </Text>
                  <Text style={styles.feedbackSub}>{currentQ.explanation}</Text>
                </View>
              </View>
            )}
            {!hasAnswered && timeLeft === 0 && (
              <Text style={styles.feedbackSub}>Waktu habis. Host akan melanjutkan setelah batas waktu.</Text>
            )}
          </>
        )}

      </ScrollView>

      {/* Bottom Action Bar */}
      {isHost && currentQ && (
        <View style={styles.bottomBar}>
          <TouchableOpacity
            style={[styles.btnNext, !gameState?.all_answered && timeLeft > 0 && { opacity: 0.6 }]}
            onPress={handleNext}
            disabled={!gameState?.all_answered && timeLeft > 0}
          >
            <Text style={styles.btnNextText}>
              {currentIndex + 1 === totalQ ? 'Akhiri Permainan 🏆' : 'Lanjut ke Soal Berikutnya ›'}
            </Text>
          </TouchableOpacity>
        </View>
      )}
      {!isHost && currentQ && (
        <View style={styles.bottomBar}>
          <Text style={styles.feedbackSub}>Menunggu host melanjutkan setelah semua menjawab atau waktu habis.</Text>
        </View>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  topBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 10,
    backgroundColor: colors.card,
    borderBottomWidth: 1,
    borderColor: colors.border,
  },
  roomPill: {
    backgroundColor: '#FEE2E2',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
  },
  roomPillText: {
    color: '#DC2626',
    fontSize: 11,
    fontWeight: '800',
  },
  questionCounter: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  scorePill: {
    backgroundColor: colors.goldLight,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
  },
  scorePillText: {
    color: colors.goldDark,
    fontSize: 12,
    fontWeight: '800',
  },
  tickerBar: {
    backgroundColor: '#F1F5F9',
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderColor: colors.border,
  },
  tickerContent: {
    paddingHorizontal: 16,
    gap: 8,
  },
  tickerChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: colors.card,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.border,
  },
  tickerChipYou: {
    backgroundColor: colors.primaryLight,
    borderColor: colors.primary,
  },
  tickerRank: {
    fontSize: 11,
    fontWeight: '800',
    color: colors.textSecondary,
  },
  tickerAvatar: {
    fontSize: 14,
  },
  tickerName: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  tickerNameYou: {
    color: colors.primary,
    fontWeight: '800',
  },
  tickerScore: {
    fontSize: 11,
    fontWeight: '800',
    color: colors.textSecondary,
  },
  scrollContent: {
    padding: 20,
    gap: 16,
    paddingBottom: 90,
  },
  timerContainer: {
    alignItems: 'center',
    marginVertical: 4,
  },
  timerCircle: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: colors.card,
    borderWidth: 3,
    borderColor: colors.primary,
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  timerText: {
    fontSize: 20,
    fontWeight: '900',
  },
  timerTextNormal: {
    color: colors.primary,
  },
  timerTextDanger: {
    color: colors.danger,
  },
  timerUnit: {
    fontSize: 9,
    color: colors.textSecondary,
    fontWeight: '700',
  },
  questionBox: {
    backgroundColor: colors.card,
    borderRadius: 20,
    padding: 18,
    borderWidth: 1,
    borderColor: colors.border,
  },
  questionTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: colors.textPrimary,
    lineHeight: 24,
    textAlign: 'center',
  },
  answersGrid: {
    gap: 10,
  },
  answerCard: {
    backgroundColor: colors.card,
    borderRadius: 16,
    padding: 16,
    borderWidth: 1.5,
    borderColor: colors.border,
  },
  answerCardSelected: {
    backgroundColor: colors.primaryLight,
    borderColor: colors.primary,
  },
  answerCardCorrect: {
    backgroundColor: '#DCFCE7',
    borderColor: '#16A34A',
  },
  answerCardWrong: {
    backgroundColor: '#FEE2E2',
    borderColor: '#DC2626',
  },
  answerText: {
    fontSize: 14,
    color: colors.textPrimary,
    lineHeight: 20,
  },
  answerTextSelected: {
    fontWeight: '700',
    color: colors.primary,
  },
  answerTextCorrect: {
    fontWeight: '700',
    color: '#15803D',
  },
  answerTextWrong: {
    fontWeight: '700',
    color: '#B91C1C',
  },
  feedbackBox: {
    borderRadius: 18,
    padding: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderWidth: 1,
  },
  feedbackCorrect: {
    backgroundColor: '#ECFDF5',
    borderColor: '#A7F3D0',
  },
  feedbackWrong: {
    backgroundColor: '#FFF1F2',
    borderColor: '#FECDD3',
  },
  mascotFeedback: {
    width: 44,
    height: 44,
  },
  feedbackTitle: {
    fontSize: 14,
    fontWeight: '800',
  },
  textSuccess: {
    color: '#047857',
  },
  textDanger: {
    color: '#BE123C',
  },
  feedbackSub: {
    fontSize: 12,
    color: colors.textSecondary,
    marginTop: 2,
  },
  bottomBar: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: colors.card,
    paddingHorizontal: 20,
    paddingVertical: 14,
    borderTopWidth: 1,
    borderColor: colors.border,
  },
  btnNext: {
    backgroundColor: colors.primary,
    borderRadius: 14,
    height: 48,
    justifyContent: 'center',
    alignItems: 'center',
  },
  btnNextText: {
    color: 'white',
    fontSize: 15,
    fontWeight: '700',
  },
});

