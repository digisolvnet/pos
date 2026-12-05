import React, { useEffect, useState } from 'react';
import {
  FlatList,
  Platform,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { addAuditLog, AuditLogEntry, getAuditLogs } from '../db/database';
import { hashSecret } from '../utils/security';

const PIN_KEY = 'dukaan_app_pin_hash_v1';

export default function SecurityAuditScreen() {
  const [logs, setLogs] = useState<AuditLogEntry[]>([]);
  const [pin, setPin] = useState('');
  const [pinSaved, setPinSaved] = useState(false);

  const load = () => getAuditLogs().then(setLogs);
  useEffect(() => {
    load();
    if (Platform.OS === 'web' && typeof localStorage !== 'undefined') {
      setPinSaved(!!localStorage.getItem(PIN_KEY));
    }
  }, []);

  const handleSavePin = async () => {
    if (pin.trim().length < 4) return;
    const hashed = hashSecret(pin.trim());
    if (Platform.OS === 'web' && typeof localStorage !== 'undefined') {
      localStorage.setItem(PIN_KEY, hashed);
    }
    await addAuditLog('SECURITY', 'APP_PIN', '4-digit App Security PIN updated (hashed)');
    setPin('');
    setPinSaved(true);
    load();
  };

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Security & Edit Log</Text>
        <Text style={styles.headerSub}>
          Tally-Style Uneditable Audit Trail & App PIN
        </Text>
      </View>

      <View style={styles.card}>
        <Text style={styles.cardTitle}>
          App Security PIN {pinSaved ? '(Active ✅)' : '(Not Set)'}
        </Text>
        <View style={{ flexDirection: 'row', gap: 8, marginTop: 8 }}>
          <TextInput
            style={styles.input}
            placeholder="4-digit PIN set karein"
            keyboardType="numeric"
            secureTextEntry
            maxLength={6}
            value={pin}
            onChangeText={setPin}
          />
          <TouchableOpacity
            style={[styles.btn, pin.trim().length < 4 && { backgroundColor: '#94A3B8' }]}
            disabled={pin.trim().length < 4}
            onPress={handleSavePin}
          >
            <Text style={styles.btnText}>Set PIN</Text>
          </TouchableOpacity>
        </View>
      </View>

      <Text style={styles.sectionTitle}>Uneditable Edit Log ({logs.length})</Text>
      <FlatList
        data={logs}
        keyExtractor={(l) => String(l.id)}
        contentContainerStyle={styles.list}
        ListEmptyComponent={
          <Text style={styles.empty}>Abhi koi audit log entry nahi hai.</Text>
        }
        renderItem={({ item }) => (
          <View style={styles.logRow}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
              <Text style={styles.logAction}>
                [{item.action}] {item.entity}
              </Text>
              <Text style={styles.logTime}>
                {new Date(item.createdAt).toLocaleString()}
              </Text>
            </View>
            <Text style={styles.logDetails}>{item.details}</Text>
          </View>
        )}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F4F6F9' },
  header: { backgroundColor: '#0F172A', paddingVertical: 14, paddingHorizontal: 16 },
  headerTitle: { color: '#FFF', fontSize: 19, fontWeight: '700' },
  headerSub: { color: '#94A3B8', fontSize: 12, marginTop: 2 },
  card: {
    backgroundColor: '#FFF',
    margin: 12,
    padding: 14,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  cardTitle: { fontSize: 15, fontWeight: '700', color: '#0F172A' },
  input: {
    flex: 1,
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 8,
    paddingHorizontal: 12,
    height: 40,
    backgroundColor: '#F8FAFC',
  },
  btn: {
    backgroundColor: '#1E3A8A',
    paddingHorizontal: 16,
    borderRadius: 8,
    justifyContent: 'center',
  },
  btnText: { color: '#FFF', fontWeight: '700' },
  sectionTitle: { fontSize: 14, fontWeight: '700', color: '#334155', marginHorizontal: 12, marginBottom: 6 },
  list: { paddingHorizontal: 12, paddingBottom: 30 },
  empty: { textAlign: 'center', color: '#64748B', marginTop: 30 },
  logRow: {
    backgroundColor: '#FFF',
    borderRadius: 8,
    padding: 10,
    marginBottom: 6,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  logAction: { fontSize: 12, fontWeight: '700', color: '#1E3A8A' },
  logTime: { fontSize: 10, color: '#64748B' },
  logDetails: { fontSize: 13, color: '#0F172A', marginTop: 3 },
});
