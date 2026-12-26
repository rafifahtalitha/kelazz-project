import React, { useMemo } from 'react';
import { View, StyleSheet } from 'react-native';
import QRCode from 'qrcode';

export default function DynamicQRCode({ value, size = 164, color = '#0F172A', backgroundColor = '#FFFFFF' }) {
  const matrix = useMemo(() => {
    if (!value) return null;
    try {
      const qr = QRCode.create(String(value), { errorCorrectionLevel: 'M' });
      const count = qr.modules.size;
      const rows = [];
      for (let r = 0; r < count; r += 1) {
        const row = [];
        for (let c = 0; c < count; c += 1) {
          row.push(Boolean(qr.modules.get(r, c)));
        }
        rows.push(row);
      }
      return rows;
    } catch (_) {
      return null;
    }
  }, [value]);

  if (!matrix) return null;

  const moduleCount = matrix.length;
  const cellSize = Math.floor(size / moduleCount);
  const actualSize = cellSize * moduleCount;

  return (
    <View style={[styles.container, { backgroundColor, padding: cellSize * 2 }]}>
      <View style={{ width: actualSize, height: actualSize }}>
        {matrix.map((row, rIdx) => (
          <View key={rIdx} style={styles.row}>
            {row.map((isDark, cIdx) => (
              <View
                key={cIdx}
                style={{
                  width: cellSize,
                  height: cellSize,
                  backgroundColor: isDark ? color : backgroundColor,
                }}
              />
            ))}
          </View>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    borderRadius: 14,
    alignSelf: 'center',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  row: {
    flexDirection: 'row',
  },
});
