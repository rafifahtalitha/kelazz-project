import React, { useContext, useEffect, useRef, useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  Image,
  ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AuthContext } from '../context/AuthContext';
<<<<<<< HEAD
import UserAvatar from '../components/UserAvatar';
=======
>>>>>>> upstream/main
import { colors } from '../theme/colors';
import { mascots } from '../theme/images';
import apiClient from '../api/client';

export default function LiveQuizResultScreen({ route, navigation }) {
  const { refreshProfile } = useContext(AuthContext);
  const { idRuang, roomCode: initialRoomCode } = route.params || {};
  const [roomCode, setRoomCode] = useState(initialRoomCode || '');
  const [sortedPlayers, setSortedPlayers] = useState([]);
  const [myXpEarned, setMyXpEarned] = useState(0);
  const [resultError, setResultError] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const isFinishedRef = useRef(false);

  useEffect(() => {
    if (!idRuang) {
      setResultError('ID ruang tidak tersedia.');
      setIsLoading(false);
      return undefined;
    }

    const fetchResult = async () => {
      if (isFinishedRef.current) return;
      try {
        const response = await apiClient.get(`/api/kuis/ruang/${idRuang}/state`);
        setRoomCode(response.data.room_code || initialRoomCode || '');
        if (response.data.status === 'FINISHED') {
          isFinishedRef.current = true;
          setMyXpEarned(Number(response.data.my_xp_earned) || 0);
          setSortedPlayers(
            (response.data.participants || [])
              .map((player) => ({
                name: player.name,
                score: Number(player.score) || 0,
                isYou: player.is_you,
                avatar: player.avatar || '👤',
              }))
              .sort((a, b) => b.score - a.score)
          );
          setResultError('');
          if (typeof refreshProfile === 'function') {
            refreshProfile();
          }
        } else {
          setResultError('Menunggu host menyelesaikan permainan...');
        }
      } catch (error) {
        setResultError(error.response?.data?.pesan || 'Gagal mengambil hasil permainan.');
      } finally {
        setIsLoading(false);
      }
    };

    fetchResult();
    const interval = setInterval(fetchResult, 2000);
    return () => clearInterval(interval);
  }, [idRuang, initialRoomCode]);

  const myRank = sortedPlayers.findIndex((p) => p.isYou) + 1;
  const isWinner = myRank === 1;

  const rank1 = sortedPlayers[0] || { name: '-', score: 0 };
  const rank2 = sortedPlayers[1] || { name: '-', score: 0 };
  const rank3 = sortedPlayers[2] || { name: '-', score: 0 };

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        
        {/* Header Mascot & Badge */}
        <View style={styles.headerHero}>
          <Image
            source={mascots.mengangkatPiala}
            style={styles.mascotTrophy}
            resizeMode="contain"
          />

          <View style={styles.sessionBadge}>
            <Text style={styles.sessionBadgeText}>SESI GAME SELESAI • STATUS: FINISHED</Text>
          </View>

          <Text style={styles.heroTitle}>
            {sortedPlayers.length
              ? (isWinner ? 'Selamat, Kamu Menjuarai Arena! 🏆' : 'Kerja Kerasmu Membuahkan Hasil! ✨')
              : 'Menyiapkan papan hasil...'}
          </Text>
          <Text style={styles.heroSubtitle}>
            {sortedPlayers.length
              ? `Pertarungan live kuis pada ruang ${roomCode} telah berakhir.`
              : resultError}
          </Text>
        </View>
        {isLoading && <ActivityIndicator size="large" color={colors.primary} />}

        {/* ======================================================== */}
        {/* PODIUM JUARA TOP 3 */}
        {/* ======================================================== */}
        <View style={[styles.podiumContainer, !sortedPlayers.length && { display: 'none' }]}>
          {/* Rank 2 (Silver) */}
          <View style={[styles.podiumColumn, styles.podiumCol2]}>
            <Text style={styles.podiumAvatar}>🥈</Text>
            <Text style={styles.podiumName} numberOfLines={1}>{rank2.name}</Text>
            <Text style={styles.podiumScore}>{rank2.score} pts</Text>
            <View style={[styles.podiumBar, styles.podiumBar2]}>
              <Text style={styles.podiumNum}>2</Text>
            </View>
          </View>

          {/* Rank 1 (Gold) */}
          <View style={[styles.podiumColumn, styles.podiumCol1]}>
            <Text style={styles.podiumCrown}>👑</Text>
            <Text style={styles.podiumAvatar}>🥇</Text>
            <Text style={[styles.podiumName, styles.podiumNameGold]} numberOfLines={1}>
              {rank1.name}
            </Text>
            <Text style={styles.podiumScore}>{rank1.score} pts</Text>
            <View style={[styles.podiumBar, styles.podiumBar1]}>
              <Text style={styles.podiumNumGold}>1</Text>
            </View>
          </View>

          {/* Rank 3 (Bronze) */}
          <View style={[styles.podiumColumn, styles.podiumCol3]}>
            <Text style={styles.podiumAvatar}>🥉</Text>
            <Text style={styles.podiumName} numberOfLines={1}>{rank3.name}</Text>
            <Text style={styles.podiumScore}>{rank3.score} pts</Text>
            <View style={[styles.podiumBar, styles.podiumBar3]}>
              <Text style={styles.podiumNum}>3</Text>
            </View>
          </View>
        </View>

        {/* ======================================================== */}
        {/* KARTU PENGHARGAAN USER (+XP & +STREAK) */}
        {/* ======================================================== */}
        <View style={[styles.rewardCard, !sortedPlayers.length && { display: 'none' }]}>
          <Text style={styles.rewardCardTitle}>Hasil Permainan:</Text>
          
          <View style={styles.rewardRow}>
            <View style={styles.rewardItem}>
              <Text style={styles.rewardIcon}>⭐</Text>
              <Text style={styles.rewardVal}>{sortedPlayers.find((p) => p.isYou)?.score || 0} poin</Text>
              <Text style={styles.rewardSub}>
                {myXpEarned > 0 ? `Skor akhir • +${myXpEarned} XP` : 'Skor akhir'}
              </Text>
            </View>

            <View style={styles.rewardDivider} />

            <View style={styles.rewardItem}>
              <Text style={styles.rewardIcon}>🏅</Text>
              <Text style={styles.rewardVal}>{myRank ? `Peringkat #${myRank}` : '-'}</Text>
              <Text style={styles.rewardSub}>Posisi Akhir</Text>
            </View>

            <View style={styles.rewardDivider} />

            <View style={styles.rewardItem}>
              <Text style={styles.rewardIcon}>👥</Text>
              <Text style={styles.rewardVal}>{sortedPlayers.length}</Text>
              <Text style={styles.rewardSub}>Peserta</Text>
            </View>
          </View>
        </View>

        {/* ======================================================== */}
        {/* TABEL LENGKAP PAPAN PERINGKAT SESI */}
        {/* ======================================================== */}
        <View style={[styles.tableCard, !sortedPlayers.length && { display: 'none' }]}>
          <Text style={styles.tableTitle}>Klasemen Akhir Peserta</Text>
          
          {sortedPlayers.map((player, idx) => (
            <View
              key={idx}
              style={[
                styles.playerRow,
                player.isYou && styles.playerRowYou,
              ]}
            >
              <Text style={[styles.rowRank, idx === 0 && { color: colors.gold }]}>
                {idx + 1}
              </Text>
              <View style={styles.rowAvatarBox}>
                <UserAvatar avatar={player.avatar} fallback="👤" size={32} textStyle={{ fontSize: 16 }} />
              </View>
              <Text style={[styles.rowName, player.isYou && styles.rowNameYou]}>
                {player.name} {player.isYou ? '(Kamu)' : ''}
              </Text>
              <Text style={styles.rowScore}>{player.score} pts</Text>
            </View>
          ))}
        </View>

        {/* Action Buttons */}
        <TouchableOpacity
          style={styles.btnPrimary}
          onPress={() => navigation.navigate('MainApp', { screen: 'Beranda' })}
        >
          <Text style={styles.btnPrimaryText}>Kembali ke Beranda 🏠</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.btnSecondary}
          onPress={() => navigation.navigate('MainApp', { screen: 'Kuis' })}
        >
          <Text style={styles.btnSecondaryText}>Main Lagi di Arena Kuis 🎯</Text>
        </TouchableOpacity>

      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  scrollContent: {
    padding: 20,
    gap: 16,
    paddingBottom: 40,
  },
  headerHero: {
    alignItems: 'center',
    gap: 8,
  },
  mascotTrophy: {
    width: 130,
    height: 130,
    marginBottom: 4,
  },
  sessionBadge: {
    backgroundColor: colors.primaryLight,
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 8,
  },
  sessionBadgeText: {
    color: colors.primary,
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  heroTitle: {
    fontSize: 20,
    fontWeight: '800',
    color: colors.textPrimary,
    textAlign: 'center',
  },
  heroSubtitle: {
    fontSize: 12,
    color: colors.textSecondary,
    textAlign: 'center',
  },
  podiumContainer: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'flex-end',
    height: 190,
    marginTop: 10,
    paddingHorizontal: 10,
  },
  podiumColumn: {
    flex: 1,
    alignItems: 'center',
  },
  podiumCol1: {
    zIndex: 3,
  },
  podiumCol2: {
    zIndex: 2,
  },
  podiumCol3: {
    zIndex: 1,
  },
  podiumCrown: {
    fontSize: 22,
    marginBottom: -4,
  },
  podiumAvatar: {
    fontSize: 26,
    marginBottom: 4,
  },
  podiumName: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  podiumNameGold: {
    fontWeight: '800',
    color: colors.goldDark,
  },
  podiumScore: {
    fontSize: 11,
    color: colors.textSecondary,
    fontWeight: '600',
    marginBottom: 6,
  },
  podiumBar: {
    width: '90%',
    borderTopLeftRadius: 14,
    borderTopRightRadius: 14,
    justifyContent: 'flex-start',
    alignItems: 'center',
    paddingTop: 8,
  },
  podiumBar1: {
    height: 95,
    backgroundColor: colors.gold,
  },
  podiumBar2: {
    height: 70,
    backgroundColor: '#CBD5E1',
  },
  podiumBar3: {
    height: 55,
    backgroundColor: '#FDBA74',
  },
  podiumNumGold: {
    fontSize: 24,
    fontWeight: '900',
    color: '#78350F',
  },
  podiumNum: {
    fontSize: 20,
    fontWeight: '900',
    color: '#475569',
  },
  rewardCard: {
    backgroundColor: colors.card,
    borderRadius: 20,
    padding: 16,
    borderWidth: 1,
    borderColor: colors.border,
    gap: 12,
  },
  rewardCardTitle: {
    fontSize: 13,
    fontWeight: '800',
    color: colors.textPrimary,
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
    marginBottom: 2,
  },
  rewardVal: {
    fontSize: 15,
    fontWeight: '800',
    color: colors.textPrimary,
  },
  rewardSub: {
    fontSize: 10,
    color: colors.textSecondary,
    marginTop: 2,
  },
  rewardDivider: {
    width: 1,
    height: 32,
    backgroundColor: colors.border,
  },
  tableCard: {
    backgroundColor: colors.card,
    borderRadius: 20,
    padding: 16,
    borderWidth: 1,
    borderColor: colors.border,
    gap: 10,
  },
  tableTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: colors.textPrimary,
    marginBottom: 4,
  },
  playerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    paddingHorizontal: 8,
    borderRadius: 12,
    gap: 12,
  },
  playerRowYou: {
    backgroundColor: colors.primaryLight,
  },
  rowRank: {
    fontSize: 14,
    fontWeight: '800',
    width: 22,
    textAlign: 'center',
    color: colors.textPrimary,
  },
  rowAvatarBox: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#F1F5F9',
    justifyContent: 'center',
    alignItems: 'center',
    overflow: 'hidden',
  },
  rowName: {
    flex: 1,
    fontSize: 13,
    fontWeight: '600',
    color: colors.textPrimary,
  },
  rowNameYou: {
    fontWeight: '800',
    color: colors.primary,
  },
  rowScore: {
    fontSize: 13,
    fontWeight: '800',
    color: colors.textPrimary,
  },
  btnPrimary: {
    backgroundColor: colors.primary,
    borderRadius: 14,
    height: 50,
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 4,
  },
  btnPrimaryText: {
    color: 'white',
    fontSize: 15,
    fontWeight: '700',
  },
  btnSecondary: {
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 14,
    height: 50,
    justifyContent: 'center',
    alignItems: 'center',
  },
  btnSecondaryText: {
    color: colors.textPrimary,
    fontSize: 15,
    fontWeight: '700',
  },
});

