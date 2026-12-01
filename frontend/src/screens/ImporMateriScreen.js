import React, { useState, useContext } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  Modal,
  Alert,
  Platform,
} from 'react-native';
import * as DocumentPicker from 'expo-document-picker';
import * as ImagePicker from 'expo-image-picker';
import { SafeAreaView } from 'react-native-safe-area-context';
import { MateriContext } from '../context/MateriContext';
import { colors } from '../theme/colors';

export default function ImporMateriScreen({ route, navigation }) {
  const { folders, createFolder } = useContext(MateriContext);

  const initialFolder =
    route.params?.defaultFolder || (folders.length > 0 ? folders[0].title : 'Materi Umum');

  const [selectedFolder, setSelectedFolder] = useState(initialFolder);
  const [inputType, setInputType] = useState('text'); // 'text' | 'file' | 'photo' | 'url'
  const [judul, setJudul] = useState('');
  const [kontenTeks, setKontenTeks] = useState('');
  const [urlInput, setUrlInput] = useState('');

  // State untuk Berkas PDF/PPT
  const [selectedFile, setSelectedFile] = useState(null);
  // State untuk Foto Catatan / Papan Tulis
  const [selectedPhoto, setSelectedPhoto] = useState(null);

  // Toggle Opsi Pembuatan Kuis AI Langsung (sesuai Alur Userflow)
  const [generateQuiz, setGenerateQuiz] = useState(true);

  // Modal Buat Folder Baru
  const [modalNewFolder, setModalNewFolder] = useState(false);
  const [newFolderName, setNewFolderName] = useState('');
  const [newFolderDesc, setNewFolderDesc] = useState('');

  const maxFileSize = 15 * 1024 * 1024;

  const handleCreateFolderFromImport = async () => {
    if (!newFolderName.trim()) {
      Alert.alert('Perhatian', 'Nama folder materi kuliah wajib diisi');
      return;
    }
    const created = await createFolder(newFolderName, newFolderDesc);
    setSelectedFolder(created.title);
    setNewFolderName('');
    setNewFolderDesc('');
    setModalNewFolder(false);
    Alert.alert('Sukses 🎉', `Folder "${created.title}" berhasil dibuat dan otomatis dipilih!`);
  };

  const handlePickDocument = async () => {
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: [
          'application/pdf',
          'application/vnd.openxmlformats-officedocument.presentationml.presentation',
        ],
        // Android's read grant works on the original content URI, avoiding Expo Go's shared cache path.
        copyToCacheDirectory: Platform.OS !== 'android',
      });
      if (result.canceled) return;

      const file = result.assets[0];
      if (file.size && file.size > maxFileSize) {
        Alert.alert('Berkas terlalu besar', 'Ukuran berkas maksimal 15 MB.');
        return;
      }

      const fileName = file.name.toLowerCase();
      const extensionMimeType = fileName.endsWith('.pdf')
        ? 'application/pdf'
        : fileName.endsWith('.pptx')
        ? 'application/vnd.openxmlformats-officedocument.presentationml.presentation'
        : null;
      const mimeType = [
        'application/pdf',
        'application/vnd.openxmlformats-officedocument.presentationml.presentation',
      ].includes(file.mimeType)
        ? file.mimeType
        : extensionMimeType;
      if (!mimeType) {
        Alert.alert('Format tidak didukung', 'Pilih berkas PDF atau PPTX.');
        return;
      }
      setSelectedFile({
        name: file.name,
        size: file.size ? `${(file.size / (1024 * 1024)).toFixed(2)} MB` : 'Ukuran tidak diketahui',
        bytes: file.size,
        uri: file.uri,
        mimeType,
      });
    } catch (error) {
      Alert.alert('Gagal memilih berkas', error.message || 'Silakan coba lagi.');
    }
  };

  const setPhotoAsset = (asset) => {
    const mimeType =
      asset.mimeType ||
      (asset.uri.toLowerCase().endsWith('.png') ? 'image/png' : 'image/jpeg');
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(mimeType)) {
      Alert.alert(
        'Format foto tidak didukung',
        'Pilih foto berformat JPEG, PNG, atau WEBP.'
      );
      return;
    }
    if (asset.fileSize && asset.fileSize > maxFileSize) {
      Alert.alert('Foto terlalu besar', 'Ukuran foto maksimal 15 MB.');
      return;
    }
    setSelectedPhoto({
      name: asset.fileName || asset.uri.split('/').pop() || 'Foto catatan',
      uri: asset.uri,
      mimeType,
      size: asset.fileSize,
    });
  };

  const handlePickPhoto = async () => {
    try {
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        quality: 0.8,
      });
      if (!result.canceled) setPhotoAsset(result.assets[0]);
    } catch (error) {
      Alert.alert('Gagal memilih foto', error.message || 'Silakan coba lagi.');
    }
  };

  const handleTakePhoto = async () => {
    try {
      const permission = await ImagePicker.requestCameraPermissionsAsync();
      if (!permission.granted) {
        Alert.alert('Izin kamera diperlukan', 'Izinkan akses kamera untuk memotret catatan.');
        return;
      }
      const result = await ImagePicker.launchCameraAsync({ quality: 0.8 });
      if (!result.canceled) setPhotoAsset(result.assets[0]);
    } catch (error) {
      Alert.alert('Gagal mengambil foto', error.message || 'Silakan coba lagi.');
    }
  };

  const handleProcess = () => {
    if (!judul.trim()) {
      Alert.alert('Perhatian', 'Mohon masukkan judul materi kuliah');
      return;
    }

    if (inputType === 'text' && !kontenTeks.trim()) {
      Alert.alert('Perhatian', 'Mohon tempelkan atau ketik isi materi catatan');
      return;
    }

    if (inputType === 'file' && !selectedFile) {
      Alert.alert('Perhatian', 'Mohon pilih atau unggah berkas PDF / PPTX materi');
      return;
    }

    if (inputType === 'photo' && !selectedPhoto) {
      Alert.alert('Perhatian', 'Mohon pilih atau ambil foto catatan / papan tulis');
      return;
    }

    if (inputType === 'url' && !urlInput.trim()) {
      Alert.alert('Perhatian', 'Mohon masukkan tautan video YouTube');
      return;
    }

    // Berkas tetap di cache lokal; LoadingScreen membaca dan mengirim kontennya ke backend.
    navigation.navigate('Loading', {
      judul: judul.trim(),
      selectedFolder,
      inputType,
      generateQuiz,
      fileName: selectedFile?.name,
      fileUri: selectedFile?.uri,
      fileMimeType: selectedFile?.mimeType,
      photoName: selectedPhoto?.name,
      photoUri: selectedPhoto?.uri,
      photoMimeType: selectedPhoto?.mimeType,
      urlInput: urlInput.trim(),
      kontenTeks: inputType === 'text' ? kontenTeks.trim() : '',
    });
  };

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        {/* Header Back & Title */}
        <View style={styles.headerRow}>
          <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backButton}>
            <Text style={styles.backButtonText}>←</Text>
          </TouchableOpacity>
          <View>
            <Text style={styles.headerTitle}>Impor Catatan AI ✨</Text>
            <Text style={styles.headerSubtitle}>
              Ekstrak teks, rangkum materi & susun kuis otomatis
            </Text>
          </View>
        </View>

        {/* 1. Pilih Wadah Folder Materi Target */}
        <View style={styles.inputGroup}>
          <View style={styles.labelRow}>
            <Text style={styles.label}>📁 Wadah Folder Materi Target</Text>
            <TouchableOpacity onPress={() => setModalNewFolder(true)}>
              <Text style={styles.newFolderLink}>+ Buat Folder Baru</Text>
            </TouchableOpacity>
          </View>

          <View style={styles.folderSelector}>
            {folders.map((f) => {
              const isSelected = selectedFolder.toLowerCase() === f.title.toLowerCase();
              return (
                <TouchableOpacity
                  key={f.id}
                  style={[styles.folderChip, isSelected && styles.folderChipActive]}
                  onPress={() => setSelectedFolder(f.title)}
                >
                  <Text style={[styles.folderChipText, isSelected && styles.folderChipTextActive]}>
                    {f.icon || '📁'} {f.title}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </View>

        {/* 2. Judul Materi */}
        <View style={styles.inputGroup}>
          <Text style={styles.label}>Judul Catatan / Topik Pembelajaran</Text>
          <TextInput
            style={styles.input}
            placeholder="Contoh: Arsitektur Flutter & State Management"
            placeholderTextColor={colors.textSecondary}
            value={judul}
            onChangeText={setJudul}
          />
        </View>

        {/* 3. Pilihan Metode Input (4 Metode Lengkap) */}
        <View style={styles.inputGroup}>
          <Text style={styles.label}>Pilih Sumber Materi</Text>
          <View style={styles.tabGrid}>
            <TouchableOpacity
              style={[styles.tabBtn, inputType === 'text' && styles.tabBtnActive]}
              onPress={() => setInputType('text')}
            >
              <Text style={styles.tabIcon}>📝</Text>
              <Text style={[styles.tabBtnText, inputType === 'text' && styles.tabBtnTextActive]}>
                Teks Catatan
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.tabBtn, inputType === 'file' && styles.tabBtnActive]}
              onPress={() => setInputType('file')}
            >
              <Text style={styles.tabIcon}>📄</Text>
              <Text style={[styles.tabBtnText, inputType === 'file' && styles.tabBtnTextActive]}>
                Dokumen PDF/PPT
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.tabBtn, inputType === 'photo' && styles.tabBtnActive]}
              onPress={() => setInputType('photo')}
            >
              <Text style={styles.tabIcon}>📷</Text>
              <Text style={[styles.tabBtnText, inputType === 'photo' && styles.tabBtnTextActive]}>
                Foto Catatan
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.tabBtn, inputType === 'url' && styles.tabBtnActive]}
              onPress={() => setInputType('url')}
            >
              <Text style={styles.tabIcon}>🔗</Text>
              <Text style={[styles.tabBtnText, inputType === 'url' && styles.tabBtnTextActive]}>
                Link YouTube
              </Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* ======================================================== */}
        {/* TAMPILAN KONTEN SESUAI METODE YANG DIPILIH */}
        {/* ======================================================== */}

        {/* A. INPUT METODE TEKS */}
        {inputType === 'text' && (
          <View style={styles.inputGroup}>
            <Text style={styles.label}>Ketik atau Tempel Catatan Kuliah</Text>
            <TextInput
              style={[styles.input, styles.textArea]}
              placeholder="Tempelkan slide teks, catatan kuliah dosen, atau ringkasan praktikum di sini..."
              placeholderTextColor={colors.textSecondary}
              multiline
              numberOfLines={6}
              textAlignVertical="top"
              value={kontenTeks}
              onChangeText={setKontenTeks}
            />
            <View style={styles.quickFillRow}>
              <TouchableOpacity
                style={styles.quickFillBtn}
                onPress={() => {
                  setJudul('Arsitektur Flutter & Provider');
                  setKontenTeks(
                    'State management adalah teknik penting dalam Flutter untuk mengelola data antar widget. Provider memisahkan logika bisnis dari UI. initState dipanggil sekali saat inisialisasi state, sedangkan dispose digunakan untuk menghapus listener agar tidak terjadi memory leak.'
                  );
                }}
              >
                <Text style={styles.quickFillText}>💡 Contoh Catatan Flutter</Text>
              </TouchableOpacity>
            </View>
          </View>
        )}

        {/* B. INPUT METODE DOKUMEN PDF / PPT */}
        {inputType === 'file' && (
          <View style={styles.inputGroup}>
            <Text style={styles.label}>Unggah Berkas Materi Kuliah (PDF / PPTX)</Text>

            {selectedFile ? (
              <View style={styles.fileSelectedCard}>
                <View style={styles.fileIconBox}>
                  <Text style={{ fontSize: 24 }}>📄</Text>
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.fileNameText} numberOfLines={1}>
                    {selectedFile.name}
                  </Text>
                  <Text style={styles.fileSizeText}>
                    {selectedFile.size ? `${selectedFile.size} • ` : ''}Siap diproses
                  </Text>
                </View>
                <TouchableOpacity
                  style={styles.fileChangeBtn}
                  onPress={() => setSelectedFile(null)}
                >
                  <Text style={styles.fileChangeBtnText}>Ubah</Text>
                </TouchableOpacity>
              </View>
            ) : (
              <TouchableOpacity style={styles.uploadBox} onPress={handlePickDocument}>
                <Text style={{ fontSize: 32 }}>☁️</Text>
                <Text style={styles.uploadTitle}>Pilih Berkas Kuliah</Text>
                <Text style={styles.uploadSub}>PDF atau PPTX, maksimal 15 MB</Text>
              </TouchableOpacity>
            )}
          </View>
        )}

        {/* C. INPUT METODE FOTO CATATAN / PAPAN TULIS */}
        {inputType === 'photo' && (
          <View style={styles.inputGroup}>
            <Text style={styles.label}>Pindai Foto Papan Tulis / Buku Catatan Kuliah (OCR AI)</Text>

            {selectedPhoto ? (
              <View style={styles.photoSelectedCard}>
                <View style={styles.photoIconBox}>
                  <Text style={{ fontSize: 26 }}>📷</Text>
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.fileNameText} numberOfLines={1}>
                    {selectedPhoto.name}
                  </Text>
                  <Text style={styles.fileSizeText}>
                    {selectedPhoto.size
                      ? `${(selectedPhoto.size / (1024 * 1024)).toFixed(2)} MB`
                      : 'Siap diproses'}
                  </Text>
                </View>
                <TouchableOpacity
                  style={styles.fileChangeBtn}
                  onPress={() => setSelectedPhoto(null)}
                >
                  <Text style={styles.fileChangeBtnText}>Ubah</Text>
                </TouchableOpacity>
              </View>
            ) : (
              <View style={styles.photoPickerActions}>
                <TouchableOpacity style={styles.uploadBox} onPress={handlePickPhoto}>
                  <Text style={{ fontSize: 32 }}>📸</Text>
                  <Text style={styles.uploadTitle}>Pilih Foto dari Galeri</Text>
                  <Text style={styles.uploadSub}>Foto JPEG, PNG, atau WEBP, maksimal 15 MB</Text>
                </TouchableOpacity>
                <TouchableOpacity style={styles.takePhotoBtn} onPress={handleTakePhoto}>
                  <Text style={styles.takePhotoText}>📷 Ambil Foto</Text>
                </TouchableOpacity>
              </View>
            )}
          </View>
        )}

        {/* D. INPUT METODE LINK YOUTUBE / WEB */}
        {inputType === 'url' && (
          <View style={styles.inputGroup}>
            <Text style={styles.label}>Tautan Video YouTube Publik</Text>
            <TextInput
              style={styles.input}
              placeholder="https://www.youtube.com/watch?v=..."
              placeholderTextColor={colors.textSecondary}
              value={urlInput}
              onChangeText={setUrlInput}
              autoCapitalize="none"
            />
            <Text style={styles.uploadSub}>
              Ringkasan dibuat dari isi video. Video harus dapat diakses publik.
            </Text>
          </View>
        )}

        {/* 4. Opsi Toggle Generate Kuis AI (Alur Userflow) */}
        <TouchableOpacity
          style={styles.quizToggleBox}
          activeOpacity={0.8}
          onPress={() => setGenerateQuiz(!generateQuiz)}
        >
          <View style={styles.quizToggleIcon}>
            <Text style={{ fontSize: 20 }}>{generateQuiz ? '☑️' : '◻️'}</Text>
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.quizToggleTitle}>
              Buat Kuis AI Otomatis (Butir Soal & Pembahasan)
            </Text>
            <Text style={styles.quizToggleSub}>
              {generateQuiz
                ? 'Gemini AI akan menghasilkan kuis latihan adaptif dan alur roadmap pembelajaran.'
                : 'Hanya hasilkan ringkasan materi & alur roadmap tanpa butir soal kuis.'}
            </Text>
          </View>
        </TouchableOpacity>

        {/* 5. Tombol Eksekusi AI */}
        <TouchableOpacity style={styles.processBtn} onPress={handleProcess}>
          <Text style={styles.processBtnText}>✨ Proses dengan Gemini AI (+30 XP)</Text>
        </TouchableOpacity>

        {/* Info Banner */}
        <View style={styles.aiInfoBox}>
          <Text style={styles.aiInfoText}>
            🤖 Gemini AI membaca sumber materi, mengekstrak poin penting, menyusun tahapan
            roadmap, dan membuat bank soal yang siap kamu uji mandiri maupun tanding bersama
            kelompok.
          </Text>
        </View>
      </ScrollView>

      {/* ======================================================== */}
      {/* MODAL BUAT FOLDER MATERI BARU */}
      {/* ======================================================== */}
      <Modal
        visible={modalNewFolder}
        transparent
        animationType="fade"
        onRequestClose={() => setModalNewFolder(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>📁 Buat Folder Materi Baru</Text>
            <Text style={styles.modalSubtitle}>
              Buat wadah mata kuliah baru untuk mengelompokkan catatan dan kuis AI kamu.
            </Text>

            <View style={{ gap: 12, marginVertical: 16 }}>
              <View>
                <Text style={styles.modalInputLabel}>Nama Mata Kuliah / Topik</Text>
                <TextInput
                  style={styles.modalInput}
                  placeholder="Contoh: Kecerdasan Buatan"
                  placeholderTextColor={colors.textSecondary}
                  value={newFolderName}
                  onChangeText={setNewFolderName}
                />
              </View>

              <View>
                <Text style={styles.modalInputLabel}>Deskripsi Singkat</Text>
                <TextInput
                  style={styles.modalInput}
                  placeholder="Contoh: Machine learning, neural networks & NLP"
                  placeholderTextColor={colors.textSecondary}
                  value={newFolderDesc}
                  onChangeText={setNewFolderDesc}
                />
              </View>
            </View>

            <View style={styles.modalBtnRow}>
              <TouchableOpacity
                style={styles.modalCancelBtn}
                onPress={() => setModalNewFolder(false)}
              >
                <Text style={styles.modalCancelBtnText}>Batal</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.modalSubmitBtn}
                onPress={handleCreateFolderFromImport}
              >
                <Text style={styles.modalSubmitBtnText}>Simpan Folder</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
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
    gap: 18,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  backButton: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: colors.card,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: colors.border,
  },
  backButtonText: {
    fontSize: 18,
    color: colors.textPrimary,
    fontWeight: '700',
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
  inputGroup: {
    gap: 8,
  },
  labelRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  label: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  newFolderLink: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.primary,
  },
  folderSelector: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  folderChip: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 12,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
  },
  folderChipActive: {
    backgroundColor: colors.primaryLight,
    borderColor: colors.primary,
  },
  folderChipText: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.textSecondary,
  },
  folderChipTextActive: {
    color: colors.primary,
    fontWeight: '700',
  },
  input: {
    backgroundColor: colors.card,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: 16,
    paddingVertical: 12,
    fontSize: 14,
    color: colors.textPrimary,
  },
  textArea: {
    height: 130,
  },
  quickFillRow: {
    flexDirection: 'row',
    marginTop: 4,
  },
  quickFillBtn: {
    backgroundColor: colors.primaryLight,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
  },
  quickFillText: {
    fontSize: 11,
    color: colors.primary,
    fontWeight: '600',
  },
  tabGrid: {
    flexDirection: 'row',
    gap: 6,
  },
  tabBtn: {
    flex: 1,
    paddingVertical: 10,
    paddingHorizontal: 4,
    borderRadius: 12,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    gap: 4,
  },
  tabBtnActive: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  tabIcon: {
    fontSize: 16,
  },
  tabBtnText: {
    fontSize: 10,
    fontWeight: '600',
    color: colors.textSecondary,
    textAlign: 'center',
  },
  tabBtnTextActive: {
    color: 'white',
    fontWeight: '700',
  },
  uploadBox: {
    height: 120,
    backgroundColor: colors.card,
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: colors.border,
    borderStyle: 'dashed',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 16,
  },
  photoPickerActions: {
    gap: 10,
  },
  takePhotoBtn: {
    alignItems: 'center',
    paddingVertical: 12,
    borderRadius: 12,
    backgroundColor: colors.primaryLight,
    borderWidth: 1,
    borderColor: colors.primary,
  },
  takePhotoText: {
    color: colors.primary,
    fontSize: 13,
    fontWeight: '700',
  },
  uploadTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  uploadSub: {
    fontSize: 11,
    color: colors.textSecondary,
    textAlign: 'center',
  },
  fileSelectedCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.card,
    borderRadius: 14,
    padding: 12,
    borderWidth: 1.5,
    borderColor: colors.success,
    gap: 12,
  },
  photoSelectedCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.card,
    borderRadius: 14,
    padding: 12,
    borderWidth: 1.5,
    borderColor: colors.primary,
    gap: 12,
  },
  fileIconBox: {
    width: 44,
    height: 44,
    borderRadius: 10,
    backgroundColor: colors.successLight,
    justifyContent: 'center',
    alignItems: 'center',
  },
  photoIconBox: {
    width: 44,
    height: 44,
    borderRadius: 10,
    backgroundColor: colors.primaryLight,
    justifyContent: 'center',
    alignItems: 'center',
  },
  fileNameText: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  fileSizeText: {
    fontSize: 11,
    color: colors.textSecondary,
    marginTop: 2,
  },
  fileChangeBtn: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    backgroundColor: colors.border,
  },
  fileChangeBtnText: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  quizToggleBox: {
    flexDirection: 'row',
    backgroundColor: colors.card,
    borderRadius: 14,
    padding: 12,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    gap: 10,
  },
  quizToggleIcon: {
    justifyContent: 'center',
    alignItems: 'center',
  },
  quizToggleTitle: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  quizToggleSub: {
    fontSize: 10,
    color: colors.textSecondary,
    marginTop: 2,
    lineHeight: 14,
  },
  processBtn: {
    height: 52,
    backgroundColor: colors.primary,
    borderRadius: 16,
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: colors.primaryDark,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 1,
    shadowRadius: 0,
    elevation: 3,
    marginTop: 4,
  },
  processBtnText: {
    color: 'white',
    fontSize: 15,
    fontWeight: '800',
  },
  aiInfoBox: {
    backgroundColor: colors.primaryLight,
    padding: 12,
    borderRadius: 14,
  },
  aiInfoText: {
    fontSize: 11,
    color: colors.primary,
    lineHeight: 16,
    textAlign: 'center',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'center',
    paddingHorizontal: 20,
  },
  modalCard: {
    backgroundColor: colors.card,
    borderRadius: 20,
    padding: 20,
  },
  modalTitle: {
    fontSize: 17,
    fontWeight: '800',
    color: colors.textPrimary,
  },
  modalSubtitle: {
    fontSize: 12,
    color: colors.textSecondary,
    marginTop: 4,
    lineHeight: 16,
  },
  modalInputLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.textPrimary,
    marginBottom: 4,
  },
  modalInput: {
    backgroundColor: colors.background,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 13,
    color: colors.textPrimary,
  },
  modalBtnRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 8,
  },
  modalCancelBtn: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 12,
    backgroundColor: colors.background,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: colors.border,
  },
  modalCancelBtnText: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.textSecondary,
  },
  modalSubmitBtn: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 12,
    backgroundColor: colors.primary,
    alignItems: 'center',
  },
  modalSubmitBtnText: {
    fontSize: 13,
    fontWeight: '700',
    color: 'white',
  },
});
