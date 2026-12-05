import React, { useEffect, useState } from 'react';
import {
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import * as Print from 'expo-print';
import {
  Bill,
  getBills,
  getPrinterSettings,
  getReturns,
  getUdhaarEntries,
  ReturnInvoice,
  UdhaarEntry,
} from '../db/database';

export default function ReportsScreen() {
  const [bills, setBills] = useState<Bill[]>([]);
  const [returns, setReturns] = useState<ReturnInvoice[]>([]);
  const [udhaar, setUdhaar] = useState<UdhaarEntry[]>([]);

  useEffect(() => {
    getBills().then(setBills);
    getReturns().then(setReturns);
    getUdhaarEntries().then(setUdhaar);
  }, []);

  const invoices = bills.filter((b) => b.billType === 'invoice');
  const totalSales = invoices.reduce((s, b) => s + b.total, 0);
  const cashTotal = invoices.reduce((s, b) => s + b.cashAmount, 0);
  const upiTotal = invoices.reduce((s, b) => s + b.upiAmount, 0);
  const returnTotal = returns.reduce((s, r) => s + r.refundAmount, 0);
  const netSales = Math.max(0, totalSales - returnTotal);
  const pendingUdhaar = Math.max(
    0,
    udhaar.reduce((s, u) => (u.type === 'udhaar' ? s + u.amount : s - u.amount), 0)
  );

  // Top selling items
  const itemMap: Record<string, { name: string; qty: number; rev: number }> = {};
  invoices.forEach((b) => {
    b.items.forEach((i) => {
      if (!itemMap[i.name]) itemMap[i.name] = { name: i.name, qty: 0, rev: 0 };
      itemMap[i.name].qty += i.qty;
      itemMap[i.name].rev += i.price * i.qty;
    });
  });
  const topItems = Object.values(itemMap)
    .sort((a, b) => b.qty - a.qty)
    .slice(0, 5);

  const handlePrintReport = async () => {
    const settings = await getPrinterSettings();
    const html = `
      <html><body style="font-family:sans-serif;max-width:340px;margin:12px auto;font-size:13px;">
        <h2 style="text-align:center;margin:0;">${settings.shopName}</h2>
        <p style="text-align:center;margin:4px 0 12px;">Daily Closing Report (${new Date().toLocaleDateString()})</p>
        <hr/>
        <p>Total Invoices: <b>${invoices.length}</b></p>
        <p>Total Sale: <b>₹${totalSales.toFixed(2)}</b></p>
        <p>Cash Collected: <b>₹${cashTotal.toFixed(2)}</b></p>
        <p>UPI Collected: <b>₹${upiTotal.toFixed(2)}</b></p>
        <p>Returns / Refunds (${returns.length}): <b>-₹${returnTotal.toFixed(2)}</b></p>
        <hr/>
        <h3>Net Sale: ₹${netSales.toFixed(2)}</h3>
        <p>Pending Udhaar: <b>₹${pendingUdhaar.toFixed(2)}</b></p>
      </body></html>
    `;
    if (Platform.OS === 'web' && typeof window !== 'undefined') {
      const w = window.open('', '_blank', 'width=420,height=560');
      if (w) {
        w.document.write(html);
        w.document.close();
        w.focus();
        w.print();
        return;
      }
    }
    try {
      await Print.printAsync({ html });
    } catch {
      // User cancelled print dialog
    }
  };

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Daily Hisaab-Kitaab</Text>
        <Text style={styles.headerSub}>Sales, Cash vs UPI, Returns & Top Items</Text>
      </View>

      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.grid}>
          <View style={styles.statCard}>
            <Text style={styles.statLabel}>Total Sale ({invoices.length})</Text>
            <Text style={[styles.statValue, { color: '#16A34A' }]}>
              ₹{totalSales.toFixed(2)}
            </Text>
          </View>
          <View style={styles.statCard}>
            <Text style={styles.statLabel}>Net Sale</Text>
            <Text style={[styles.statValue, { color: '#1E3A8A' }]}>
              ₹{netSales.toFixed(2)}
            </Text>
          </View>
          <View style={styles.statCard}>
            <Text style={styles.statLabel}>Cash Collected</Text>
            <Text style={styles.statValue}>₹{cashTotal.toFixed(2)}</Text>
          </View>
          <View style={styles.statCard}>
            <Text style={styles.statLabel}>UPI Collected</Text>
            <Text style={styles.statValue}>₹{upiTotal.toFixed(2)}</Text>
          </View>
          <View style={styles.statCard}>
            <Text style={styles.statLabel}>Returns ({returns.length})</Text>
            <Text style={[styles.statValue, { color: '#DC2626' }]}>
              -₹{returnTotal.toFixed(2)}
            </Text>
          </View>
          <View style={styles.statCard}>
            <Text style={styles.statLabel}>Pending Udhaar</Text>
            <Text style={[styles.statValue, { color: '#D97706' }]}>
              ₹{pendingUdhaar.toFixed(2)}
            </Text>
          </View>
        </View>

        <Text style={styles.sectionTitle}>Top Selling Items</Text>
        {topItems.length === 0 ? (
          <Text style={styles.empty}>Abhi koi sale record nahi hai.</Text>
        ) : (
          topItems.map((item, idx) => (
            <View key={item.name} style={styles.rowCard}>
              <Text style={styles.rowName}>
                {idx + 1}. {item.name} ({item.qty} sold)
              </Text>
              <Text style={styles.rowRev}>₹{item.rev.toFixed(2)}</Text>
            </View>
          ))
        )}

        <TouchableOpacity style={styles.printBtn} onPress={handlePrintReport}>
          <Text style={styles.printBtnText}>Print Daily Closing Report</Text>
        </TouchableOpacity>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F4F6F9' },
  header: { backgroundColor: '#1E3A8A', paddingVertical: 14, paddingHorizontal: 16 },
  headerTitle: { color: '#FFF', fontSize: 19, fontWeight: '700' },
  headerSub: { color: '#BFDBFE', fontSize: 12, marginTop: 2 },
  content: { padding: 12, paddingBottom: 30 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  statCard: {
    width: '48%',
    backgroundColor: '#FFF',
    borderRadius: 12,
    padding: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  statLabel: { fontSize: 12, color: '#64748B', fontWeight: '600' },
  statValue: { fontSize: 18, fontWeight: '800', color: '#0F172A', marginTop: 4 },
  sectionTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: '#0F172A',
    marginTop: 18,
    marginBottom: 8,
  },
  empty: { color: '#64748B', fontSize: 13 },
  rowCard: {
    backgroundColor: '#FFF',
    borderRadius: 10,
    padding: 12,
    marginBottom: 6,
    flexDirection: 'row',
    justifyContent: 'space-between',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  rowName: { fontSize: 14, fontWeight: '600', color: '#0F172A' },
  rowRev: { fontSize: 14, fontWeight: '700', color: '#16A34A' },
  printBtn: {
    backgroundColor: '#1E3A8A',
    paddingVertical: 14,
    borderRadius: 10,
    alignItems: 'center',
    marginTop: 20,
  },
  printBtnText: { color: '#FFF', fontSize: 15, fontWeight: '700' },
});
