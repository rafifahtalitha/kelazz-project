import React, { useState, useContext } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  Image,
  ScrollView,
  ActivityIndicator,
  Alert,
  Modal,
} from 'react-native';
// Menggunakan SafeAreaView dari safe-area-context agar tidak tertutup jam/status bar HP
import { SafeAreaView } from 'react-native-safe-area-context';

import { AuthContext } from '../context/AuthContext';
import { colors } from '../theme/colors';
import { mascots } from '../theme/images';

export default function LoginScreen({ navigation }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  // State Modal Lupa Kata Sandi
  const [modalLupaPassword, setModalLupaPassword] = useState(false);
  const [lupaEmail, setLupaEmail] = useState('');
  const [lupaEmailSent, setLupaEmailSent] = useState(false);
  const [isSendingReset, setIsSendingReset] = useState(false);

  const { login } = useContext(AuthContext);

  const handleLogin = async () => {
    if (!email || !password) {
      Alert.alert('Perhatian', 'Mohon isi email dan kata sandi kamu');
      return;
    }

    setIsSubmitting(true);
    const result = await login(email, password);
    setIsSubmitting(false);

    if (!result.success) {
      Alert.alert('Gagal Masuk', result.message);
    }
  };

  const handleKirimResetPassword = async () => {
    if (!lupaEmail.trim()) {
      Alert.alert('Perhatian', 'Masukkan email yang terdaftar terlebih dahulu!');
      return;
    }
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(lupaEmail.trim())) {
      Alert.alert('Email Tidak Valid', 'Format email tidak sesuai. Contoh: nama@kampus.ac.id');
      return;
    }

    setIsSendingReset(true);
    // Simulasi delay kirim email (dalam implementasi nyata hubungkan ke backend)
    await new Promise((r) => setTimeout(r, 1500));
    setIsSendingReset(false);
    setLupaEmailSent(true);
  };

  const handleTutupModalLupa = () => {
    setModalLupaPassword(false);
    setLupaEmail('');
    setLupaEmailSent(false);
    setIsSendingReset(false);
  };

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>

        {/* Header Logo */}
        <View style={styles.headerLogo}>
          <Text style={styles.logoText}>KELAZZ</Text>
          <Text style={styles.taglineHeader}>Belajar jadi seru.</Text>
        </View>

        {/* Hero Section & Maskot */}
        <View style={styles.heroSection}>
          <Image source={mascots.welcome} style={styles.mascot} resizeMode="contain" />

          <View style={styles.badge}>
            <Text style={styles.badgeText}>TEMAN BELAJAR KAMPUSMU</Text>
          </View>

          <Text style={styles.title}>Selamat datang kembali, yuk lanjut belajar!</Text>
          <Text style={styles.subtitle}>Catatan lebih ringkas. Belajar lebih tuntas.</Text>
        </View>

        {/* Form Inputs */}
        <View style={styles.formSection}>
          <View style={styles.inputContainer}>
            <Text style={styles.label}>Email Kampus</Text>
            <TextInput
              style={styles.input}
              placeholder="alex@mahasiswa.ac.id"
              placeholderTextColor={colors.textSecondary}
              value={email}
              onChangeText={setEmail}
              keyboardType="email-address"
              autoCapitalize="none"
            />
          </View>

          <View style={styles.inputContainer}>
            <Text style={styles.label}>Kata Sandi</Text>
            <TextInput
              style={styles.input}
              placeholder="••••••••"
              placeholderTextColor={colors.textSecondary}
              value={password}
              onChangeText={setPassword}
              secureTextEntry
            />
          </View>

          <TouchableOpacity style={styles.forgotPass} onPress={() => setModalLupaPassword(true)}>
            <Text style={styles.forgotPassText}>Lupa kata sandi?</Text>
          </TouchableOpacity>

          {/* Tombol Utama */}
          <TouchableOpacity
            style={[styles.button, isSubmitting && styles.buttonDisabled]}
            onPress={handleLogin}
            disabled={isSubmitting}
          >
            {isSubmitting ? (
              <ActivityIndicator color="white" />
            ) : (
              <Text style={styles.buttonText}>Masuk ke Kelazz</Text>
            )}
          </TouchableOpacity>
        </View>

        {/* Footer Navigation */}
        <View style={styles.footerRow}>
          <Text style={styles.footerText}>Belum punya akun?</Text>
          <TouchableOpacity onPress={() => navigation.navigate('Register')}>
            <Text style={styles.registerLink}>Daftar sekarang</Text>
          </TouchableOpacity>
        </View>

        <View style={styles.safeRoomTextContainer}>
          <Text style={styles.safeRoomText}>Ruang aman untuk tumbuh dan belajar</Text>
        </View>

      </ScrollView>

      {/* ===== MODAL LUPA KATA SANDI ===== */}
      <Modal
        animationType="slide"
        transparent={true}
        visible={modalLupaPassword}
        onRequestClose={handleTutupModalLupa}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalBox}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>🔑 Lupa Kata Sandi?</Text>
              <TouchableOpacity onPress={handleTutupModalLupa} style={styles.modalCloseBtn}>
                <Text style={styles.modalCloseBtnText}>✕</Text>
              </TouchableOpacity>
            </View>

            {!lupaEmailSent ? (
              <>
                <Text style={styles.modalDesc}>
                  Masukkan email yang terdaftar di akun Kelazz kamu. Kami akan mengirimkan instruksi untuk mereset kata sandi.
                </Text>

                <View style={styles.modalInputGroup}>
                  <Text style={styles.modalLabel}>Email Terdaftar</Text>
                  <TextInput
                    style={styles.modalInput}
                    placeholder="contoh@kampus.ac.id"
                    placeholderTextColor={colors.textSecondary}
                    value={lupaEmail}
                    onChangeText={setLupaEmail}
                    keyboardType="email-address"
                    autoCapitalize="none"
                    autoCorrect={false}
                  />
                </View>

                <TouchableOpacity
                  style={[styles.modalBtn, isSendingReset && { opacity: 0.7 }]}
                  onPress={handleKirimResetPassword}
                  disabled={isSendingReset}
                >
                  {isSendingReset ? (
                    <ActivityIndicator color="white" size="small" />
                  ) : (
                    <Text style={styles.modalBtnText}>📧 Kirim Instruksi Reset</Text>
                  )}
                </TouchableOpacity>

                <TouchableOpacity style={styles.modalCancelBtn} onPress={handleTutupModalLupa}>
                  <Text style={styles.modalCancelBtnText}>Batal</Text>
                </TouchableOpacity>
              </>
            ) : (
              <>
                <View style={styles.successBox}>
                  <Text style={styles.successIcon}>✅</Text>
                  <Text style={styles.successTitle}>Email Terkirim!</Text>
                  <Text style={styles.successDesc}>
                    Instruksi reset kata sandi telah dikirim ke:{'\n'}
                    <Text style={styles.successEmail}>{lupaEmail}</Text>
                  </Text>
                  <Text style={styles.successNote}>
                    Periksa folder Inbox atau Spam kamu. Link reset berlaku selama 1 jam.
                  </Text>
                </View>

                <TouchableOpacity style={styles.modalBtn} onPress={handleTutupModalLupa}>
                  <Text style={styles.modalBtnText}>Kembali ke Login</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={styles.modalCancelBtn}
                  onPress={() => { setLupaEmailSent(false); setLupaEmail(''); }}
                >
                  <Text style={styles.modalCancelBtnText}>Kirim ke Email Lain</Text>
                </TouchableOpacity>
              </>
            )}
          </View>
        </View>
      </Modal>

    </SafeAreaView>
  );
} const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  scrollContent: {
    paddingHorizontal: 24,
    paddingTop: 12,
    paddingBottom: 24,
    gap: 20,
  },
  headerLogo: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  logoText: {
    fontSize: 24,
    fontWeight: '900',
    color: colors.primary,
  },
  taglineHeader: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.textSecondary,
  },
  heroSection: {
    alignItems: 'center',
    gap: 8,
  },
  mascot: {
    width: 180,
    height: 180,
  },
  badge: {
    backgroundColor: colors.primaryLight,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 100,
  },
  badgeText: {
    color: colors.primary,
    fontSize: 11,
    fontWeight: '700',
  },
  title: {
    fontSize: 22,
    fontWeight: '800',
    color: colors.textPrimary,
    textAlign: 'center',
    lineHeight: 30,
  },
  subtitle: {
    fontSize: 13,
    color: colors.textSecondary,
    textAlign: 'center',
  },
  formSection: {
    gap: 14,
  },
  inputContainer: {
    gap: 6,
  },
  label: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.textPrimary,
  },
  input: {
    height: 52,
    backgroundColor: colors.card,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: 16,
    fontSize: 14,
    color: colors.textPrimary,
  },
  forgotPass: {
    alignSelf: 'flex-end',
  },
  forgotPassText: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.primary,
  },
  button: {
    height: 52,
    backgroundColor: colors.primary,
    borderRadius: 16,
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: colors.primaryDark,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 1,
    shadowRadius: 0,
    elevation: 4,
    marginTop: 6,
  },
  buttonDisabled: {
    opacity: 0.7,
  },
  buttonText: {
    color: 'white',
    fontSize: 15,
    fontWeight: '700',
  },
  footerRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 6,
  },
  footerText: {
    fontSize: 12,
    color: colors.textSecondary,
    fontWeight: '600',
  },
  registerLink: {
    fontSize: 12,
    color: colors.primary,
    fontWeight: '700',
  },
  safeRoomTextContainer: {
    alignItems: 'center',
  },
  safeRoomText: {
    fontSize: 11,
    color: colors.textSecondary,
    fontWeight: '500',
  },
  // Modal Lupa Password
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'flex-end',
  },
  modalBox: {
    backgroundColor: colors.card,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    padding: 24,
    paddingBottom: 36,
    gap: 14,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: '900',
    color: colors.textPrimary,
  },
  modalCloseBtn: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: colors.background,
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalCloseBtnText: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.textSecondary,
  },
  modalDesc: {
    fontSize: 13,
    color: colors.textSecondary,
    lineHeight: 20,
  },
  modalInputGroup: { gap: 6 },
  modalLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  modalInput: {
    height: 50,
    backgroundColor: colors.background,
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: colors.border,
    paddingHorizontal: 16,
    fontSize: 14,
    color: colors.textPrimary,
  },
  modalBtn: {
    height: 50,
    backgroundColor: colors.primary,
    borderRadius: 14,
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalBtnText: {
    color: 'white',
    fontSize: 14,
    fontWeight: '800',
  },
  modalCancelBtn: {
    height: 44,
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalCancelBtnText: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.textSecondary,
  },
  successBox: {
    backgroundColor: '#F0FDF4',
    borderRadius: 16,
    padding: 20,
    alignItems: 'center',
    gap: 8,
    borderWidth: 1,
    borderColor: '#86EFAC',
  },
  successIcon: { fontSize: 40 },
  successTitle: { fontSize: 18, fontWeight: '900', color: colors.success },
  successDesc: {
    fontSize: 13,
    color: colors.textSecondary,
    textAlign: 'center',
    lineHeight: 20,
  },
  successEmail: {
    fontWeight: '800',
    color: colors.textPrimary,
  },
  successNote: {
    fontSize: 11,
    color: colors.textSecondary,
    textAlign: 'center',
    lineHeight: 17,
    fontStyle: 'italic',
  },
});