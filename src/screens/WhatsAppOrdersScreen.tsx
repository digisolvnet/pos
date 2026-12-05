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
  DEFAULT_WA_CRM_CONFIG,
  deleteWhatsAppOrder,
  getPaymentSettings,
  getWhatsAppCrmConfig,
  getWhatsAppOrders,
  markWhatsAppOrderBilled,
  saveWhatsAppCrmConfig,
  WhatsAppCrmConfig,
  WhatsAppOrder,
} from '../db/database';

export default function WhatsAppOrdersScreen() {
  const [orders, setOrders] = useState<WhatsAppOrder[]>([]);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [orderText, setOrderText] = useState('');
  const [crmConfig, setCrmConfig] = useState<WhatsAppCrmConfig>(DEFAULT_WA_CRM_CONFIG);
  const [waTab, setWaTab] = useState<'inbox' | 'flows' | 'setup'>('inbox');
  const [sentLog, setSentLog] = useState<{ id: number; to: string; msg: string; time: string }[]>([]);
  const [crmStatus, setCrmStatus] = useState('');

  const load = () => getWhatsAppOrders().then(setOrders);
  useEffect(() => {
    load();
    getWhatsAppCrmConfig().then(setCrmConfig);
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
    if (crmConfig.enabled && crmConfig.apiUrl.trim() && cleanPhone) {
      try {
        const res = await fetch(`${crmConfig.apiUrl.trim().replace(/\/$/, '')}/send-message`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            ...(crmConfig.apiKey ? { Authorization: `Bearer ${crmConfig.apiKey.trim()}` } : {}),
          },
          body: JSON.stringify({ phone: cleanPhone, message: msg }),
        });
        if (res.ok) {
          setCrmStatus(`CRM se message bhej diya gaya (${o.customerName})`);
          return;
        }
      } catch {
        // fallback to wa.me
      }
    }
    setSentLog((prev) => [
      { id: Date.now(), to: o.customerName, msg, time: new Date().toLocaleTimeString() },
      ...prev,
    ]);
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
        <Text style={styles.headerTitle}>WhatsApp Inbox & Automation</Text>
        <View style={{ flexDirection: 'row', gap: 8, marginTop: 8 }}>
          {(
            [
              ['inbox', `Inbox (${orders.length})`],
              ['flows', 'Automation Flows'],
              ['setup', 'Meta API Setup'],
            ] as const
          ).map(([k, lbl]) => (
            <TouchableOpacity
              key={k}
              style={{
                paddingHorizontal: 12,
                paddingVertical: 6,
                borderRadius: 8,
                backgroundColor: waTab === k ? '#FFF' : '#1E40AF',
              }}
              onPress={() => setWaTab(k)}
            >
              <Text style={{ fontWeight: '700', fontSize: 12, color: waTab === k ? '#1E3A8A' : '#BFDBFE' }}>
                {lbl}
              </Text>
            </TouchableOpacity>
          ))}
        </View>
      </View>

      {waTab === 'setup' && (
        <View style={[styles.formCard, { backgroundColor: '#EFF6FF', borderColor: '#BFDBFE' }]}>
          <Text style={{ fontWeight: '700', color: '#1E3A8A', marginBottom: 6 }}>
            One-Time Meta WhatsApp API Setup
          </Text>
          <TextInput
            style={styles.input}
            placeholder="Meta Phone Number ID / CRM URL"
            autoCapitalize="none"
            value={crmConfig.apiUrl}
            onChangeText={(apiUrl) => setCrmConfig({ ...crmConfig, apiUrl })}
          />
          <TextInput
            style={[styles.input, { marginTop: 6 }]}
            placeholder="Permanent Access Token / API Key"
            autoCapitalize="none"
            value={crmConfig.apiKey}
            onChangeText={(apiKey) => setCrmConfig({ ...crmConfig, apiKey })}
          />
          <TouchableOpacity
            style={[styles.addBtn, { backgroundColor: '#1E3A8A' }]}
            onPress={async () => {
              const updated = { ...crmConfig, enabled: !!crmConfig.apiUrl.trim() };
              await saveWhatsAppCrmConfig(updated);
              setCrmConfig(updated);
              setCrmStatus('One-Time Meta API Setup save ho gaya!');
            }}
          >
            <Text style={styles.addBtnText}>Save One-Time Setup</Text>
          </TouchableOpacity>
          {crmStatus ? (
            <Text style={{ fontSize: 12, color: '#166534', fontWeight: '700', marginTop: 6 }}>
              {crmStatus}
            </Text>
          ) : null}
        </View>
      )}

      {waTab === 'flows' && (
        <View style={styles.formCard}>
          <Text style={{ fontWeight: '700', color: '#0F172A', marginBottom: 8 }}>
            WhatsApp Automation Flows (Active)
          </Text>
          {[
            '1. Welcome: "Welcome! Aapko kya order karna hai?"',
            '2. Order+Amt: "Aapne order kiya hai [items], total ₹..."',
            '3. Pay QR: "Ab aap payment is UPI ID / QR par kar do"',
            '4. Placed: "Aapka order aaj 10 baje se pehle mil jayega!"',
            '5. After-Sale: "Koi return, exchange ya feedback ho toh batayein"',
          ].map((f) => (
            <Text key={f} style={{ fontSize: 13, color: '#334155', paddingVertical: 6, borderBottomWidth: 1, borderBottomColor: '#E2E8F0' }}>
              {f}
            </Text>
          ))}
        </View>
      )}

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

      {waTab === 'inbox' && sentLog.length > 0 && (
        <View style={{ paddingHorizontal: 12, marginBottom: 6 }}>
          <Text style={{ fontSize: 12, fontWeight: '700', color: '#475569' }}>
            Recent Sent: {sentLog[0].to} ({sentLog[0].time})
          </Text>
        </View>
      )}
      {waTab === 'inbox' && (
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
      )}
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
