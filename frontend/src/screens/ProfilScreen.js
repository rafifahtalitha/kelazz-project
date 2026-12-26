import React, { useContext, useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  Modal,
  Alert,
  ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as ImagePicker from 'expo-image-picker';
import { AuthContext } from '../context/AuthContext';
import { MateriContext } from '../context/MateriContext';
import ModalDetailAkurasi from '../components/ModalDetailAkurasi';
import StreakCalendarWidget from '../components/StreakCalendarWidget';
import UserAvatar, { AVATAR_PRESET_KEYS, isAvatarImage } from '../components/UserAvatar';
import { colors } from '../theme/colors';

export default function ProfilScreen({ navigation }) {
  const { userData, logout, updateProfile, levelInfo, accuracyStats, quizHistory, activeDaysMap, fetchStreakCalendar } = useContext(AuthContext);
  const { getAllCatatan } = useContext(MateriContext);

  const [modalAkurasiVisible, setModalAkurasiVisible] = useState(false);
  const [modalEditVisible, setModalEditVisible] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  // Form State untuk Edit Profil
  const [editNama, setEditNama] = useState(userData?.nama_pengguna || '');
  const [editEmail, setEditEmail] = useState(userData?.email || '');
  const [editBio, setEditBio] = useState(userData?.bio || 'Mahasiswa Aktif • Semester 3');
  const [editAvatar, setEditAvatar] = useState(userData?.avatar || '👨‍🎓');
  const [editPasswordLama, setEditPasswordLama] = useState('');
  const [editPasswordBaru, setEditPasswordBaru] = useState('');

  const namaUser = userData?.nama_pengguna || 'Mahasiswa Pintar';
  const emailUser = userData?.email || 'mahasiswa@kampus.ac.id';
  const bioUser = userData?.bio || 'Mahasiswa Aktif • Semester 3';
  const avatarUser = userData?.avatar || '👨‍🎓';
  const totalXP = userData?.total_xp || 0;
  const streak = userData?.streak_harian || 0;

  const formatActivityDate = (item) => {
    if (!item?.timestamp) return item?.tanggal || 'Baru saja';

    const activityDate = new Date(item.timestamp);
    if (Number.isNaN(activityDate.getTime())) return item?.tanggal || 'Baru saja';

    const today = new Date();
    const activityDay = new Date(
      activityDate.getFullYear(),
      activityDate.getMonth(),
      activityDate.getDate()
    );
    const todayDay = new Date(today.getFullYear(), today.getMonth(), today.getDate());
    const diffDays = Math.round((todayDay - activityDay) / 86400000);

    const jam = String(activityDate.getHours()).padStart(2, '0');
    const menit = String(activityDate.getMinutes()).padStart(2, '0');
    const waktu = `${jam}.${menit}`;

    if (diffDays === 0) return `Hari ini · ${waktu}`;
    if (diffDays === 1) return `Kemarin · ${waktu}`;

    const tanggal = String(activityDate.getDate()).padStart(2, '0');
    const bulan = [
      'Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun',
      'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des',
    ][activityDate.getMonth()];
    return `${tanggal} ${bulan} ${activityDate.getFullYear()} · ${waktu}`;
  };

  const allCatatan = getAllCatatan ? getAllCatatan() : [];
  const totalCatatanCount = allCatatan.length;

  const handleOpenEditModal = () => {
    setEditNama(userData?.nama_pengguna || '');
    setEditEmail(userData?.email || '');
    setEditBio(userData?.bio || 'Mahasiswa Aktif • Semester 3');
    setEditAvatar(userData?.avatar || '👨‍🎓');
    setEditPasswordLama('');
    setEditPasswordBaru('');
    setModalEditVisible(true);
  };

  const applyPickedAvatar = (asset) => {
    if (!asset?.base64) {
      Alert.alert('Gagal memproses foto', 'Data gambar tidak tersedia. Silakan coba foto lain.');
      return;
    }
    const rawMime = (asset.mimeType || '').toLowerCase();
    const mimeType = ['image/png', 'image/webp', 'image/jpeg'].includes(rawMime)
      ? rawMime
      : asset.uri?.toLowerCase().endsWith('.png')
        ? 'image/png'
        : 'image/jpeg';
    const dataUri = `data:${mimeType};base64,${asset.base64}`;
    if (dataUri.length > 2000000) {
      Alert.alert('Foto terlalu besar', 'Pilih foto dengan ukuran lebih kecil atau resolusi lebih rendah.');
      return;
    }
    setEditAvatar(dataUri);
  };

  const handlePickAvatarPhoto = async () => {
    try {
      const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!permission.granted) {
        Alert.alert('Izin galeri diperlukan', 'Izinkan akses galeri untuk memilih foto profil.');
        return;
      }
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.35,
        base64: true,
      });
      if (!result.canceled && result.assets?.[0]) {
        applyPickedAvatar(result.assets[0]);
      }
    } catch (error) {
      Alert.alert('Gagal memilih foto', error.message || 'Silakan coba lagi.');
    }
  };

  const handleTakeAvatarPhoto = async () => {
    try {
      const permission = await ImagePicker.requestCameraPermissionsAsync();
      if (!permission.granted) {
        Alert.alert('Izin kamera diperlukan', 'Izinkan akses kamera untuk mengambil foto profil.');
        return;
      }
      const result = await ImagePicker.launchCameraAsync({
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.35,
        base64: true,
      });
      if (!result.canceled && result.assets?.[0]) {
        applyPickedAvatar(result.assets[0]);
      }
    } catch (error) {
      Alert.alert('Gagal mengambil foto', error.message || 'Silakan coba lagi.');
    }
  };

  const handleSaveProfile = async () => {
    if (!editNama.trim() || !editEmail.trim()) {
      Alert.alert('Perhatian', 'Nama dan email wajib diisi!');
      return;
    }

    if (editPasswordBaru && editPasswordBaru.length < 8) {
      Alert.alert('Perhatian', 'Password baru minimal 8 karakter!');
      return;
    }

    setIsSaving(true);
    const result = await updateProfile({
      nama_pengguna: editNama.trim(),
      email: editEmail.trim(),
      bio: editBio.trim(),
      avatar: editAvatar,
      password_lama: editPasswordLama || undefined,
      password_baru: editPasswordBaru || undefined,
    });
    setIsSaving(false);

    if (result.success) {
      setModalEditVisible(false);
      Alert.alert('Sukses 🎉', result.message || 'Profil berhasil diperbarui!');
    } else {
      Alert.alert('Gagal', result.message || 'Terjadi kesalahan saat memperbarui profil');
    }
  };

  const handleLogout = () => {
    Alert.alert(
      'Keluar Akun?',
      'Apakah kamu yakin ingin keluar dari aplikasi Kelazz?',
      [
        { text: 'Batal', style: 'cancel' },
        {
          text: 'Keluar',
          style: 'destructive',
          onPress: logout,
        },
      ]
    );
  };

  const badges = [
    { id: 1, icon: '🔥', title: 'Streak 7 Hari', desc: 'Belajar berturut-turut', unlocked: streak >= 7 },
    { id: 2, icon: '⚡', title: 'Kilat Kuis', desc: 'Selesaikan 2+ sesi kuis', unlocked: (quizHistory?.length || 0) >= 2 },
    { id: 3, icon: '📚', title: 'Kolektor Materi', desc: 'Miliki 3+ catatan AI', unlocked: totalCatatanCount >= 3 },
    { id: 4, icon: '👑', title: 'Juara Arena', desc: 'Kumpulkan 500+ XP', unlocked: totalXP >= 500 },
    { id: 5, icon: '🛡️', title: 'Grandmaster', desc: 'Kumpulkan 2000 XP', unlocked: totalXP >= 2000 },
  ];

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>

        {/* Header Title */}
        <View style={styles.headerRow}>
          <Text style={styles.headerTitle}>Profil Mahasiswa 👤</Text>
          <TouchableOpacity style={styles.logoutBtn} onPress={handleLogout}>
            <Text style={styles.logoutBtnText}>🚪 Keluar</Text>
          </TouchableOpacity>
        </View>

        {/* User Card with Edit Button */}
        <View style={styles.profileCard}>
          <View style={styles.avatarBig}>
            <UserAvatar avatar={avatarUser} size={60} textStyle={styles.avatarBigText} />
          </View>

          <View style={styles.profileTextGroup}>
            <Text style={styles.profileName}>{namaUser}</Text>
            <Text style={styles.profileEmail}>{emailUser}</Text>
            <View style={styles.studentBadge}>
              <Text style={styles.studentBadgeText}>{bioUser}</Text>
            </View>
          </View>

          {/* Tombol Kelola / Edit Profil */}
          <TouchableOpacity
            style={styles.editProfileBtn}
            onPress={handleOpenEditModal}
            activeOpacity={0.8}
          >
            <Text style={styles.editProfileBtnText}>✏️ Edit</Text>
          </TouchableOpacity>
        </View>

        {/* Stat Grid 4 Pillars */}
        <View style={styles.statGrid}>
          <View style={styles.statCard}>
            <Text style={styles.statIcon}>⭐</Text>
            <Text style={styles.statVal}>{totalXP}</Text>
            <Text style={styles.statLabel}>Total XP</Text>
          </View>

          <View style={styles.statCard}>
            <Text style={styles.statIcon}>🔥</Text>
            <Text style={styles.statVal}>{streak} Hari</Text>
            <Text style={styles.statLabel}>Streak Harian</Text>
          </View>

          <TouchableOpacity
            style={styles.statCard}
            onPress={() => navigation.navigate('MainApp', { screen: 'Materi' })}
            activeOpacity={0.8}
          >
            <Text style={styles.statIcon}>📚</Text>
            <Text style={styles.statVal}>{totalCatatanCount}</Text>
            <Text style={styles.statLabel}>Catatan AI ›</Text>
          </TouchableOpacity>

          {/* Kartu Akurasi Interaktif */}
          <TouchableOpacity
            style={[styles.statCard, styles.statCardInteractive]}
            onPress={() => setModalAkurasiVisible(true)}
            activeOpacity={0.8}
          >
            <Text style={styles.statIcon}>🎯</Text>
            <Text style={[styles.statVal, { color: colors.primary }]}>
              {accuracyStats?.overallAccuracy || 0}%
            </Text>
            <Text style={styles.statLabelInteractive}>Akurasi Kuis ⓘ</Text>
          </TouchableOpacity>
        </View>

        {/* Level Progress Bar */}
        <View style={styles.levelCard}>
          <View style={styles.levelHeader}>
            <Text style={styles.levelTitle}>
              Level {levelInfo?.level || 1}: {levelInfo?.title || 'Pemula Penasaran'}
            </Text>
            <Text style={styles.levelXP}>
              {levelInfo?.currentLevelProgress || 0} / {levelInfo?.maxLevelXP || 200} XP
            </Text>
          </View>
          <View style={styles.track}>
            <View style={[styles.fill, { width: `${levelInfo?.percent || 0}%` }]} />
          </View>
          <Text style={styles.levelDesc}>
            {levelInfo?.xpNeeded || 200} XP lagi untuk naik ke Level {(levelInfo?.level || 1) + 1} 🚀
          </Text>
        </View>

        {/* Streak Calendar Widget */}
        <StreakCalendarWidget
          activeDaysMap={activeDaysMap || {}}
          streakHarian={userData?.streak_harian || 0}
          totalXP={userData?.total_xp || 0}
        />

        {/* Quick Shortcut to Full Leaderboard */}
        <TouchableOpacity
          style={styles.leaderboardBanner}
          onPress={() => navigation.navigate('Leaderboard')}
        >
          <Text style={{ fontSize: 24 }}>🏆</Text>
          <View style={{ flex: 1 }}>
            <Text style={styles.leaderboardTitle}>Papan Juara Real-Time</Text>
            <Text style={styles.leaderboardSub}>Cek peringkat Harian, Bulanan & Sepanjang Waktu ›</Text>
          </View>
        </TouchableOpacity>

        {/* Badges / Pencapaian */}
        <View style={styles.sectionCard}>
          <Text style={styles.sectionTitle}>Pencapaian & Lencana 🏅</Text>

          <View style={styles.badgesList}>
            {badges.map((b) => (
              <View
                key={b.id}
                style={[
                  styles.badgeItem,
                  !b.unlocked && styles.badgeItemLocked,
                ]}
              >
                <Text style={[styles.badgeIcon, !b.unlocked && { opacity: 0.4 }]}>
                  {b.icon}
                </Text>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.badgeTitle, !b.unlocked && { color: colors.textSecondary }]}>
                    {b.title}
                  </Text>
                  <Text style={styles.badgeDesc}>{b.desc}</Text>
                </View>
                <Text style={styles.badgeStatusText}>
                  {b.unlocked ? '✅' : '🔒'}
                </Text>
              </View>
            ))}
          </View>
        </View>

        {/* Riwayat Aktivitas Kuis Real-Time */}
        <View style={styles.sectionCard}>
          <Text style={styles.sectionTitle}>Aktivitas Terakhir 🕒</Text>
          {quizHistory && quizHistory.length > 0 ? (
            quizHistory.slice(0, 5).map((item, idx) => (
              <View key={item.id || idx} style={styles.historyRow}>
                <View style={styles.historyBullet} />
                <View style={{ flex: 1 }}>
                  <Text style={styles.historyAct}>{item.materiJudul || 'Kuis Materi'}</Text>
                  <Text style={styles.historyTime}>{item.mataKuliah || 'Kuliah'} · {formatActivityDate(item)}</Text>
                </View>
                <Text style={styles.historyXP}>+{item.xpEarned || 0} XP</Text>
              </View>
            ))
          ) : (
            <View style={styles.emptyActivityBox}>
              <Text style={styles.emptyActivityText}>
                Belum ada riwayat aktivitas. Selesaikan kuis mandiri atau battle untuk mulai mengumpulkan XP!
              </Text>
            </View>
          )}
        </View>

      </ScrollView>

      {/* Modal Edit Profil Pengguna */}
      <Modal
        animationType="slide"
        transparent={true}
        visible={modalEditVisible}
        onRequestClose={() => setModalEditVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <ScrollView showsVerticalScrollIndicator={false}>
              <Text style={styles.modalTitle}>Kelola & Edit Profil ✏️</Text>
              <Text style={styles.modalSubtitle}>
                Perbarui identitas akun, avatar emoji, dan kata sandi kamu.
              </Text>

              {/* Pilih Foto Asli atau Avatar Bawaan */}
              <Text style={styles.modalLabel}>Foto Profil</Text>
              <View style={styles.avatarSectionCard}>
                <View style={styles.avatarTopRow}>
                  <View style={[styles.avatarPreviewCircle, isAvatarImage(editAvatar) && styles.avatarOptionSelected]}>
                    <UserAvatar avatar={editAvatar} size={68} textStyle={{ fontSize: 32 }} />
                  </View>
                  <View style={styles.avatarTopInfo}>
                    <Text style={styles.avatarStatusText}>
                      {isAvatarImage(editAvatar) ? 'Foto asli digunakan' : 'Avatar bawaan digunakan'}
                    </Text>
                    <View style={styles.avatarPhotoActions}>
                      <TouchableOpacity
                        style={styles.avatarPhotoBtn}
                        onPress={handlePickAvatarPhoto}
                        activeOpacity={0.8}
                      >
                        <Text style={styles.avatarPhotoBtnText}>🖼️ Galeri</Text>
                      </TouchableOpacity>
                      <TouchableOpacity
                        style={styles.avatarPhotoBtn}
                        onPress={handleTakeAvatarPhoto}
                        activeOpacity={0.8}
                      >
                        <Text style={styles.avatarPhotoBtnText}>📷 Kamera</Text>
                      </TouchableOpacity>
                    </View>
                  </View>
                </View>

                <View style={styles.avatarDivider} />
                <Text style={styles.avatarSubLabel}>Atau pilih avatar bawaan</Text>

                <View style={styles.avatarSelectionGrid}>
                  {[AVATAR_PRESET_KEYS.slice(0, 3), AVATAR_PRESET_KEYS.slice(3, 6)].map((row, rowIdx) => (
                    <View key={rowIdx} style={styles.avatarSelectionRow}>
                      {row.map((presetKey) => (
                        <TouchableOpacity
                          key={presetKey}
                          style={[
                            styles.avatarOptionCircle,
                            editAvatar === presetKey && styles.avatarOptionSelected,
                          ]}
                          onPress={() => setEditAvatar(presetKey)}
                          activeOpacity={0.8}
                        >
                          <UserAvatar avatar={presetKey} size={56} />
                        </TouchableOpacity>
                      ))}
                    </View>
                  ))}
                </View>
              </View>

              {/* Input Nama Pengguna */}
              <View style={styles.modalInputGroup}>
                <Text style={styles.modalLabel}>Nama Lengkap</Text>
                <TextInput
                  style={styles.modalInput}
                  value={editNama}
                  onChangeText={setEditNama}
                  placeholder="Nama lengkap"
                  placeholderTextColor={colors.textSecondary}
                />
              </View>

              {/* Input Email */}
              <View style={styles.modalInputGroup}>
                <Text style={styles.modalLabel}>Email</Text>
                <TextInput
                  style={styles.modalInput}
                  value={editEmail}
                  onChangeText={setEditEmail}
                  placeholder="contoh@kampus.ac.id"
                  placeholderTextColor={colors.textSecondary}
                  keyboardType="email-address"
                  autoCapitalize="none"
                />
              </View>

              {/* Input Bio / Program Studi */}
              <View style={styles.modalInputGroup}>
                <Text style={styles.modalLabel}>Program Studi / Semester</Text>
                <TextInput
                  style={styles.modalInput}
                  value={editBio}
                  onChangeText={setEditBio}
                  placeholder="Contoh: Teknik Informatika • Semester 3"
                  placeholderTextColor={colors.textSecondary}
                />
              </View>

              {/* Ganti Password (Opsional) */}
              <View style={styles.passwordSectionDivider}>
                <Text style={styles.passwordSectionTitle}>Ganti Kata Sandi (Opsional)</Text>
              </View>

              <View style={styles.modalInputGroup}>
                <Text style={styles.modalLabel}>Kata Sandi Lama</Text>
                <TextInput
                  style={styles.modalInput}
                  value={editPasswordLama}
                  onChangeText={setEditPasswordLama}
                  placeholder="Masukkan password lama jika ganti"
                  placeholderTextColor={colors.textSecondary}
                  secureTextEntry
                />
              </View>

              <View style={styles.modalInputGroup}>
                <Text style={styles.modalLabel}>Kata Sandi Baru</Text>
                <TextInput
                  style={styles.modalInput}
                  value={editPasswordBaru}
                  onChangeText={setEditPasswordBaru}
                  placeholder="Minimal 8 karakter"
                  placeholderTextColor={colors.textSecondary}
                  secureTextEntry
                />
              </View>

              {/* Action Buttons */}
              <View style={styles.modalActions}>
                <TouchableOpacity
                  style={styles.modalBtnCancel}
                  onPress={() => setModalEditVisible(false)}
                  disabled={isSaving}
                >
                  <Text style={styles.modalBtnCancelText}>Batal</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[styles.modalBtnSave, isSaving && { opacity: 0.7 }]}
                  onPress={handleSaveProfile}
                  disabled={isSaving}
                >
                  {isSaving ? (
                    <ActivityIndicator color="white" size="small" />
                  ) : (
                    <Text style={styles.modalBtnSaveText}>Simpan Profil</Text>
                  )}
                </TouchableOpacity>
              </View>
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* Modal Detail Akurasi */}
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
  headerTitle: {
    fontSize: 22,
    fontWeight: '800',
    color: colors.textPrimary,
  },
  logoutBtn: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 12,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
  },
  logoutBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.danger,
  },
  profileCard: {
    backgroundColor: colors.card,
    borderRadius: 22,
    padding: 18,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
    borderWidth: 1,
    borderColor: colors.border,
  },
  avatarBig: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: colors.primaryLight,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 2,
    borderColor: colors.primary,
    overflow: 'hidden',
  },
  avatarBigText: {
    fontSize: 24,
    fontWeight: '900',
    color: colors.primary,
  },
  profileTextGroup: {
    flex: 1,
  },
  profileName: {
    fontSize: 16,
    fontWeight: '800',
    color: colors.textPrimary,
  },
  profileEmail: {
    fontSize: 12,
    color: colors.textSecondary,
    marginTop: 2,
  },
  studentBadge: {
    alignSelf: 'flex-start',
    backgroundColor: '#F1F5F9',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
    marginTop: 6,
  },
  studentBadgeText: {
    fontSize: 10,
    fontWeight: '700',
    color: colors.textSecondary,
  },
  statGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  statCard: {
    flex: 1,
    minWidth: '45%',
    backgroundColor: colors.card,
    borderRadius: 18,
    padding: 14,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
  },
  statIcon: {
    fontSize: 22,
    marginBottom: 4,
  },
  statVal: {
    fontSize: 16,
    fontWeight: '800',
    color: colors.textPrimary,
  },
  statLabel: {
    fontSize: 11,
    color: colors.textSecondary,
    marginTop: 2,
  },
  statCardInteractive: {
    backgroundColor: '#EFF6FF',
    borderColor: colors.primaryBorder,
  },
  statLabelInteractive: {
    fontSize: 11,
    color: colors.primary,
    fontWeight: '700',
    marginTop: 2,
  },
  levelCard: {
    backgroundColor: colors.card,
    borderRadius: 20,
    padding: 16,
    borderWidth: 1,
    borderColor: colors.border,
    gap: 8,
  },
  levelHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  levelTitle: {
    fontSize: 13,
    fontWeight: '800',
    color: colors.textPrimary,
  },
  levelXP: {
    fontSize: 12,
    fontWeight: '800',
    color: colors.primary,
  },
  track: {
    height: 10,
    backgroundColor: '#E2E8F0',
    borderRadius: 5,
    overflow: 'hidden',
  },
  fill: {
    height: '100%',
    backgroundColor: colors.primary,
    borderRadius: 5,
  },
  levelDesc: {
    fontSize: 11,
    color: colors.textSecondary,
  },
  leaderboardBanner: {
    backgroundColor: '#FEF3C7',
    borderRadius: 18,
    padding: 16,
    borderWidth: 1,
    borderColor: '#FDE68A',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  leaderboardTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: colors.goldDark,
  },
  leaderboardSub: {
    fontSize: 11,
    color: '#B45309',
    marginTop: 2,
  },
  sectionCard: {
    backgroundColor: colors.card,
    borderRadius: 20,
    padding: 16,
    borderWidth: 1,
    borderColor: colors.border,
    gap: 12,
  },
  sectionTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: colors.textPrimary,
  },
  badgesList: {
    gap: 10,
  },
  badgeItem: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 10,
    borderRadius: 14,
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: colors.border,
    gap: 12,
  },
  badgeItemLocked: {
    opacity: 0.6,
    backgroundColor: '#F1F5F9',
  },
  badgeIcon: {
    fontSize: 22,
  },
  badgeTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  badgeDesc: {
    fontSize: 11,
    color: colors.textSecondary,
  },
  badgeStatusText: {
    fontSize: 14,
  },
  historyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 6,
  },
  historyBullet: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: colors.primary,
  },
  historyAct: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.textPrimary,
  },
  historyTime: {
    fontSize: 10,
    color: colors.textSecondary,
  },
  historyXP: {
    fontSize: 12,
    fontWeight: '800',
    color: colors.success,
  },
  editProfileBtn: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 12,
    backgroundColor: colors.primaryLight,
    borderWidth: 1,
    borderColor: colors.primaryBorder,
  },
  editProfileBtnText: {
    fontSize: 12,
    fontWeight: '800',
    color: colors.primary,
  },
  emptyActivityBox: {
    paddingVertical: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyActivityText: {
    fontSize: 12,
    color: colors.textSecondary,
    textAlign: 'center',
    lineHeight: 18,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.6)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  modalContent: {
    width: '100%',
    maxHeight: '85%',
    backgroundColor: colors.card,
    borderRadius: 24,
    padding: 20,
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: colors.textPrimary,
  },
  modalSubtitle: {
    fontSize: 12,
    color: colors.textSecondary,
    marginTop: 4,
    marginBottom: 16,
  },
  modalLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.textPrimary,
    marginBottom: 6,
  },
  modalInputGroup: {
    marginBottom: 14,
  },
  modalInput: {
    height: 46,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: 14,
    fontSize: 14,
    color: colors.textPrimary,
    backgroundColor: '#F8FAFC',
  },
  avatarSectionCard: {
    backgroundColor: '#F8FAFC',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 14,
    marginBottom: 16,
  },
  avatarTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  avatarPreviewCircle: {
    width: 68,
    height: 68,
    borderRadius: 34,
    backgroundColor: colors.primaryLight,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 2,
    borderColor: colors.primary,
    overflow: 'hidden',
  },
  avatarTopInfo: {
    flex: 1,
    gap: 8,
  },
  avatarStatusText: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.textSecondary,
  },
  avatarPhotoActions: {
    flexDirection: 'row',
    gap: 8,
  },
  avatarPhotoBtn: {
    flex: 1,
    paddingVertical: 9,
    paddingHorizontal: 10,
    borderRadius: 10,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarPhotoBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  avatarDivider: {
    height: 1,
    backgroundColor: colors.border,
    marginVertical: 12,
  },
  avatarSubLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.textSecondary,
    marginBottom: 10,
  },
  avatarSelectionGrid: {
    gap: 10,
  },
  avatarSelectionRow: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    alignItems: 'center',
  },
  avatarOptionCircle: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: colors.card,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 2,
    borderColor: colors.border,
    overflow: 'hidden',
  },
  avatarOptionSelected: {
    borderColor: colors.primary,
    backgroundColor: colors.primaryLight,
  },
  passwordSectionDivider: {
    borderTopWidth: 1,
    borderTopColor: colors.border,
    paddingTop: 14,
    marginTop: 4,
    marginBottom: 12,
  },
  passwordSectionTitle: {
    fontSize: 13,
    fontWeight: '800',
    color: colors.textPrimary,
  },
  modalActions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 10,
    marginTop: 10,
    marginBottom: 10,
  },
  modalBtnCancel: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.border,
  },
  modalBtnCancelText: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.textSecondary,
  },
  modalBtnSave: {
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 12,
    backgroundColor: colors.primary,
    justifyContent: 'center',
    alignItems: 'center',
    minWidth: 110,
  },
  modalBtnSaveText: {
    fontSize: 13,
    fontWeight: '800',
    color: 'white',
  },
});

