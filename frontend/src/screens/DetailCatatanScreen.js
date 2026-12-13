import React, { useState, useContext } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Alert,
  ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AuthContext } from '../context/AuthContext';
import { MateriContext } from '../context/MateriContext';
import apiClient from '../api/client';
import { colors } from '../theme/colors';

export default function DetailCatatanScreen({ route, navigation }) {
  const { completeRoadmapStep, isRoadmapStepCompleted, recordQuizAttempt, userData } =
    useContext(AuthContext);
  const { updateCatatan } = useContext(MateriContext);

  // Tab aktif: 'catatan' | 'roadmap' | 'kuis'
  const [activeTab, setActiveTab] = useState('catatan');
  const [expandedSummaryIndex, setExpandedSummaryIndex] = useState(null);
  const [isSourceExpanded, setIsSourceExpanded] = useState(false);
  const [isGenerating, setIsGenerating] = useState(false);

  // Data Materi (Bisa dari params 'catatan' atau 'materiData', dengan fallback default)
  const incoming = route.params?.catatan || route.params?.materiData;
  const [materiData, setMateriData] = useState(
    incoming || {
      judul: 'Belum Ada Catatan',
      mataKuliah: 'Ruang Belajar',
      tanggal: 'Hari ini',
      isi_catatan: '',
      rangkuman: [],
      kuis: [],
      roadmap: [],
    }
  );

  const handleGenerateFromNote = async (targetTab) => {
    const sourceText = (materiData.isi_catatan || '').trim();
    if (!sourceText) {
      navigation.navigate('ImporMateri', { defaultFolder: materiData.mataKuliah });
      return;
    }

    setIsGenerating(true);
    try {
      const response = await apiClient.post(
        '/api/materi/generate',
        {
          judul: materiData.judul || 'Ringkasan Catatan',
          jenis_sumber: 'text',
          isi_catatan: sourceText,
          generate_kuis: true,
        },
        { timeout: 300000 }
      );
      const generated = response.data;
      const roadmapList = (generated.roadmap || []).map((step, index) => ({
        ...step,
        id: `${materiData.judul}_step_${index + 1}`,
      }));
      const kuisList = (generated.soal_kuis || []).map((question, index) => ({
        ...question,
        id: question.id || index + 1,
      }));
      const patch = {
        rangkuman: generated.ringkasan || materiData.rangkuman || [],
        roadmap: roadmapList.length > 0 ? roadmapList : materiData.roadmap || [],
        kuis: kuisList,
        kuisAttemptToken: generated.kuis_attempt_token || null,
      };
      const nextNote = { ...materiData, ...patch };
      setMateriData(nextNote);
      if (materiData.id && typeof updateCatatan === 'function') {
        await updateCatatan(materiData.id, patch);
      }
      if (targetTab) setActiveTab(targetTab);
      Alert.alert('Berhasil ✨', 'Ringkasan dan soal kuis AI berhasil dibuat dari catatan ini!');
    } catch (error) {
      Alert.alert(
        'Gagal Memproses AI',
        error.response?.data?.pesan || error.message || 'Pastikan server backend aktif dan coba lagi.'
      );
    } finally {
      setIsGenerating(false);
    }
  };

  // Hitung Progres Roadmap
  const roadmapSteps = materiData.roadmap || [];
  const completedRoadmapCount = roadmapSteps.filter((s, idx) =>
    isRoadmapStepCompleted(s.id || `${materiData.judul}_step_${s.step || idx + 1}`)
  ).length;
  const roadmapPercent =
    roadmapSteps.length > 0 ? Math.round((completedRoadmapCount / roadmapSteps.length) * 100) : 0;

  // Siapkan data catatan teks (prioritas: isi_catatan > rangkuman[] > kosong)
  const isiCatatan = materiData.isi_catatan || '';
  const rangkumanList = materiData.rangkuman || [];

  return (
    <SafeAreaView style={styles.container}>
      {/* Top Bar Header */}
      <View style={styles.header}>
        <TouchableOpacity style={styles.backBtn} onPress={() => navigation.goBack()}>
          <Text style={styles.backBtnText}>‹ Kembali</Text>
        </TouchableOpacity>
        <Text style={styles.headerTitle} numberOfLines={1}>
          {materiData.judul}
        </Text>
      </View>

      {/* Tab Navigation: Catatan | Roadmap | Kuis */}
      <View style={styles.tabContainer}>
        <TouchableOpacity
          style={[styles.tabBtn, activeTab === 'catatan' && styles.tabBtnActive]}
          onPress={() => setActiveTab('catatan')}
        >
          <Text style={[styles.tabText, activeTab === 'catatan' && styles.tabTextActive]}>
            📝 Catatan
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.tabBtn, activeTab === 'roadmap' && styles.tabBtnActive]}
          onPress={() => setActiveTab('roadmap')}
        >
          <Text style={[styles.tabText, activeTab === 'roadmap' && styles.tabTextActive]}>
            🗺️ Roadmap
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.tabBtn, activeTab === 'kuis' && styles.tabBtnActive]}
          onPress={() => setActiveTab('kuis')}
        >
          <Text style={[styles.tabText, activeTab === 'kuis' && styles.tabTextActive]}>
            💡 Kuis
          </Text>
        </TouchableOpacity>
      </View>

      {/* Main Content Area */}
      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>

        {/* === TAB 1: CATATAN (Note-Style) === */}
        {activeTab === 'catatan' && (
          <View style={styles.sectionContainer}>
            {/* Meta Info Card */}
            <View style={styles.metaCard}>
              <View style={styles.metaBadge}>
                <Text style={styles.metaBadgeText}>{materiData.mataKuliah || 'Mata Kuliah'}</Text>
              </View>
              <Text style={styles.metaDate}>
                📅 {materiData.tanggal || 'Hari ini'}
              </Text>
              {materiData.sumber && (
                <Text style={styles.metaSource}>📎 Sumber: {materiData.sumber}</Text>
              )}
            </View>

            {rangkumanList.length > 0 ? (
              <View style={styles.noteCard}>
                <View style={styles.noteHeaderRow}>
                  <Text style={styles.noteHeaderIcon}>✨</Text>
                  <View>
                    <Text style={styles.noteHeaderTitle}>Ringkasan Materi AI</Text>
                    <Text style={styles.summaryTapHint}>Ketuk setiap poin untuk melihat rinciannya</Text>
                  </View>
                </View>
                <View style={styles.noteDivider} />
                {rangkumanList.map((item, index) => (
                  <View key={index}>
                    <TouchableOpacity
                      style={styles.notePoinRow}
                      activeOpacity={0.75}
                      onPress={() =>
                        setExpandedSummaryIndex(expandedSummaryIndex === index ? null : index)
                      }
                    >
                      <View style={styles.noteBullet}>
                        <Text style={styles.noteBulletText}>{index + 1}</Text>
                      </View>
                      <Text style={[styles.notePoinTitle, { flex: 1 }]}>{item.poinUtama}</Text>
                      <Text style={styles.summaryChevron}>
                        {expandedSummaryIndex === index ? '⌃' : '⌄'}
                      </Text>
                    </TouchableOpacity>
                    {expandedSummaryIndex === index ? (
                      <View style={styles.summaryExpanded}>
                        {item.detail ? <Text style={styles.notePoinDetail}>{item.detail}</Text> : null}
                        {Array.isArray(item.subpoin)
                          ? item.subpoin.map((subpoint, subIndex) => (
                              <View key={`${index}_${subIndex}`} style={styles.summarySubpoint}>
                                <Text style={styles.summarySubpointBullet}>•</Text>
                                <Text style={styles.summarySubpointText}>{subpoint}</Text>
                              </View>
                            ))
                          : null}
                      </View>
                    ) : null}
                    {index < rangkumanList.length - 1 ? <View style={styles.noteDivider} /> : null}
                  </View>
                ))}
              </View>
            ) : isiCatatan ? (
              <View style={styles.noteCard}>
                <View style={styles.noteHeaderRow}>
                  <Text style={styles.noteHeaderIcon}>📄</Text>
                  <Text style={styles.noteHeaderTitle}>Isi Materi Sumber</Text>
                </View>
                <View style={styles.noteDivider} />
                <Text style={styles.noteBodyText}>{isiCatatan}</Text>
                <TouchableOpacity
                  style={styles.inlineActionBtn}
                  onPress={() => handleGenerateFromNote('catatan')}
                  disabled={isGenerating}
                >
                  {isGenerating ? (
                    <ActivityIndicator size="small" color="white" />
                  ) : (
                    <Text style={styles.inlineActionBtnText}>✨ Buat Ringkasan AI Sekarang</Text>
                  )}
                </TouchableOpacity>
              </View>
            ) : (
              <View style={styles.emptyCard}>
                <Text style={styles.emptyIcon}>📭</Text>
                <Text style={styles.emptyTitle}>Catatan Kosong</Text>
                <Text style={styles.emptyDesc}>
                  Belum ada ringkasan untuk materi ini. Impor sumber yang dapat dibaca untuk
                  menghasilkan ringkasan otomatis.
                </Text>
                <TouchableOpacity
                  style={styles.inlineActionBtn}
                  onPress={() => navigation.navigate('ImporMateri', { defaultFolder: materiData.mataKuliah })}
                >
                  <Text style={styles.inlineActionBtnText}>➕ Impor & Ringkas Materi AI</Text>
                </TouchableOpacity>
              </View>
            )}

            {rangkumanList.length > 0 && isiCatatan ? (
              <View style={styles.noteCard}>
                <TouchableOpacity
                  style={styles.noteHeaderRow}
                  onPress={() => setIsSourceExpanded(!isSourceExpanded)}
                >
                  <Text style={styles.noteHeaderIcon}>📄</Text>
                  <Text style={[styles.noteHeaderTitle, { flex: 1 }]}>Lihat Materi Sumber</Text>
                  <Text style={styles.summaryChevron}>{isSourceExpanded ? '⌃' : '⌄'}</Text>
                </TouchableOpacity>
                {isSourceExpanded ? (
                  <>
                    <View style={styles.noteDivider} />
                    <Text style={styles.noteBodyText}>{isiCatatan}</Text>
                  </>
                ) : null}
              </View>
            ) : null}

            {/* Tombol Generate ke Kuis / Roadmap */}
            <View style={styles.generateRow}>
              <TouchableOpacity
                style={styles.generateBtn}
                onPress={() => setActiveTab('kuis')}
              >
                <Text style={styles.generateBtnIcon}>💡</Text>
                <Text style={styles.generateBtnText}>Generate Kuis</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.generateBtn, styles.generateBtnRoadmap]}
                onPress={() => setActiveTab('roadmap')}
              >
                <Text style={styles.generateBtnIcon}>🗺️</Text>
                <Text style={[styles.generateBtnText, { color: colors.textPrimary }]}>Lihat Roadmap</Text>
              </TouchableOpacity>
            </View>
          </View>
        )}

        {/* === TAB 2: ALUR ROADMAP INTERAKTIF === */}
        {activeTab === 'roadmap' && (
          <View style={styles.sectionContainer}>
            {/* Roadmap Progress Card */}
            <View style={styles.roadmapProgressCard}>
              <View style={styles.roadmapProgressTop}>
                <View>
                  <Text style={styles.roadmapProgressTitle}>Alur Roadmap Pembelajaran AI</Text>
                  <Text style={styles.roadmapProgressSub}>
                    {completedRoadmapCount} dari {roadmapSteps.length} langkah dikuasai
                  </Text>
                </View>
                <View style={styles.roadmapPercentBadge}>
                  <Text style={styles.roadmapPercentBadgeText}>{roadmapPercent}%</Text>
                </View>
              </View>

              <View style={styles.roadmapProgressBarBg}>
                <View style={[styles.roadmapProgressBarFill, { width: `${roadmapPercent}%` }]} />
              </View>
            </View>

            {roadmapSteps.length === 0 ? (
              <View style={styles.emptyCard}>
                <Text style={styles.emptyIcon}>🗺️</Text>
                <Text style={styles.emptyTitle}>Belum Ada Roadmap</Text>
                <Text style={styles.emptyDesc}>
                  Roadmap akan muncul setelah materi berhasil diimport dan diproses Gemini AI.
                </Text>
              </View>
            ) : (
              <View style={styles.roadmapMapContainer}>
                {roadmapSteps.map((stepItem, sIdx) => {
                  const stepKey =
                    stepItem.id || `${materiData.judul}_step_${stepItem.step || sIdx + 1}`;
                  const isDone = isRoadmapStepCompleted(stepKey);
                  const isLast = sIdx === roadmapSteps.length - 1;
                  const isEven = sIdx % 2 === 0;

                  return (
                    <View key={sIdx} style={styles.roadmapStepRow}>
                      {/* Konten step sesuai sisi (zig-zag) */}
                      {isEven ? (
                        <>
                          {/* Kiri: Card Step */}
                          <TouchableOpacity
                            style={[styles.roadmapStepCard, isDone && styles.roadmapStepCardDone]}
                            activeOpacity={0.8}
                            onPress={() => {
                              navigation.navigate('RoadmapStepDetail', {
                                stepItem,
                                stepIndex: sIdx,
                                stepKey,
                                materiData: {
                                  judul: materiData.judul,
                                  mataKuliah: materiData.mataKuliah,
                                  isi_catatan: materiData.isi_catatan || '',
                                  id_catatan: materiData.id_catatan || materiData.id || null,
                                },
                                totalSteps: roadmapSteps.length,
                                allSteps: roadmapSteps,
                              });
                            }}
                          >
                            <Text style={[styles.roadmapStepCardTitle, isDone && { color: colors.success }]} numberOfLines={2}>
                              {stepItem.title}
                            </Text>
                            {(stepItem.detail || stepItem.desc) ? (
                              <Text style={styles.roadmapStepCardDesc} numberOfLines={2}>
                                {stepItem.detail || stepItem.desc}
                              </Text>
                            ) : null}
                            <View style={[styles.roadmapStepStatus, isDone && styles.roadmapStepStatusDone]}>
                              <Text style={[styles.roadmapStepStatusText, isDone && { color: colors.success }]}>
                                {isDone ? '✅ Selesai' : '👆 Pelajari'}
                              </Text>
                            </View>
                          </TouchableOpacity>

                          {/* Tengah: Node Lingkaran */}
                          <View style={styles.roadmapNodeCol}>
                            <View style={[styles.roadmapNode, isDone && styles.roadmapNodeDone]}>
                              <Text style={[styles.roadmapNodeText, isDone && { color: 'white' }]}>
                                {isDone ? '✓' : stepItem.step || sIdx + 1}
                              </Text>
                            </View>
                            {!isLast && <View style={[styles.roadmapLine, isDone && styles.roadmapLineDone]} />}
                          </View>

                          {/* Kanan: Kosong (spacer) */}
                          <View style={styles.roadmapSpacer} />
                        </>
                      ) : (
                        <>
                          {/* Kiri: Kosong (spacer) */}
                          <View style={styles.roadmapSpacer} />

                          {/* Tengah: Node Lingkaran */}
                          <View style={styles.roadmapNodeCol}>
                            <View style={[styles.roadmapNode, isDone && styles.roadmapNodeDone]}>
                              <Text style={[styles.roadmapNodeText, isDone && { color: 'white' }]}>
                                {isDone ? '✓' : stepItem.step || sIdx + 1}
                              </Text>
                            </View>
                            {!isLast && <View style={[styles.roadmapLine, isDone && styles.roadmapLineDone]} />}
                          </View>

                          {/* Kanan: Card Step */}
                          <TouchableOpacity
                            style={[styles.roadmapStepCard, isDone && styles.roadmapStepCardDone]}
                            activeOpacity={0.8}
                            onPress={() => {
                              navigation.navigate('RoadmapStepDetail', {
                                stepItem,
                                stepIndex: sIdx,
                                stepKey,
                                materiData: {
                                  judul: materiData.judul,
                                  mataKuliah: materiData.mataKuliah,
                                  isi_catatan: materiData.isi_catatan || '',
                                  id_catatan: materiData.id_catatan || materiData.id || null,
                                },
                                totalSteps: roadmapSteps.length,
                                allSteps: roadmapSteps,
                              });
                            }}
                          >
                            <Text style={[styles.roadmapStepCardTitle, isDone && { color: colors.success }]} numberOfLines={2}>
                              {stepItem.title}
                            </Text>
                            {(stepItem.detail || stepItem.desc) ? (
                              <Text style={styles.roadmapStepCardDesc} numberOfLines={2}>
                                {stepItem.detail || stepItem.desc}
                              </Text>
                            ) : null}
                            <View style={[styles.roadmapStepStatus, isDone && styles.roadmapStepStatusDone]}>
                              <Text style={[styles.roadmapStepStatusText, isDone && { color: colors.success }]}>
                                {isDone ? '✅ Selesai' : '👆 Pelajari'}
                              </Text>
                            </View>
                          </TouchableOpacity>
                        </>
                      )}
                    </View>
                  );
                })}

                {/* Footer: Finish Badge */}
                <View style={styles.roadmapFinishBadge}>
                  <Text style={styles.roadmapFinishIcon}>🏆</Text>
                  <Text style={styles.roadmapFinishText}>
                    {roadmapPercent === 100 ? 'Semua Langkah Dikuasai!' : 'Selesaikan Semua Langkah'}
                  </Text>
                </View>
              </View>
            )}
          </View>
        )}

        {/* === TAB 3: KUIS — CTA Generate Kuis === */}
        {activeTab === 'kuis' && (
          <View style={styles.sectionContainer}>
            {/* Info Header */}
            <View style={styles.kuisHeaderCard}>
              <Text style={styles.kuisHeaderTitle}>Generate Kuis dari Catatan</Text>
              <Text style={styles.kuisHeaderSub}>
                Pilih mode kuis yang ingin kamu jalankan dari catatan "{materiData.judul}"
              </Text>
            </View>

            {/* CTA: Kuis Mandiri */}
            <TouchableOpacity
              style={styles.kuisCTACard}
              activeOpacity={0.85}
              onPress={() => {
                const soalList = (materiData.kuis || []).map((k, i) => ({
                  id: k.id || `soal_${i}`,
                  pertanyaan: k.pertanyaan,
                  pilihan: k.opsi || k.pilihan || k.pilihan_jawaban || [],
                  jawabanBenar: k.jawabanBenar ?? k.jawaban_benar ?? 0,
                  pembahasan: k.pembahasan || 'Diproses berdasarkan materi perkuliahan terkait.',
                }));

                if (soalList.length === 0) {
                  Alert.alert(
                    'Bank Soal Kosong',
                    'Belum ada soal untuk materi ini. Import ulang materi agar Gemini AI menghasilkan soal kuis secara otomatis.',
                    [{ text: 'OK' }]
                  );
                  return;
                }

                navigation.navigate('KuisMandiri', {
                  materi: { judul: materiData.judul, mataKuliah: materiData.mataKuliah },
                  soalList,
                  kuisAttemptToken: materiData.kuisAttemptToken,
                });
              }}
            >
              <View style={styles.kuisCTAIconBox}>
                <Text style={styles.kuisCTAIcon}>🎯</Text>
              </View>
              <View style={styles.kuisCTATextBox}>
                <Text style={styles.kuisCTATitle}>Kuis Mandiri</Text>
                <Text style={styles.kuisCTASub}>
                  Latihan soal sendiri dengan {(materiData.kuis || []).length} butir soal pilihan ganda
                </Text>
              </View>
              <Text style={styles.kuisCTAArrow}>›</Text>
            </TouchableOpacity>

            {/* CTA: Undang Tim (Live Quiz) */}
            <TouchableOpacity
              style={[styles.kuisCTACard, styles.kuisCTACardLive]}
              activeOpacity={0.85}
              onPress={() => {
                navigation.navigate('LiveQuizHost', {
                  materi: materiData,
                });
              }}
            >
              <View style={[styles.kuisCTAIconBox, styles.kuisCTAIconBoxLive]}>
                <Text style={styles.kuisCTAIcon}>👑</Text>
              </View>
              <View style={styles.kuisCTATextBox}>
                <Text style={[styles.kuisCTATitle, { color: 'white' }]}>Undang Tim (Live Quiz)</Text>
                <Text style={[styles.kuisCTASub, { color: 'rgba(255,255,255,0.8)' }]}>
                  Buat sesi kuis langsung dan undang teman untuk bersaing real-time
                </Text>
              </View>
              <Text style={[styles.kuisCTAArrow, { color: 'white' }]}>›</Text>
            </TouchableOpacity>

            {/* Info soal tersedia */}
            <View style={styles.soalInfoBanner}>
              <Text style={styles.soalInfoText}>
                📊 Total {(materiData.kuis || []).length} butir soal tersedia
                {(materiData.kuis || []).length === 0
                  ? ' — Generate soal dari catatan atau impor materi baru'
                  : ' • +10 XP per jawaban benar'}
              </Text>
              {(materiData.kuis || []).length === 0 && (
                <TouchableOpacity
                  style={[styles.inlineActionBtn, { marginTop: 10 }]}
                  onPress={() => handleGenerateFromNote('kuis')}
                  disabled={isGenerating}
                >
                  {isGenerating ? (
                    <ActivityIndicator size="small" color="white" />
                  ) : (
                    <Text style={styles.inlineActionBtnText}>
                      {isiCatatan ? '✨ Generate Soal Kuis AI Sekarang' : '➕ Impor Materi untuk Buat Kuis'}
                    </Text>
                  )}
                </TouchableOpacity>
              )}
            </View>
          </View>
        )}
      </ScrollView>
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
  backBtn: { paddingVertical: 4, paddingRight: 8 },
  backBtnText: { fontSize: 16, fontWeight: '700', color: colors.primary },
  headerTitle: { flex: 1, fontSize: 16, fontWeight: '800', color: colors.textPrimary },
  tabContainer: {
    flexDirection: 'row',
    backgroundColor: colors.card,
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderColor: colors.border,
    gap: 8,
  },
  tabBtn: {
    flex: 1,
    paddingVertical: 9,
    alignItems: 'center',
    borderRadius: 10,
    backgroundColor: colors.background,
  },
  tabBtnActive: { backgroundColor: colors.primary },
  tabText: { fontSize: 12, fontWeight: '700', color: colors.textSecondary },
  tabTextActive: { color: 'white' },
  scrollContent: { paddingHorizontal: 20, paddingTop: 16, paddingBottom: 40 },
  sectionContainer: { gap: 14 },

  // META CARD
  metaCard: {
    backgroundColor: colors.card,
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: colors.border,
    gap: 5,
  },
  metaBadge: {
    alignSelf: 'flex-start',
    backgroundColor: colors.primaryLight,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
  },
  metaBadgeText: { fontSize: 12, fontWeight: '800', color: colors.primary },
  metaDate: { fontSize: 12, color: colors.textSecondary, fontWeight: '600' },
  metaSource: { fontSize: 11, color: colors.primary, fontStyle: 'italic' },

  // NOTE CARD
  noteCard: {
    backgroundColor: colors.card,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.border,
    overflow: 'hidden',
  },
  noteHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 16,
    paddingTop: 14,
    paddingBottom: 10,
  },
  noteHeaderIcon: { fontSize: 16 },
  noteHeaderTitle: { fontSize: 14, fontWeight: '800', color: colors.textPrimary },
  noteDivider: { height: 1, backgroundColor: colors.border, marginHorizontal: 16 },
  noteBodyText: {
    fontSize: 14,
    color: colors.textPrimary,
    lineHeight: 24,
    padding: 16,
  },
  notePoinRow: {
    flexDirection: 'row',
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  noteBullet: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: colors.primaryLight,
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 1,
  },
  noteBulletText: { fontSize: 11, fontWeight: '800', color: colors.primary },
  notePoinTitle: { fontSize: 13, fontWeight: '800', color: colors.textPrimary, lineHeight: 20 },
  notePoinDetail: { fontSize: 12, color: colors.textSecondary, lineHeight: 18, marginTop: 2 },
  summaryTapHint: { fontSize: 10, color: colors.textSecondary, marginTop: 2 },
  summaryChevron: { fontSize: 20, color: colors.primary, fontWeight: '700' },
  summaryExpanded: { paddingHorizontal: 52, paddingTop: 0, paddingBottom: 14, gap: 8 },
  summarySubpoint: { flexDirection: 'row', gap: 8 },
  summarySubpointBullet: { color: colors.primary, fontWeight: '900' },
  summarySubpointText: { flex: 1, fontSize: 12, color: colors.textSecondary, lineHeight: 18 },

  // GENERATE ROW
  generateRow: { flexDirection: 'row', gap: 10 },
  generateBtn: {
    flex: 1,
    backgroundColor: colors.primary,
    borderRadius: 14,
    paddingVertical: 12,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 6,
  },
  generateBtnRoadmap: {
    backgroundColor: colors.primaryLight,
    borderWidth: 1,
    borderColor: colors.primaryBorder,
  },
  generateBtnIcon: { fontSize: 16 },
  generateBtnText: { fontSize: 13, fontWeight: '800', color: 'white' },

  // EMPTY STATE
  emptyCard: {
    backgroundColor: colors.card,
    borderRadius: 16,
    padding: 32,
    alignItems: 'center',
    gap: 10,
    borderWidth: 1,
    borderColor: colors.border,
  },
  emptyIcon: { fontSize: 48 },
  emptyTitle: { fontSize: 16, fontWeight: '800', color: colors.textPrimary },
  emptyDesc: {
    fontSize: 13,
    color: colors.textSecondary,
    textAlign: 'center',
    lineHeight: 20,
  },

  // ROADMAP
  roadmapProgressCard: {
    backgroundColor: colors.card,
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: colors.border,
    gap: 10,
  },
  roadmapProgressTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  roadmapProgressTitle: { fontSize: 14, fontWeight: '800', color: colors.textPrimary },
  roadmapProgressSub: { fontSize: 11, color: colors.textSecondary, marginTop: 2 },
  roadmapPercentBadge: {
    backgroundColor: colors.primaryLight,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 10,
  },
  roadmapPercentBadgeText: { fontSize: 13, fontWeight: '800', color: colors.primary },
  roadmapProgressBarBg: { height: 8, backgroundColor: colors.background, borderRadius: 4, overflow: 'hidden' },
  roadmapProgressBarFill: { height: '100%', backgroundColor: colors.primary, borderRadius: 4 },
  roadmapCard: {
    backgroundColor: colors.card,
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: colors.border,
    gap: 10,
  },
  roadmapCardDone: { borderColor: colors.success, backgroundColor: '#F0FDF4' },
  roadmapHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  roadmapStepCircle: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: colors.primaryLight,
    justifyContent: 'center',
    alignItems: 'center',
  },
  roadmapStepCircleDone: { backgroundColor: colors.success },
  roadmapStepNum: { fontSize: 15, fontWeight: '800', color: colors.primary },
  roadmapStepNumDone: { color: 'white' },
  roadmapTitle: { fontSize: 14, fontWeight: '800', color: colors.textPrimary },
  roadmapStatusText: { fontSize: 11, color: colors.textSecondary, fontWeight: '600', marginTop: 2 },
  roadmapStatusTextDone: { color: colors.success, fontWeight: '700' },
  roadmapArrow: { fontSize: 20, color: colors.textSecondary, fontWeight: '300' },
  roadmapDetail: { fontSize: 12, color: colors.textSecondary, lineHeight: 18 },
  roadmapTapHint: {
    backgroundColor: colors.primaryLight,
    borderRadius: 10,
    padding: 10,
  },
  roadmapTapHintText: { fontSize: 11, color: colors.primary, fontWeight: '600', lineHeight: 16 },

  // MAP-STYLE ROADMAP
  roadmapMapContainer: {
    gap: 0,
    paddingHorizontal: 4,
  },
  roadmapStepRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    minHeight: 100,
  },
  roadmapNodeCol: {
    width: 56,
    alignItems: 'center',
    paddingTop: 10,
  },
  roadmapNode: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: colors.primaryLight,
    borderWidth: 3,
    borderColor: colors.primary,
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 2,
  },
  roadmapNodeDone: {
    backgroundColor: colors.success,
    borderColor: colors.success,
  },
  roadmapNodeText: {
    fontSize: 15,
    fontWeight: '900',
    color: colors.primary,
  },
  roadmapLine: {
    width: 3,
    flex: 1,
    minHeight: 50,
    backgroundColor: colors.border,
    marginTop: 4,
  },
  roadmapLineDone: {
    backgroundColor: colors.success,
  },
  roadmapSpacer: {
    flex: 1,
  },
  roadmapStepCard: {
    flex: 1,
    backgroundColor: colors.card,
    borderRadius: 16,
    padding: 14,
    borderWidth: 1.5,
    borderColor: colors.border,
    marginVertical: 10,
    gap: 6,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 4,
    elevation: 2,
  },
  roadmapStepCardDone: {
    borderColor: colors.success,
    backgroundColor: '#F0FDF4',
  },
  roadmapStepCardTitle: {
    fontSize: 13,
    fontWeight: '800',
    color: colors.textPrimary,
    lineHeight: 18,
  },
  roadmapStepCardDesc: {
    fontSize: 11,
    color: colors.textSecondary,
    lineHeight: 16,
  },
  roadmapStepStatus: {
    alignSelf: 'flex-start',
    backgroundColor: colors.primaryLight,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
    marginTop: 2,
  },
  roadmapStepStatusDone: {
    backgroundColor: '#D1FAE5',
  },
  roadmapStepStatusText: {
    fontSize: 10,
    fontWeight: '800',
    color: colors.primary,
  },
  roadmapFinishBadge: {
    alignItems: 'center',
    paddingVertical: 20,
    gap: 6,
  },
  roadmapFinishIcon: {
    fontSize: 36,
  },
  roadmapFinishText: {
    fontSize: 14,
    fontWeight: '800',
    color: colors.textPrimary,
  },

  // KUIS TAB
  kuisHeaderCard: {
    backgroundColor: colors.card,
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: colors.border,
    gap: 6,
  },
  kuisHeaderTitle: { fontSize: 16, fontWeight: '900', color: colors.textPrimary },
  kuisHeaderSub: { fontSize: 12, color: colors.textSecondary, lineHeight: 18 },
  kuisCTACard: {
    backgroundColor: colors.card,
    borderRadius: 18,
    padding: 18,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    borderWidth: 2,
    borderColor: colors.primary,
  },
  kuisCTACardLive: {
    backgroundColor: colors.primary,
    borderColor: colors.primaryDark,
  },
  kuisCTAIconBox: {
    width: 52,
    height: 52,
    borderRadius: 14,
    backgroundColor: colors.primaryLight,
    justifyContent: 'center',
    alignItems: 'center',
  },
  kuisCTAIconBoxLive: { backgroundColor: 'rgba(255,255,255,0.2)' },
  kuisCTAIcon: { fontSize: 26 },
  kuisCTATextBox: { flex: 1, gap: 4 },
  kuisCTATitle: { fontSize: 15, fontWeight: '900', color: colors.primary },
  kuisCTASub: { fontSize: 12, color: colors.textSecondary, lineHeight: 18 },
  kuisCTAArrow: { fontSize: 24, color: colors.primary, fontWeight: '300' },
  soalInfoBanner: {
    backgroundColor: colors.background,
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: colors.border,
  },
  soalInfoText: { fontSize: 12, color: colors.textSecondary, fontWeight: '600', lineHeight: 18 },
  inlineActionBtn: {
    marginTop: 12,
    backgroundColor: colors.primary,
    borderRadius: 12,
    paddingVertical: 12,
    paddingHorizontal: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  inlineActionBtnText: {
    color: 'white',
    fontSize: 13,
    fontWeight: '800',
  },
});
