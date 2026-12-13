import React, { useState, useContext, useEffect } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Alert,
  ScrollView,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AuthContext } from '../context/AuthContext';
import { MateriContext } from '../context/MateriContext';
import ModalDetailAkurasi from '../components/ModalDetailAkurasi';
import apiClient from '../api/client';
import { colors } from '../theme/colors';

export default function KuisArenaScreen({ navigation }) {
  const { userData, computeAccuracyStats, getLevelInfo } = useContext(AuthContext);
  const { getAllCatatan } = useContext(MateriContext);

  const [showAccuracyModal, setShowAccuracyModal] = useState(false);
  const [pendingInvites, setPendingInvites] = useState([]);

  useEffect(() => {
    const fetchInvites = async () => {
      try {
        const res = await apiClient.get('/api/kuis/undangan');
        setPendingInvites(res.data?.undangan || []);
      } catch (_) {}
    };
    fetchInvites();
    const unsub = navigation.addListener('focus', fetchInvites);
    return unsub;
  }, [navigation]);

  const allNotes = getAllCatatan ? getAllCatatan() : [];
  const accuracyStats = computeAccuracyStats
    ? computeAccuracyStats()
    : { overallAccuracy: 0, totalQuestions: 0, totalCorrect: 0 };
  const levelInfo = getLevelInfo
    ? getLevelInfo(userData?.total_xp || 0)
    : { level: 1, title: 'Pelajar Pemula' };

  // Menampilkan catatan nyata dari ruang belajar pengguna (mulai dari nol)
  const displayMateriList = allNotes;

  const handleStartSoloWithNote = (item) => {
    const soalList = (item.kuis || []).map((k, i) => ({
      id: k.id || `soal_${i}`,
      pertanyaan: k.pertanyaan,
      pilihan: k.opsi || k.pilihan || k.pilihan_jawaban || [],
      jawabanBenar: k.jawabanBenar ?? k.jawaban_benar ?? 0,
      pembahasan: k.pembahasan || 'Pembahasan otomatis berdasarkan materi kuliah terkait.',
    }));

    if (soalList.length === 0) {
      Alert.alert(
        'Bank Soal Kosong',
        'Catatan ini belum memiliki soal kuis. Buka catatan untuk membuat soal kuis AI.',
        [{ text: 'OK' }]
      );
      return;
    }

    navigation.navigate('KuisMandiri', {
      materi: {
        judul: item.judul,
        mataKuliah: item.mataKuliah || item.folderTitle || 'Mata Kuliah',
      },
      soalList,
      kuisAttemptToken: item.kuisAttemptToken,
    });
  };

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        {/* Header Title */}
        <View style={styles.headerRow}>
          <View>
            <Text style={styles.headerTitle}>Arena Kuis Kelazz 🎯</Text>
            <Text style={styles.headerSubtitle}>
              Uji pemahaman kuliah, kumpulkan XP & tantang temanmu!
            </Text>
          </View>
        </View>

        {/* Gamification Stats Strip (Interactive Accuracy) */}
        <View style={styles.statStrip}>
          <View style={styles.statBox}>
            <Text style={styles.statIcon}>🔥</Text>
            <View>
              <Text style={styles.statValue}>{userData?.streak_harian || 1} Hari</Text>
              <Text style={styles.statLabel}>Streak</Text>
            </View>
          </View>

          <View style={styles.divider} />

          <View style={styles.statBox}>
            <Text style={styles.statIcon}>⭐</Text>
            <View>
              <Text style={styles.statValue}>{userData?.total_xp || 0} XP</Text>
              <Text style={styles.statLabel}>Level {levelInfo.level}</Text>
            </View>
          </View>

          <View style={styles.divider} />

          {/* Interactive Accuracy Box */}
          <TouchableOpacity
            style={[styles.statBox, styles.statBoxClickable]}
            activeOpacity={0.7}
            onPress={() => setShowAccuracyModal(true)}
          >
            <Text style={styles.statIcon}>🎯</Text>
            <View>
              <Text style={styles.statValue}>{accuracyStats.overallAccuracy}% ↗</Text>
              <Text style={styles.statLabel}>Akurasi (Klik)</Text>
            </View>
          </TouchableOpacity>
        </View>

        {/* ======================================================== */}
        {/* BANNER UNDANGAN KUIS MASUK */}
        {/* ======================================================== */}
        {pendingInvites.length > 0 && (
          <TouchableOpacity
            style={styles.inviteBanner}
            activeOpacity={0.85}
            onPress={() => navigation.navigate('LiveQuizJoin')}
          >
            <Text style={styles.inviteBannerIcon}>📩</Text>
            <View style={{ flex: 1 }}>
              <Text style={styles.inviteBannerTitle}>
                {pendingInvites.length} Undangan Kuis Masuk!
              </Text>
              <Text style={styles.inviteBannerSub} numberOfLines={1}>
                Dari {pendingInvites[0].pengirim_nama} • "{pendingInvites[0].judul_kuis}"
              </Text>
            </View>
            <Text style={styles.inviteBannerAction}>Gabung ›</Text>
          </TouchableOpacity>
        )}

        {/* ======================================================== */}
        {/* LIVE KUIS / PERTARUNGAN TIM */}
        {/* ======================================================== */}
        <View style={styles.modeCardLive}>
          <View style={styles.modeBadgeLive}>
            <Text style={styles.modeBadgeLiveText}>⚔️ PERTARUNGAN TIM REAL-TIME</Text>
          </View>
          <Text style={styles.modeTitle}>Live Quiz Battle</Text>
          <Text style={styles.modeDesc}>
            Tantang teman sekelas secara langsung! Jawab cepat untuk rebut posisi podium dan bonus
            ratusan XP.
          </Text>

          <View style={styles.liveActionsRow}>
            {/* Host Button */}
            <TouchableOpacity
              style={styles.btnHost}
              onPress={() => {
                if (displayMateriList.length > 0) {
                  navigation.navigate('LiveQuizHost', {
                    materi: displayMateriList[0] || null,
                  });
                } else {
                  Alert.alert(
                    'Belum Ada Catatan',
                    'Impor catatan materi kuliah terlebih dahulu untuk membuat room Live Quiz Battle.',
                    [
                      { text: 'Batal', style: 'cancel' },
                      { text: 'Impor Catatan', onPress: () => navigation.navigate('ImporMateri') },
                    ]
                  );
                }
              }}
            >
              <Text style={styles.btnHostIcon}>👑</Text>
              <View style={{ flex: 1 }}>
                <Text style={styles.btnHostTitle}>Buat Ruang (Host)</Text>
                <Text style={styles.btnHostSub}>Generate kode & QR</Text>
              </View>
            </TouchableOpacity>

            {/* Join Button */}
            <TouchableOpacity
              style={styles.btnJoin}
              onPress={() => navigation.navigate('LiveQuizJoin')}
            >
              <Text style={styles.btnJoinIcon}>🔑</Text>
              <View style={{ flex: 1 }}>
                <Text style={styles.btnJoinTitle}>Gabung Ruang</Text>
                <Text style={styles.btnJoinSub}>Input kode 6-digit</Text>
              </View>
            </TouchableOpacity>
          </View>
        </View>

        {/* ======================================================== */}
        {/* SECTION: PILIH CATATAN UNTUK KUIS CEPAT */}
        {/* ======================================================== */}
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Pilih Topik Kuis Cepat</Text>
          <TouchableOpacity onPress={() => navigation.navigate('MainApp', { screen: 'Materi' })}>
            <Text style={styles.linkText}>Lihat Semua Materi ›</Text>
          </TouchableOpacity>
        </View>

        {displayMateriList.length === 0 ? (
          <View style={styles.emptyQuizBox}>
            <Text style={{ fontSize: 32 }}>📚</Text>
            <Text style={styles.emptyQuizTitle}>Belum Ada Catatan Materi</Text>
            <Text style={styles.emptyQuizSub}>
              Impor materi kuliahmu untuk mulai menghasilkan kuis adaptif Gemini AI!
            </Text>
            <TouchableOpacity
              style={styles.btnEmptyImport}
              onPress={() => navigation.navigate('ImporMateri')}
            >
              <Text style={styles.btnEmptyImportText}>➕ Impor Catatan Sekarang</Text>
            </TouchableOpacity>
          </View>
        ) : (
          displayMateriList.map((item, idx) => {
            const soalCount = item.kuis?.length || item.soalCount || 3;
            const xpVal = item.kuisAttemptToken ? soalCount * 10 : 0;
            return (
              <TouchableOpacity
                key={item.id || idx}
                style={styles.quizItemCard}
                onPress={() => handleStartSoloWithNote(item)}
              >
                <View
                  style={[
                    styles.quizIconBox,
                    { backgroundColor: item.color || item.folderColor || colors.primaryLight },
                  ]}
                >
                  <Text style={{ fontSize: 22 }}>{item.icon || item.folderIcon || '📝'}</Text>
                </View>
                <View style={styles.quizInfo}>
                  <Text style={styles.quizTitle} numberOfLines={1}>
                    {item.judul}
                  </Text>
                  <Text style={styles.quizMeta}>
                    {item.mataKuliah || item.folderTitle || 'Kuliah'} • {soalCount} Soal
                  </Text>
                </View>
                <View style={styles.rewardPill}>
                  <Text style={styles.rewardText}>
                    {item.kuisAttemptToken ? `+${xpVal} XP` : 'XP tidak tersedia'}
                  </Text>
                </View>
              </TouchableOpacity>
            );
          })
        )}

        {/* Banner Tips */}
        <View style={styles.tipCard}>
          <Text style={styles.tipIcon}>💡</Text>
          <Text style={styles.tipText}>
            Menjawab kuis setiap hari mempertahankan streak harian dan menambah pengali XP mingguan!
          </Text>
        </View>
      </ScrollView>

      {/* Modal Detail Akurasi Menjawab */}
      <ModalDetailAkurasi
        visible={showAccuracyModal}
        onClose={() => setShowAccuracyModal(false)}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  scrollContent: {
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 40,
    gap: 16,
  },
  headerRow: {
    marginBottom: 4,
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: '800',
    color: colors.textPrimary,
  },
  headerSubtitle: {
    fontSize: 12,
    color: colors.textSecondary,
    marginTop: 2,
  },
  statStrip: {
    flexDirection: 'row',
    backgroundColor: colors.card,
    borderRadius: 16,
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  statBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  statBoxClickable: {
    backgroundColor: colors.primaryLight,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
  },
  statIcon: {
    fontSize: 20,
  },
  statValue: {
    fontSize: 14,
    fontWeight: '800',
    color: colors.textPrimary,
  },
  statLabel: {
    fontSize: 10,
    color: colors.textSecondary,
    fontWeight: '600',
  },
  divider: {
    width: 1,
    height: 24,
    backgroundColor: colors.border,
  },
  modeTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: colors.textPrimary,
  },
  modeDesc: {
    fontSize: 11,
    color: colors.textSecondary,
    lineHeight: 16,
  },
  modeCardLive: {
    backgroundColor: '#FEF3C7',
    borderRadius: 20,
    padding: 16,
    borderWidth: 1.5,
    borderColor: colors.gold,
    gap: 8,
  },
  modeBadgeLive: {
    alignSelf: 'flex-start',
    backgroundColor: '#D97706',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  modeBadgeLiveText: {
    color: 'white',
    fontSize: 9,
    fontWeight: '800',
  },
  liveActionsRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 6,
  },
  btnHost: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'white',
    borderRadius: 12,
    padding: 10,
    borderWidth: 1,
    borderColor: colors.gold,
    gap: 8,
  },
  btnHostIcon: {
    fontSize: 22,
  },
  btnHostTitle: {
    fontSize: 12,
    fontWeight: '800',
    color: colors.textPrimary,
  },
  btnHostSub: {
    fontSize: 10,
    color: colors.textSecondary,
  },
  btnJoin: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'white',
    borderRadius: 12,
    padding: 10,
    borderWidth: 1,
    borderColor: colors.gold,
    gap: 8,
  },
  btnJoinIcon: {
    fontSize: 22,
  },
  btnJoinTitle: {
    fontSize: 12,
    fontWeight: '800',
    color: colors.textPrimary,
  },
  btnJoinSub: {
    fontSize: 10,
    color: colors.textSecondary,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 4,
  },
  sectionTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: colors.textPrimary,
  },
  linkText: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.primary,
  },
  quizItemCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.card,
    borderRadius: 16,
    padding: 12,
    borderWidth: 1,
    borderColor: colors.border,
    gap: 12,
  },
  quizIconBox: {
    width: 44,
    height: 44,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
  },
  quizInfo: {
    flex: 1,
  },
  quizTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  quizMeta: {
    fontSize: 11,
    color: colors.textSecondary,
    marginTop: 2,
  },
  rewardPill: {
    backgroundColor: colors.primaryLight,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 10,
  },
  rewardText: {
    fontSize: 11,
    fontWeight: '800',
    color: colors.primary,
  },
  leaderboardCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.card,
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: colors.gold,
    gap: 12,
  },
  lbIconCircle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: colors.goldLight,
    justifyContent: 'center',
    alignItems: 'center',
  },
  lbTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: colors.textPrimary,
  },
  lbSub: {
    fontSize: 11,
    color: colors.textSecondary,
    marginTop: 2,
  },
  lbArrow: {
    fontSize: 20,
    fontWeight: '800',
    color: colors.goldDark,
  },
  tipCard: {
    flexDirection: 'row',
    backgroundColor: colors.card,
    borderRadius: 14,
    padding: 12,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    gap: 10,
  },
  tipIcon: {
    fontSize: 20,
  },
  tipText: {
    fontSize: 11,
    color: colors.textSecondary,
    flex: 1,
    lineHeight: 16,
  },
  emptyQuizBox: {
    backgroundColor: colors.card,
    borderRadius: 20,
    padding: 24,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: colors.border,
    borderStyle: 'dashed',
    gap: 8,
  },
  emptyQuizTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: colors.textPrimary,
  },
  emptyQuizSub: {
    fontSize: 12,
    color: colors.textSecondary,
    textAlign: 'center',
    lineHeight: 18,
    maxWidth: 280,
  },
  btnEmptyImport: {
    backgroundColor: colors.primary,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 12,
    marginTop: 6,
  },
  btnEmptyImportText: {
    color: 'white',
    fontSize: 13,
    fontWeight: '700',
  },
  inviteBanner: {
    backgroundColor: colors.goldLight,
    borderRadius: 16,
    padding: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderWidth: 1.5,
    borderColor: colors.gold,
  },
  inviteBannerIcon: {
    fontSize: 24,
  },
  inviteBannerTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: colors.textPrimary,
  },
  inviteBannerSub: {
    fontSize: 12,
    color: colors.textSecondary,
    marginTop: 2,
  },
  inviteBannerAction: {
    fontSize: 13,
    fontWeight: '800',
    color: colors.primary,
  },
});
