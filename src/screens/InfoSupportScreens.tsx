import React, { useState } from 'react';
import {
  Linking,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';

export function PrivacyTermsScreen() {
  const [tab, setTab] = useState<'privacy' | 'terms'>('privacy');

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Privacy Policy & Terms</Text>
        <View style={styles.tabRow}>
          <TouchableOpacity
            style={[styles.tab, tab === 'privacy' && styles.tabActive]}
            onPress={() => setTab('privacy')}
          >
            <Text style={[styles.tabText, tab === 'privacy' && styles.tabTextActive]}>
              Privacy Policy
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.tab, tab === 'terms' && styles.tabActive]}
            onPress={() => setTab('terms')}
          >
            <Text style={[styles.tabText, tab === 'terms' && styles.tabTextActive]}>
              Terms & Conditions
            </Text>
          </TouchableOpacity>
        </View>
      </View>

      <ScrollView contentContainerStyle={styles.content}>
        {tab === 'privacy' ? (
          <View style={styles.card}>
            <Text style={styles.title}>Privacy Policy</Text>
            <Text style={styles.para}>
              1. **Local-First Data:** Aapka saara business data (Products, Bills, Customers, Khata) aapke hi device mein save hota hai.
            </Text>
            <Text style={styles.para}>
              2. **Zero Unauthorized Sharing:** Hum aapka data kisi third-party ko sell ya share nahi karte.
            </Text>
            <Text style={styles.para}>
              3. **Security:** App PIN aur passwords salted hashing se protected hain, aur Edit Log har activity ko track karta hai.
            </Text>
            <Text style={styles.para}>
              4. **Backup Control:** Aap kabhi bhi Backup & Sync se apna data export ya reset kar sakte hain.
            </Text>
          </View>
        ) : (
          <View style={styles.card}>
            <Text style={styles.title}>Terms & Conditions</Text>
            <Text style={styles.para}>
              1. **Usage:** Ye app local shops aur small businesses ke billing, inventory, aur accounting management ke liye banayi gayi hai.
            </Text>
            <Text style={styles.para}>
              2. **Data Responsibility:** Regular local/cloud backup lena shopkeeper ki zimmedari hai.
            </Text>
            <Text style={styles.para}>
              3. **GST & Compliance:** Bill par lagne wala GST rate aur HSN details verify karna user ki zimmedari hai.
            </Text>
          </View>
        )}
      </ScrollView>
    </View>
  );
}

