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
  useWindowDimensions,
} from 'react-native';
<<<<<<< HEAD
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
=======
import { SafeAreaView } from 'react-native-safe-area-context';
>>>>>>> upstream/main
import { requireOptionalNativeModule } from 'expo';
import { AuthContext } from '../context/AuthContext';
import UserAvatar from '../components/UserAvatar';
import { colors } from '../theme/colors';
import { mascots } from '../theme/images';
import apiClient from '../api/client';

function getExpoCameraModule() {
  try {
    if (!requireOptionalNativeModule('ExpoCamera')) return null;
    return require('expo-camera');
  } catch (_) {
    return null;
  }
}
<<<<<<< HEAD

export default function LiveQuizJoinScreen({ route, navigation }) {
  const { userData } = useContext(AuthContext);
  const insets = useSafeAreaInsets();
  const { width: windowWidth, height: windowHeight } = useWindowDimensions();

=======

export default function LiveQuizJoinScreen({ route, navigation }) {
  const { userData } = useContext(AuthContext);

>>>>>>> upstream/main
  const acceptedRoom = route?.params?.acceptedRoom;
  const [step, setStep] = useState(acceptedRoom?.id_ruang_main ? 'waiting' : 'input'); // 'input' | 'waiting'
  const [gameCode, setGameCode] = useState(
    acceptedRoom?.kode_game
      ? String(acceptedRoom.kode_game).toUpperCase()
      : route?.params?.kode_game
      ? String(route.params.kode_game).toUpperCase()
      : ''
  );
  const [roomId, setRoomId] = useState(acceptedRoom?.id_ruang_main || null);
  const [roomState, setRoomState] = useState(null);
  const [isJoining, setIsJoining] = useState(false);
  const [roomError, setRoomError] = useState('');
  const [invitations, setInvitations] = useState([]);
  const [isLoadingInvites, setIsLoadingInvites] = useState(false);
  const playerName = userData?.nama_pengguna || 'Mahasiswa';
  const hasNavigatedRef = useRef(false);
  const hasScannedRef = useRef(false);

  useEffect(() => {
    if (acceptedRoom?.id_ruang_main) {
      setRoomId(acceptedRoom.id_ruang_main);
      setGameCode(String(acceptedRoom.kode_game || '').toUpperCase());
      setStep('waiting');
    }
  }, [acceptedRoom?.id_ruang_main, acceptedRoom?.kode_game]);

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

  useEffect(() => {
    if (step !== 'input') return undefined;

    let active = true;
    const fetchInvitations = async (showLoader = false) => {
      if (showLoader) setIsLoadingInvites(true);
      try {
        const res = await apiClient.get('/api/kuis/undangan');
        if (active) {
          setInvitations(res.data?.undangan || []);
        }
      } catch (_) {
        // abaikan jika offline
      } finally {
        if (active && showLoader) setIsLoadingInvites(false);
      }
    };

    fetchInvitations(true);
    const interval = setInterval(() => fetchInvitations(false), 3000);
    return () => {
      active = false;
      clearInterval(interval);
    };
  }, [step]);

  const handleAcceptInvite = async (invite) => {
    setIsJoining(true);
    setRoomError('');
    try {
      const response = await apiClient.post(`/api/kuis/undangan/${invite.id_undangan}/terima`);
      setGameCode(response.data.kode_game);
      setRoomId(response.data.id_ruang_main);
      setStep('waiting');
    } catch (error) {
      Alert.alert(
        'Tidak dapat bergabung',
        error.response?.data?.pesan || 'Undangan sudah kedaluwarsa atau permainan sudah dimulai.'
      );
      setInvitations((prev) => prev.filter((item) => item.id_undangan !== invite.id_undangan));
    } finally {
      setIsJoining(false);
    }
  };

  const handleDeclineInvite = async (invite) => {
    setInvitations((prev) => prev.filter((item) => item.id_undangan !== invite.id_undangan));
    try {
      await apiClient.post(`/api/kuis/undangan/${invite.id_undangan}/tolak`);
    } catch (_) {}
  };

  const joinRoomWithCode = async (rawCode) => {
    const cleanedCode = String(rawCode || '').trim().toUpperCase();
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

  const handleJoin = () => joinRoomWithCode(gameCode);

  const handleOpenScanner = async () => {
    const cameraModule = getExpoCameraModule();
    if (!cameraModule?.CameraView || !cameraModule?.Camera) {
      Alert.alert('Kamera Tidak Tersedia', 'Modul kamera tidak didukung pada perangkat ini. Silakan input kode ruang secara manual.');
      return;
    }

    try {
      const permission = await cameraModule.Camera.requestCameraPermissionsAsync();
      if (!permission?.granted) {
        Alert.alert('Izin Kamera Diperlukan', 'Aktifkan izin kamera untuk memindai QR Code ruang kuis.');
        return;
      }
      hasScannedRef.current = false;
      setStep('scanner');
    } catch (error) {
      Alert.alert('Gagal Membuka Kamera', error.message || 'Silakan input kode ruang secara manual.');
    }
  };

  const handleBarcodeScanned = ({ data }) => {
    if (hasScannedRef.current) return;
    hasScannedRef.current = true;

    const rawText = String(data || '').trim().toUpperCase();
    const match = rawText.match(/KLZ-[A-Z0-9]{3,8}/);
    const extractedCode = match ? match[0] : rawText;

    setStep('input');

    if (!/^KLZ-[A-Z0-9]{3,8}$/.test(extractedCode)) {
      Alert.alert('QR Tidak Valid', 'QR Code ini bukan kode ruang Kelazz yang valid.');
      return;
    }

    setGameCode(extractedCode);
    joinRoomWithCode(extractedCode);
  };

  // ========================================================
  // STEP 1B: KAMERA SCAN QR CODE LANGSUNG (TANPA MODAL)
  // ========================================================
  if (step === 'scanner') {
    const cameraModule = getExpoCameraModule();
    const CameraViewComp = cameraModule?.CameraView;
    return (
<<<<<<< HEAD
      <View style={styles.scannerContainer}>
        <View
          style={[styles.cameraBackdrop, { width: windowWidth, height: windowHeight }]}
          collapsable={false}
        >
=======
      <SafeAreaView style={styles.scannerContainer}>
        <View style={styles.scannerHeader}>
          <Text style={styles.scannerTitle}>Scan QR Code Ruang Kuis</Text>
          <TouchableOpacity
            style={styles.scannerCloseBtn}
            onPress={() => setStep('input')}
          >
            <Text style={styles.scannerCloseText}>✕ Tutup</Text>
          </TouchableOpacity>
        </View>

        <View style={styles.scannerCameraWrap}>
>>>>>>> upstream/main
          {CameraViewComp ? (
            <CameraViewComp
              style={styles.cameraView}
              facing="back"
              mode="picture"
              active={step === 'scanner'}
              barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
              onBarcodeScanned={handleBarcodeScanned}
            />
          ) : null}
<<<<<<< HEAD
        </View>

        <View style={styles.scannerOverlay} pointerEvents="box-none" collapsable={false}>
          <View style={[styles.scannerHeader, { paddingTop: Math.max(insets.top + 8, 16) }]}>
            <Text style={styles.scannerTitle}>Scan QR Code Ruang Kuis</Text>
            <TouchableOpacity
              style={styles.scannerCloseBtn}
              onPress={() => setStep('input')}
            >
              <Text style={styles.scannerCloseText}>✕ Tutup</Text>
            </TouchableOpacity>
          </View>

          <View style={styles.scannerCenterWrap} pointerEvents="none">
            <View style={styles.scannerFrame}>
              <View style={[styles.scannerCorner, styles.scannerCornerTL]} />
              <View style={[styles.scannerCorner, styles.scannerCornerTR]} />
              <View style={[styles.scannerCorner, styles.scannerCornerBL]} />
              <View style={[styles.scannerCorner, styles.scannerCornerBR]} />
            </View>
=======
          <View style={styles.scannerOverlay} pointerEvents="none">
            <View style={styles.scannerFrame} />
>>>>>>> upstream/main
            <Text style={styles.scannerHint}>
              Arahkan kamera ke QR Code di layar Host untuk bergabung otomatis
            </Text>
          </View>
        </View>
<<<<<<< HEAD
      </View>
=======
      </SafeAreaView>
>>>>>>> upstream/main
    );
  }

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

          <TouchableOpacity style={styles.btnScanQr} onPress={handleOpenScanner} disabled={isJoining}>
            <Text style={styles.btnScanQrText}>📷 Scan QR Code Ruang</Text>
          </TouchableOpacity>
        </View>

        {/* Undangan Kuis Masuk */}
        <View style={styles.inviteSectionCard}>
          <Text style={styles.inviteSectionTitle}>📩 Undangan Kuis untuk Kamu</Text>
          {isLoadingInvites && invitations.length === 0 ? (
            <Text style={styles.inviteEmptyText}>Memeriksa undangan masuk...</Text>
          ) : invitations.length === 0 ? (
            <Text style={styles.inviteEmptyText}>
              Belum ada undangan kuis saat ini. Minta teman mengundang username "{playerName}" atau masukkan kode ruang di atas.
            </Text>
          ) : (
            invitations.map((inv) => (
              <View key={inv.id_undangan} style={styles.inviteItemCard}>
                <View style={styles.inviteItemHeader}>
<<<<<<< HEAD
                  <UserAvatar
                    avatar={inv.pengirim_avatar}
                    fallback="👨‍🎓"
                    size={32}
                    textStyle={styles.inviteItemAvatar}
                  />
=======
                  <Text style={styles.inviteItemAvatar}>{inv.pengirim_avatar || '👨‍🎓'}</Text>
>>>>>>> upstream/main
                  <View style={{ flex: 1 }}>
                    <Text style={styles.inviteItemTitle} numberOfLines={1}>
                      {inv.judul_kuis}
                    </Text>
                    <Text style={styles.inviteItemMeta}>
                      Dari {inv.pengirim_nama} • Kode {inv.kode_game}
                    </Text>
                  </View>
                </View>
                <View style={styles.inviteItemActions}>
                  <TouchableOpacity
                    style={styles.btnDeclineInvite}
                    onPress={() => handleDeclineInvite(inv)}
                    disabled={isJoining}
                  >
                    <Text style={styles.btnDeclineInviteText}>Tolak</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={styles.btnAcceptInvite}
                    onPress={() => handleAcceptInvite(inv)}
                    disabled={isJoining}
                  >
                    <Text style={styles.btnAcceptInviteText}>
                      {isJoining ? 'Memproses...' : 'Gabung Sekarang 🚀'}
                    </Text>
                  </TouchableOpacity>
                </View>
              </View>
            ))
          )}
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
  inviteSectionCard: {
    backgroundColor: colors.card,
    borderRadius: 20,
    padding: 18,
    borderWidth: 1,
    borderColor: colors.border,
    gap: 12,
  },
  inviteSectionTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: colors.textPrimary,
  },
  inviteEmptyText: {
    fontSize: 12,
    color: colors.textSecondary,
    lineHeight: 18,
  },
  inviteItemCard: {
    backgroundColor: colors.background,
    borderRadius: 14,
    padding: 12,
    borderWidth: 1,
    borderColor: colors.primaryLight,
    gap: 10,
  },
  inviteItemHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  inviteItemAvatar: {
    fontSize: 26,
  },
  inviteItemTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: colors.textPrimary,
  },
  inviteItemMeta: {
    fontSize: 12,
    color: colors.textSecondary,
    marginTop: 2,
  },
  inviteItemActions: {
    flexDirection: 'row',
    gap: 8,
  },
  btnDeclineInvite: {
    paddingVertical: 10,
    paddingHorizontal: 14,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.card,
  },
  btnDeclineInviteText: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.textSecondary,
  },
  btnAcceptInvite: {
    flex: 1,
    paddingVertical: 10,
    paddingHorizontal: 14,
    borderRadius: 10,
    backgroundColor: colors.primary,
    alignItems: 'center',
  },
  btnAcceptInviteText: {
    fontSize: 12,
    fontWeight: '800',
    color: 'white',
  },
  btnScanQr: {
    backgroundColor: colors.primaryLight,
    borderRadius: 14,
    height: 46,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: colors.primary,
  },
  btnScanQrText: {
    color: colors.primary,
    fontSize: 14,
    fontWeight: '800',
  },
  scannerContainer: {
    flex: 1,
    backgroundColor: '#000',
  },
