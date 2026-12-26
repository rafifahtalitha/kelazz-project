import React, { useEffect, useRef, useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Alert,
  ActivityIndicator,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import apiClient from '../api/client';
<<<<<<< HEAD
import UserAvatar from './UserAvatar';
=======
>>>>>>> upstream/main
import { colors } from '../theme/colors';
import { tampilkanNotifikasiLokal } from '../utils/notificationHelper';

export default function QuizInviteOverlay({ navigationRef }) {
  const insets = useSafeAreaInsets();
  const [activeInvite, setActiveInvite] = useState(null);
  const [isAccepting, setIsAccepting] = useState(false);
  const seenInviteIdsRef = useRef(new Set());
  const dismissedIdsRef = useRef(new Set());

  useEffect(() => {
    let active = true;

    const checkInvitations = async () => {
      try {
        const res = await apiClient.get('/api/kuis/undangan');
        const list = res.data?.undangan || [];
        if (!active) return;

        for (const inv of list) {
          if (!seenInviteIdsRef.current.has(inv.id_undangan)) {
            seenInviteIdsRef.current.add(inv.id_undangan);
            tampilkanNotifikasiLokal({
              title: 'Undangan Live Quiz! ⚔️',
              body: `${inv.pengirim_nama} mengundangmu ke kuis "${inv.judul_kuis}". Ketuk untuk langsung gabung!`,
              data: {
                screen: 'LiveQuizJoin',
                id_undangan: inv.id_undangan,
                kode_game: inv.kode_game,
              },
            });
          }
        }

        const nextVisible = list.find((inv) => !dismissedIdsRef.current.has(inv.id_undangan)) || null;
        setActiveInvite(nextVisible);
      } catch (_) {
        // abaikan jika sedang offline/timeout
      }
    };

    checkInvitations();
    const interval = setInterval(checkInvitations, 4000);
    return () => {
      active = false;
      clearInterval(interval);
    };
  }, []);

  if (!activeInvite) return null;

  const handleDismiss = () => {
    dismissedIdsRef.current.add(activeInvite.id_undangan);
    setActiveInvite(null);
  };

  const handleAcceptNow = async () => {
    setIsAccepting(true);
    try {
      const res = await apiClient.post(`/api/kuis/undangan/${activeInvite.id_undangan}/terima`);
      dismissedIdsRef.current.add(activeInvite.id_undangan);
      setActiveInvite(null);

      if (navigationRef?.isReady()) {
        navigationRef.navigate('LiveQuizJoin', {
          acceptedRoom: {
            id_ruang_main: res.data.id_ruang_main,
            kode_game: res.data.kode_game,
          },
        });
      }
    } catch (error) {
      Alert.alert(
        'Gagal Bergabung',
        error.response?.data?.pesan || 'Undangan sudah kedaluwarsa atau permainan sudah dimulai.'
      );
      dismissedIdsRef.current.add(activeInvite.id_undangan);
      setActiveInvite(null);
    } finally {
      setIsAccepting(false);
    }
  };

  return (
    <View style={[styles.wrapper, { top: Math.max(insets.top + 8, 16) }]} pointerEvents="box-none">
      <View style={styles.banner}>
        <TouchableOpacity
          style={styles.contentRow}
          activeOpacity={0.85}
          onPress={handleAcceptNow}
          disabled={isAccepting}
        >
<<<<<<< HEAD
          <UserAvatar
            avatar={activeInvite.pengirim_avatar}
            fallback="⚔️"
            size={32}
            textStyle={styles.avatar}
          />
=======
          <Text style={styles.avatar}>{activeInvite.pengirim_avatar || '⚔️'}</Text>
>>>>>>> upstream/main
          <View style={{ flex: 1 }}>
            <Text style={styles.title} numberOfLines={1}>
              Undangan Kuis dari {activeInvite.pengirim_nama}
            </Text>
            <Text style={styles.subtitle} numberOfLines={1}>
              "{activeInvite.judul_kuis}" • Ketuk untuk langsung gabung
            </Text>
          </View>
        </TouchableOpacity>

        <View style={styles.actions}>
          <TouchableOpacity
            style={styles.acceptBtn}
            onPress={handleAcceptNow}
            disabled={isAccepting}
          >
            {isAccepting ? (
              <ActivityIndicator size="small" color="white" />
            ) : (
              <Text style={styles.acceptText}>Gabung</Text>
            )}
          </TouchableOpacity>
          <TouchableOpacity style={styles.closeBtn} onPress={handleDismiss} disabled={isAccepting}>
            <Text style={styles.closeText}>✕</Text>
          </TouchableOpacity>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    position: 'absolute',
    left: 14,
    right: 14,
    zIndex: 999,
  },
  banner: {
    backgroundColor: colors.card,
    borderRadius: 16,
    padding: 12,
    borderWidth: 2,
    borderColor: colors.primary,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.16,
    shadowRadius: 10,
    elevation: 8,
  },
  contentRow: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  avatar: {
    fontSize: 26,
  },
  title: {
    fontSize: 13,
    fontWeight: '800',
    color: colors.textPrimary,
  },
  subtitle: {
    fontSize: 11,
    color: colors.textSecondary,
    marginTop: 2,
  },
  actions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  acceptBtn: {
    backgroundColor: colors.primary,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  acceptText: {
    color: 'white',
    fontSize: 12,
    fontWeight: '800',
  },
  closeBtn: {
    paddingHorizontal: 6,
    paddingVertical: 6,
  },
  closeText: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.textSecondary,
  },
});
