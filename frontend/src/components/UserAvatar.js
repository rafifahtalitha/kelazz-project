import React from 'react';
import { Image, Text } from 'react-native';

export const PRESET_AVATARS = {
  'preset:avatar-1': require('../../assets/avatars/avatar-1.png'),
  'preset:avatar-2': require('../../assets/avatars/avatar-2.png'),
  'preset:avatar-3': require('../../assets/avatars/avatar-3.png'),
  'preset:avatar-4': require('../../assets/avatars/avatar-4.png'),
  'preset:avatar-5': require('../../assets/avatars/avatar-5.png'),
  'preset:avatar-6': require('../../assets/avatars/avatar-6.png'),
};

export const AVATAR_PRESET_KEYS = Object.keys(PRESET_AVATARS);

export function isPresetAvatar(avatar) {
  return typeof avatar === 'string' && Boolean(PRESET_AVATARS[avatar.trim()]);
}

export function isAvatarImage(avatar) {
  return (
    typeof avatar === 'string' &&
    /^(data:image\/|https?:\/\/|file:\/\/)/i.test(avatar.trim())
  );
}

export default function UserAvatar({
  avatar,
  fallback = '👨‍🎓',
  size = 36,
  textStyle,
  imageStyle,
}) {
  const value = typeof avatar === 'string' ? avatar.trim() : avatar || fallback;
  const presetSource = typeof value === 'string' ? PRESET_AVATARS[value] : null;

  if (presetSource) {
    return (
      <Image
        source={presetSource}
        style={[
          { width: size, height: size, borderRadius: size / 2 },
          imageStyle,
        ]}
        resizeMode="cover"
      />
    );
  }

  if (isAvatarImage(value)) {
    return (
      <Image
        source={{ uri: value }}
        style={[
          { width: size, height: size, borderRadius: size / 2 },
          imageStyle,
        ]}
        resizeMode="cover"
      />
    );
  }

  return <Text style={textStyle}>{value || fallback}</Text>;
}
