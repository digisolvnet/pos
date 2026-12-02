import React, { useEffect, useState } from 'react';
import {
  FlatList,
  Linking,
  Platform,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import {
  addUdhaarEntry,
  deleteUdhaarEntry,
  getPaymentSettings,
  getUdhaarEntries,
  UdhaarEntry,
} from '../db/database';

export default function KhataBookScreen() {
  const [entries, setEntries] = useState<UdhaarEntry[]>([]);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [amount, setAmount] = useState('');
  const [type, setType] = useState<'udhaar' | 'jama'>('udhaar');

  const load = () => getUdhaarEntries().then(setEntries);
  useEffect(() => {
    load();
  }, []);

  const totalPending = entries.reduce(
    (sum, e) => (e.type === 'udhaar' ? sum + e.amount : sum - e.amount),
    0
  );

  const canSubmit = name.trim().length > 0 && (parseFloat(amount) || 0) > 0;

  const handleAdd = async () => {
    if (!canSubmit) return;
    await addUdhaarEntry(name, phone, type, parseFloat(amount) || 0);
    setName('');
    setPhone('');
    setAmount('');
    load();
  };

  const sendReminder = async (entry: UdhaarEntry) => {
    const pay = await getPaymentSettings();
    const cleanPhone = entry.customerPhone.replace(/\D/g, '');
    const waPhone = cleanPhone.length === 10 ? `91${cleanPhone}` : cleanPhone;
    const msg = `Namaste ${entry.customerName}, aapka ₹${entry.amount.toFixed(2)} udhaar baaki hai. Kripya UPI (${pay.upiId}) par payment kar dein. Dhanyavad!`;
    const url = waPhone
      ? `https://wa.me/${waPhone}?text=${encodeURIComponent(msg)}`
      : `https://wa.me/?text=${encodeURIComponent(msg)}`;
    if (Platform.OS === 'web' && typeof window !== 'undefined') {
      window.open(url, '_blank');
    } else {
      Linking.openURL(url);
    }
  };

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Udhaar / Khata Book</Text>
        <Text style={styles.headerSub}>
          Total Lena Hai: ₹{Math.max(0, totalPending).toFixed(2)}
        </Text>
      </View>

      <View style={styles.formCard}>
        <View style={styles.row}>
          <TextInput
            style={[styles.input, { flex: 1 }]}
            placeholder="Customer Naam *"
            value={name}
            onChangeText={setName}
          />
          <TextInput
            style={[styles.input, { width: 120 }]}
            placeholder="Phone"
            keyboardType="phone-pad"
            value={phone}
            onChangeText={setPhone}
          />
        </View>
        <View style={[styles.row, { marginTop: 8 }]}>
          <TextInput
            style={[styles.input, { flex: 1 }]}
            placeholder="Amount (₹) *"
            keyboardType="numeric"
            value={amount}
            onChangeText={setAmount}
          />
          <TouchableOpacity
            style={[
              styles.typeChip,
              type === 'udhaar' && { backgroundColor: '#DC2626' },
            ]}
            onPress={() => setType('udhaar')}
          >
            <Text style={[styles.typeText, type === 'udhaar' && { color: '#FFF' }]}>
              Udhaar
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[
              styles.typeChip,
              type === 'jama' && { backgroundColor: '#16A34A' },
            ]}
            onPress={() => setType('jama')}
          >
            <Text style={[styles.typeText, type === 'jama' && { color: '#FFF' }]}>
              Jama
            </Text>
          </TouchableOpacity>
        </View>
        <TouchableOpacity
          style={[styles.saveBtn, !canSubmit && { backgroundColor: '#94A3B8' }]}
          disabled={!canSubmit}
          onPress={handleAdd}
        >
          <Text style={styles.saveBtnText}>
            {type === 'udhaar' ? '+ Udhaar Likhein' : '+ Jama Karein'}
          </Text>
        </TouchableOpacity>
      </View>

      <FlatList
        data={entries}
        keyExtractor={(e) => String(e.id)}
        contentContainerStyle={styles.list}
        ListEmptyComponent={
          <Text style={styles.empty}>Abhi koi Udhaar / Jama entry nahi hai.</Text>
        }
        renderItem={({ item }) => (
          <View style={styles.card}>
            <View style={{ flex: 1 }}>
              <Text style={styles.cardTitle}>{item.customerName}</Text>
              <Text style={styles.cardSub}>
                {item.type === 'udhaar' ? 'Udhaar Diya' : 'Payment Jama'}
                {item.customerPhone ? ` • ${item.customerPhone}` : ''}
                {item.notes ? ` • ${item.notes}` : ''}
              </Text>
              <View style={{ flexDirection: 'row', gap: 10, marginTop: 8 }}>
                {item.type === 'udhaar' && (
                  <TouchableOpacity
                    style={styles.waBtn}
                    onPress={() => sendReminder(item)}
                  >
                    <Text style={styles.waBtnText}>WhatsApp Reminder</Text>
                  </TouchableOpacity>
                )}
                <TouchableOpacity
                  onPress={async () => {
                    await deleteUdhaarEntry(item.id);
                    load();
                  }}
                >
                  <Text style={{ color: '#EF4444', fontSize: 12, fontWeight: '700', paddingVertical: 4 }}>
                    Delete
                  </Text>
                </TouchableOpacity>
              </View>
            </View>
            <Text
              style={[
                styles.amount,
                { color: item.type === 'udhaar' ? '#DC2626' : '#16A34A' },
              ]}
            >
              {item.type === 'udhaar' ? '+' : '-'}₹{item.amount.toFixed(2)}
            </Text>
          </View>
        )}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F4F6F9' },
  header: { backgroundColor: '#1E3A8A', paddingVertical: 14, paddingHorizontal: 16 },
  headerTitle: { color: '#FFF', fontSize: 19, fontWeight: '700' },
  headerSub: { color: '#FDE68A', fontSize: 14, fontWeight: '700', marginTop: 2 },
  formCard: {
    backgroundColor: '#FFF',
    margin: 12,
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  row: { flexDirection: 'row', gap: 8, alignItems: 'center' },
  input: {
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 8,
    paddingHorizontal: 10,
    height: 40,
    fontSize: 14,
  },
  typeChip: {
    paddingHorizontal: 12,
    height: 40,
    borderRadius: 8,
    backgroundColor: '#E2E8F0',
    justifyContent: 'center',
  },
  typeText: { fontWeight: '700', fontSize: 13, color: '#334155' },
  saveBtn: {
    backgroundColor: '#1E3A8A',
    paddingVertical: 11,
    borderRadius: 8,
    alignItems: 'center',
    marginTop: 10,
  },
  saveBtnText: { color: '#FFF', fontWeight: '700', fontSize: 14 },
  list: { paddingHorizontal: 12, paddingBottom: 30 },
  empty: { textAlign: 'center', color: '#64748B', marginTop: 30 },
  card: {
    backgroundColor: '#FFF',
    borderRadius: 10,
    padding: 14,
    marginBottom: 8,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  cardTitle: { fontSize: 15, fontWeight: '700', color: '#0F172A' },
  cardSub: { fontSize: 12, color: '#64748B', marginTop: 2 },
  amount: { fontSize: 16, fontWeight: '700' },
  waBtn: {
    backgroundColor: '#25D366',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 6,
  },
  waBtnText: { color: '#FFF', fontWeight: '700', fontSize: 12 },
});
