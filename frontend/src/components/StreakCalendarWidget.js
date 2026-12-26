import React, { useMemo, useState } from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { colors } from '../theme/colors';

/**
 * StreakCalendarWidget
 * Menampilkan kalender bulanan (bulan ini & bulan-bulan sebelumnya) dengan indikator hari aktif (XP earned).
 * Props:
 *   activeDaysMap: { 'YYYY-MM-DD': { total_xp, total_aktivitas } }
 *   streakHarian: number
 *   totalXP: number
 */
export default function StreakCalendarWidget({ activeDaysMap = {}, streakHarian = 0, totalXP = 0 }) {
  const today = new Date();
  const currentYear = today.getFullYear();
  const currentMonth = today.getMonth(); // 0-indexed
  const todayStr = `${currentYear}-${String(currentMonth + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;

  const [selectedPeriod, setSelectedPeriod] = useState({
    year: currentYear,
    month: currentMonth,
  });

  const { year, month } = selectedPeriod;
  const isCurrentMonth = year === currentYear && month === currentMonth;

  const handlePrevMonth = () => {
    setSelectedPeriod((prev) => (
      prev.month === 0
        ? { year: prev.year - 1, month: 11 }
        : { year: prev.year, month: prev.month - 1 }
    ));
  };

  const handleNextMonth = () => {
    if (isCurrentMonth) return;
    setSelectedPeriod((prev) => (
      prev.month === 11
        ? { year: prev.year + 1, month: 0 }
        : { year: prev.year, month: prev.month + 1 }
    ));
  };

  const handleResetToCurrentMonth = () => {
    setSelectedPeriod({ year: currentYear, month: currentMonth });
  };

  // Hitung hari pertama & total hari dalam bulan
  const firstDayOfMonth = new Date(year, month, 1).getDay(); // 0=Sun
  const daysInMonth = new Date(year, month + 1, 0).getDate();

  // Nama bulan Indonesia
  const BULAN = [
    'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
    'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'
  ];
  const HARI_SINGKAT = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];

  // Hitung statistik bulan ini
  const statsMonthly = useMemo(() => {
    const prefix = `${year}-${String(month + 1).padStart(2, '0')}`;
    let activeDaysCount = 0;
    Object.keys(activeDaysMap).forEach((tanggal) => {
      if (tanggal.startsWith(prefix)) {
        activeDaysCount++;
      }
    });
    return { activeDaysCount };
  }, [activeDaysMap, year, month]);

  // longestStreak tidak lagi ditampilkan di kalender (ada di ProfilScreen)
  // Variabel tetap dihitung untuk kompatibilitas prop jika dibutuhkan


  // Build grid cells: empty slots + days
  const cells = [];
  for (let i = 0; i < firstDayOfMonth; i++) cells.push(null);
  for (let d = 1; d <= daysInMonth; d++) cells.push(d);
  while (cells.length % 7 !== 0) cells.push(null);

  const calendarRows = [];
  for (let i = 0; i < cells.length; i += 7) {
    calendarRows.push(cells.slice(i, i + 7));
  }

  const getDayStr = (day) => {
    return `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
  };

  const getXPIntensity = (xp) => {
    if (!xp || xp === 0) return 0;
    if (xp < 30) return 1;
    if (xp < 80) return 2;
    if (xp < 150) return 3;
    return 4;
  };

  const intensityColors = ['#E2E8F0', '#BAE6FD', '#7DD3FC', '#38BDF8', '#0EA5E9'];

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.headerRow}>
        <View style={{ flex: 1 }}>
          <Text style={styles.title}>📅 Kalender Streak Belajar</Text>
          <Text style={styles.subtitle}>{BULAN[month]} {year}</Text>
        </View>
        <View style={styles.navGroup}>
          {!isCurrentMonth && (
            <TouchableOpacity
              style={styles.todayChip}
              onPress={handleResetToCurrentMonth}
              activeOpacity={0.8}
            >
              <Text style={styles.todayChipText}>Bulan Ini</Text>
            </TouchableOpacity>
          )}
          <TouchableOpacity
            style={styles.navBtn}
            onPress={handlePrevMonth}
            activeOpacity={0.75}
            accessibilityLabel="Bulan sebelumnya"
          >
            <Text style={styles.navBtnText}>‹</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.navBtn, isCurrentMonth && styles.navBtnDisabled]}
            onPress={handleNextMonth}
            disabled={isCurrentMonth}
            activeOpacity={0.75}
            accessibilityLabel="Bulan berikutnya"
          >
            <Text style={[styles.navBtnText, isCurrentMonth && styles.navBtnTextDisabled]}>›</Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* Statistik Ringkas */}
      <View style={styles.statRow}>
        <View style={[styles.statBox, styles.statBoxLeft]}>
          <Text style={styles.statNum}>📆 {statsMonthly.activeDaysCount}</Text>
<<<<<<< HEAD
          <Text style={styles.statLbl}>
            {isCurrentMonth ? 'Hari Aktif Bulan Ini' : `Hari Aktif ${BULAN[month]} ${year}`}
          </Text>
=======
          <Text style={styles.statLbl}>Hari Aktif Bulan Ini</Text>
