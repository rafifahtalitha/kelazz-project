import React, { useContext, useState, useEffect } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Image,
  ScrollView,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AuthContext } from '../context/AuthContext';
import { MateriContext } from '../context/MateriContext';
import ModalDetailAkurasi from '../components/ModalDetailAkurasi';
import UserAvatar from '../components/UserAvatar';
import apiClient from '../api/client';
import { colors } from '../theme/colors';
import { mascots } from '../theme/images';

export default function HomeScreen({ navigation }) {
    const { userData, logout, levelInfo, accuracyStats, quizHistory, todayStudySeconds, activeDaysMap } = useContext(AuthContext);
    const { getAllCatatan } = useContext(MateriContext);
    const [modalAkurasiVisible, setModalAkurasiVisible] = useState(false);
    const [leaderboardUsers, setLeaderboardUsers] = useState([]);

    // Kalkulasi Waktu Belajar Real-Time Hari Ini (Target 20 Menit)
    const TARGET_MINUTES = 20;
    const currentStudyMinutes = Math.floor((todayStudySeconds || 0) / 60);
    const remainingMinutes = Math.max(0, TARGET_MINUTES - currentStudyMinutes);

    // Hitung status aktif mingguan (Senin - Minggu)
    const hariLabels = ['S', 'S', 'R', 'K', 'J', 'S', 'M']; // Senin, Selasa, Rabu, Kamis, Jumat, Sabtu, Minggu
    const todayObj = new Date();
    const dayOfWeek = todayObj.getDay(); // 0: Minggu, 1: Senin, ..., 6: Sabtu
    // Konversi ke indeks 0 = Senin, ..., 6 = Minggu
    const todayIndex = dayOfWeek === 0 ? 6 : dayOfWeek - 1;

    // Hitung tanggal untuk masing-masing hari di minggu ini
    const weekDaysStatus = hariLabels.map((label, idx) => {
      const diff = idx - todayIndex;
      const targetDate = new Date(todayObj);
      targetDate.setDate(todayObj.getDate() + diff);
      const y = targetDate.getFullYear();
      const m = String(targetDate.getMonth() + 1).padStart(2, '0');
      const d = String(targetDate.getDate()).padStart(2, '0');
      const dateStr = `${y}-${m}-${d}`;

      const isToday = idx === todayIndex;
      // Aktif jika ada di activeDaysMap atau hari ini sudah belajar minimal 1 menit
      const hasActivity = Boolean(activeDaysMap && activeDaysMap[dateStr]);
      const isActive = hasActivity || (isToday && currentStudyMinutes >= 1);

      return {
        label,
        isToday,
        isActive,
        isPast: idx < todayIndex,
      };
    });

    const namaUser = userData?.nama_pengguna 
      ? userData.nama_pengguna.split(' ')[0] 
      : 'Mahasiswa';
    const avatarUser = userData?.avatar || '👨‍🎓';

    const allCatatan = getAllCatatan ? getAllCatatan() : [];
    const latestCatatan = allCatatan.length > 0 ? allCatatan[0] : null;

    useEffect(() => {
      let isMounted = true;
      const fetchLeaderboard = async () => {
        try {
          const res = await apiClient.get('/api/kuis/leaderboard?periode=harian');
          if (isMounted && Array.isArray(res.data) && res.data.length > 0) {
            setLeaderboardUsers(res.data.slice(0, 5));
          }
        } catch (e) {
          // offline / demo fallback
        }
      };
      fetchLeaderboard();
      return () => { isMounted = false; };
    }, [userData?.total_xp]);

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        
        {/* Header Title Greeting */}
        <View style={styles.headerRow}>
          <View>
            <Text style={styles.greetingTitle}>Halo, {namaUser.split(' ')[0]}! 👋</Text>
            <Text style={styles.greetingSubtitle}>Siap naik level hari ini?</Text>
          </View>
          <TouchableOpacity style={styles.iconBtn} onPress={logout}>
            <Text style={styles.logoutIconText}>🚪</Text>
          </TouchableOpacity>
        </View>

        {/* User Level & Badges Info */}
        <View style={styles.userInfoCard}>
          <TouchableOpacity
            style={{ flexDirection: 'row', alignItems: 'center', flex: 1, gap: 10 }}
            onPress={() => navigation.navigate('MainApp', { screen: 'Profil' })}
            activeOpacity={0.8}
          >
            <View style={styles.avatarCircle}>
              <UserAvatar avatar={avatarUser} size={42} textStyle={styles.avatarText} />
            </View>
            <View style={styles.userTextGroup}>
              <Text style={styles.userName}>{namaUser}</Text>
              <Text style={styles.userLevel}>
                Level {levelInfo?.level || 1} · {levelInfo?.title || 'Pemula Penasaran'}
              </Text>
            </View>
          </TouchableOpacity>
          
          <View style={styles.badgeStreak}>
            <Text style={styles.badgeStreakText}>🔥 {userData?.streak_harian || 0}</Text>
          </View>
          <View style={styles.badgeXP}>
            <Text style={styles.badgeXPText}>⭐ {userData?.total_xp || 0}</Text>
          </View>

          {/* Badge Akurasi Interaktif */}
          <TouchableOpacity
            style={styles.badgeAkurasi}
            onPress={() => setModalAkurasiVisible(true)}
          >
            <Text style={styles.badgeAkurasiText}>
              🎯 {accuracyStats?.overallAccuracy || 0}%
            </Text>
          </TouchableOpacity>
        </View>

        {/* Hero Banner */}
        <View style={styles.heroCard}>
          <View style={styles.heroContent}>
            <View style={styles.heroTextContainer}>
              <Text style={styles.heroBadgeText}>SEDIKIT LAGI, MAKIN PAHAM</Text>
              <Text style={styles.heroTitle}>
                Satu langkah lebih dekat untuk menguasai materi perkuliahanmu!
              </Text>
            </View>
            <Image source={mascots.mengajak} style={styles.heroMascot} resizeMode="contain" />
          </View>
        </View>

        {/* Button Impor Materi Baru */}
        <TouchableOpacity style={styles.secondaryBtn} onPress={() => navigation.navigate('ImporMateri')}>
          <Text style={styles.secondaryBtnText}>+ Impor Materi Baru</Text>
        </TouchableOpacity>

        {/* Target Harian Widget */}
        <View style={styles.sectionCard}>
          <View style={styles.targetRow}>
            <View style={styles.targetCircle}>
              <Text style={styles.targetMinutes}>{currentStudyMinutes}</Text>
              <Text style={styles.targetSubText}>/{TARGET_MINUTES} min</Text>
            </View>
            <View style={styles.targetTextGroup}>
              <Text style={styles.targetTitle}>Target harianmu</Text>
              <Text style={styles.targetSubtitle}>
                {remainingMinutes === 0
                  ? '🎉 Hebat! Target belajarmu hari ini tercapai!'
                  : `${remainingMinutes} menit lagi untuk menjaga streak. Kamu pasti bisa!`}
              </Text>
            </View>
          </View>

          {/* Hari Indikator (S S R K J S M) Real-time */}
          <View style={styles.daysRow}>
            {weekDaysStatus.map((item, idx) => (
              <View key={idx} style={styles.dayItem}>
                <View
                  style={[
                    styles.dayCircle,
                    item.isActive && styles.dayCircleActive,
                    item.isToday && styles.dayCircleToday,
                  ]}
                >
                  <Text
                    style={[
                      styles.dayCircleText,
                      item.isActive && styles.dayCircleTextActive,
                    ]}
                  >
                    {item.isActive ? '✓' : '–'}
                  </Text>
                </View>
                <Text style={styles.dayLabel}>{item.label}</Text>
              </View>
            ))}
          </View>
        </View>

        {/* Section Materi Terakhir */}
        <View style={styles.sectionHeaderRow}>
          <Text style={styles.sectionTitle}>Materi Terakhir</Text>
          <TouchableOpacity onPress={() => navigation.navigate('MainApp', { screen: 'Materi' })}>
            <Text style={styles.linkText}>Lihat semua</Text>
          </TouchableOpacity>
        </View>

        <TouchableOpacity
          style={styles.materiCard}
          onPress={() => {
            if (latestCatatan) {
              navigation.navigate('DetailCatatan', { materiData: latestCatatan });
            } else {
              navigation.navigate('ImporMateri');
            }
          }}
          activeOpacity={0.85}
        >
          <View style={styles.materiTopRow}>
            <View style={styles.materiIconBox}>
              <Text style={{ fontSize: 18 }}>📱</Text>
            </View>
            <View style={styles.materiInfo}>
              <Text style={styles.materiTitle}>
                {latestCatatan ? latestCatatan.judul : 'Belum Ada Catatan Kuliah'}
              </Text>
              <Text style={styles.materiCourse}>
                {latestCatatan ? latestCatatan.mataKuliah : 'Mulai dari nol dengan impor materi AI'}
              </Text>
            </View>
          </View>
          
          <View style={styles.progressTextRow}>
            <Text style={styles.progressLabel}>Pemahaman materi</Text>
            <Text style={styles.progressPercent}>{latestCatatan ? '80%' : '0%'}</Text>
          </View>
          <View style={styles.progressBarTrack}>
            <View style={[styles.progressBarFill, { width: latestCatatan ? '80%' : '0%' }]} />
          </View>
        </TouchableOpacity>

        {/* Leaderboard Mini Section */}
        <View style={styles.sectionHeaderRow}>
          <Text style={styles.sectionTitle}>Papan Juara Real-Time</Text>
          <TouchableOpacity onPress={() => navigation.navigate('Leaderboard')}>
            <Text style={styles.linkText}>Lihat semua ›</Text>
          </TouchableOpacity>
        </View>

        <TouchableOpacity
          style={styles.sectionCard}
          onPress={() => navigation.navigate('Leaderboard')}
          activeOpacity={0.9}
        >
          <Text style={styles.leaderboardSub}>Peringkat Kampus Terkini · Real-Time (Ketuk untuk detail)</Text>
          
          {(leaderboardUsers.length > 0
            ? leaderboardUsers.map((item, idx) => ({
                rank: idx + 1,
                name:
                  item.ID_PENGGUNA === userData?.id_pengguna
                    ? `${item.NAMA_PENGGUNA} (kamu)`
                    : item.NAMA_PENGGUNA,
                xp: `${item.XP_PERIODE || item.TOTAL_XP || 0} XP`,
                isUser: item.ID_PENGGUNA === userData?.id_pengguna,
                avatar: item.AVATAR || '👨‍🎓',
              }))
            : [
                {
                  rank: 1,
                  name: `${namaUser} (kamu)`,
                  xp: `${userData?.total_xp || 0} XP`,
                  isUser: true,
                  avatar: avatarUser,
                },
              ]
          ).map((item) => (
            <View
              key={item.rank}
              style={[
                styles.leaderItem,
                item.isUser && styles.leaderItemUser,
              ]}
            >
              <Text style={[styles.rankNum, item.rank === 1 && { color: colors.gold }]}>
                {item.rank}
              </Text>
              <View style={styles.leaderAvatar}>
                <UserAvatar avatar={item.avatar || item.name.charAt(0)} size={32} textStyle={styles.leaderAvatarText} />
              </View>
              <Text style={styles.leaderName}>{item.name}</Text>
              <Text style={styles.leaderXP}>{item.xp}</Text>
            </View>
          ))}
        </TouchableOpacity>

      </ScrollView>

      {/* Modal Detail Akurasi Ketepatan Menjawab Soal */}
      <ModalDetailAkurasi
        visible={modalAkurasiVisible}
        onClose={() => setModalAkurasiVisible(false)}
        accuracyStats={accuracyStats}
        quizHistory={quizHistory}
        onLatihanKuis={() => navigation.navigate('MainApp', { screen: 'Kuis' })}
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
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  greetingTitle: {
    fontSize: 22,
    fontWeight: '800',
    color: colors.textPrimary,
  },
  greetingSubtitle: {
    fontSize: 12,
    color: colors.textSecondary,
  },
  iconBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: colors.card,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: colors.border,
  },
  logoutIconText: {
    fontSize: 16,
  },
  userInfoCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  avatarCircle: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: colors.primaryLight,
    justifyContent: 'center',
    alignItems: 'center',
    overflow: 'hidden',
  },
  avatarText: {
    color: colors.primary,
    fontWeight: '800',
    fontSize: 16,
  },
  userTextGroup: {
    flex: 1,
  },
  userName: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  userLevel: {
    fontSize: 11,
    color: colors.textSecondary,
  },
  badgeStreak: {
    backgroundColor: '#FFF7ED',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 100,
  },
  badgeStreakText: {
    color: colors.gold,
    fontSize: 11,
    fontWeight: '700',
  },
  badgeXP: {
    backgroundColor: colors.goldLight,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 100,
  },
  badgeXPText: {
    color: colors.goldDark,
    fontSize: 11,
    fontWeight: '700',
  },
  badgeAkurasi: {
    backgroundColor: '#DCFCE7',
    paddingHorizontal: 8,
    paddingVertical: 5,
    borderRadius: 100,
    borderWidth: 1,
    borderColor: '#BBF7D0',
  },
  badgeAkurasiText: {
    color: '#15803D',
    fontSize: 11,
    fontWeight: '800',
  },
  heroCard: {
    backgroundColor: colors.primaryLight,
    borderRadius: 24,
    padding: 18,
  },
  heroContent: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  heroTextContainer: {
    flex: 1,
    gap: 6,
  },
  heroBadgeText: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.primary,
  },
  heroTitle: {
    fontSize: 17,
    fontWeight: '800',
    color: colors.textPrimary,
    lineHeight: 24,
  },
  heroMascot: {
    width: 110,
    height: 110,
  },
  secondaryBtn: {
    height: 48,
    backgroundColor: colors.card,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.border,
    justifyContent: 'center',
    alignItems: 'center',
  },
  secondaryBtnText: {
    color: colors.primary,
    fontSize: 14,
    fontWeight: '700',
  },
  sectionCard: {
    backgroundColor: colors.card,
    borderRadius: 24,
    padding: 18,
    gap: 14,
    borderWidth: 1,
    borderColor: colors.border,
  },
  targetRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  targetCircle: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: colors.primary,
    justifyContent: 'center',
    alignItems: 'center',
  },
  targetMinutes: {
    color: 'white',
    fontSize: 18,
    fontWeight: '800',
  },
  targetSubText: {
    color: colors.primaryLight,
    fontSize: 9,
  },
  targetTextGroup: {
    flex: 1,
  },
  targetTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  targetSubtitle: {
    fontSize: 11,
    color: colors.textSecondary,
    lineHeight: 16,
  },
  daysRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingTop: 4,
  },
  dayItem: {
    alignItems: 'center',
    gap: 4,
  },
  dayCircle: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: colors.background,
    justifyContent: 'center',
    alignItems: 'center',
  },
  dayCircleActive: {
    backgroundColor: colors.primary,
  },
  dayCircleToday: {
    backgroundColor: colors.primaryLight,
  },
  dayCircleText: {
    fontSize: 11,
    color: colors.textSecondary,
  },
  dayCircleTextActive: {
    color: 'white',
    fontWeight: 'bold',
  },
  dayLabel: {
    fontSize: 11,
    fontWeight: '600',
    color: colors.textSecondary,
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 4,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  linkText: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.primary,
  },
  materiCard: {
    backgroundColor: colors.card,
    borderRadius: 24,
    padding: 18,
    gap: 10,
    borderWidth: 1,
    borderColor: colors.border,
  },
  materiTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  materiIconBox: {
    width: 44,
    height: 44,
    borderRadius: 14,
    backgroundColor: colors.primaryLight,
    justifyContent: 'center',
    alignItems: 'center',
  },
  materiInfo: {
    flex: 1,
  },
  materiTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  materiCourse: {
    fontSize: 11,
    color: colors.textSecondary,
  },
  progressTextRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  progressLabel: {
    fontSize: 11,
    fontWeight: '600',
    color: colors.textSecondary,
  },
  progressPercent: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.primary,
  },
  progressBarTrack: {
    height: 8,
    backgroundColor: colors.border,
    borderRadius: 4,
    overflow: 'hidden',
  },
  progressBarFill: {
    height: '100%',
    backgroundColor: colors.primary,
    borderRadius: 4,
  },
  leaderboardSub: {
    fontSize: 11,
    color: colors.textSecondary,
  },
  leaderItem: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 8,
    borderRadius: 12,
    gap: 10,
  },
  leaderItemUser: {
    backgroundColor: colors.primaryLight,
  },
  rankNum: {
    width: 14,
    fontSize: 13,
    fontWeight: '700',
    color: colors.textSecondary,
  },
  leaderAvatar: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: colors.primaryLight,
    justifyContent: 'center',
    alignItems: 'center',
    overflow: 'hidden',
  },
  leaderAvatarText: {
    color: colors.primary,
    fontWeight: '800',
    fontSize: 11,
  },
  leaderName: {
    flex: 1,
    fontSize: 13,
    fontWeight: '600',
    color: colors.textPrimary,
  },
  leaderXP: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.primary,
  },
});