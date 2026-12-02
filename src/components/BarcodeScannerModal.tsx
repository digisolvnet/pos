import React, { useState } from 'react';
import {
  Modal,
  Platform,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { CameraView, useCameraPermissions } from 'expo-camera';
import { playScanBeep } from '../utils/sound';

interface BarcodeScannerModalProps {
  visible: boolean;
  onClose: () => void;
  onScanned: (barcode: string) => void;
}

export default function BarcodeScannerModal({
  visible,
  onClose,
  onScanned,
}: BarcodeScannerModalProps) {
  const [permission, requestPermission] = useCameraPermissions();
  const [manualCode, setManualCode] = useState('');
  const [scannedOnce, setScannedOnce] = useState(false);

  const handleBarCodeScanned = ({ data }: { data: string }) => {
    if (scannedOnce || !data) return;
    setScannedOnce(true);
    playScanBeep();
    onScanned(data);
    setTimeout(() => setScannedOnce(false), 1200);
  };

  const handleManualLookup = () => {
    const trimmed = manualCode.trim();
    if (!trimmed) return;
    playScanBeep();
    setManualCode('');
    onScanned(trimmed);
  };

  return (
    <Modal visible={visible} animationType="slide" transparent>
      <View style={styles.overlay}>
        <View style={styles.card}>
          <View style={styles.header}>
            <Text style={styles.title}>Barcode Scan Karein</Text>
            <TouchableOpacity onPress={onClose} style={styles.closeBtn}>
              <Text style={styles.closeBtnText}>✕</Text>
            </TouchableOpacity>
          </View>

          {Platform.OS !== 'web' ? (
            <View style={styles.cameraBox}>
              {!permission?.granted ? (
                <View style={styles.permBox}>
                  <Text style={styles.permText}>
                    Barcode scan karne ke liye Camera permission zaroori hai.
                  </Text>
                  <TouchableOpacity
                    style={styles.permBtn}
                    onPress={requestPermission}
                  >
                    <Text style={styles.permBtnText}>Camera Allow Karein</Text>
                  </TouchableOpacity>
                </View>
              ) : (
                <CameraView
                  style={styles.camera}
                  facing="back"
                  onBarcodeScanned={handleBarCodeScanned}
                />
              )}
            </View>
          ) : (
            <View style={styles.webNote}>
              <Text style={styles.webNoteText}>
                Mobile par yahan live Camera Scanner chalega. Web preview mein aap
                neeche barcode number daal kar test kar sakte hain:
              </Text>
            </View>
          )}

          <Text style={styles.label}>Manual / Test Barcode Lookup</Text>
          <View style={styles.manualRow}>
            <TextInput
              style={styles.input}
              placeholder="Barcode number daalein..."
              value={manualCode}
              onChangeText={setManualCode}
              onSubmitEditing={handleManualLookup}
            />
            <TouchableOpacity
              style={styles.lookupBtn}
              onPress={handleManualLookup}
            >
              <Text style={styles.lookupBtnText}>Search</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.6)',
    justifyContent: 'center',
    padding: 16,
  },
  card: {
    backgroundColor: '#FFF',
    borderRadius: 16,
    padding: 16,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  title: { fontSize: 18, fontWeight: '700', color: '#0F172A' },
  closeBtn: { padding: 6 },
  closeBtnText: { fontSize: 18, color: '#64748B', fontWeight: '700' },
  cameraBox: {
    height: 240,
    borderRadius: 12,
    overflow: 'hidden',
    backgroundColor: '#0F172A',
    marginBottom: 14,
  },
  camera: { flex: 1 },
  permBox: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 16,
  },
  permText: { color: '#E2E8F0', textAlign: 'center', marginBottom: 12 },
  permBtn: {
    backgroundColor: '#2563EB',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 8,
  },
  permBtnText: { color: '#FFF', fontWeight: '700' },
  webNote: {
    backgroundColor: '#EFF6FF',
    padding: 12,
    borderRadius: 10,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: '#BFDBFE',
  },
  webNoteText: { color: '#1E3A8A', fontSize: 13, lineHeight: 18 },
  label: { fontSize: 13, fontWeight: '600', color: '#334155', marginBottom: 6 },
  manualRow: { flexDirection: 'row', gap: 8 },
  input: {
    flex: 1,
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 8,
    paddingHorizontal: 12,
    height: 42,
    fontSize: 15,
    backgroundColor: '#F8FAFC',
  },
  lookupBtn: {
    backgroundColor: '#1E3A8A',
    paddingHorizontal: 16,
    borderRadius: 8,
    justifyContent: 'center',
  },
  lookupBtnText: { color: '#FFF', fontWeight: '700', fontSize: 14 },
});