<<<<<<< HEAD
  cameraBackdrop: {
    position: 'absolute',
    top: 0,
    left: 0,
  },
  cameraView: {
    flex: 1,
  },
  scannerOverlay: {
    flex: 1,
    backgroundColor: 'transparent',
  },
=======
>>>>>>> upstream/main
  scannerHeader: {
    paddingHorizontal: 20,
    paddingVertical: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
<<<<<<< HEAD
    backgroundColor: 'rgba(15, 23, 42, 0.45)',
=======
    backgroundColor: '#1E293B',
>>>>>>> upstream/main
  },
  scannerTitle: {
    color: 'white',
    fontSize: 16,
    fontWeight: '800',
  },
  scannerCloseBtn: {
<<<<<<< HEAD
    backgroundColor: 'rgba(15, 23, 42, 0.65)',
=======
    backgroundColor: 'rgba(255,255,255,0.15)',
>>>>>>> upstream/main
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
  },
  scannerCloseText: {
    color: 'white',
    fontSize: 13,
    fontWeight: '700',
  },
<<<<<<< HEAD
  scannerCenterWrap: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 24,
    paddingBottom: 48,
    gap: 28,
  },
  scannerFrame: {
    width: 230,
    height: 230,
    position: 'relative',
    backgroundColor: 'transparent',
  },
  scannerCorner: {
    position: 'absolute',
    width: 48,
    height: 48,
  },
  scannerCornerTL: {
    top: 0,
    left: 0,
    borderTopWidth: 4,
    borderLeftWidth: 4,
    borderColor: '#4285F4',
    borderTopLeftRadius: 22,
  },
  scannerCornerTR: {
    top: 0,
    right: 0,
    borderTopWidth: 4,
    borderRightWidth: 4,
    borderColor: '#FBBC05',
    borderTopRightRadius: 22,
  },
  scannerCornerBL: {
    bottom: 0,
    left: 0,
    borderBottomWidth: 4,
    borderLeftWidth: 4,
    borderColor: '#34A853',
    borderBottomLeftRadius: 22,
  },
  scannerCornerBR: {
    bottom: 0,
    right: 0,
    borderBottomWidth: 4,
    borderRightWidth: 4,
    borderColor: '#EA4335',
    borderBottomRightRadius: 22,
  },
=======
  scannerCameraWrap: {
    flex: 1,
    position: 'relative',
    backgroundColor: '#000',
  },
  cameraView: {
    flex: 1,
    width: '100%',
    height: '100%',
  },
  scannerOverlay: {
    ...StyleSheet.absoluteFillObject,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 24,
    gap: 20,
  },
  scannerFrame: {
    width: 240,
    height: 240,
    borderRadius: 20,
    borderWidth: 3,
    borderColor: '#38BDF8',
    backgroundColor: 'transparent',
  },
>>>>>>> upstream/main
  scannerHint: {
    color: 'white',
    fontSize: 13,
    fontWeight: '700',
    textAlign: 'center',
<<<<<<< HEAD
    backgroundColor: 'rgba(15, 23, 42, 0.6)',
=======
    backgroundColor: 'rgba(15, 23, 42, 0.75)',
>>>>>>> upstream/main
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 10,
  },
});

