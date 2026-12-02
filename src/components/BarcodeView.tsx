import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Rect } from 'react-native-svg';

interface BarcodeViewProps {
  value: string;
  width?: number;
  height?: number;
}

export function generateUniqueBarcode(): string {
  const ts = Date.now().toString().slice(-8);
  const rand = Math.floor(10 + Math.random() * 90).toString();
  return `200${ts}${rand}`;
}

// Standard Code 128 bar/space widths (indices 0..106)
const CODE128_PATTERNS: string[] = [
  '212222', '222122', '222221', '121223', '121322', '131222', '122213', '122312', '132212', '221213',
  '221312', '231212', '112232', '122132', '122231', '113222', '123122', '123221', '223211', '221132',
  '221231', '213212', '223112', '312131', '311222', '321122', '321221', '312212', '322112', '322211',
  '212123', '212321', '232121', '111323', '131123', '131321', '112313', '132113', '132311', '211313',
  '231113', '231311', '112133', '112331', '132131', '113123', '113321', '133121', '313121', '211331',
  '231131', '213113', '213311', '213131', '311123', '311321', '331121', '312113', '312311', '332111',
  '314111', '221411', '431111', '111224', '111422', '121124', '121421', '141122', '141221', '112214',
  '112412', '122114', '122411', '142112', '142211', '241211', '221114', '413111', '241112', '134111',
  '111242', '121142', '121241', '114212', '124112', '124211', '411212', '421112', '421211', '212141',
  '214121', '412121', '111143', '111341', '131141', '114113', '114311', '411113', '411311', '113141',
  '114131', '311141', '411131', '211412', '211214', '211232', '2331112',
];

function encodeCode128B(text: string): number[] {
  const codes: number[] = [104]; // Start Code B
  let checksum = 104;

  for (let i = 0; i < text.length; i++) {
    const charCode = text.charCodeAt(i);
    const val = charCode >= 32 && charCode <= 126 ? charCode - 32 : 0;
    codes.push(val);
    checksum += val * (i + 1);
  }

  codes.push(checksum % 103); // Checksum digit
  codes.push(106); // Stop pattern

  const bars: number[] = [];
  for (const c of codes) {
    const pattern = CODE128_PATTERNS[c] || CODE128_PATTERNS[0];
    for (let j = 0; j < pattern.length; j++) {
      bars.push(Number(pattern[j]));
    }
  }
  return bars;
}

export function buildBarcodeSvgString(
  value: string,
  width = 180,
  height = 48
): string {
  if (!value) return '';
  const bars = encodeCode128B(value);
  const quietZone = 10; // 10x module quiet zone on each side
  const totalUnits = bars.reduce((sum, b) => sum + b, 0) + quietZone * 2;
  const unitWidth = width / totalUnits;
  let x = quietZone * unitWidth;
  let rects = `<rect x="0" y="0" width="${width}" height="${height}" fill="#FFFFFF" />`;
  bars.forEach((units, idx) => {
    const w = units * unitWidth;
    if (idx % 2 === 0) {
      rects += `<rect x="${x.toFixed(2)}" y="0" width="${w.toFixed(2)}" height="${height}" fill="#000000" />`;
    }
    x += w;
  });
  return `<svg width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" xmlns="http://www.w3.org/2000/svg">${rects}</svg>`;
}

export default function BarcodeView({
  value,
  width = 240,
  height = 70,
}: BarcodeViewProps) {
  if (!value) return null;

  const bars = encodeCode128B(value);
  const quietZone = 10;
  const totalUnits = bars.reduce((sum, b) => sum + b, 0) + quietZone * 2;
  const unitWidth = width / totalUnits;

  let x = quietZone * unitWidth;
  const rects: React.ReactNode[] = [];
  bars.forEach((units, idx) => {
    const w = units * unitWidth;
    if (idx % 2 === 0) {
      rects.push(
        <Rect key={idx} x={x} y={0} width={w} height={height} fill="#000000" />
      );
    }
    x += w;
  });

  return (
    <View style={styles.container}>
      <Svg width={width} height={height}>
        <Rect x={0} y={0} width={width} height={height} fill="#FFFFFF" />
        {rects}
      </Svg>
      <Text style={styles.codeText}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    paddingVertical: 10,
    paddingHorizontal: 14,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  codeText: {
    marginTop: 6,
    fontSize: 13,
    fontWeight: '600',
    letterSpacing: 2,
    color: '#0F172A',
  },
});
