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
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { MateriContext } from '../context/MateriContext';
import { colors } from '../theme/colors';

export default function MateriScreen({ navigation }) {
  const { folders, createFolder, toggleFavorite } = useContext(MateriContext);

  const [search, setSearch] = useState('');
  const [activeTab, setActiveTab] = useState('Semua');
  const [modalVisible, setModalVisible] = useState(false);
  const [newFolderName, setNewFolderName] = useState('');
  const [newFolderDesc, setNewFolderDesc] = useState('');

  const handleCreateFolder = async () => {
    if (!newFolderName.trim()) {
      Alert.alert('Perhatian', 'Nama folder materi wajib diisi');
      return;
    }

    const created = await createFolder(newFolderName, newFolderDesc);
    setNewFolderName('');
    setNewFolderDesc('');
    setModalVisible(false);
    Alert.alert('Sukses 🎉', `Folder "${created.title}" berhasil dibuat dan siap diisi catatan AI!`);
  };

  // 1. Filter berdasarkan pencarian & tab aktif (Semua, Terbaru, Favorit)
  let filteredFolders = folders.filter((folder) => {
    const matchesSearch =
      folder.title.toLowerCase().includes(search.toLowerCase()) ||
      folder.desc.toLowerCase().includes(search.toLowerCase());
    if (!matchesSearch) return false;

    if (activeTab === 'Favorit') {
      return Boolean(folder.isFavorite);
    }
    return true;
  });

  // 2. Jika tab 'Terbaru', urutkan berdasarkan waktu pembuatan terbaru (Newest First)
  if (activeTab === 'Terbaru') {
    filteredFolders = [...filteredFolders].sort(
      (a, b) => (b.createdAt || 0) - (a.createdAt || 0)
    );
  }

  const totalCatatan = folders.reduce((sum, f) => sum + (f.catatanList?.length || 0), 0);

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        
        {/* Header Title */}
        <View style={styles.headerRow}>
          <View>
            <Text style={styles.headerTitle}>Ruang belajarmu 📚</Text>
            <Text style={styles.headerSubtitle}>
              {folders.length} mata kuliah · {totalCatatan} catatan AI
            </Text>
          </View>
        </View>

        {/* Input Search */}
        <View style={styles.searchBox}>
          <Text style={styles.searchIcon}>🔍</Text>
          <TextInput
            style={styles.searchInput}
            placeholder="Cari materi atau catatan..."
            placeholderTextColor={colors.textSecondary}
            value={search}
            onChangeText={setSearch}
          />
        </View>

        {/* Action Buttons Row: Impor Catatan & Buat Folder */}
        <View style={styles.actionButtonsRow}>
          <TouchableOpacity
            style={styles.importQuickBtn}
            onPress={() => navigation.navigate('ImporMateri')}
          >
            <Text style={styles.importQuickBtnText}>➕ Impor Catatan AI</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.createFolderMiniBtn}
            onPress={() => setModalVisible(true)}
          >
            <Text style={styles.createFolderMiniBtnText}>📁 Folder Baru</Text>
          </TouchableOpacity>
        </View>

        {/* Filter Pills */}
        <View style={styles.filterRow}>
          {['Semua', 'Terbaru', 'Favorit'].map((tab) => {
            const isActive = activeTab === tab;
            return (
              <TouchableOpacity
                key={tab}
                style={[styles.filterPill, isActive && styles.filterPillActive]}
                onPress={() => setActiveTab(tab)}
              >
                <Text style={[styles.filterPillText, isActive && styles.filterPillTextActive]}>
                  {tab === 'Favorit' ? '⭐ ' : ''}{tab}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        {/* Folder Header */}
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Folder mata kuliah ({filteredFolders.length})</Text>
          <TouchableOpacity onPress={() => setModalVisible(true)}>
            <Text style={styles.sortText}>+ Buat Baru</Text>
          </TouchableOpacity>
        </View>

        {/* Folder Cards List */}
        <View style={styles.folderList}>
          {filteredFolders.length === 0 ? (
            <View style={styles.emptyFolderBox}>
              <Text style={styles.emptyFolderIcon}>
                {activeTab === 'Favorit' ? '⭐' : activeTab === 'Terbaru' ? '✨' : '📂'}
              </Text>
              <Text style={styles.emptyFolderTitle}>
                {activeTab === 'Favorit'
                  ? 'Belum Ada Folder Favorit'
                  : activeTab === 'Terbaru'
                  ? 'Belum Ada Folder Terbaru'
                  : 'Belum Ada Folder Materi'}
              </Text>
              <Text style={styles.emptyFolderSub}>
                {activeTab === 'Favorit'
                  ? 'Ketuk ikon bintang (⭐) pada folder materi untuk menyematkannya ke daftar favoritmu.'
                  : 'Mulai dari nol dengan membuat folder materi baru untuk mengelompokkan catatan AI.'}
              </Text>
              {activeTab !== 'Favorit' && (
                <TouchableOpacity
                  style={styles.btnEmptyCreate}
                  onPress={() => setModalVisible(true)}
                >
                  <Text style={styles.btnEmptyCreateText}>+ Buat Folder Baru</Text>
                </TouchableOpacity>
              )}
            </View>
          ) : (
            filteredFolders.map((folder) => {
              const catatanCount = folder.catatanList?.length || 0;
              const isFav = Boolean(folder.isFavorite);
              return (
                <TouchableOpacity
                  key={folder.id}
                  style={styles.folderCard}
                  onPress={() => {
                    const defaultCatatan = folder.catatanList?.[0] || {
                      judul: `Catatan ${folder.title}`,
                      mataKuliah: folder.title,
                      tanggal: 'Hari ini',
                      rangkuman: [
                        { poinUtama: 'Belum Ada Catatan', detail: 'Ketuk tombol "+ Impor Catatan AI" untuk merangkum materi perkuliahan dengan Gemini AI.' },
                      ],
                      roadmap: [
                        { step: 1, title: 'Mulai Belajar', detail: 'Impor materi teks atau file dokumen.' },
                      ],
                      kuis: [],
                      flashcard: [],
                    };

                    navigation.navigate('DetailCatatan', {
                      folder,
                      materiData: defaultCatatan,
                    });
                  }}
                >
                  <View style={[styles.folderIconBox, { backgroundColor: folder.bgColor || colors.primaryLight }]}>
                    <Text style={{ fontSize: 24 }}>{folder.icon || '📁'}</Text>
                  </View>
                  <View style={styles.folderInfo}>
                    <Text style={styles.folderTitle} numberOfLines={1}>{folder.title}</Text>
                    <Text style={styles.folderDesc} numberOfLines={1}>{folder.desc}</Text>
                    <Text style={styles.folderCount}>{catatanCount} catatan</Text>
                  </View>

                  {/* Actions Row inside Folder */}
                  <View style={styles.folderCardActions}>
                    {/* Tombol Tambahkan ke Favorit */}
                    <TouchableOpacity
                      style={[styles.btnFavoriteMini, isFav && styles.btnFavoriteMiniActive]}
                      onPress={() => toggleFavorite(folder.id)}
                      activeOpacity={0.7}
                    >
                      <Text style={styles.btnFavoriteMiniText}>
                        {isFav ? '⭐' : '☆'}
                      </Text>
                    </TouchableOpacity>

                    {/* Quick Add Note Button inside Folder */}
                    <TouchableOpacity
                      style={styles.btnAddNoteMini}
                      onPress={() => navigation.navigate('ImporMateri', { defaultFolder: folder.title })}
                    >
                      <Text style={styles.btnAddNoteMiniText}>+ Catatan</Text>
                    </TouchableOpacity>
                  </View>
                </TouchableOpacity>
              );
            })
          )}
        </View>

        {/* Info Box Tips */}
        <View style={styles.infoBox}>
          <Text style={styles.infoIcon}>💡</Text>
          <Text style={styles.infoText}>
            Satu folder, satu mata kuliah. Setiap kali kamu impor catatan, sistem akan menyimpannya ke folder yang dipilih.
          </Text>
        </View>

      </ScrollView>

      {/* Modal Dialog Buat Folder Baru */}
      <Modal
        animationType="slide"
        transparent={true}
        visible={modalVisible}
        onRequestClose={() => setModalVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>Buat Folder Materi Baru 📁</Text>
            <Text style={styles.modalSubtitle}>
              Simpan mata kuliah ke tabel MATERI untuk mengelompokkan catatan AI.
            </Text>

            <View style={styles.modalInputGroup}>
              <Text style={styles.modalLabel}>Nama Materi / Mata Kuliah</Text>
              <TextInput
                style={styles.modalInput}
                placeholder="Contoh: Kecerdasan Buatan"
                placeholderTextColor={colors.textSecondary}
                value={newFolderName}
                onChangeText={setNewFolderName}
              />
            </View>

            <View style={styles.modalInputGroup}>
              <Text style={styles.modalLabel}>Deskripsi Singkat</Text>
              <TextInput
                style={[styles.modalInput, styles.modalTextArea]}
                placeholder="Contoh: Machine Learning, Neural Network & NLP"
                placeholderTextColor={colors.textSecondary}
                value={newFolderDesc}
                onChangeText={setNewFolderDesc}
                multiline
                numberOfLines={3}
              />
            </View>

            <View style={styles.modalActions}>
              <TouchableOpacity
                style={styles.modalBtnCancel}
                onPress={() => {
                  setNewFolderName('');
                  setNewFolderDesc('');
                  setModalVisible(false);
                }}
              >
                <Text style={styles.modalBtnCancelText}>Batal</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.modalBtnSave}
                onPress={handleCreateFolder}
              >
                <Text style={styles.modalBtnSaveText}>Simpan Folder</Text>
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
  headerSubtitle: {
    fontSize: 12,
    color: colors.textSecondary,
  },
  searchBox: {
    height: 50,
    backgroundColor: colors.card,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  searchIcon: {
    fontSize: 14,
  },
  searchInput: {
    flex: 1,
    fontSize: 13,
    color: colors.textPrimary,
  },
  filterRow: {
    flexDirection: 'row',
    gap: 8,
  },
  filterPill: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 100,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
  },
  filterPillActive: {
    backgroundColor: colors.primaryLight,
    borderColor: colors.primaryLight,
  },
  filterPillText: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.textSecondary,
  },
  filterPillTextActive: {
    color: colors.primary,
  },
  sectionHeader: {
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
  sortText: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.primary,
  },
  folderList: {
    gap: 12,
  },
  folderCard: {
    backgroundColor: colors.card,
    borderRadius: 20,
    padding: 16,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    borderWidth: 1,
    borderColor: colors.border,
  },
  folderIconBox: {
    width: 50,
    height: 50,
    borderRadius: 16,
    justifyContent: 'center',
    alignItems: 'center',
  },
  folderInfo: {
    flex: 1,
    gap: 3,
  },
  folderTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  folderDesc: {
    fontSize: 11,
    color: colors.textSecondary,
  },
  folderCount: {
    fontSize: 11,
    fontWeight: '600',
    color: colors.primary,
    marginTop: 2,
  },
  chevron: {
    fontSize: 20,
    color: colors.textSecondary,
    fontWeight: '300',
  },
  createFolderBtn: {
    height: 50,
    backgroundColor: colors.primary,
    borderRadius: 16,
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: colors.primaryDark,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 1,
    shadowRadius: 0,
    elevation: 3,
  },
  createFolderBtnText: {
    color: 'white',
    fontSize: 14,
    fontWeight: '700',
  },
  actionButtonsRow: {
    flexDirection: 'row',
    gap: 10,
  },
  importQuickBtn: {
    flex: 1.2,
    height: 46,
    backgroundColor: colors.primary,
    borderRadius: 14,
    justifyContent: 'center',
    alignItems: 'center',
  },
  importQuickBtnText: {
    color: 'white',
    fontSize: 13,
    fontWeight: '700',
  },
  createFolderMiniBtn: {
    flex: 1,
    height: 46,
    backgroundColor: colors.card,
    borderRadius: 14,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: colors.border,
  },
  createFolderMiniBtnText: {
    color: colors.textPrimary,
    fontSize: 13,
    fontWeight: '700',
  },
  btnAddNoteMini: {
    backgroundColor: colors.primaryLight,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: colors.primaryBorder,
  },
  btnAddNoteMiniText: {
    fontSize: 11,
    fontWeight: '800',
    color: colors.primary,
  },
  folderCardActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  btnFavoriteMini: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: colors.background,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: colors.border,
  },
  btnFavoriteMiniActive: {
    backgroundColor: '#FEF9C3',
    borderColor: '#FACC15',
  },
  btnFavoriteMiniText: {
    fontSize: 16,
  },
  emptyFolderBox: {
    backgroundColor: colors.card,
    borderRadius: 20,
    padding: 30,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: colors.border,
    borderStyle: 'dashed',
    gap: 8,
    marginTop: 8,
  },
  emptyFolderIcon: {
    fontSize: 36,
  },
  emptyFolderTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: colors.textPrimary,
    textAlign: 'center',
  },
  emptyFolderSub: {
    fontSize: 12,
    color: colors.textSecondary,
    textAlign: 'center',
    lineHeight: 18,
    maxWidth: 280,
  },
  btnEmptyCreate: {
    backgroundColor: colors.primary,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 12,
    marginTop: 8,
  },
  btnEmptyCreateText: {
    color: 'white',
    fontSize: 13,
    fontWeight: '700',
  },
  infoBox: {
    backgroundColor: colors.primaryLight,
    borderRadius: 16,
    padding: 14,
    flexDirection: 'row',
    gap: 10,
    alignItems: 'center',
  },
  infoIcon: {
    fontSize: 16,
  },
  infoText: {
    flex: 1,
    fontSize: 11,
    color: colors.primary,
    lineHeight: 16,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.6)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  modalContent: {
    backgroundColor: colors.card,
    borderRadius: 24,
    padding: 24,
    width: '100%',
    gap: 14,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 10,
    elevation: 8,
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: colors.textPrimary,
  },
  modalSubtitle: {
    fontSize: 12,
    color: colors.textSecondary,
    lineHeight: 17,
  },
  modalInputGroup: {
    gap: 6,
  },
  modalLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  modalInput: {
    backgroundColor: colors.background,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 14,
    paddingHorizontal: 14,
    height: 48,
    fontSize: 13,
    color: colors.textPrimary,
  },
  modalTextArea: {
    height: 80,
    textAlignVertical: 'top',
    paddingTop: 12,
  },
  modalActions: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 6,
  },
  modalBtnCancel: {
    flex: 1,
    height: 48,
    borderRadius: 14,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#F1F5F9',
  },
  modalBtnCancelText: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.textSecondary,
  },
  modalBtnSave: {
    flex: 1,
    height: 48,
    borderRadius: 14,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: colors.primary,
  },
  modalBtnSaveText: {
    fontSize: 14,
    fontWeight: '700',
    color: 'white',
  },
});