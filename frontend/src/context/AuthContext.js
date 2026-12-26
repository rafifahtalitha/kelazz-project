import React, { createContext, useState, useEffect, useRef } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import apiClient, { setUnauthorizedHandler } from '../api/client';
import { daftarkanPushToken } from '../utils/notificationHelper';

export const AuthContext = createContext();

const STORAGE_USER_DATA = 'userData';
const STORAGE_USER_TOKEN = 'userToken';
const LEGACY_DEMO_TOKEN = 'demo-token-active';
const STORAGE_QUIZ_HISTORY = 'kelazz_quiz_history_v1';
const STORAGE_ROADMAP_STEPS = 'kelazz_roadmap_steps_v1';
const STORAGE_ACTIVE_DAYS = 'kelazz_active_days_v1';
const STORAGE_DAILY_STUDY_TIME = 'kelazz_daily_study_time_v1';

// Helper Tanggal YYYY-MM-DD
export const getTodayDateString = () => {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

export const getDifferenceInDays = (dateStr1, dateStr2) => {
  const d1 = new Date(dateStr1);
  const d2 = new Date(dateStr2);
  const diffTime = d2.getTime() - d1.getTime();
  return Math.round(diffTime / (1000 * 3600 * 24));
};

// Logika Pembaruan Streak Harian Otomatis Real-time Saat Aplikasi Dibuka
export const processDailyStreak = (user) => {
  if (!user) return user;
  const todayStr = getTodayDateString();
  const lastActive = user.tanggal_terakhir_aktif;
  let currentStreak = Number(user.streak_harian) || 1;

  if (!lastActive) {
    // Pengguna baru pertama kali membuka aplikasi hari ini
    return {
      ...user,
      streak_harian: Math.max(1, currentStreak),
      tanggal_terakhir_aktif: todayStr,
      last_xp_date: user.last_xp_date || todayStr,
    };
  }

  if (lastActive === todayStr) {
    // Sudah dibuka hari ini, streak terjaga
    return {
      ...user,
      streak_harian: Math.max(1, currentStreak),
      tanggal_terakhir_aktif: todayStr,
    };
  }

  const diffDays = getDifferenceInDays(lastActive, todayStr);
  if (diffDays === 1) {
    // Berturut-turut (kemarin aktif, hari ini membuka aplikasi) -> Streak bertambah +1!
    currentStreak += 1;
  } else if (diffDays > 1) {
    // Terlewat lebih dari 1 hari -> Mulai streak baru (1 hari)
    currentStreak = 1;
  }

  return {
    ...user,
    streak_harian: currentStreak,
    tanggal_terakhir_aktif: todayStr,
  };
};

// Perhitungan Level Dinamis (Setiap 200 XP = 1 Level)
export const getLevelInfo = (xp) => {
  const total = Number(xp) || 0;
  const XP_PER_LEVEL = 200;
  const level = Math.floor(total / XP_PER_LEVEL) + 1;
  const currentLevelProgress = total % XP_PER_LEVEL;
  const percent = Math.min(100, Math.round((currentLevelProgress / XP_PER_LEVEL) * 100));

  const titles = [
    'Pemula Penasaran',
    'Pembaca Tekun',
    'Penjelajah Konsep',
    'Penguji Materi',
    'Penjelajah Ilmu',
    'Pakar Diskusi',
    'Master Akademik',
    'Grandmaster Kelazz',
  ];
  const title = titles[Math.min(level - 1, titles.length - 1)];

  return {
    level,
    title,
    currentLevelProgress,
    maxLevelXP: XP_PER_LEVEL,
    percent,
    xpNeeded: XP_PER_LEVEL - currentLevelProgress,
  };
};

const DEFAULT_QUIZ_HISTORY = [];

export const AuthProvider = ({ children }) => {
  const [isLoading, setIsLoading] = useState(true);
  const [userToken, setUserToken] = useState(null);
  const [userData, setUserData] = useState(null);
  const [quizHistory, setQuizHistory] = useState(DEFAULT_QUIZ_HISTORY);
  const [completedRoadmapSteps, setCompletedRoadmapSteps] = useState({});
  const [activeDaysMap, setActiveDaysMap] = useState({});
  const [todayStudySeconds, setTodayStudySeconds] = useState(0);
  const isHandlingUnauthorizedRef = useRef(false);

  const clearExpiredSession = async () => {
    if (isHandlingUnauthorizedRef.current) return;
    isHandlingUnauthorizedRef.current = true;
    try {
      await AsyncStorage.removeItem(STORAGE_USER_TOKEN);
      await AsyncStorage.removeItem(STORAGE_USER_DATA);
      setUserToken(null);
      setUserData(null);
    } finally {
      isHandlingUnauthorizedRef.current = false;
    }
  };

  useEffect(() => {
    setUnauthorizedHandler(() => {
      clearExpiredSession();
    });
    return () => setUnauthorizedHandler(null);
  }, []);

  // Timer Real-Time Belajar / Menggunakan Aplikasi
  useEffect(() => {
    let intervalId = null;
    const today = getTodayDateString();

    // Muat detik belajar hari ini dari penyimpanan lokal
    AsyncStorage.getItem(`${STORAGE_DAILY_STUDY_TIME}_${today}`).then((val) => {
      if (val) {
        setTodayStudySeconds(Number(val) || 0);
      }
    });

    // Setiap 1 detik, tambahkan 1 detik jika user sedang aktif
    intervalId = setInterval(() => {
      setTodayStudySeconds((prev) => {
        const next = prev + 1;
        // Simpan setiap 10 detik agar hemat storage
        if (next % 10 === 0) {
          AsyncStorage.setItem(`${STORAGE_DAILY_STUDY_TIME}_${today}`, String(next)).catch(() => { });
        }
        return next;
      });
    }, 1000);

    return () => {
      if (intervalId) clearInterval(intervalId);
    };
  }, []);

  const fetchStreakCalendar = async () => {
    try {
      const res = await apiClient.get('/api/kuis/streak-calendar');
      if (res.data && Array.isArray(res.data.hari_aktif)) {
        const map = {};
        res.data.hari_aktif.forEach((item) => {
          map[item.tanggal] = {
            total_xp: item.total_xp,
            total_aktivitas: item.total_aktivitas,
          };
        });
        setActiveDaysMap(map);
        await AsyncStorage.setItem(STORAGE_ACTIVE_DAYS, JSON.stringify(map)).catch(() => { });
        return res.data;
      }
    } catch (err) {
      // offline / local fallback
    }
    return null;
  };

  const isLogged = async () => {
    try {
      setIsLoading(true);
      const token = await AsyncStorage.getItem(STORAGE_USER_TOKEN);
      const user = await AsyncStorage.getItem(STORAGE_USER_DATA);
      const historyRaw = await AsyncStorage.getItem(STORAGE_QUIZ_HISTORY);
      const roadmapRaw = await AsyncStorage.getItem(STORAGE_ROADMAP_STEPS);
      const activeDaysRaw = await AsyncStorage.getItem(STORAGE_ACTIVE_DAYS);

      if (activeDaysRaw) {
        try {
          setActiveDaysMap(JSON.parse(activeDaysRaw));
        } catch (e) { }
      }

      const storedUser = user ? JSON.parse(user) : null;
      const isDemoSession = token === LEGACY_DEMO_TOKEN || storedUser?.id_pengguna === 'demo-user-123';
      const activeToken = isDemoSession ? null : token;
      if (isDemoSession) {
        await AsyncStorage.removeItem(STORAGE_USER_TOKEN);
        await AsyncStorage.removeItem(STORAGE_USER_DATA);
      }

      if (activeToken) {
        let tokenValid = true;
        try {
          await apiClient.get('/api/auth/me', {
            headers: { Authorization: `Bearer ${activeToken}` },
            timeout: 5000,
          });
        } catch (authErr) {
          if (authErr.response?.status === 401) {
            tokenValid = false;
            await AsyncStorage.removeItem(STORAGE_USER_TOKEN);
            await AsyncStorage.removeItem(STORAGE_USER_DATA);
          }
        }

        if (tokenValid) {
          setUserToken(activeToken);
          if (storedUser) {
            const userWithStreak = processDailyStreak(storedUser);
            setUserData(userWithStreak);
            await AsyncStorage.setItem(STORAGE_USER_DATA, JSON.stringify(userWithStreak)).catch(() => { });
          }
          // Sync kalender streak real-time dari backend
          fetchStreakCalendar().catch(() => { });
        }
      }

      if (historyRaw) {
        const parsedHistory = JSON.parse(historyRaw);
        // Bersihkan data dummy lama jika ada (qh_1 sampai qh_4)
        if (Array.isArray(parsedHistory)) {
          const cleanHistory = parsedHistory.filter(
            (h) => !['qh_1', 'qh_2', 'qh_3', 'qh_4'].includes(h.id)
          );
          setQuizHistory(cleanHistory);
          await AsyncStorage.setItem(STORAGE_QUIZ_HISTORY, JSON.stringify(cleanHistory)).catch(() => { });
        }
      }

      if (roadmapRaw) {
        setCompletedRoadmapSteps(JSON.parse(roadmapRaw));
      }
    } catch (e) {
      console.log('Error restore session:', e);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    isLogged();
  }, []);

  // Daftarkan push token & muat kalender streak saat login / sesi dipulihkan
  useEffect(() => {
    if (userToken) {
      fetchStreakCalendar().catch(() => { });
      daftarkanPushToken().catch((err) => {
        console.log('[AuthContext] Push token auto-register skipped/failed:', err?.message);
      });
    }
  }, [userToken]);

  const register = async (nama, email, password, bio) => {
    try {
      const response = await apiClient.post('/api/auth/register', { nama, email, password, bio });
      return { success: true, data: response.data };
    } catch (error) {
      console.log('Error Register Detail:', error.response?.data || error.message);
      const message =
        error.response?.data?.pesan ||
        error.response?.data?.message ||
        'Gagal mendaftar akun baru';
      return { success: false, message };
    }
  };

  const login = async (email, password) => {
    setIsLoading(true);
    try {
      const response = await apiClient.post('/api/auth/login', { email, password });
      const { token, user } = response.data;

      setUserToken(token);
      setUserData(user);

      await AsyncStorage.setItem(STORAGE_USER_TOKEN, token);
      await AsyncStorage.setItem(STORAGE_USER_DATA, JSON.stringify(user));

      setIsLoading(false);
      return { success: true };
    } catch (error) {
      setIsLoading(false);
      console.log('Error Login Detail:', error.response?.data || error.message);
      const message =
        error.response?.data?.pesan ||
        error.response?.data?.message ||
        'Email atau password salah';
      return { success: false, message };
    }
  };

  const logout = async () => {
    setIsLoading(true);
    setUserToken(null);
    setUserData(null);
    await AsyncStorage.removeItem(STORAGE_USER_TOKEN);
    await AsyncStorage.removeItem(STORAGE_USER_DATA);
    setIsLoading(false);
  };

  // 1. Tambah XP Real-time and update streak
  const addXP = async (amount, keterangan) => {
    const numericAmount = Number(amount) || 0;
    if (numericAmount <= 0) return;

    setUserData((prev) => {
      const current = prev || {
        id_pengguna: 'user-default',
        nama_pengguna: 'Mahasiswa',
        email: 'user@kelazz.app',
        total_xp: 0,
        streak_harian: 1,
        bio: 'Mahasiswa Aktif • Semester 3',
        avatar: '👨‍🎓',
      };
      const xpUpdated = {
        ...current,
        total_xp: (Number(current.total_xp) || 0) + numericAmount,
      };
      const finalUser = processDailyStreak(xpUpdated);
      AsyncStorage.setItem(STORAGE_USER_DATA, JSON.stringify(finalUser)).catch(() => { });
      return finalUser;
    });

    // Catat tanggal aktif pengumpulan XP ke kalender
    const todayStr = getTodayDateString();
    setActiveDaysMap((prev) => {
      const previousDay = prev[todayStr];
      const previousXP = typeof previousDay === 'number'
        ? previousDay
        : (Number(previousDay?.total_xp) || 0);
      const updated = {
        ...prev,
        [todayStr]: {
          total_xp: previousXP + numericAmount,
          total_aktivitas: (typeof previousDay === 'object'
            ? (Number(previousDay?.total_aktivitas) || 0)
            : 0) + 1,
        },
      };
      AsyncStorage.setItem(STORAGE_ACTIVE_DAYS, JSON.stringify(updated)).catch(() => { });
      return updated;
    });

  };

  // 2. Tambah Streak Harian
  const incrementStreak = async () => {
    setUserData((prev) => {
      const current = prev || {
        id_pengguna: 'user-default',
        nama_pengguna: 'Mahasiswa',
        email: 'user@kelazz.app',
        total_xp: 0,
        streak_harian: 1,
        bio: 'Mahasiswa Aktif • Semester 3',
        avatar: '👨‍🎓',
      };
      const updated = {
        ...current,
        streak_harian: (Number(current.streak_harian) || 0) + 1,
      };
      AsyncStorage.setItem(STORAGE_USER_DATA, JSON.stringify(updated)).catch(() => { });
      return updated;
    });
  };

  // 3. Catat Percobaan Kuis Mandiri / Live (Update Akurasi & History)
  const recordQuizAttempt = async (attempt) => {
    const now = new Date();
    const jam = String(now.getHours()).padStart(2, '0');
    const menit = String(now.getMinutes()).padStart(2, '0');
    const newAttempt = {
      id: `qh_${Date.now()}`,
      materiJudul: attempt.materiJudul || 'Kuis Materi',
      mataKuliah: attempt.mataKuliah || 'Umum',
      tanggal: `Hari ini · ${jam}.${menit}`,
      totalSoal: Number(attempt.totalSoal) || 0,
      benar: Number(attempt.benar) || 0,
      salah: Number(attempt.salah) || 0,
      skor: attempt.totalSoal > 0 ? Math.round((attempt.benar / attempt.totalSoal) * 100) : 0,
      xpEarned: 0,
      timestamp: Date.now(),
    };

    let result = { success: true, xpEarned: 0 };
    if (attempt.kuisAttemptToken) {
      try {
        const response = await apiClient.post('/api/kuis/mandiri/selesai', {
          attempt_token: attempt.kuisAttemptToken,
          answers: attempt.answers,
          answer_durations_ms: attempt.answerDurationsMs,
          materi_judul: newAttempt.materiJudul,
        });
        newAttempt.xpEarned = Number(response.data.xp_earned) || 0;
        result.xpEarned = newAttempt.xpEarned;
        if (response.data.user) {
          setUserData(response.data.user);
          await AsyncStorage.setItem(STORAGE_USER_DATA, JSON.stringify(response.data.user));
        }
      } catch (error) {
        result = {
          success: false,
          message: error.response?.data?.pesan || 'Hasil kuis belum dapat diverifikasi oleh server.',
        };
      }
    } else {
      await incrementStreak();
    }

    const updatedHistory = [newAttempt, ...quizHistory];
    setQuizHistory(updatedHistory);
    await AsyncStorage.setItem(STORAGE_QUIZ_HISTORY, JSON.stringify(updatedHistory)).catch(() => { });
    return result;
  };

  // 4. Update Profil Pengguna (Edit Nama, Email, Bio, Avatar, Password)
  const updateProfile = async (profileData) => {
    try {
      const response = await apiClient.put('/api/auth/profile', profileData);
      if (response.data?.user) {
        const updated = {
          ...userData,
          ...response.data.user,
        };
        setUserData(updated);
        await AsyncStorage.setItem(STORAGE_USER_DATA, JSON.stringify(updated)).catch(() => { });
        return { success: true, message: response.data.pesan, user: updated };
      }
      return { success: true };
    } catch (error) {
      console.log('Error updateProfile:', error.response?.data || error.message);
      const message =
        error.response?.data?.pesan ||
        error.response?.data?.message ||
        'Gagal memperbarui profil pengguna';
      return { success: false, message };
    }
  };

  // 4b. Sinkronkan ulang profil (XP & Streak terbaru dari server setelah Live Quiz)
  const refreshProfile = async () => {
    try {
      const response = await apiClient.get('/api/auth/me');
      if (response.data) {
        const updated = {
          ...userData,
          ...response.data,
        };
        setUserData(updated);
        await AsyncStorage.setItem(STORAGE_USER_DATA, JSON.stringify(updated)).catch(() => { });
        return updated;
      }
    } catch (_) {
      // abaikan jika offline
    }
    return null;
  };

  // 5. Selesaikan Tahap Roadmap Pembelajaran (+XP Gamifikasi)
  const completeRoadmapStep = async (param1, param2, param3) => {
    let key;
    let xpAmount = 20;

    if (param2 === undefined || typeof param2 === 'number') {
      key = String(param1 || 'default_step');
      if (typeof param2 === 'number') xpAmount = param2;
    } else {
      key = `${param1 || 'default'}_step_${param2}`;
      if (typeof param3 === 'number') xpAmount = param3;
    }

    if (completedRoadmapSteps[key]) {
      return { newlyCompleted: false };
    }

    const updated = {
      ...completedRoadmapSteps,
      [key]: true,
    };
    setCompletedRoadmapSteps(updated);
    await AsyncStorage.setItem(STORAGE_ROADMAP_STEPS, JSON.stringify(updated)).catch(() => { });

    // Gamifikasi: Menyelesaikan tahap roadmap memberi +20 XP!
    await addXP(xpAmount, `Tahap Roadmap: ${key}`);

    return { newlyCompleted: true, xpEarned: xpAmount };
  };

  const isRoadmapStepCompleted = (param1, param2) => {
    let key;
    if (param2 === undefined) {
      key = String(param1 || 'default_step');
    } else {
      key = `${param1 || 'default'}_step_${param2}`;
    }
    return Boolean(completedRoadmapSteps[key]);
  };

  // 6. Perhitungan Dinamis Akurasi & Ketepatan Menjawab Soal (Murni dari nol)
  const computeAccuracyStats = () => {
    let totalQuestions = 0;
    let totalCorrect = 0;
    const byCourseMap = {};

    quizHistory.forEach((q) => {
      totalQuestions += q.totalSoal;
      totalCorrect += q.benar;

      const course = q.mataKuliah || 'Lainnya';
      if (!byCourseMap[course]) {
        byCourseMap[course] = { total: 0, benar: 0 };
      }
      byCourseMap[course].total += q.totalSoal;
      byCourseMap[course].benar += q.benar;
    });

    const overallAccuracy =
      totalQuestions > 0 ? Math.round((totalCorrect / totalQuestions) * 100) : 0;

    const courseBreakdown = Object.keys(byCourseMap).map((c) => ({
      course: c,
      total: byCourseMap[c].total,
      benar: byCourseMap[c].benar,
      percent:
        byCourseMap[c].total > 0
          ? Math.round((byCourseMap[c].benar / byCourseMap[c].total) * 100)
          : 0,
    }));

    return {
      totalQuestions,
      totalCorrect,
      totalWrong: totalQuestions - totalCorrect,
      overallAccuracy,
      courseBreakdown,
    };
  };

  const accuracyStats = computeAccuracyStats();
  const levelInfo = getLevelInfo(userData?.total_xp || 0);

  return (
    <AuthContext.Provider
      value={{
        isLoading,
        userToken,
        userData,
        register,
        login,
        logout,
        addXP,
        incrementStreak,
        levelInfo,
        getLevelInfo,
        quizHistory,
        recordQuizAttempt,
        updateProfile,
        refreshProfile,
        completeRoadmapStep,
        isRoadmapStepCompleted,
        accuracyStats,
        computeAccuracyStats,
        activeDaysMap,
        fetchStreakCalendar,
        todayStudySeconds,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};
