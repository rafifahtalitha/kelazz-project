import React, { useContext } from 'react';
import {
  View,
  Text,
  Modal,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
} from 'react-native';
import { AuthContext } from '../context/AuthContext';
import { colors } from '../theme/colors';

export default function ModalDetailAkurasi({
  visible,
  onClose,
  accuracyStats: propAccuracyStats,
  quizHistory: propQuizHistory,
  onLatihanKuis,
}) {
  const auth = useContext(AuthContext);

  const fallbackStats = {
    overallAccuracy: 86,
    totalQuestions: 18,
    totalCorrect: 15,
    totalWrong: 3,
    courseBreakdown: [
      { course: 'Pemrograman Mobile', total: 4, benar: 4, percent: 100 },
      { course: 'Kalkulus', total: 5, benar: 4, percent: 80 },
      { course: 'Basis Data', total: 5, benar: 4, percent: 80 },
      { course: 'Interaksi Manusia Komputer', total: 4, benar: 3, percent: 75 },
    ],
  };

  const accuracyStats =
    propAccuracyStats ||
    auth?.accuracyStats ||
    (typeof auth?.computeAccuracyStats === 'function' ? auth.computeAccuracyStats() : fallbackStats);

  const quizHistory = propQuizHistory || auth?.quizHistory || [];

  const { overallAccuracy, totalQuestions, totalCorrect, totalWrong, courseBreakdown } = accuracyStats;

  return (
    <Modal
      animationType="fade"
      transparent={true}
      visible={visible}
      onRequestClose={onClose}
    >
      <View style={styles.modalOverlay}>
        <View style={styles.modalContainer}>
          
          {/* Header Modal */}
          <View style={styles.headerRow}>
            <View style={{ flex: 1 }}>
              <Text style={styles.modalTitle}>Statistik & Ketepatan Soal 🎯</Text>
              <Text style={styles.modalSubtitle}>
                Analisis akurasi jawaban dari seluruh sesi kuis yang telah kamu kerjakan
              </Text>
            </View>
            <TouchableOpacity style={styles.closeBtn} onPress={onClose}>
              <Text style={styles.closeBtnText}>✕</Text>
            </TouchableOpacity>
          </View>

          <ScrollView style={styles.scrollBody} showsVerticalScrollIndicator={false}>
            
            {/* Big Accuracy Ring Box */}
            <View style={styles.heroBox}>
              <View style={styles.accuracyCircle}>
                <Text style={styles.accuracyValueText}>{overallAccuracy}%</Text>
                <Text style={styles.accuracyLabelText}>Akurasi Total</Text>
              </View>

              <View style={styles.heroSummaryRow}>
                <View style={styles.summaryItem}>
                  <Text style={styles.summaryValue}>{totalQuestions}</Text>
                  <Text style={styles.summaryLabel}>Total Soal</Text>
                </View>
                <View style={styles.divider} />
                <View style={styles.summaryItem}>
                  <Text style={[styles.summaryValue, { color: colors.success }]}>
                    {totalCorrect}
                  </Text>
                  <Text style={styles.summaryLabel}>Benar (🟢)</Text>
                </View>
                <View style={styles.divider} />
                <View style={styles.summaryItem}>
                  <Text style={[styles.summaryValue, { color: colors.danger }]}>
                    {totalWrong}
                  </Text>
                  <Text style={styles.summaryLabel}>Salah (🔴)</Text>
                </View>
              </View>
            </View>

            {/* Breakdown Per Mata Kuliah */}
            <Text style={styles.sectionHeaderTitle}>Akurasi Per Mata Kuliah</Text>
            <View style={styles.courseList}>
              {(courseBreakdown || []).map((c, idx) => (
                <View key={idx} style={styles.courseItemCard}>
                  <View style={styles.courseTopRow}>
                    <Text style={styles.courseName}>{c.course}</Text>
                    <Text style={styles.coursePercentText}>
                      {c.percent}% ({c.benar}/{c.total})
                    </Text>
                  </View>
                  <View style={styles.progressBarTrack}>
                    <View
                      style={[
                        styles.progressBarFill,
                        {
                          width: `${Math.min(100, c.percent)}%`,
                          backgroundColor:
                            c.percent >= 85
                              ? colors.success
                              : c.percent >= 70
                              ? colors.primary
                              : colors.gold,
                        },
                      ]}
                    />
                  </View>
                </View>
              ))}
            </View>

            {/* Riwayat Kuis Terakhir */}
            <Text style={[styles.sectionHeaderTitle, { marginTop: 14 }]}>
              Riwayat Kuis Terakhir ({quizHistory?.length || 0})
            </Text>
            <View style={styles.historyList}>
              {(quizHistory || []).slice(0, 5).map((q) => (
                <View key={q.id} style={styles.historyCard}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.historyMateri}>{q.materiJudul}</Text>
                    <Text style={styles.historyMeta}>
                      {q.mataKuliah} • {q.tanggal}
                    </Text>
                  </View>
                  <View style={styles.historyScoreBox}>
                    <Text style={styles.historyScoreText}>
                      {q.benar}/{q.totalSoal}
                    </Text>
                    <Text style={styles.historyXPText}>+{q.xpEarned} XP</Text>
                  </View>
                </View>
              ))}
            </View>

          </ScrollView>

          {/* Action Buttons */}
          <View style={styles.footerRow}>
            <TouchableOpacity style={styles.btnSecondary} onPress={onClose}>
              <Text style={styles.btnSecondaryText}>Tutup</Text>
            </TouchableOpacity>

            {onLatihanKuis && (
              <TouchableOpacity
                style={styles.btnPrimary}
                onPress={() => {
                  onClose();
                  onLatihanKuis();
                }}
              >
                <Text style={styles.btnPrimaryText}>Latih Kuis Sekarang 🎯</Text>
              </TouchableOpacity>
            )}
          </View>

        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.65)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 16,
  },
  modalContainer: {
    backgroundColor: colors.card,
    borderRadius: 24,
    width: '100%',
    maxHeight: '85%',
    padding: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 10,
    elevation: 8,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
    marginBottom: 12,
  },
  modalTitle: {
    fontSize: 17,
    fontWeight: '800',
    color: colors.textPrimary,
  },
  modalSubtitle: {
    fontSize: 11,
    color: colors.textSecondary,
    lineHeight: 16,
    marginTop: 2,
  },
  closeBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#F1F5F9',
    justifyContent: 'center',
    alignItems: 'center',
  },
  closeBtnText: {
    fontSize: 14,
    fontWeight: '800',
    color: colors.textSecondary,
  },
  scrollBody: {
    marginVertical: 4,
  },
  heroBox: {
    backgroundColor: colors.primaryLight,
    borderRadius: 18,
    padding: 16,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: colors.primaryBorder,
    marginBottom: 14,
  },
  accuracyCircle: {
    width: 86,
    height: 86,
    borderRadius: 43,
    backgroundColor: colors.card,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 3,
    borderColor: colors.primary,
    marginBottom: 12,
  },
  accuracyValueText: {
    fontSize: 22,
    fontWeight: '900',
    color: colors.primary,
  },
  accuracyLabelText: {
    fontSize: 9,
    color: colors.textSecondary,
    fontWeight: '700',
  },
  heroSummaryRow: {
    flexDirection: 'row',
    width: '100%',
    justifyContent: 'space-around',
    alignItems: 'center',
    borderTopWidth: 1,
    borderColor: 'rgba(37, 99, 235, 0.15)',
    paddingTop: 10,
  },
  summaryItem: {
    alignItems: 'center',
  },
  summaryValue: {
    fontSize: 15,
    fontWeight: '800',
    color: colors.textPrimary,
  },
  summaryLabel: {
    fontSize: 10,
    color: colors.textSecondary,
    marginTop: 2,
  },
  divider: {
    width: 1,
    height: 24,
    backgroundColor: 'rgba(37, 99, 235, 0.2)',
  },
  sectionHeaderTitle: {
    fontSize: 13,
    fontWeight: '800',
    color: colors.textPrimary,
    marginBottom: 8,
  },
  courseList: {
    gap: 8,
  },
  courseItemCard: {
    backgroundColor: '#F8FAFC',
    borderRadius: 14,
    padding: 12,
    borderWidth: 1,
    borderColor: colors.border,
    gap: 6,
  },
  courseTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  courseName: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  coursePercentText: {
    fontSize: 11,
    fontWeight: '800',
    color: colors.primary,
  },
  progressBarTrack: {
    height: 6,
    backgroundColor: '#E2E8F0',
    borderRadius: 3,
    overflow: 'hidden',
  },
  progressBarFill: {
    height: '100%',
    borderRadius: 3,
  },
  historyList: {
    gap: 8,
    marginBottom: 10,
  },
  historyCard: {
    backgroundColor: '#F8FAFC',
    borderRadius: 14,
    padding: 10,
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: colors.border,
    gap: 10,
  },
  historyMateri: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  historyMeta: {
    fontSize: 10,
    color: colors.textSecondary,
    marginTop: 2,
  },
  historyScoreBox: {
    alignItems: 'flex-end',
  },
  historyScoreText: {
    fontSize: 12,
    fontWeight: '800',
    color: colors.textPrimary,
  },
  historyXPText: {
    fontSize: 10,
    fontWeight: '800',
    color: colors.goldDark,
  },
  footerRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 10,
    paddingTop: 8,
    borderTopWidth: 1,
    borderColor: colors.border,
  },
  btnSecondary: {
    flex: 1,
    height: 44,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#F1F5F9',
  },
  btnSecondaryText: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.textSecondary,
  },
  btnPrimary: {
    flex: 1.4,
    height: 44,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: colors.primary,
  },
  btnPrimaryText: {
    fontSize: 13,
    fontWeight: '700',
    color: 'white',
  },
});