export function HelpSupportScreen() {
  const CALL_PRIMARY = '+917042386709';
  const CALL_SECONDARY = '+918505800902';
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  const FAQS = [
    {
      q: '1. 10-Second Fast Billing kaise karein?',
      a: 'Bheed mein bhi customer wait nahi karega — POS Billing mein item tap karein ya Barcode Scan karein aur turant Cash/UPI QR se bill banayein.',
    },
    {
      q: '2. Bina barcode wale saman ka Barcode kaise banayein?',
      a: 'Products mein + Add Product dabakar "Generate" par click karein, aur 1 tap se Barcode Print/Download karein.',
    },
    {
      q: '3. Udhaar aur Khata kaise manage hoga?',
      a: 'Khata Book mein har rupaye ka hisaab rakhein aur 1-tap WhatsApp Reminder se jaldi payment paayein.',
    },
    {
      q: '4. Data aur Storage Path kaise control karein?',
      a: 'Bina internet ke bhi billing chalti hai — Backup & Sync mein apna storage folder chunein aur kabhi bhi backup lein.',
    },
    {
      q: '5. Dynamic UPI QR Code kaise kaam karta hai?',
      a: 'POS Billing mein UPI QR select karte hi exact bill amount ke sath QR code screen par aa jata hai — customer scan karke turant pay kar sakta hai.',
    },
    {
      q: '6. Return aur Refund (Credit Note) kaise banayein?',
      a: 'Invoices & Returns mein kisi bhi bill par "Return" dabayein — stock apne aap Inventory mein wapas judd jayega aur printable Credit Note ban jayega.',
    },
    {
      q: '7. GST aur Bina-GST (Estimate) bill dono kaise banayein?',
      a: 'POS Billing mein upar Pakka Bill ya Estimate chunein, aur zaroorat ho toh "Apply GST" checkbox tick karke 5%, 12%, ya 18% lagayein.',
    },
    {
      q: '8. Thermal Printer aur Sticker Size kaise set karein?',
      a: 'Printer & Templates mein apna printer (58mm/80mm), sticker size (38x25mm, 50x25mm, 50x38mm) aur Only Barcode template set karein.',
    },
    {
      q: '9. WhatsApp Orders aur Auto-Reply kaise chalega?',
      a: 'WA Orders mein customer ka order save karein aur 5-stage WhatsApp reply buttons ya Meta API Setup se automatic updates bhejein.',
    },
    {
      q: '10. Dukaan ke Kharche (Expenses) aur Asli Profit kaise dekhein?',
      a: 'Daybook & Expenses mein bijli, kiraya, staff ke kharche daalein — app apne aap Net Profit calculate karke dikhayegi.',
    },
  ];

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Help & Support</Text>
        <Text style={styles.headerSub}>24/7 Dukaan POS Support</Text>
      </View>

      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.card}>
          <Text style={styles.title}>Direct Support</Text>
          <Text style={styles.para}>
            Kisi bhi dikkat mein seedha hamari support team se call ya WhatsApp par baat karein:
          </Text>
          <TouchableOpacity
            style={styles.callBtn}
            onPress={() => Linking.openURL(`tel:${CALL_PRIMARY}`)}
          >
            <Text style={styles.btnText}>Call Support (7042386709)</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.callBtn, { marginTop: 8 }]}
            onPress={() => Linking.openURL(`tel:${CALL_SECONDARY}`)}
          >
            <Text style={styles.btnText}>Call Support (8505800902)</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.callBtn, { backgroundColor: '#25D366', marginTop: 10 }]}
            onPress={() =>
              Linking.openURL(
                `https://wa.me/917042386709?text=${encodeURIComponent(
                  'Namaste, mujhe Dukaan POS app mein help chahiye.'
                )}`
              )
            }
          >
            <Text style={styles.btnText}>WhatsApp Support (7042386709)</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.callBtn, { backgroundColor: '#25D366', marginTop: 8 }]}
            onPress={() =>
              Linking.openURL(
                `https://wa.me/918505800902?text=${encodeURIComponent(
                  'Namaste, mujhe Dukaan POS app mein help chahiye.'
                )}`
              )
            }
          >
            <Text style={styles.btnText}>WhatsApp Support (8505800902)</Text>
          </TouchableOpacity>
        </View>

        <View style={styles.card}>
          <Text style={styles.title}>Quick Guide (FAQs)</Text>
          {FAQS.map((faq, idx) => {
            const isOpen = openFaq === idx;
            return (
              <View key={faq.q} style={{ borderBottomWidth: 1, borderBottomColor: '#E2E8F0', paddingVertical: 8 }}>
                <TouchableOpacity
                  onPress={() => setOpenFaq(isOpen ? null : idx)}
                  style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}
                >
                  <Text style={{ fontWeight: '700', color: '#0F172A', fontSize: 14, flex: 1 }}>
                    {faq.q}
                  </Text>
                  <Text style={{ fontSize: 14, color: '#1E3A8A', fontWeight: '700', marginLeft: 8 }}>
                    {isOpen ? '▲' : '▼'}
                  </Text>
                </TouchableOpacity>
                {isOpen && (
                  <Text style={[styles.para, { marginTop: 6, marginBottom: 2 }]}>
                    {faq.a}
                  </Text>
                )}
              </View>
            );
          })}
        </View>

        <View style={{ alignItems: 'center', paddingVertical: 16 }}>
          <Text style={{ fontSize: 13, fontWeight: '800', color: '#1E3A8A', letterSpacing: 1 }}>
            POWERED BY DIGISOLVNET
          </Text>
          <Text style={{ fontSize: 11, color: '#64748B', marginTop: 2 }}>
            Smart Retail, Billing & Business Automation Solutions
          </Text>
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
  tabRow: { flexDirection: 'row', gap: 8, marginTop: 10 },
  tab: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 8, backgroundColor: '#1E40AF' },
  tabActive: { backgroundColor: '#FFF' },
  tabText: { fontSize: 12, fontWeight: '700', color: '#BFDBFE' },
  tabTextActive: { color: '#1E3A8A' },
  content: { padding: 14 },
  card: {
    backgroundColor: '#FFF',
    borderRadius: 12,
    padding: 16,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  title: { fontSize: 17, fontWeight: '700', color: '#0F172A', marginBottom: 8 },
  para: { fontSize: 14, color: '#334155', lineHeight: 20, marginBottom: 8 },
  callBtn: {
    backgroundColor: '#1E3A8A',
    paddingVertical: 12,
    borderRadius: 8,
    alignItems: 'center',
    marginTop: 6,
  },
  btnText: { color: '#FFF', fontWeight: '700', fontSize: 14 },
});
