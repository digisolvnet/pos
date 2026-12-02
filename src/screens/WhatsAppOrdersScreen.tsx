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
  addWhatsAppOrder,
  deleteWhatsAppOrder,
  getPaymentSettings,
  getWhatsAppOrders,
  markWhatsAppOrderBilled,
  WhatsAppOrder,
} from '../db/database';

export default function WhatsAppOrdersScreen() {
  const [orders, setOrders] = useState<WhatsAppOrder[]>([]);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [orderText, setOrderText] = useState('');

  const load = () => getWhatsAppOrders().then(setOrders);
  useEffect(() => {
    load();
  }, []);

  const handleAdd = async () => {
    if (!name.trim() || !orderText.trim()) return;
    await addWhatsAppOrder(name, phone, orderText);
    setName('');
    setPhone('');
    setOrderText('');
    load();
  };

  const sendWhatsAppStage = async (
    o: WhatsAppOrder,
    stage: 'welcome' | 'summary' | 'payment' | 'placed' | 'aftersale'
  ) => {
    const pay = await getPaymentSettings();
    const cleanPhone = o.customerPhone.replace(/\D/g, '');
    let msg = '';
    if (stage === 'welcome') {
      msg = `Namaste ${o.customerName}! Welcome! Aapko kya order karna hai?`;
    } else if (stage === 'summary') {
      msg = `Aapne order kiya hai:\n${o.orderText}\n\nIska total amount bana hai: ₹___`;
    } else if (stage === 'payment') {
      msg = `Ab aap payment is UPI ID / QR par kar do:\nUPI ID: ${pay.upiId}\nPayment karne ke baad screenshot bhej dein.`;
    } else if (stage === 'placed') {
      msg = `Aapka order place ho gaya hai! Aapka order aapko aaj 10 baje se pehle mil jayega. Dhanyavad!`;
    } else {
      msg = `Namaste ${o.customerName}, ummeed hai aapko hamara saman pasand aaya hoga! Koi return, exchange ya feedback ho toh zaroor batayein. Dhanyavad!`;
    }
    const url = cleanPhone
      ? `https://wa.me/${cleanPhone}?text=${encodeURIComponent(msg)}`
      : `https://wa.me/?text=${encodeURIComponent(msg)}`;
    if (Platform.OS === 'web' && typeof window !== 'undefined') {
      window.open(url, '_blank');
    } else {
      Linking.openURL(url);
    }
  };

  const canAdd = name.trim().length > 0 && orderText.trim().length > 0;

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>WhatsApp Orders ({orders.length})</Text>
        <Text style={styles.headerSub}>WhatsApp se aaye orders collect & track karein</Text>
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
            style={[styles.input, { width: 130 }]}
            placeholder="WhatsApp No."
            keyboardType="phone-pad"
            value={phone}
            onChangeText={setPhone}
          />
        </View>
        <TextInput
          style={[styles.input, { height: 56, marginTop: 8, textAlignVertical: 'top', paddingTop: 8 }]}
          placeholder="Order details paste/likhein (e.g. 2kg Chawal, 1 Tata Salt) *"
          multiline
          value={orderText}
          onChangeText={setOrderText}
        />
        <TouchableOpacity
          style={[styles.addBtn, !canAdd && { backgroundColor: '#94A3B8' }]}
          disabled={!canAdd}
          onPress={handleAdd}
        >
          <Text style={styles.addBtnText}>+ Save WhatsApp Order</Text>
        </TouchableOpacity>
      </View>

      <FlatList
        data={orders}
        keyExtractor={(o) => String(o.id)}
        contentContainerStyle={styles.list}
        ListEmptyComponent={
          <Text style={styles.empty}>Abhi koi WhatsApp order nahi hai.</Text>
        }
        renderItem={({ item }) => (
          <View style={styles.card}>
            <View style={{ flex: 1 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <Text style={styles.cardTitle}>{item.customerName}</Text>
                <View
                  style={[
                    styles.badge,
                    { backgroundColor: item.status === 'billed' ? '#DCFCE7' : '#FEF3C7' },
                  ]}
                >
                  <Text
                    style={{
                      fontSize: 11,
                      fontWeight: '700',
                      color: item.status === 'billed' ? '#166534' : '#B45309',
                    }}
                  >
                    {item.status === 'billed' ? 'Billed' : 'Pending'}
                  </Text>
                </View>
              </View>
              {item.customerPhone ? (
                <Text style={styles.phone}>{item.customerPhone}</Text>
              ) : null}
              <Text style={styles.orderText}>{item.orderText}</Text>

              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 10 }}>
                {(
                  [
                    ['welcome', '1. Welcome'],
                    ['summary', '2. Order+Amt'],
                    ['payment', '3. Pay QR'],
                    ['placed', '4. Placed (10 PM)'],
                    ['aftersale', '5. After-Sale'],
                  ] as const
                ).map(([stage, label]) => (
                  <TouchableOpacity
                    key={stage}
                    style={styles.waBtn}
                    onPress={() => sendWhatsAppStage(item, stage)}
                  >
                    <Text style={styles.waBtnText}>{label}</Text>
                  </TouchableOpacity>
                ))}
                {item.status === 'pending' && (
                  <TouchableOpacity
                    style={styles.doneBtn}
                    onPress={async () => {
                      await markWhatsAppOrderBilled(item.id);
                      load();
                    }}
                  >
                    <Text style={styles.doneBtnText}>Mark Billed</Text>
                  </TouchableOpacity>
                )}
                <TouchableOpacity
                  style={[styles.doneBtn, { backgroundColor: '#EF4444' }]}
                  onPress={async () => {
                    await deleteWhatsAppOrder(item.id);
                    load();
                  }}
                >
                  <Text style={styles.doneBtnText}>Delete</Text>
                </TouchableOpacity>
              </View>
            </View>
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
  headerSub: { color: '#BFDBFE', fontSize: 12, marginTop: 2 },
  formCard: {
    backgroundColor: '#FFF',
    margin: 12,
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  row: { flexDirection: 'row', gap: 8 },
  input: {
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 8,
    paddingHorizontal: 10,
    height: 40,
    fontSize: 14,
  },
  addBtn: {
    backgroundColor: '#16A34A',
    paddingVertical: 11,
    borderRadius: 8,
    alignItems: 'center',
    marginTop: 10,
  },
  addBtnText: { color: '#FFF', fontWeight: '700', fontSize: 14 },
  list: { paddingHorizontal: 12, paddingBottom: 30 },
  empty: { textAlign: 'center', color: '#64748B', marginTop: 30 },
  card: {
    backgroundColor: '#FFF',
    borderRadius: 10,
    padding: 14,
    marginBottom: 8,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  cardTitle: { fontSize: 15, fontWeight: '700', color: '#0F172A' },
  badge: { paddingHorizontal: 8, paddingVertical: 2, borderRadius: 10 },
  phone: { fontSize: 12, color: '#64748B', marginTop: 2 },
  orderText: { fontSize: 14, color: '#334155', marginTop: 6 },
  waBtn: {
    backgroundColor: '#25D366',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 6,
  },
  waBtnText: { color: '#FFF', fontWeight: '700', fontSize: 12 },
  doneBtn: {
    backgroundColor: '#1E3A8A',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 6,
  },
  doneBtnText: { color: '#FFF', fontWeight: '700', fontSize: 12 },
});
