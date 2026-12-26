import React, { useState, useContext, useEffect, useRef } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  Alert,
  Share,
  ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { MateriContext } from '../context/MateriContext';
import { AuthContext } from '../context/AuthContext';
import DynamicQRCode from '../components/DynamicQRCode';
<<<<<<< HEAD
import UserAvatar from '../components/UserAvatar';
=======
>>>>>>> upstream/main
import { colors } from '../theme/colors';
import apiClient from '../api/client';

// Warna avatar peserta acak
const AVATAR_COLORS = ['#EDE9FE', '#DCFCE7', '#FEF3C7', '#FEE2E2', '#E0F2FE', '#FCE7F3'];

// Generate warna dari nama
const colorFromName = (name) => {
  if (!name) return AVATAR_COLORS[0];
  const idx = name.charCodeAt(0) % AVATAR_COLORS.length;
  return AVATAR_COLORS[idx];
};

export default function LiveQuizHostScreen({ route, navigation }) {
  const { getAllCatatan } = useContext(MateriContext);
  const { userData } = useContext(AuthContext);

  const incomingMateri = route.params?.materi;
  const initialTopic = incomingMateri
    ? `${incomingMateri.mataKuliah || 'Materi'} - ${incomingMateri.judul}`
    : '';

  const [selectedNote, setSelectedNote] = useState(incomingMateri || null);
  const [selectedTopic, setSelectedTopic] = useState(initialTopic);
  const [showTopicPicker, setShowTopicPicker] = useState(false);

  // State ruang: null sebelum dibuat, terisi setelah POST /ruang/buat
  const [roomCode, setRoomCode] = useState('');
  const [idRuang, setIdRuang] = useState(null);
  const [isCreatingRoom, setIsCreatingRoom] = useState(false);
  const [roomCreated, setRoomCreated] = useState(false);

  // Peserta yang tergabung (polling dari backend)
  const [players, setPlayers] = useState([]);
  const pollingRef = useRef(null);

  // State Undang Teman via Username
  const [inviteUsername, setInviteUsername] = useState('');
  const [isInviting, setIsInviting] = useState(false);
  const [friendsList, setFriendsList] = useState([]);
  const [invitedUserIds, setInvitedUserIds] = useState({});
  const [isLoadingFriends, setIsLoadingFriends] = useState(false);
  const [copiedCode, setCopiedCode] = useState(false);

  // Buat ruang jika layar dibuka dari catatan yang sudah memiliki soal.
  useEffect(() => {
    if (incomingMateri?.kuis?.length) buatRuang(incomingMateri);
    return () => {
      if (pollingRef.current) clearInterval(pollingRef.current);
    };
  }, []);

  // Polling daftar peserta setiap 3 detik setelah ruang dibuat
  useEffect(() => {
    if (roomCreated && idRuang) {
      fetchFriends();
      pollingRef.current = setInterval(() => {
        fetchPeserta();
      }, 3000);
    }
    return () => {
      if (pollingRef.current) clearInterval(pollingRef.current);
    };
  }, [roomCreated, idRuang]);

  const fetchFriends = async (query = '') => {
    setIsLoadingFriends(true);
    try {
      const res = await apiClient.get('/api/kuis/teman', {
        params: query ? { q: query } : undefined,
      });
      setFriendsList(res.data?.teman || []);
    } catch (err) {
      console.warn('Gagal mengambil daftar teman:', err.message);
    } finally {
      setIsLoadingFriends(false);
    }
  };

  const handleInviteByUsername = async (targetUsername = inviteUsername) => {
    const cleaned = String(targetUsername || '').trim().replace(/^@+/, '');
    if (!cleaned) {
      Alert.alert('Perhatian', 'Masukkan username teman yang ingin diundang.');
      return;
    }
    if (!idRuang || !roomCode) {
      Alert.alert('Perhatian', 'Buat ruang kuis terlebih dahulu sebelum mengundang teman.');
      return;
    }

    setIsInviting(true);
    try {
      const res = await apiClient.post('/api/kuis/ruang/undang', {
        id_ruang_main: idRuang,
        kode_game: roomCode,
        nama_kuis: selectedNote?.judul || selectedTopic || 'Kuis Live',
        username: cleaned,
      });
      const newlyInvited = {};
      (res.data?.invited || []).forEach((u) => {
        newlyInvited[u.id_pengguna] = true;
      });
      setInvitedUserIds((prev) => ({ ...prev, ...newlyInvited }));
      if (targetUsername === inviteUsername) {
        setInviteUsername('');
      }
      Alert.alert('Undangan Terkirim ✉️', res.data?.pesan || `Undangan dikirim ke ${cleaned}`);
    } catch (err) {
      Alert.alert(
        'Gagal Mengundang',
        err.response?.data?.pesan || 'Pastikan username teman benar dan server aktif.'
      );
    } finally {
      setIsInviting(false);
    }
  };

  const buatRuang = async (note = selectedNote) => {
    if (!Array.isArray(note?.kuis) || note.kuis.length === 0) {
      Alert.alert('Bank soal kosong', 'Pilih catatan yang sudah memiliki soal hasil Gemini.');
      return;
    }

    setIsCreatingRoom(true);
    try {
      const res = await apiClient.post('/api/kuis/ruang/buat', {
        judul_kuis: note.judul || selectedTopic || 'Kuis Live',
        soal_kuis: note.kuis,
      });
      const { kode_game, id_ruang_main } = res.data;
      setRoomCode(kode_game);
      setIdRuang(id_ruang_main);
      setRoomCreated(true);
      await fetchPeserta(id_ruang_main);
    } catch (err) {
      Alert.alert(
        'Gagal membuat ruang',
        err.response?.data?.pesan || 'Pastikan backend dan database aktif, lalu coba lagi.'
      );
    } finally {
      setIsCreatingRoom(false);
    }
  };

  const fetchPeserta = async (roomId = idRuang) => {
    if (!roomId) return;
    try {
      const res = await apiClient.get(`/api/kuis/ruang/${roomId}/peserta`);
      const pesertaList = res.data?.peserta || [];
      setPlayers(pesertaList.map((player) => ({
        id: player.ID_PESERTA,
        userId: player.ID_PENGGUNA,
        name: player.NAMA_PENGGUNA || 'Peserta',
        avatar: (player.NAMA_PENGGUNA || 'P')[0].toUpperCase(),
        color: colorFromName(player.NAMA_PENGGUNA),
        isHost: player.ID_PENGGUNA === userData?.id_pengguna,
        isReady: true,
        score: Number(player.SKOR) || 0,
      })));
    } catch (err) {
      console.warn('Gagal memperbarui peserta ruang:', err.message);
    }
  };

  const handleCopyCode = async () => {
    if (!roomCode) return;
    try {
      const Clipboard = require('expo-clipboard');
      if (typeof Clipboard?.setStringAsync === 'function') {
        await Clipboard.setStringAsync(roomCode);
        setCopiedCode(true);
        setTimeout(() => setCopiedCode(false), 2500);
        return;
      }
<<<<<<< HEAD
    } catch (_) { }
=======
    } catch (_) {}
>>>>>>> upstream/main
    handleShareCode();
  };

  const handleShareCode = () => {
    Share.share({
      title: 'Undangan Live Quiz Kelazz',
      message: `Yuk ikut Live Quiz "${selectedNote?.judul || selectedTopic}" di Kelazz!\nKode ruang: ${roomCode}\nBuka menu Gabung Ruang lalu masukkan kode ini.`,
    }).catch((error) => {
      Alert.alert('Gagal membagikan undangan', error.message || 'Silakan bagikan kode secara manual.');
    });
  };

  const handleStartGame = async () => {
    if (players.length <= 1) {
      Alert.alert(
        'Belum Ada Peserta',
        'Menunggu minimal 1 teman bergabung sebelum memulai permainan. Bagikan kode ke teman kamu!',
        [{ text: 'OK' }]
      );
      return;
    }

    try {
      await apiClient.post(`/api/kuis/ruang/${idRuang}/mulai`);
      navigation.navigate('LiveQuizBattle', {
        roomCode,
        topic: selectedTopic,
        isHost: true,
        idRuang,
      });
    } catch (err) {
      Alert.alert('Gagal memulai permainan', err.response?.data?.pesan || 'Silakan coba lagi.');
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity style={styles.backBtn} onPress={() => navigation.goBack()}>
          <Text style={styles.backBtnText}>‹ Kembali</Text>
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Lobby Host Kuis</Text>
      </View>

      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>

        {/* Topic Badge Card */}
        <View style={styles.topicCard}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
            <Text style={styles.topicLabel}>BAHAN MATERI KUIS</Text>
            <TouchableOpacity
              disabled={roomCreated || isCreatingRoom}
              onPress={() => setShowTopicPicker(!showTopicPicker)}
            >
              <Text style={{ fontSize: 11, fontWeight: '700', color: colors.primary }}>
                {roomCreated ? 'Materi dipilih' : showTopicPicker ? 'Tutup Pilihan ▲' : 'Pilih Materi ▼'}
              </Text>
            </TouchableOpacity>
          </View>
          <Text style={styles.topicTitle}>
            {selectedTopic || '(Pilih materi di bawah)'}
          </Text>
          <Text style={styles.topicSub}>
            {selectedNote?.kuis?.length || 0} soal tersimpan • 15 detik per pertanyaan
          </Text>
          {!selectedNote?.kuis?.length && (
            <Text style={styles.topicSub}>Pilih catatan yang sudah memiliki soal sebelum membuat ruang.</Text>
          )}

          {showTopicPicker && (
            <View style={{ marginTop: 12, gap: 6, borderTopWidth: 1, borderColor: colors.border, paddingTop: 8 }}>
              {(typeof getAllCatatan === 'function' ? getAllCatatan() : []).map((c) => (
                <TouchableOpacity
                  key={c.id}
                  style={{
                    padding: 8,
                    borderRadius: 8,
                    backgroundColor: colors.background,
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: 6,
                  }}
                  onPress={() => {
                    setSelectedTopic(`${c.mataKuliah} - ${c.judul}`);
                    setSelectedNote(c);
                    setShowTopicPicker(false);
                  }}
                >
                  <Text>{c.folderIcon || '📁'}</Text>
                  <Text style={{ fontSize: 12, fontWeight: '600', color: colors.textPrimary, flex: 1 }}>
                    {c.mataKuliah}: {c.judul}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          )}
        </View>

        {/* Room Code Card */}
        <View style={styles.codeCard}>
          <Text style={styles.codeLabel}>KODE GAME — BAGIKAN KE TEMAN</Text>

          {isCreatingRoom ? (
            <View style={styles.codeLoadingBox}>
              <Text style={styles.codeLoadingText}>⏳ Membuat ruang kuis...</Text>
            </View>
          ) : roomCode ? (
            <>
              <TouchableOpacity style={styles.codeBadge} onPress={handleCopyCode}>
                <Text style={styles.codeText}>{roomCode}</Text>
                <Text style={styles.copyIcon}>{copiedCode ? '✅' : '📋'}</Text>
              </TouchableOpacity>

              <View style={styles.codeActionRow}>
                <TouchableOpacity style={styles.codeActionBtn} onPress={handleCopyCode}>
                  <Text style={styles.codeActionBtnText}>
                    {copiedCode ? '✓ Kode Tersalin' : '📋 Salin Kode'}
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity style={[styles.codeActionBtn, styles.codeShareBtn]} onPress={handleShareCode}>
                  <Text style={styles.codeShareBtnText}>📤 Bagikan</Text>
                </TouchableOpacity>
              </View>

              <View style={styles.qrWrapper}>
                <DynamicQRCode value={roomCode} size={156} />
                <Text style={styles.qrCaption}>QR Dinamis untuk Ruang {roomCode}</Text>
              </View>
            </>
          ) : (
            <Text style={styles.codeHint}>Kode akan muncul setelah ruang dibuat.</Text>
          )}

          <Text style={styles.codeHint}>
            Minta teman buka menu "Ikut Kuis" → masukkan kode di atas untuk bergabung
          </Text>

          <View style={styles.statusPill}>
            <View style={[styles.pulsingDot, roomCreated && { backgroundColor: colors.success }]} />
            <Text style={[styles.statusText, roomCreated && { color: colors.success }]}>
              {roomCreated ? `STATUS: MENUNGGU PESERTA • ${Math.max(0, players.length - 1)} bergabung` : 'STATUS: BELUM DIBUAT'}
            </Text>
          </View>
        </View>

        {/* Undang Teman Berdasarkan Username */}
        {roomCreated && (
          <View style={styles.inviteCard}>
            <Text style={styles.inviteTitle}>Undang Teman via Username 👥</Text>
            <Text style={styles.inviteSub}>
              Ketik username teman (bisa pisahkan dengan koma) atau pilih langsung dari daftar pengguna.
            </Text>

            <View style={styles.inviteInputRow}>
              <TextInput
                style={styles.inviteInput}
                placeholder="Masukkan username teman..."
                placeholderTextColor={colors.textSecondary}
                value={inviteUsername}
                onChangeText={setInviteUsername}
                autoCapitalize="none"
                autoCorrect={false}
              />
              <TouchableOpacity
                style={[styles.inviteBtn, isInviting && { opacity: 0.6 }]}
                onPress={() => handleInviteByUsername(inviteUsername)}
                disabled={isInviting}
              >
                {isInviting ? (
                  <ActivityIndicator size="small" color="white" />
                ) : (
                  <Text style={styles.inviteBtnText}>Undang</Text>
                )}
              </TouchableOpacity>
            </View>

            {isLoadingFriends ? (
              <ActivityIndicator size="small" color={colors.primary} style={{ marginTop: 8 }} />
            ) : friendsList.length > 0 ? (
              <View style={styles.friendsListBox}>
                {friendsList
                  .filter((f) =>
                    !inviteUsername.trim() ||
                    f.NAMA_PENGGUNA.toLowerCase().includes(inviteUsername.trim().toLowerCase())
                  )
                  .slice(0, 6)
                  .map((friend) => {
                    const alreadyJoined = players.some((p) => p.userId === friend.ID_PENGGUNA);
                    const alreadyInvited = Boolean(invitedUserIds[friend.ID_PENGGUNA]);
                    return (
                      <View key={friend.ID_PENGGUNA} style={styles.friendRow}>
<<<<<<< HEAD
                        <UserAvatar
                          avatar={friend.AVATAR}
                          fallback="👨‍🎓"
                          size={26}
                          textStyle={styles.friendAvatar}
                        />
=======
                        <Text style={styles.friendAvatar}>{friend.AVATAR || '👨‍🎓'}</Text>
>>>>>>> upstream/main
                        <Text style={styles.friendName} numberOfLines={1}>
                          {friend.NAMA_PENGGUNA}
                        </Text>
                        <TouchableOpacity
                          style={[
                            styles.friendInviteBtn,
                            (alreadyJoined || alreadyInvited) && styles.friendInviteBtnDone,
                          ]}
                          disabled={alreadyJoined || alreadyInvited || isInviting}
                          onPress={() => handleInviteByUsername(friend.NAMA_PENGGUNA)}
                        >
                          <Text
                            style={[
                              styles.friendInviteBtnText,
                              (alreadyJoined || alreadyInvited) && styles.friendInviteBtnTextDone,
                            ]}
                          >
                            {alreadyJoined ? 'Di Ruang ✓' : alreadyInvited ? 'Diundang ✓' : '+ Undang'}
                          </Text>
                        </TouchableOpacity>
                      </View>
                    );
                  })}
              </View>
            ) : null}
          </View>
        )}

        {/* Participants Lobby */}
        <View style={styles.lobbyHeader}>
          <Text style={styles.lobbyTitle}>Peserta Bergabung ({players.length})</Text>
          <Text style={styles.lobbySub}>🔄 Auto-refresh</Text>
        </View>

        <View style={styles.playersList}>
          {players.map((player, idx) => (
            <View key={player.id || idx} style={[styles.playerCard, player.isHost && styles.playerCardHost]}>
              <View style={[styles.playerAvatar, { backgroundColor: player.color }]}>
                <Text style={styles.playerAvatarText}>{player.avatar}</Text>
              </View>
              <Text style={styles.playerName}>{player.name}</Text>
              <View style={[styles.readyBadge, player.isHost && styles.hostBadge]}>
                <Text style={[styles.readyText, player.isHost && { color: colors.primary }]}>
                  {player.isHost ? '👑 Host' : 'Siap ✅'}
                </Text>
              </View>
            </View>
          ))}

          {/* Waiting slot */}
          <View style={styles.waitingSlot}>
            <Text style={styles.waitingSlotText}>⏳ Menunggu peserta lain masuk dengan kode {roomCode || '...'}...</Text>
          </View>
        </View>

      </ScrollView>

      {/* Start Game Sticky Bottom Button */}
      <View style={styles.bottomBar}>
        <TouchableOpacity
          style={[
            styles.btnStart,
            (isCreatingRoom || (roomCreated && players.length <= 1) || (!roomCreated && !selectedNote?.kuis?.length)) &&
            styles.btnStartDisabled,
          ]}
          onPress={roomCreated ? handleStartGame : () => buatRuang()}
          disabled={isCreatingRoom || (roomCreated && players.length <= 1) || (!roomCreated && !selectedNote?.kuis?.length)}
        >
          <Text style={styles.btnStartText}>
            {isCreatingRoom
              ? 'Menyiapkan Ruang...'
              : roomCreated
                ? `Mulai Permainan 🚀 (${players.length} orang)`
                : 'Buat Ruang Live Quiz'}
          </Text>
        </TouchableOpacity>
        {roomCreated && players.length <= 1 && !isCreatingRoom && (
          <Text style={styles.waitingNote}>Bagikan kode ke teman dulu sebelum mulai</Text>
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
    paddingHorizontal: 20,
    paddingVertical: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: colors.card,
    borderBottomWidth: 1,
    borderColor: colors.border,
  },
  backBtn: { paddingVertical: 4 },
  backBtnText: { fontSize: 16, fontWeight: '700', color: colors.primary },
  headerTitle: { fontSize: 16, fontWeight: '800', color: colors.textPrimary },
  scrollContent: { padding: 20, gap: 16, paddingBottom: 110 },
  topicCard: {
    backgroundColor: colors.card,
    borderRadius: 18,
    padding: 16,
    borderWidth: 1,
    borderColor: colors.border,
  },
  topicLabel: { fontSize: 10, fontWeight: '800', color: colors.primary, letterSpacing: 0.5 },
  topicTitle: { fontSize: 15, fontWeight: '800', color: colors.textPrimary, marginTop: 4 },
  topicSub: { fontSize: 12, color: colors.textSecondary, marginTop: 2 },
  codeCard: {
    backgroundColor: colors.card,
    borderRadius: 22,
    padding: 20,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    gap: 12,
  },
  codeLabel: { fontSize: 11, fontWeight: '800', color: colors.textSecondary, letterSpacing: 1 },
  codeLoadingBox: {
    backgroundColor: colors.background,
    borderRadius: 14,
    paddingHorizontal: 24,
    paddingVertical: 14,
  },
  codeLoadingText: { fontSize: 15, fontWeight: '700', color: colors.textSecondary },
  codeBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.primaryLight,
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 16,
    gap: 10,
    borderWidth: 1.5,
    borderColor: colors.primary,
  },
  codeText: { fontSize: 28, fontWeight: '900', color: colors.primary, letterSpacing: 3 },
  copyIcon: { fontSize: 18 },
  codeHint: {
    fontSize: 12,
    color: colors.textSecondary,
    textAlign: 'center',
    lineHeight: 17,
  },
  qrContainer: {
    width: 140,
    height: 140,
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderWidth: 2,
    borderColor: '#0F172A',
    padding: 12,
    justifyContent: 'center',
    alignItems: 'center',
    position: 'relative',
  },
  qrCornerTopLeft: { position: 'absolute', top: 10, left: 10, width: 26, height: 26, borderWidth: 4, borderColor: '#0F172A', backgroundColor: '#0F172A' },
  qrCornerTopRight: { position: 'absolute', top: 10, right: 10, width: 26, height: 26, borderWidth: 4, borderColor: '#0F172A', backgroundColor: '#0F172A' },
  qrCornerBottomLeft: { position: 'absolute', bottom: 10, left: 10, width: 26, height: 26, borderWidth: 4, borderColor: '#0F172A', backgroundColor: '#0F172A' },
  qrPatternBox: { width: 70, height: 70, justifyContent: 'space-around' },
  qrRowMock: { flexDirection: 'row', justifyContent: 'space-around' },
  qrBlockDark: { width: 8, height: 8, backgroundColor: '#0F172A' },
  qrBlockLight: { width: 8, height: 8, backgroundColor: 'transparent' },
  qrCenterLogo: {
    position: 'absolute',
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
    justifyContent: 'center',
    alignItems: 'center',
  },
  statusPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#FEF3C7',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 10,
  },
  pulsingDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: '#D97706' },
  statusText: { fontSize: 10, fontWeight: '800', color: '#B45309' },
  lobbyHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  lobbyTitle: { fontSize: 16, fontWeight: '800', color: colors.textPrimary },
  lobbySub: { fontSize: 12, fontWeight: '600', color: colors.success },
  playersList: { gap: 10 },
  playerCard: {
    backgroundColor: colors.card,
    borderRadius: 16,
    padding: 12,
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: colors.border,
    gap: 12,
  },
  playerCardHost: {
    borderColor: colors.primary,
    backgroundColor: colors.primaryLight,
  },
  playerAvatar: {
    width: 38,
    height: 38,
    borderRadius: 19,
    justifyContent: 'center',
    alignItems: 'center',
  },
  playerAvatarText: { fontSize: 15, fontWeight: '800', color: colors.textPrimary },
  playerName: { flex: 1, fontSize: 14, fontWeight: '700', color: colors.textPrimary },
  readyBadge: {
    backgroundColor: colors.successLight,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
  },
  hostBadge: {
    backgroundColor: colors.primaryLight,
  },
  readyText: { fontSize: 11, fontWeight: '700', color: '#065F46' },
  waitingSlot: {
    borderRadius: 16,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: colors.border,
    padding: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  waitingSlotText: { fontSize: 12, color: colors.textSecondary, fontWeight: '600', textAlign: 'center' },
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
    gap: 6,
  },
  btnStart: {
    backgroundColor: colors.primary,
    borderRadius: 14,
    height: 48,
    justifyContent: 'center',
    alignItems: 'center',
  },
  btnStartDisabled: {
    backgroundColor: colors.textSecondary,
    opacity: 0.6,
  },
  btnStartText: { color: 'white', fontSize: 15, fontWeight: '700' },
  waitingNote: {
    textAlign: 'center',
    fontSize: 11,
    color: colors.textSecondary,
    fontWeight: '600',
  },
  inviteCard: {
    backgroundColor: colors.card,
    borderRadius: 20,
    padding: 16,
    borderWidth: 1,
    borderColor: colors.border,
    gap: 10,
  },
  inviteTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: colors.textPrimary,
  },
  inviteSub: {
    fontSize: 12,
    color: colors.textSecondary,
    lineHeight: 17,
  },
  inviteInputRow: {
    flexDirection: 'row',
    gap: 8,
    alignItems: 'center',
  },
  inviteInput: {
    flex: 1,
    backgroundColor: colors.background,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 12,
    paddingHorizontal: 12,
    height: 44,
    fontSize: 13,
    color: colors.textPrimary,
  },
  inviteBtn: {
    backgroundColor: colors.primary,
    borderRadius: 12,
    paddingHorizontal: 16,
    height: 44,
    justifyContent: 'center',
    alignItems: 'center',
  },
  inviteBtnText: {
    color: 'white',
    fontSize: 13,
    fontWeight: '800',
  },
  friendsListBox: {
    marginTop: 4,
    gap: 8,
  },
  friendRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.background,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 8,
    gap: 10,
  },
  friendAvatar: {
    fontSize: 18,
  },
  friendName: {
    flex: 1,
    fontSize: 13,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  friendInviteBtn: {
    backgroundColor: colors.primaryLight,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
  },
  friendInviteBtnDone: {
    backgroundColor: colors.successLight,
  },
  friendInviteBtnText: {
    fontSize: 11,
    fontWeight: '800',
    color: colors.primary,
  },
  friendInviteBtnTextDone: {
    color: '#065F46',
  },
  codeActionRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 6,
  },
  codeActionBtn: {
    backgroundColor: colors.primaryLight,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 10,
  },
  codeActionBtnText: {
    fontSize: 12,
    fontWeight: '800',
    color: colors.primary,
  },
  codeShareBtn: {
    backgroundColor: colors.background,
    borderWidth: 1,
    borderColor: colors.border,
  },
  codeShareBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  qrWrapper: {
    marginTop: 10,
    alignItems: 'center',
    gap: 6,
  },
  qrCaption: {
    fontSize: 11,
    fontWeight: '600',
    color: colors.textSecondary,
  },
});
