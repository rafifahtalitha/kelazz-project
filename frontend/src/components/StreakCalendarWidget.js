import React, { useMemo } from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { colors } from '../theme/colors';

/**
 * StreakCalendarWidget
 * Menampilkan kalender bulan ini dengan indikator hari aktif (XP earned).
 * Props:
 *   activeDaysMap: { 'YYYY-MM-DD': { total_xp, total_aktivitas } }
 *   streakHarian: number
 *   totalXP: number
 */
export default function StreakCalendarWidget({ activeDaysMap = {}, streakHarian = 0, totalXP = 0 }) {
  const today = new Date();
  const year = today.getFullYear();
  const month = today.getMonth(); // 0-indexed
  const todayStr = `${year}-${String(month + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;

  // Hitung hari pertama & total hari dalam bulan
  const firstDayOfMonth = new Date(year, month, 1).getDay(); // 0=Sun
  const daysInMonth = new Date(year, month + 1, 0).getDate();

  // Nama bulan Indonesia
  const BULAN = [
    'Januari','Februari','Maret','April','Mei','Juni',
    'Juli','Agustus','September','Oktober','November','Desember'
  ];
  const HARI_SINGKAT = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];

  // Hitung statistik bulan ini
  const statsMonthly = useMemo(() => {
    const prefix = `${year}-${String(month + 1).padStart(2, '0')}`;
    let activeDaysCount = 0;
    let xpBulanIni = 0;
    Object.entries(activeDaysMap).forEach(([tanggal, data]) => {
      if (tanggal.startsWith(prefix)) {
        activeDaysCount++;
        xpBulanIni += typeof data === 'number' ? data : (data?.total_xp || 0);
      }
    });
    return { activeDaysCount, xpBulanIni };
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
        <View>
          <Text style={styles.title}>📅 Kalender Streak Belajar</Text>
          <Text style={styles.subtitle}>{BULAN[month]} {year}</Text>
        </View>
      </View>

      {/* Statistik Ringkas */}
      <View style={styles.statRow}>
        <View style={[styles.statBox, styles.statBoxLeft]}>
          <Text style={styles.statNum}>📆 {statsMonthly.activeDaysCount}</Text>
          <Text style={styles.statLbl}>Hari Aktif Bulan Ini</Text>
        </View>
        <View style={[styles.statBox, styles.statBoxRight]}>
          <Text style={styles.statNum}>⭐ {statsMonthly.xpBulanIni}</Text>
          <Text style={styles.statLbl}>XP Bulan Ini</Text>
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
    alignItems: 'flex-start',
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
    padding: 10,
    alignItems: 'center',
    gap: 2,
  },
  statBoxLeft: {
    backgroundColor: colors.primaryLight,
  },
  statBoxRight: {
    backgroundColor: colors.background,
  },
  statNum: {
    fontSize: 13,
    fontWeight: '800',
    color: colors.textPrimary,
  },
  statLbl: {
    fontSize: 9,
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
