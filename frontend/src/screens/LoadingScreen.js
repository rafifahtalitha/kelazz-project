import React, { useEffect, useState, useRef, useContext } from 'react';
import { View, Text, StyleSheet, Animated, Easing, TouchableOpacity } from 'react-native';
import { File } from 'expo-file-system';
import { SafeAreaView } from 'react-native-safe-area-context';
import { MateriContext } from '../context/MateriContext';
import { AuthContext } from '../context/AuthContext';
import { colors } from '../theme/colors';
import { mascots } from '../theme/images';
import apiClient from '../api/client';

export default function LoadingScreen({ route, navigation }) {
  const { addCatatan } = useContext(MateriContext);
  const { addXP } = useContext(AuthContext);

  const [statusText, setStatusText] = useState('Menganalisis sumber materi...');
  const [progressVal, setProgressVal] = useState(20);
  const [errorMessage, setErrorMessage] = useState('');

  const bounceValue = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    let active = true;
    const bounceAnimation = Animated.loop(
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
    bounceAnimation.start();

    const timer1 = setTimeout(() => {
      if (active) {
        setStatusText('Gemini membaca isi sumber dan menyusun beberapa ringkasan...');
        setProgressVal(45);
      }
    }, 1500);
    const timer2 = setTimeout(() => {
      if (active) {
        setStatusText('Menyusun roadmap dan kuis yang sesuai dengan materi...');
        setProgressVal(70);
      }
    }, 5000);

    const processMaterial = async () => {
      const params = route.params || {};
      const inputType = params.inputType || 'text';
      const fileUri = inputType === 'file' ? params.fileUri : params.photoUri;
      let fileBase64;
      if (fileUri) {
        const sourceFile = new File(fileUri);
        if (!sourceFile.exists) {
          throw new Error('Berkas tidak dapat diakses. Pilih ulang PDF atau foto lalu coba lagi.');
        }
        fileBase64 = await sourceFile.base64();
        if (!fileBase64) {
          throw new Error('Berkas kosong atau tidak dapat dibaca. Pilih ulang berkas lalu coba lagi.');
        }
      }

      const response = await apiClient.post(
        '/api/materi/generate',
        {
          judul: params.judul,
          jenis_sumber: inputType,
          isi_catatan: params.kontenTeks || '',
          file_base64: fileBase64,
          mime_type: inputType === 'file' ? params.fileMimeType : params.photoMimeType,
          nama_berkas: params.fileName || params.photoName,
          url: params.urlInput,
          generate_kuis: params.generateQuiz !== false,
        },
        { timeout: 300000 }
      );
      if (!active) return;

      const generated = response.data;
      setProgressVal(88);
      setStatusText('Menyimpan ringkasan materi yang sudah dianalisis...');

      const judul = params.judul || 'Catatan Perkuliahan Baru';
      const selectedFolder = params.selectedFolder || 'Materi Umum';
      const rangkumanList = generated.ringkasan;
      const roadmapList = generated.roadmap.map((step, index) => ({
        ...step,
        id: `${judul}_step_${index + 1}`,
      }));
      const kuisList = (generated.soal_kuis || []).map((question, index) => ({
        ...question,
        id: question.id || index + 1,
      }));
      const newCatatanData = {
        judul,
        sumber:
          inputType === 'file'
            ? `Dokumen: ${params.fileName}`
            : inputType === 'photo'
            ? `Foto: ${params.photoName}`
            : inputType === 'url'
            ? `YouTube: ${params.urlInput}`
            : 'Catatan Teks',
        kontenTeks: generated.konten_terekstrak || params.kontenTeks || '',
        rangkuman: rangkumanList,
        roadmap: roadmapList,
        kuis: kuisList,
        kuisAttemptToken: generated.kuis_attempt_token || null,
        flashcard: rangkumanList.slice(0, 4).map((summary) => ({
          q: summary.poinUtama,
          a: summary.detail,
        })),
      };

      const savedNote = await addCatatan(selectedFolder, newCatatanData);
      if (typeof addXP === 'function') addXP(30);
      if (active) {
        setProgressVal(100);
        navigation.replace('DetailCatatan', {
          catatan: savedNote || newCatatanData,
          materiData: savedNote || newCatatanData,
        });
      }
    };

    processMaterial().catch((error) => {
      if (!active) return;
      clearTimeout(timer1);
      clearTimeout(timer2);
      setErrorMessage(
        error.response?.data?.pesan || error.message || 'Materi gagal diproses. Silakan coba lagi.'
      );
      setProgressVal(0);
    });

    return () => {
      active = false;
      bounceAnimation.stop();
      clearTimeout(timer1);
      clearTimeout(timer2);
    };
  }, [bounceValue]);

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.content}>
        {/* Maskot Kelzy Beranimasi (Floating & Bouncing Effect) */}
        <Animated.Image
          source={mascots.belajar}
          style={[styles.mascotImage, { transform: [{ scale: bounceValue }] }]}
          resizeMode="contain"
        />

        {/* Indicator Card */}
        <View style={styles.cardInfo}>
          <Text style={styles.title}>
            {errorMessage ? 'Impor Materi Gagal' : 'Kelzy Sedang Bekerja... ✨'}
          </Text>
          <Text style={styles.subtitle}>{errorMessage || statusText}</Text>

          {/* Progress Bar Visual */}
          <View style={styles.progressBarBg}>
            <View style={[styles.progressBarFill, { width: `${progressVal}%` }]} />
          </View>
          <Text style={styles.progressText}>{errorMessage ? 'Tidak berhasil' : `${progressVal}% Selesai`}</Text>
          {errorMessage ? (
            <TouchableOpacity style={styles.errorButton} onPress={() => navigation.goBack()}>
              <Text style={styles.errorButtonText}>Kembali dan periksa sumber</Text>
            </TouchableOpacity>
          ) : null}
        </View>

        {/* XP Badge Teaser */}
        <View style={styles.xpTeaser}>
          <Text style={styles.xpTeaserText}>
            {errorMessage ? 'XP tidak ditambahkan karena materi belum diproses.' : '⭐ +30 XP akan ditambahkan ke akunmu!'}
          </Text>
        </View>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
    justifyContent: 'center',
    alignItems: 'center',
  },
  content: {
    alignItems: 'center',
    paddingHorizontal: 24,
    width: '100%',
  },
  mascotImage: {
    width: 170,
    height: 170,
    marginBottom: 20,
  },
  cardInfo: {
    backgroundColor: colors.card,
    borderRadius: 20,
    padding: 20,
    width: '100%',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: colors.border,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
  },
  title: {
    fontSize: 18,
    fontWeight: '800',
    color: colors.textPrimary,
    textAlign: 'center',
  },
  subtitle: {
    fontSize: 13,
    color: colors.textSecondary,
    textAlign: 'center',
    marginTop: 8,
    lineHeight: 20,
    minHeight: 40,
  },
  progressBarBg: {
    width: '100%',
    height: 8,
    backgroundColor: colors.background,
    borderRadius: 4,
    overflow: 'hidden',
    marginTop: 16,
    borderWidth: 1,
    borderColor: colors.border,
  },
  progressBarFill: {
    height: '100%',
    backgroundColor: colors.primary,
    borderRadius: 4,
  },
  progressText: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.primary,
    marginTop: 6,
  },
  errorButton: {
    marginTop: 16,
    paddingHorizontal: 16,
    paddingVertical: 10,
    backgroundColor: colors.primaryLight,
    borderRadius: 10,
  },
  errorButtonText: {
    color: colors.primary,
    fontSize: 12,
    fontWeight: '700',
  },
  xpTeaser: {
    marginTop: 16,
    backgroundColor: colors.goldLight,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.gold,
  },
  xpTeaserText: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.goldDark,
  },
});
