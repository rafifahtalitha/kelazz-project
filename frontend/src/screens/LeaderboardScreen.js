import React, { useState, useContext, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  ActivityIndicator,
  RefreshControl,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AuthContext } from '../context/AuthContext';
import UserAvatar from '../components/UserAvatar';
import apiClient from '../api/client';
import { colors } from '../theme/colors';

export default function LeaderboardScreen({ navigation }) {
  const { userData, quizHistory } = useContext(AuthContext);
  const [filterPeriod, setFilterPeriod] = useState('Harian'); // 'Harian' | 'Bulanan' | 'Sepanjang Waktu'
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [leaderboardList, setLeaderboardList] = useState([]);

  const currentUserName = userData?.nama_pengguna || 'Kamu';
  const currentUserXP = userData?.total_xp || 0;
  const currentAvatar = userData?.avatar || '👨‍🎓';

  // Helper untuk menghitung XP lokal offline/fallback berdasarkan periode
  const getOfflinePeriodXP = useCallback(
    (period) => {
      if (period === 'Sepanjang Waktu') {
        return currentUserXP;
      }
      if (!quizHistory || quizHistory.length === 0) {
        return 0;
      }

      const now = new Date();
      return quizHistory.reduce((sum, q) => {
        const itemDate = q.timestamp ? new Date(q.timestamp) : null;
        if (period === 'Harian') {
          const isToday =
            q.tanggal === 'Baru saja' ||
            q.tanggal === 'Hari ini' ||
            (itemDate && itemDate.toDateString() === now.toDateString());
          return isToday ? sum + (Number(q.xpEarned) || 0) : sum;
        }
        if (period === 'Bulanan') {
          const isThisMonth =
            !itemDate ||
            (itemDate.getMonth() === now.getMonth() && itemDate.getFullYear() === now.getFullYear());
          return isThisMonth ? sum + (Number(q.xpEarned) || 0) : sum;
        }
        return sum;
      }, 0);
    },
    [currentUserXP, quizHistory]
  );

  // Ambil data peringkat real-time dari API MySQL
  const fetchLeaderboard = useCallback(
    async (period, isPullRefresh = false) => {
      if (!isPullRefresh) setLoading(true);
      const queryParam =
        period === 'Harian'
          ? 'harian'
          : period === 'Bulanan'
            ? 'bulanan'
            : 'sepanjang_waktu';

      try {
        const res = await apiClient.get('/api/kuis/leaderboard', {
          params: { periode: queryParam },
        });

        if (Array.isArray(res.data) && res.data.length > 0) {
          const mapped = res.data.map((item, idx) => ({
            id: item.ID_PENGGUNA,
            name:
              item.ID_PENGGUNA === userData?.id_pengguna
                ? `${item.NAMA_PENGGUNA} (Kamu)`
                : item.NAMA_PENGGUNA,
            campus: item.BIO || 'Mahasiswa Aktif',
            xp: Number(item.XP_PERIODE !== undefined ? item.XP_PERIODE : item.TOTAL_XP || 0),
            avatar: item.AVATAR || '👨‍🎓',
            isUser: item.ID_PENGGUNA === userData?.id_pengguna,
            rank: idx + 1,
          }));

          // Urutkan terbesar ke terkecil
          mapped.sort((a, b) => b.xp - a.xp);
          mapped.forEach((p, i) => {
            p.rank = i + 1;
          });

          setLeaderboardList(mapped);
        } else {
          // Jika di DB belum ada user lain, tampilkan user aktif saat ini
          const userXP = getOfflinePeriodXP(period);
          setLeaderboardList([
            {
              id: userData?.id_pengguna || 'my-id',
              name: `${currentUserName.split(' ')[0]} (Kamu)`,
              campus: userData?.bio || 'Mahasiswa Aktif',
              xp: userXP,
              avatar: currentAvatar,
              isUser: true,
              rank: 1,
            },
          ]);
        }
      } catch (err) {
        console.warn('Gagal memuat leaderboard real-time dari API:', err.message);
        // Fallback offline menggunakan data context pengguna saat ini
        const userXP = getOfflinePeriodXP(period);
        setLeaderboardList([
          {
            id: userData?.id_pengguna || 'my-id',
            name: `${currentUserName.split(' ')[0]} (Kamu)`,
            campus: userData?.bio || 'Mahasiswa Aktif',
            xp: userXP,
            avatar: currentAvatar,
            isUser: true,
            rank: 1,
          },
        ]);
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [userData, currentUserName, currentAvatar, getOfflinePeriodXP]
  );

  useEffect(() => {
    fetchLeaderboard(filterPeriod);
  }, [filterPeriod, fetchLeaderboard]);

  const onRefresh = () => {
    setRefreshing(true);
    fetchLeaderboard(filterPeriod, true);
  };

  const topLeaderboard = leaderboardList;
  const userRankIndex = topLeaderboard.findIndex((p) => p.isUser);
  const userRank = userRankIndex !== -1 ? userRankIndex + 1 : 1;
  const currentUserPeriodXP =
    userRankIndex !== -1 ? topLeaderboard[userRankIndex].xp : getOfflinePeriodXP(filterPeriod);

  const player1 = topLeaderboard[0];
  const player2 = topLeaderboard[1];
  const player3 = topLeaderboard[2];

  return (
    <SafeAreaView style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity style={styles.backBtn} onPress={() => navigation.goBack()}>
          <Text style={styles.backBtnText}>‹ Kembali</Text>
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Papan Juara Real-Time 🏆</Text>
      </View>

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={[colors.primary]} />}
      >
        {/* Period Filter Tabs: Harian, Bulanan, Sepanjang Waktu */}
        <View style={styles.filterRow}>
          {['Harian', 'Bulanan', 'Sepanjang Waktu'].map((period) => {
            const isActive = filterPeriod === period;
            return (
              <TouchableOpacity
                key={period}
                style={[styles.filterPill, isActive && styles.filterPillActive]}
                onPress={() => setFilterPeriod(period)}
              >
                <Text style={[styles.filterPillText, isActive && styles.filterPillTextActive]}>
                  {period}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        {loading ? (
          <View style={styles.loadingContainer}>
            <ActivityIndicator size="large" color={colors.primary} />
            <Text style={styles.loadingText}>Memuat peringkat {filterPeriod} real-time...</Text>
          </View>
        ) : (
          <>
            {/* Podium Top 3 */}
            <View style={styles.podiumContainer}>
              {/* Rank 2 */}
              <View style={styles.podiumCol}>
                <UserAvatar
                  avatar={player2 ? (player2.avatar || '🥈') : '🥈'}
                  fallback="🥈"
                  size={36}
                  textStyle={styles.podiumAvatar}
                  imageStyle={{ marginBottom: 4 }}
                />
                <Text style={styles.podiumName} numberOfLines={1}>
                  {player2 ? player2.name : '–'}
                </Text>
                <Text style={styles.podiumXP}>{player2 ? `${player2.xp} XP` : '0 XP'}</Text>
                <View style={[styles.podiumPillar, styles.pillar2]}>
                  <Text style={styles.pillarNum}>2</Text>
                </View>
              </View>

              {/* Rank 1 */}
              <View style={styles.podiumCol}>
                <Text style={styles.crown}>👑</Text>
                <UserAvatar
                  avatar={player1 ? (player1.avatar || '🥇') : '🥇'}
                  fallback="🥇"
                  size={40}
                  textStyle={styles.podiumAvatar}
                  imageStyle={{ marginBottom: 4 }}
                />
                <Text style={[styles.podiumName, styles.podiumNameGold]} numberOfLines={1}>
                  {player1 ? player1.name : '–'}
                </Text>
                <Text style={styles.podiumXP}>{player1 ? `${player1.xp} XP` : '0 XP'}</Text>
                <View style={[styles.podiumPillar, styles.pillar1]}>
                  <Text style={styles.pillarNumGold}>1</Text>
                </View>
              </View>

              {/* Rank 3 */}
              <View style={styles.podiumCol}>
                <UserAvatar
                  avatar={player3 ? (player3.avatar || '🥉') : '🥉'}
                  fallback="🥉"
                  size={36}
                  textStyle={styles.podiumAvatar}
                  imageStyle={{ marginBottom: 4 }}
                />
                <Text style={styles.podiumName} numberOfLines={1}>
                  {player3 ? player3.name : '–'}
                </Text>
                <Text style={styles.podiumXP}>{player3 ? `${player3.xp} XP` : '0 XP'}</Text>
                <View style={[styles.podiumPillar, styles.pillar3]}>
                  <Text style={styles.pillarNum}>3</Text>
                </View>
              </View>
            </View>

            {/* User Current Rank Banner */}
            <View style={styles.userRankCard}>
              <View style={styles.userRankNumBox}>
                <Text style={styles.userRankNumText}>#{userRank}</Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.userRankTitle}>Posisi Peringkat {filterPeriod} Kamu</Text>
                <Text style={styles.userRankSub}>
                  {userRank === 1
                    ? 'Luar biasa! Kamu memimpin peringkat nomor 1! 🌟'
                    : userRank <= 3
                      ? 'Keren! Kamu sukses berada di podium 3 besar! 🏆'
                      : topLeaderboard[userRank - 2]
                        ? `${Math.max(10, topLeaderboard[userRank - 2].xp - currentUserPeriodXP)} XP lagi untuk menyalip ${topLeaderboard[userRank - 2].name}!`
                        : 'Terus selesaikan kuis & roadmap untuk naik peringkat!'}
                </Text>
              </View>
              <View style={styles.userXPBadge}>
                <Text style={styles.userXPText}>{currentUserPeriodXP} XP</Text>
              </View>
            </View>

            {/* Leaderboard List */}
            <View style={styles.listCard}>
              <Text style={styles.listTitle}>Daftar Juara {filterPeriod} (Real-Time)</Text>

              {topLeaderboard.length === 0 ? (
                <Text style={styles.emptyListText}>
                  Belum ada catatan XP untuk periode {filterPeriod}.
                </Text>
              ) : (
                topLeaderboard.map((item) => (
                  <View
                    key={item.id || item.rank}
                    style={[
                      styles.listItem,
                      item.isUser && styles.listItemUser,
                    ]}
                  >
                    <Text style={[styles.listRank, item.rank === 1 && { color: colors.gold }]}>
                      {item.rank}
                    </Text>
                    <View style={styles.listAvatar}>
                      <UserAvatar avatar={item.avatar} fallback="👨‍🎓" size={34} textStyle={{ fontSize: 16 }} />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={[styles.listName, item.isUser && styles.listNameUser]}>
                        {item.name}
                      </Text>
                      <Text style={styles.listCampus}>{item.campus}</Text>
                    </View>
                    <Text style={[styles.listXP, item.isUser && styles.listXPUser]}>
                      {item.xp} XP
                    </Text>
                  </View>
                ))
              )}
            </View>

            {/* Tip Box */}
            <View style={styles.tipBox}>
              <Text style={styles.tipIcon}>💡</Text>
              <Text style={styles.tipText}>
                Skor Harian diperbarui dari kuis hari ini, Skor Bulanan dihitung selama bulan berjalan, dan Sepanjang Waktu merangkum akumulasi total XP kamu!
              </Text>
            </View>
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  header: {
    paddingHorizontal: 20,
    paddingVertical: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: colors.card,
    borderBottomWidth: 1,
    borderColor: colors.border,
  },
  backBtn: {
    paddingVertical: 4,
  },
  backBtnText: {
    fontSize: 16,
    fontWeight: '700',
    color: colors.primary,
  },
  headerTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: colors.textPrimary,
  },
  scrollContent: {
    padding: 20,
    gap: 16,
    paddingBottom: 40,
  },
  filterRow: {
    flexDirection: 'row',
    backgroundColor: '#E2E8F0',
    borderRadius: 14,
    padding: 4,
  },
  filterPill: {
    flex: 1,
    paddingVertical: 8,
    alignItems: 'center',
    borderRadius: 10,
  },
  filterPillActive: {
    backgroundColor: colors.card,
    shadowColor: '#000',
    shadowOpacity: 0.05,
    shadowRadius: 2,
    elevation: 2,
  },
  filterPillText: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.textSecondary,
  },
  filterPillTextActive: {
    color: colors.primary,
    fontWeight: '800',
  },
  podiumContainer: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'flex-end',
    height: 180,
    marginTop: 6,
  },
  podiumCol: {
    flex: 1,
    alignItems: 'center',
  },
  crown: {
    fontSize: 20,
    marginBottom: -4,
  },
  podiumAvatar: {
    fontSize: 24,
    marginBottom: 4,
  },
  podiumName: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  podiumNameGold: {
    fontWeight: '800',
    color: colors.goldDark,
  },
  podiumXP: {
    fontSize: 10,
    color: colors.textSecondary,
    fontWeight: '600',
    marginBottom: 6,
  },
  podiumPillar: {
    width: '85%',
    borderTopLeftRadius: 12,
    borderTopRightRadius: 12,
    alignItems: 'center',
    paddingTop: 8,
  },
  pillar1: {
    height: 90,
    backgroundColor: colors.gold,
  },
  pillar2: {
    height: 65,
    backgroundColor: '#CBD5E1',
  },
  pillar3: {
    height: 50,
    backgroundColor: '#FDBA74',
  },
  pillarNumGold: {
    fontSize: 22,
    fontWeight: '900',
    color: '#78350F',
  },
  pillarNum: {
    fontSize: 18,
    fontWeight: '900',
    color: '#475569',
  },
  userRankCard: {
    backgroundColor: colors.primaryLight,
    borderRadius: 18,
    padding: 14,
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1.5,
    borderColor: colors.primary,
    gap: 12,
  },
  userRankNumBox: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: colors.primary,
    justifyContent: 'center',
    alignItems: 'center',
  },
  userRankNumText: {
    color: 'white',
    fontSize: 14,
    fontWeight: '900',
  },
  userRankTitle: {
    fontSize: 13,
    fontWeight: '800',
    color: colors.primary,
  },
  userRankSub: {
    fontSize: 11,
    color: colors.textSecondary,
    marginTop: 2,
  },
  userXPBadge: {
    backgroundColor: colors.card,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 10,
  },
  userXPText: {
    fontSize: 13,
    fontWeight: '900',
    color: colors.primary,
  },
  listCard: {
    backgroundColor: colors.card,
    borderRadius: 20,
    padding: 16,
    borderWidth: 1,
    borderColor: colors.border,
    gap: 10,
  },
  listTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: colors.textPrimary,
    marginBottom: 4,
  },
  listItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    paddingHorizontal: 8,
    borderRadius: 12,
    gap: 12,
  },
  listItemUser: {
    backgroundColor: colors.primaryLight,
  },
  listRank: {
    fontSize: 14,
    fontWeight: '800',
    width: 20,
    textAlign: 'center',
    color: colors.textSecondary,
  },
  listAvatar: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: '#F1F5F9',
    justifyContent: 'center',
    alignItems: 'center',
    overflow: 'hidden',
  },
  listName: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.textPrimary,
  },
  listNameUser: {
    fontWeight: '800',
    color: colors.primary,
  },
  listCampus: {
    fontSize: 11,
    color: colors.textSecondary,
    marginTop: 1,
  },
  listXP: {
    fontSize: 13,
    fontWeight: '800',
    color: colors.textPrimary,
  },
  listXPUser: {
    color: colors.primary,
  },
  tipBox: {
    backgroundColor: colors.card,
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: colors.border,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  tipIcon: {
    fontSize: 20,
  },
  tipText: {
    flex: 1,
    fontSize: 12,
    color: colors.textSecondary,
    lineHeight: 18,
  },
  loadingContainer: {
    paddingVertical: 50,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
  },
  loadingText: {
    fontSize: 13,
    color: colors.textSecondary,
    fontWeight: '600',
  },
  emptyListText: {
    fontSize: 12,
    color: colors.textSecondary,
    textAlign: 'center',
    paddingVertical: 14,
  },
});

