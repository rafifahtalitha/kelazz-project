import React, { useState, useContext, useEffect, useRef } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  Image,
  Alert,
  Animated,
  Easing,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AuthContext } from '../context/AuthContext';
import { colors } from '../theme/colors';
import { mascots } from '../theme/images';
import apiClient from '../api/client';

export default function LiveQuizJoinScreen({ navigation }) {
  const { userData } = useContext(AuthContext);

  const [step, setStep] = useState('input'); // 'input' | 'waiting'
  const [gameCode, setGameCode] = useState('');
  const [roomId, setRoomId] = useState(null);
  const [roomState, setRoomState] = useState(null);
  const [isJoining, setIsJoining] = useState(false);
  const [roomError, setRoomError] = useState('');
  const playerName = userData?.nama_pengguna || 'Mahasiswa';
  const hasNavigatedRef = useRef(false);

  // Animasi Maskot di Waiting Room
  const bounceValue = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    if (step === 'waiting') {
      const loopAnim = Animated.loop(
        Animated.sequence([
          Animated.timing(bounceValue, {
            toValue: 1.08,
            duration: 1000,
            easing: Easing.inOut(Easing.ease),
            useNativeDriver: true,
          }),
          Animated.timing(bounceValue, {
            toValue: 1,
            duration: 1000,
            easing: Easing.inOut(Easing.ease),
            useNativeDriver: true,
          }),
        ])
      );
      loopAnim.start();

      return () => loopAnim.stop();
    }
  }, [step, bounceValue]);

  useEffect(() => {
    if (step !== 'waiting' || !roomId) return undefined;

    const fetchState = async () => {
      try {
        const response = await apiClient.get(`/api/kuis/ruang/${roomId}/state`);
        setRoomState(response.data);
        setRoomError('');
        if (response.data.status === 'ACTIVE' && !hasNavigatedRef.current) {
          hasNavigatedRef.current = true;
          navigation.replace('LiveQuizBattle', {
            roomCode: response.data.room_code,
            topic: response.data.quiz_title,
            idRuang: roomId,
            isHost: false,
          });
        }
      } catch (error) {
        setRoomError(error.response?.data?.pesan || 'Koneksi ruang terputus. Coba periksa jaringan.');
      }
    };

    fetchState();
    const interval = setInterval(fetchState, 2000);
    return () => clearInterval(interval);
  }, [step, roomId, navigation]);

  const handleJoin = async () => {
    const cleanedCode = gameCode.trim().toUpperCase();
    if (!cleanedCode) {
      Alert.alert('Perhatian', 'Masukkan kode ruang dari host.');
      return;
    }

    if (!/^KLZ-[A-Z0-9]{3,8}$/.test(cleanedCode)) {
      Alert.alert('Kode Tidak Valid', 'Gunakan format kode ruang, misalnya KLZ-A1B2C3D4.');
      return;
    }

    setIsJoining(true);
    setRoomError('');
    try {
      const response = await apiClient.post('/api/kuis/ruang/gabung', { kode_game: cleanedCode });
      setGameCode(response.data.kode_game);
      setRoomId(response.data.id_ruang_main);
      setStep('waiting');
    } catch (error) {
      Alert.alert('Tidak dapat bergabung', error.response?.data?.pesan || 'Periksa kode dan koneksi server.');
    } finally {
      setIsJoining(false);
    }
  };

  // ========================================================
  // STEP 2: LOBBY TUNGGU HOST MULAI PERMAINAN
  // ========================================================
  if (step === 'waiting') {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.header}>
          <TouchableOpacity style={styles.backBtn} onPress={() => navigation.goBack()}>
            <Text style={styles.backBtnText}>‹ Keluar Ruang</Text>
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Lobby Peserta</Text>
        </View>

        <ScrollView contentContainerStyle={styles.waitingContent} showsVerticalScrollIndicator={false}>
          <View style={styles.waitingHero}>
            <Animated.Image
              source={mascots.belajar}
              style={[
                styles.mascotWaiting,
                { transform: [{ scale: bounceValue }] },
              ]}
              resizeMode="contain"
            />
            <View style={styles.roomBadge}>
              <Text style={styles.roomBadgeText}>RUANG {gameCode}</Text>
            </View>
            <Text style={styles.waitingTitle}>Siap Bertarung, {playerName.split(' ')[0]}! ⚡</Text>
            <Text style={styles.waitingSub}>
              {roomState?.status === 'ACTIVE'
                ? 'Permainan dimulai, membuka arena...'
                : 'Menunggu host memulai permainan...'}
            </Text>
          </View>

          {/* Tips Card */}
          <View style={styles.tipCard}>
            <Text style={styles.tipIcon}>💡</Text>
            <Text style={styles.tipText}>
              Jawaban yang dijawab lebih cepat akan mendapatkan poin bonus lebih tinggi!
            </Text>
          </View>

          {/* Daftar Peserta di Ruang */}
          <View style={styles.playerGroup}>
            <Text style={styles.playerGroupTitle}>
              Peserta di ruang ({roomState?.participants?.length || 0}):
            </Text>
            {(roomState?.participants || []).map((p) => (
            <View key={p.id} style={[styles.playerItem, p.is_you && styles.playerItemYou]}>
                <Text style={styles.playerDot}>🟢</Text>
              <Text style={[styles.playerNameText, p.is_you && styles.playerNameTextYou]}>
                {p.name}{p.is_you ? ' (Kamu)' : p.is_host ? ' (Host)' : ''}
                </Text>
              </View>
            ))}
            {roomError ? <Text style={styles.waitingSub}>{roomError}</Text> : null}
          </View>
        </ScrollView>

        <View style={styles.bottomBar}>
          <Text style={styles.waitingSub}>Arena akan terbuka otomatis saat host memulai permainan.</Text>
        </View>
      </SafeAreaView>
    );
  }

  // ========================================================
  // STEP 1: FORM INPUT KODE GAME / SCAN QR
  // ========================================================
  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity style={styles.backBtn} onPress={() => navigation.goBack()}>
          <Text style={styles.backBtnText}>‹ Kembali</Text>
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Gabung Live Kuis</Text>
      </View>

      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        
        {/* Banner Hero */}
        <View style={styles.heroBanner}>
          <Image source={mascots.menyapa} style={styles.heroMascot} resizeMode="contain" />
          <View style={{ flex: 1 }}>
            <Text style={styles.heroTitle}>Adu Wawasan Tim!</Text>
            <Text style={styles.heroSub}>
              Masukkan kode game yang diberikan oleh dosen atau teman host-mu.
            </Text>
          </View>
        </View>

        {/* Form Box */}
        <View style={styles.formCard}>
          <Text style={styles.label}>Kode Ruang</Text>
          <TextInput
            style={styles.codeInput}
            placeholder="Contoh: KLZ-A1B2C3D4"
            placeholderTextColor={colors.textSecondary}
            value={gameCode}
            onChangeText={(text) => setGameCode(text.toUpperCase())}
            autoCapitalize="characters"
            maxLength={12}
          />

          <Text style={styles.label}>Bergabung sebagai: {playerName}</Text>
          <TouchableOpacity style={styles.btnJoin} onPress={handleJoin} disabled={isJoining}>
            <Text style={styles.btnJoinText}>{isJoining ? 'Menghubungkan...' : 'Gabung ke Ruang Kuis 🚀'}</Text>
          </TouchableOpacity>
        </View>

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
  },
  heroBanner: {
    backgroundColor: colors.card,
    borderRadius: 20,
    padding: 18,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    borderWidth: 1,
    borderColor: colors.border,
  },
  heroMascot: {
    width: 70,
    height: 70,
  },
  heroTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: colors.textPrimary,
  },
  heroSub: {
    fontSize: 12,
    color: colors.textSecondary,
    lineHeight: 17,
    marginTop: 2,
  },
  formCard: {
    backgroundColor: colors.card,
    borderRadius: 22,
    padding: 20,
    borderWidth: 1,
    borderColor: colors.border,
    gap: 14,
  },
  label: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  codeInput: {
    backgroundColor: colors.background,
    borderWidth: 2,
    borderColor: colors.primary,
    borderRadius: 14,
    height: 54,
    fontSize: 20,
    fontWeight: '800',
    letterSpacing: 2,
    textAlign: 'center',
    color: colors.primary,
  },
  input: {
    backgroundColor: colors.background,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 14,
    height: 48,
    paddingHorizontal: 16,
    fontSize: 14,
    color: colors.textPrimary,
  },
  btnScanQR: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 8,
    height: 46,
    borderRadius: 14,
    backgroundColor: '#F1F5F9',
  },
  scanIcon: {
    fontSize: 18,
  },
  scanText: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  btnJoin: {
    backgroundColor: colors.primary,
    borderRadius: 14,
    height: 50,
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 4,
  },
  btnJoinText: {
    color: 'white',
    fontSize: 15,
    fontWeight: '700',
  },
  quickCodePill: {
    alignSelf: 'center',
    backgroundColor: colors.primaryLight,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 20,
  },
  quickCodeText: {
    color: colors.primary,
    fontSize: 12,
    fontWeight: '700',
  },
  waitingContent: {
    padding: 24,
    alignItems: 'center',
    gap: 16,
    paddingBottom: 90,
  },
  waitingHero: {
    alignItems: 'center',
    gap: 8,
    marginTop: 10,
  },
  mascotWaiting: {
    width: 130,
    height: 130,
    marginBottom: 8,
  },
  roomBadge: {
    backgroundColor: colors.primary,
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 10,
  },
  roomBadgeText: {
    color: 'white',
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 1,
  },
  waitingTitle: {
    fontSize: 20,
    fontWeight: '800',
    color: colors.textPrimary,
    textAlign: 'center',
  },
  waitingSub: {
    fontSize: 13,
    color: colors.textSecondary,
    textAlign: 'center',
  },
  tipCard: {
    backgroundColor: colors.card,
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: colors.border,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    width: '100%',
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
  playerGroup: {
    backgroundColor: colors.card,
    borderRadius: 18,
    padding: 16,
    width: '100%',
    borderWidth: 1,
    borderColor: colors.border,
    gap: 10,
  },
  playerGroupTitle: {
    fontSize: 13,
    fontWeight: '800',
    color: colors.textPrimary,
    marginBottom: 4,
  },
  playerItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 6,
  },
  playerItemYou: {
    backgroundColor: colors.primaryLight,
    paddingHorizontal: 10,
    borderRadius: 10,
  },
  playerDot: {
    fontSize: 10,
  },
  playerNameText: {
    fontSize: 13,
    color: colors.textPrimary,
    fontWeight: '600',
  },
  playerNameTextYou: {
    fontWeight: '800',
    color: colors.primary,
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
  btnBattleSim: {
    backgroundColor: '#16A34A',
    borderRadius: 14,
    height: 48,
    justifyContent: 'center',
    alignItems: 'center',
  },
  btnBattleSimText: {
    color: 'white',
    fontSize: 15,
    fontWeight: '700',
  },
});

