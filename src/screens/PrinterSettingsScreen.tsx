import React, { useEffect, useState } from 'react';
import {
  Platform,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import * as Print from 'expo-print';
import {
  DEFAULT_PRINTER_SETTINGS,
  getPrinterSettings,
  PrinterSettings,
  savePrinterSettings,
} from '../db/database';
import BarcodeView from '../components/BarcodeView';

export default function PrinterSettingsScreen() {
  const [settings, setSettings] = useState<PrinterSettings>(DEFAULT_PRINTER_SETTINGS);
  const [savedBanner, setSavedBanner] = useState(false);
  const [connMode, setConnMode] = useState<'Bluetooth' | 'USB' | 'WiFi'>('Bluetooth');
  const [autoPrint, setAutoPrint] = useState(false);

  useEffect(() => {
    getPrinterSettings().then(setSettings);
  }, []);

  const handleSave = async () => {
    await savePrinterSettings(settings);
    setSavedBanner(true);
    setTimeout(() => setSavedBanner(false), 2500);
  };

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Printer & Templates</Text>
        <Text style={styles.headerSubtitle}>
          Barcode Sticker & Receipt Printer Setup
        </Text>
      </View>

      <ScrollView contentContainerStyle={styles.content}>
        {/* Connected Printer Status Card */}
        <View
          style={{
            backgroundColor: '#FFF',
            borderRadius: 12,
            padding: 14,
            marginBottom: 12,
            borderWidth: 1,
            borderColor: '#CBD5E1',
            flexDirection: 'row',
            justifyContent: 'space-between',
            alignItems: 'center',
          }}
        >
          <View style={{ flex: 1 }}>
            <Text style={{ fontSize: 12, color: '#64748B', fontWeight: '600' }}>
              Connected Printer (Bluetooth / System)
            </Text>
            <Text style={{ fontSize: 16, fontWeight: '700', color: '#0F172A', marginTop: 2 }}>
              {settings.printerName.trim() || 'Koi Printer Connected Nahi'}
            </Text>
            <Text style={{ fontSize: 12, color: '#475569', marginTop: 2 }}>
              Paper: {settings.printerType.toUpperCase()} • Sticker: {settings.stickerSize}
            </Text>
          </View>
          <View
            style={{
              backgroundColor: settings.printerName.trim() ? '#DCFCE7' : '#FEE2E2',
              paddingHorizontal: 10,
              paddingVertical: 5,
              borderRadius: 12,
            }}
          >
            <Text
              style={{
                fontSize: 12,
                fontWeight: '700',
                color: settings.printerName.trim() ? '#166534' : '#DC2626',
              }}
            >
              {settings.printerName.trim() ? 'Connected' : 'Offline'}
            </Text>
          </View>
        </View>

        {savedBanner && (
          <View style={styles.savedBanner}>
            <Text style={styles.savedBannerText}>
              Settings save ho gayi hain!
            </Text>
          </View>
        )}

        <Text style={styles.label}>Dukaan Ka Naam (Shop Name)</Text>
        <TextInput
          style={styles.input}
          value={settings.shopName}
          onChangeText={(shopName) => setSettings({ ...settings, shopName })}
          placeholder="Jaise: Sharma Kirana Store"
        />

        <Text style={styles.label}>Printer Ka Naam / Model</Text>
        <TextInput
          style={styles.input}
          value={settings.printerName}
          onChangeText={(printerName) => setSettings({ ...settings, printerName })}
          placeholder="Jaise: Rugtek BP02 Bluetooth"
        />

        <Text style={styles.label}>Printer Type (Paper Width)</Text>
        <View style={styles.chipRow}>
          {(['58mm', '80mm', 'a4'] as const).map((type) => (
            <TouchableOpacity
              key={type}
              style={[
                styles.chip,
                settings.printerType === type && styles.chipActive,
              ]}
              onPress={() => setSettings({ ...settings, printerType: type })}
            >
              <Text
                style={[
                  styles.chipText,
                  settings.printerType === type && styles.chipTextActive,
                ]}
              >
                {type === 'a4' ? 'A4 Sheet' : `${type} Thermal`}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        <Text style={styles.label}>Barcode Sticker Size</Text>
        <View style={styles.chipRow}>
          {(['38x25mm', '50x25mm', '50x38mm'] as const).map((size) => (
            <TouchableOpacity
              key={size}
              style={[
                styles.chip,
                settings.stickerSize === size && styles.chipActive,
              ]}
              onPress={() => setSettings({ ...settings, stickerSize: size })}
            >
              <Text
                style={[
                  styles.chipText,
                  settings.stickerSize === size && styles.chipTextActive,
                ]}
              >
                {size}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        <Text style={styles.label}>Sticker Template</Text>
        <View style={styles.chipRow}>
          <TouchableOpacity
            style={[
              styles.chip,
              settings.stickerTemplate === 'full' && styles.chipActive,
            ]}
            onPress={() => setSettings({ ...settings, stickerTemplate: 'full' })}
          >
            <Text
              style={[
                styles.chipText,
                settings.stickerTemplate === 'full' && styles.chipTextActive,
              ]}
            >
              Full (Shop + Name + MRP)
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[
              styles.chip,
              settings.stickerTemplate === 'compact' && styles.chipActive,
            ]}
            onPress={() =>
              setSettings({ ...settings, stickerTemplate: 'compact' })
            }
          >
            <Text
              style={[
                styles.chipText,
                settings.stickerTemplate === 'compact' && styles.chipTextActive,
              ]}
            >
              Compact (Name + MRP)
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[
              styles.chip,
              settings.stickerTemplate === 'barcode_only' && styles.chipActive,
            ]}
            onPress={() =>
              setSettings({ ...settings, stickerTemplate: 'barcode_only' })
            }
          >
            <Text
              style={[
                styles.chipText,
                settings.stickerTemplate === 'barcode_only' &&
                  styles.chipTextActive,
              ]}
            >
              Only Barcode
            </Text>
          </TouchableOpacity>
        </View>

        {/* Live Sticker Preview */}
        <Text style={styles.label}>Live Sticker Preview ({settings.stickerSize})</Text>
        <View style={styles.previewBox}>
          {settings.stickerTemplate === 'full' && (
            <Text style={styles.previewShop}>
              {settings.shopName || 'Meri Dukaan'}
            </Text>
          )}
          {settings.stickerTemplate !== 'barcode_only' && (
            <>
              <Text style={styles.previewName}>Sample Product 1kg</Text>
              <Text style={styles.previewPrice}>MRP: ₹50.00</Text>
            </>
          )}
          <BarcodeView value="2001234567890" width={200} height={50} />
        </View>

        <Text style={styles.label}>Connection Mode (Internal Setup)</Text>
        <View style={styles.chipRow}>
          {(['Bluetooth', 'USB', 'WiFi'] as const).map((mode) => (
            <TouchableOpacity
              key={mode}
              style={[styles.chip, connMode === mode && styles.chipActive]}
              onPress={() => setConnMode(mode)}
            >
              <Text style={[styles.chipText, connMode === mode && styles.chipTextActive]}>
                {mode}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        <View
          style={{
            flexDirection: 'row',
            justifyContent: 'space-between',
            alignItems: 'center',
            backgroundColor: '#FFF',
            padding: 12,
            borderRadius: 10,
            marginTop: 14,
            borderWidth: 1,
            borderColor: '#CBD5E1',
          }}
        >
          <Text style={{ fontSize: 14, fontWeight: '600', color: '#0F172A' }}>
            Auto-Print on Bill Complete
          </Text>
          <Switch value={autoPrint} onValueChange={setAutoPrint} />
        </View>

        <TouchableOpacity
          style={[styles.saveBtn, { backgroundColor: '#1E3A8A', marginTop: 14 }]}
          onPress={async () => {
            const html = `<html><body style="font-family:sans-serif;text-align:center;padding:16px;"><h3>${settings.shopName}</h3><p>Printer Test OK (${connMode} • ${settings.printerType})</p></body></html>`;
            if (Platform.OS === 'web' && typeof window !== 'undefined') {
              const w = window.open('', '_blank', 'width=360,height=300');
              if (w) {
                w.document.write(html);
                w.document.close();
                w.print();
                return;
              }
            }
            try {
              await Print.printAsync({ html });
            } catch {
              // cancelled
            }
          }}
        >
          <Text style={styles.saveBtnText}>Test Print</Text>
        </TouchableOpacity>

        <TouchableOpacity style={styles.saveBtn} onPress={handleSave}>
          <Text style={styles.saveBtnText}>Settings Save Karein</Text>
        </TouchableOpacity>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F4F6F9' },
  header: {
    backgroundColor: '#1E3A8A',
    paddingTop: 12,
    paddingBottom: 14,
    paddingHorizontal: 16,
  },
  headerTitle: { color: '#FFF', fontSize: 22, fontWeight: '700' },
  headerSubtitle: { color: '#BFDBFE', fontSize: 13, marginTop: 2 },
  content: { padding: 16, paddingBottom: 40 },
  savedBanner: {
    backgroundColor: '#DCFCE7',
    borderColor: '#86EFAC',
    borderWidth: 1,
    padding: 12,
    borderRadius: 10,
    marginBottom: 12,
  },
  savedBannerText: { color: '#166534', fontWeight: '700', textAlign: 'center' },
  label: {
    fontSize: 13,
    fontWeight: '600',
    color: '#334155',
    marginTop: 14,
    marginBottom: 6,
  },
  input: {
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 8,
    paddingHorizontal: 12,
    height: 44,
    fontSize: 15,
    backgroundColor: '#FFF',
    color: '#0F172A',
  },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 20,
    backgroundColor: '#E2E8F0',
  },
  chipActive: { backgroundColor: '#1E3A8A' },
  chipText: { fontSize: 13, fontWeight: '600', color: '#334155' },
  chipTextActive: { color: '#FFF' },
  previewBox: {
    backgroundColor: '#FFF',
    borderRadius: 12,
    padding: 16,
    alignItems: 'center',
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: '#94A3B8',
    marginTop: 4,
  },
  previewShop: { fontSize: 12, fontWeight: '700', color: '#475569' },
  previewName: { fontSize: 15, fontWeight: '700', color: '#0F172A', marginTop: 2 },
  previewPrice: { fontSize: 14, fontWeight: '700', color: '#16A34A', marginBottom: 8 },
  saveBtn: {
    marginTop: 24,
    backgroundColor: '#16A34A',
    paddingVertical: 14,
    borderRadius: 10,
    alignItems: 'center',
  },
  saveBtnText: { color: '#FFF', fontSize: 16, fontWeight: '700' },
});
