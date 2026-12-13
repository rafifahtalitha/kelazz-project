import React, { createContext, useState, useEffect } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import apiClient from '../api/client';
import { colors } from '../theme/colors';

export const MateriContext = createContext();

const STORAGE_KEY = 'kelazz_materi_folders_v2';

// Inisialisasi awal bersih dari nol tanpa data dummy
const DEFAULT_FOLDERS = [];

export const MateriProvider = ({ children }) => {
  const [folders, setFolders] = useState(DEFAULT_FOLDERS);
  const [isLoaded, setIsLoaded] = useState(false);

  // Load from local storage and clean any old dummy data
  useEffect(() => {
    const loadPersisted = async () => {
      try {
        const raw = await AsyncStorage.getItem(STORAGE_KEY);
        if (raw) {
          const parsed = JSON.parse(raw);
          if (Array.isArray(parsed)) {
            // Bersihkan data dummy lama (f1, f2, f3, f4) jika masih tersimpan di cache
            const cleanFolders = parsed
              .filter((f) => !['f1', 'f2', 'f3', 'f4'].includes(f.id))
              .map((f) => ({
                ...f,
                isFavorite: Boolean(f.isFavorite),
                createdAt: f.createdAt || Date.now(),
              }));

            setFolders(cleanFolders);
            await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(cleanFolders));
          }
        }
      } catch (err) {
        console.warn('Gagal memuat folder dari AsyncStorage:', err);
      } finally {
        setIsLoaded(true);
      }
    };
    loadPersisted();
  }, []);

  // Save changes to storage
  const saveFolders = async (newFolders) => {
    setFolders(newFolders);
    try {
      await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(newFolders));
    } catch (err) {
      console.warn('Gagal menyimpan folder ke AsyncStorage:', err);
    }
  };

  // 1. Buat Folder Materi Baru (tabel MATERI)
  const createFolder = async (title, desc) => {
    let resolvedId = `f_${Date.now()}`;
    try {
      const res = await apiClient.post('/api/materi', {
        nama_materi: title.trim(),
        deskripsi: desc?.trim() || '',
        is_favorite: false,
      });
      if (res.data?.materi?.id_materi) {
        resolvedId = res.data.materi.id_materi;
      }
    } catch (err) {
      // offline / fallback ke ID lokal
    }

    const newFolder = {
      id: resolvedId,
      title: title.trim(),
      desc: desc?.trim() || 'Folder materi kuliah',
      icon: '📁',
      bgColor: colors.primaryLight,
      iconColor: colors.primary,
      isFavorite: false,
      createdAt: Date.now(),
      catatanList: [],
    };

    const updated = [newFolder, ...folders];
    await saveFolders(updated);

    return newFolder;
  };

  // 1b. Toggle Favorit Folder Materi
  const toggleFavorite = async (folderId) => {
    let targetStatus = false;
    const updated = folders.map((f) => {
      if (f.id === folderId) {
        targetStatus = !f.isFavorite;
        return { ...f, isFavorite: targetStatus };
      }
      return f;
    });

    await saveFolders(updated);

    try {
      await apiClient.patch(`/api/materi/${folderId}/favorite`, {
        is_favorite: targetStatus,
      });
    } catch (err) {
      // offline / demo
    }

    return targetStatus;
  };

  // 2. Tambah Catatan Baru ke Folder Materi Target (tabel CATATAN & BUTIR_SOAL)
  const addCatatan = async (folderTitleOrId, newCatatan) => {
    let createdCatatan = null;
    let targetFolderFound = false;

    const folderExists = folders.some(
      (f) => f.id === folderTitleOrId || f.title.toLowerCase() === (folderTitleOrId || '').toLowerCase()
    );

    let workingFolders = [...folders];
    if (!folderExists && folders.length === 0) {
      const newF = {
        id: `f_${Date.now()}`,
        title: folderTitleOrId || 'Materi Umum',
        desc: 'Folder materi kuliah',
        icon: '📁',
        bgColor: colors.primaryLight,
        iconColor: colors.primary,
        catatanList: [],
      };
      workingFolders = [newF];
    }

    const updated = workingFolders.map((f) => {
      const isMatch = f.id === folderTitleOrId || f.title.toLowerCase() === (folderTitleOrId || '').toLowerCase();
      if (isMatch || (!targetFolderFound && !folderExists && f === workingFolders[0])) {
        targetFolderFound = true;
        const existingCatatan = f.catatanList || [];
        const noteId = `c_${Date.now()}`;
        const noteJudul = newCatatan.judul || 'Catatan Kuliah Baru';

        const fullCatatan = {
          id: noteId,
          judul: noteJudul,
          mataKuliah: f.title,
          tanggal: 'Hari ini',
          sumber: newCatatan.sumber || 'Teks Catatan',
          isi_catatan: newCatatan.kontenTeks || newCatatan.isi_catatan || '',
          rangkuman: newCatatan.rangkuman || [
            {
              poinUtama: `Konsep Utama: ${noteJudul}`,
              detail: newCatatan.kontenTeks
                ? `Ringkasan Gemini AI: ${newCatatan.kontenTeks.substring(0, 160)}...`
                : 'Materi telah diekstrak dan disederhanakan oleh Gemini AI agar mudah dipahami mahasiswa.',
            },
            {
              poinUtama: 'Poin Kunci & Karakteristik Penting',
              detail: 'Mencakup definisi fundamental, komponen pembentuk sistem, dan alur kerja utama.',
            },
            {
              poinUtama: 'Penerapan Praktis & Contoh Kasus',
              detail: 'Diterapkan dalam pemecahan masalah nyata pada proyek perkuliahan dan pengembangan aplikasi.',
            },
          ],
          roadmap: newCatatan.roadmap || [
            {
              id: `${noteId}_step_1`,
              step: 1,
              title: `Dasar Teori & Konsep ${noteJudul}`,
              detail: 'Memahami definisi, terminologi penting, dan fondasi konseptual.',
            },
            {
              id: `${noteId}_step_2`,
              step: 2,
              title: 'Implementasi & Alur Teknis',
              detail: 'Menerapkan logika dalam sintaks kode atau diagram alur arsitektur.',
            },
            {
              id: `${noteId}_step_3`,
              step: 3,
              title: 'Evaluasi & Studi Kasus Mendalam',
              detail: 'Menguji performa, menangani edge cases, dan memvalidasi hasil belajar.',
            },
          ],
          kuis: Array.isArray(newCatatan.kuis) ? newCatatan.kuis : [],
          kuisAttemptToken: newCatatan.kuisAttemptToken || null,
          flashcard: newCatatan.flashcard || [
            { q: `Definisi utama ${noteJudul}?`, a: `Merupakan topik esensial dalam ${f.title} untuk meningkatkan efisiensi dan kualitas perancangan.` },
            { q: `Prinsip penting yang harus diingat?`, a: 'Pemisahan tanggung jawab kode (separation of concerns) dan kejelasan struktur.' },
          ],
        };

        createdCatatan = fullCatatan;
        return {
          ...f,
          catatanList: [fullCatatan, ...existingCatatan],
        };
      }
      return f;
    });

    await saveFolders(updated);
    return createdCatatan;
  };

  // 2b. Perbarui isi catatan yang sudah tersimpan (misal setelah generate kuis/ringkasan)
  const updateCatatan = async (catatanId, patch) => {
    let updatedNote = null;
    const updatedFolders = folders.map((f) => ({
      ...f,
      catatanList: (f.catatanList || []).map((c) => {
        if (c.id === catatanId) {
          updatedNote = { ...c, ...patch };
          return updatedNote;
        }
        return c;
      }),
    }));
    await saveFolders(updatedFolders);
    return updatedNote;
  };

  // 3. Dapatkan seluruh catatan untuk Kuis Arena & Live Quiz
  const getAllCatatan = () => {
    const list = [];
    folders.forEach((f) => {
      (f.catatanList || []).forEach((c) => {
        list.push({
          ...c,
          folderId: f.id,
          folderTitle: f.title,
          folderIcon: f.icon,
          folderColor: f.bgColor,
        });
      });
    });
    return list;
  };

  return (
    <MateriContext.Provider
      value={{
        folders,
        isLoaded,
        createFolder,
        addCatatan,
        updateCatatan,
        getAllCatatan,
        toggleFavorite,
      }}
    >
      {children}
    </MateriContext.Provider>
  );
};

