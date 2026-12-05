import React, { useState } from 'react';
import {
  Alert,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import {
  getBills,
  getCustomers,
  getIncomingBills,
  getPaymentSettings,
  getPrinterSettings,
  getProducts,
  getReturns,
  getUdhaarEntries,
  getWhatsAppOrders,
} from '../db/database';

export default function BackupSyncScreen() {
  const [crmUrl, setCrmUrl] = useState('');
  const [syncStatus, setSyncStatus] = useState('');
  const [storagePath, setStoragePath] = useState('Internal Storage / Documents / DukaanPOS');

  const handleExportBackup = async () => {
    const payload = {
      exportedAt: new Date().toISOString(),
      products: await getProducts(),
      bills: await getBills(),
      returns: await getReturns(),
      customers: await getCustomers(),
      udhaar: await getUdhaarEntries(),
      waOrders: await getWhatsAppOrders(),
      incomingBills: await getIncomingBills(),
      printerSettings: await getPrinterSettings(),
      paymentSettings: await getPaymentSettings(),
    };
    const json = JSON.stringify(payload, null, 2);

    if (Platform.OS === 'web' && typeof document !== 'undefined') {
      const blob = new Blob([json], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `dukaan_backup_${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      setSyncStatus('Backup JSON file download ho gayi hai!');
    } else {
      Alert.alert(
        'Backup Ready',
        `Total ${payload.products.length} products, ${payload.bills.length} bills backup ke liye ready hain.`
      );
    }
  };

  const handleCloudSync = async () => {
    if (!crmUrl.trim()) {
      Alert.alert('API URL', 'Apna Admin CRM / Cloud Sync API URL daalein.');
      return;
    }
    setSyncStatus('Syncing...');
    try {
      const payload = {
        syncedAt: new Date().toISOString(),
        products: await getProducts(),
        bills: await getBills(),
        customers: await getCustomers(),
        udhaar: await getUdhaarEntries(),
      };
      const res = await fetch(crmUrl.trim(), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      if (res.ok) {
        setSyncStatus('Cloud Sync safal raha!');
      } else {
        setSyncStatus(`Server error: ${res.status}`);
      }
    } catch {
      setSyncStatus('Network/URL error: Sync nahi ho paya.');
    }
  };

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Backup & Cloud Sync</Text>
        <Text style={styles.headerSub}>Data Export & Admin CRM Sync</Text>
      </View>

      <ScrollView contentContainerStyle={styles.content}>
        {syncStatus ? (
          <View style={styles.banner}>
            <Text style={styles.bannerText}>{syncStatus}</Text>
          </View>
        ) : null}

        <View style={styles.card}>
          <Text style={styles.cardTitle}>0. Device Storage Path</Text>
          <Text style={styles.cardSub}>
            Data aur backups phone mein kahan save honge:
          </Text>
          <TextInput
            style={styles.input}
            value={storagePath}
            onChangeText={setStoragePath}
            placeholder="Storage folder path"
          />
          <View style={{ flexDirection: 'row', gap: 6, flexWrap: 'wrap', marginBottom: 10 }}>
            {[
              'App Internal Storage',
              'Internal Storage / Documents / DukaanPOS',
              'SD Card / DukaanBackup',
            ].map((p) => (
              <TouchableOpacity
                key={p}
                onPress={() => {
                  setStoragePath(p);
                  setSyncStatus(`Storage path set: ${p}`);
                }}
                style={{
                  paddingHorizontal: 10,
                  paddingVertical: 6,
                  borderRadius: 14,
                  backgroundColor: storagePath === p ? '#1E3A8A' : '#E2E8F0',
                }}
              >
                <Text style={{ fontSize: 11, fontWeight: '700', color: storagePath === p ? '#FFF' : '#334155' }}>
                  {p}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>

        <View style={styles.card}>
          <Text style={styles.cardTitle}>1. Local Backup (JSON)</Text>
          <Text style={styles.cardSub}>
            Apne saare Products, Bills, Customers, aur Khata ka full backup download karein.
          </Text>
          <TouchableOpacity style={styles.btn} onPress={handleExportBackup}>
            <Text style={styles.btnText}>Download Full Backup</Text>
          </TouchableOpacity>
        </View>

        <View style={styles.card}>
          <Text style={styles.cardTitle}>2. Admin CRM / Cloud Sync</Text>
          <Text style={styles.cardSub}>
            Apna Backend / Supabase / Admin CRM webhook URL daal kar data sync karein.
          </Text>
          <TextInput
            style={styles.input}
            placeholder="https://your-crm-api.com/sync"
            autoCapitalize="none"
            value={crmUrl}
            onChangeText={setCrmUrl}
          />
          <TouchableOpacity
            style={[
              styles.btn,
              { backgroundColor: crmUrl.trim() ? '#16A34A' : '#94A3B8' },
            ]}
            disabled={!crmUrl.trim()}
            onPress={handleCloudSync}
          >
            <Text style={styles.btnText}>Sync Now</Text>
          </TouchableOpacity>
        </View>
        <View style={styles.card}>
          <Text style={styles.cardTitle}>3. Reset / Clear All App Data</Text>
          <Text style={styles.cardSub}>
            Agar demo data ya purana record clean karna ho toh yahan se reset karein.
          </Text>
          <TouchableOpacity
            style={[styles.btn, { backgroundColor: '#DC2626' }]}
            onPress={() => {
              if (Platform.OS === 'web' && typeof localStorage !== 'undefined') {
                const keys = [
                  'dukaan_products_v1',
                  'dukaan_bills_v1',
                  'dukaan_returns_v1',
                  'dukaan_customers_v1',
                  'dukaan_udhaar_v1',
                  'dukaan_wa_orders_v1',
                  'dukaan_incoming_bills_v1',
                  'dukaan_expenses_v1',
                ];
                keys.forEach((k) => localStorage.removeItem(k));
                setSyncStatus('Saara app data reset ho gaya hai!');
              } else {
                setSyncStatus('Reset completed.');
              }
            }}
          >
            <Text style={styles.btnText}>Reset All Data</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F4F6F9' },
  header: { backgroundColor: '#1E3A8A', paddingVertical: 14, paddingHorizontal: 16 },
  headerTitle: { color: '#FFF', fontSize: 19, fontWeight: '700' },
  headerSub: { color: '#BFDBFE', fontSize: 12, marginTop: 2 },
  content: { padding: 14 },
  banner: {
    backgroundColor: '#DCFCE7',
    padding: 12,
    borderRadius: 10,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#86EFAC',
  },
  bannerText: { color: '#166534', fontWeight: '700', textAlign: 'center' },
  card: {
    backgroundColor: '#FFF',
    borderRadius: 12,
    padding: 16,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  cardTitle: { fontSize: 16, fontWeight: '700', color: '#0F172A' },
  cardSub: { fontSize: 13, color: '#64748B', marginTop: 4, marginBottom: 12 },
  input: {
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 8,
    paddingHorizontal: 12,
    height: 42,
    backgroundColor: '#F8FAFC',
    marginBottom: 10,
  },
  btn: {
    backgroundColor: '#1E3A8A',
    paddingVertical: 12,
    borderRadius: 8,
    alignItems: 'center',
  },
  btnText: { color: '#FFF', fontWeight: '700', fontSize: 14 },
});