>>>>>>> upstream/main
        </View>
      </View>

      {/* Nama Hari */}
      <View style={styles.dayNamesRow}>
        {HARI_SINGKAT.map((h) => (
          <Text key={h} style={styles.dayName}>{h}</Text>
        ))}
      </View>

      {/* Grid Kalender */}
      <View style={styles.grid}>
        {calendarRows.map((week, weekIndex) => (
          <View key={`week-${weekIndex}`} style={styles.calendarRow}>
            {week.map((day, dayIndex) => {
              if (day === null) {
                return <View key={`empty-${weekIndex}-${dayIndex}`} style={styles.dayCellSpacer} />;
              }
              const dayStr = getDayStr(day);
              const dayData = activeDaysMap[dayStr];
              const isActive = Boolean(dayData);
              const isToday = dayStr === todayStr;
              const dayXP = typeof dayData === 'number' ? dayData : dayData?.total_xp;
              const intensity = isActive ? getXPIntensity(dayXP) : 0;
              const bgColor = intensityColors[intensity];

              return (
                <View
                  key={dayStr}
                  style={[
                    styles.dayCell,
                    { backgroundColor: bgColor },
                    isToday && styles.dayCellToday,
                    isActive && styles.dayCellActive,
                  ]}
                >
                  <Text style={[
                    styles.dayNum,
                    isToday && styles.dayNumToday,
                    isActive && styles.dayNumActive,
                  ]}>
                    {day}
                  </Text>
                  {isActive && (
                    <Text style={styles.dayXPDot}>⭐</Text>
                  )}
                </View>
              );
            })}
          </View>
        ))}
      </View>

      {/* Legenda */}
      <View style={styles.legendRow}>
        <Text style={styles.legendLabel}>XP lebih sedikit</Text>
        {intensityColors.slice(1).map((c, i) => (
          <View key={i} style={[styles.legendDot, { backgroundColor: c }]} />
        ))}
        <Text style={styles.legendLabel}>lebih banyak</Text>
      </View>

    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    backgroundColor: colors.card,
    borderRadius: 20,
    padding: 16,
    borderWidth: 1,
    borderColor: colors.border,
    marginBottom: 16,
    gap: 12,
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  navGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  navBtn: {
    width: 30,
    height: 30,
    borderRadius: 9,
    backgroundColor: colors.background,
    borderWidth: 1,
    borderColor: colors.border,
    justifyContent: 'center',
    alignItems: 'center',
  },
  navBtnDisabled: {
    opacity: 0.4,
  },
  navBtnText: {
    fontSize: 18,
    fontWeight: '700',
    color: colors.textPrimary,
    lineHeight: 20,
  },
  navBtnTextDisabled: {
    color: colors.textSecondary,
  },
  todayChip: {
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 8,
    backgroundColor: colors.primaryLight,
    borderWidth: 1,
    borderColor: colors.primaryBorder,
  },
  todayChipText: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.primary,
  },
  title: {
    fontSize: 15,
    fontWeight: '800',
    color: colors.textPrimary,
  },
  subtitle: {
    fontSize: 12,
    color: colors.textSecondary,
    fontWeight: '600',
    marginTop: 2,
  },
  statRow: {
    flexDirection: 'row',
    gap: 8,
  },
  statBox: {
    flex: 1,
    backgroundColor: colors.background,
    borderRadius: 12,
    paddingVertical: 12,
    paddingHorizontal: 14,
    alignItems: 'center',
    gap: 3,
  },
  statBoxLeft: {
    backgroundColor: colors.primaryLight,
  },
  statNum: {
    fontSize: 15,
    fontWeight: '800',
    color: colors.textPrimary,
  },
  statLbl: {
    fontSize: 11,
    color: colors.textSecondary,
    fontWeight: '600',
    textAlign: 'center',
  },
  dayNamesRow: {
    flexDirection: 'row',
    marginTop: 4,
  },
  dayName: {
    flex: 1,
    textAlign: 'center',
    fontSize: 10,
    fontWeight: '700',
    color: colors.textSecondary,
  },
  grid: {
    gap: 4,
  },
  calendarRow: {
    flexDirection: 'row',
    gap: 4,
  },
  dayCellSpacer: {
    flex: 1,
    height: 40,
  },
  dayCell: {
    flex: 1,
    height: 40,
    borderRadius: 10,
    justifyContent: 'center',
    alignItems: 'center',
  },
  dayCellToday: {
    borderWidth: 2,
    borderColor: colors.primary,
  },
  dayCellActive: {
    // aktif sudah ditandai warna intensitas
  },
  dayNum: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.textSecondary,
  },
  dayNumToday: {
    color: colors.primary,
  },
  dayNumActive: {
    color: colors.textPrimary,
  },
  dayXPDot: {
    fontSize: 7,
    marginTop: 1,
  },
  legendRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    justifyContent: 'center',
  },
  legendDot: {
    width: 12,
    height: 12,
    borderRadius: 3,
  },
  legendLabel: {
    fontSize: 9,
    color: colors.textSecondary,
    fontWeight: '600',
  },
});
