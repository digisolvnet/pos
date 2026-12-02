import React, { useEffect, useState } from 'react';
import { Platform, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { Bill, getBills } from './src/db/database';
import BillingScreen from './src/screens/BillingScreen';
import ProductsScreen from './src/screens/ProductsScreen';
import PrinterSettingsScreen from './src/screens/PrinterSettingsScreen';
import WhatsAppOrdersScreen from './src/screens/WhatsAppOrdersScreen';
import {
  BarcodesListScreen,
  CustomersListScreen,
  IncomingBillsScreen,
  InventoryStatusScreen,
  InvoicesListScreen,
  PaymentSettingsScreen,
} from './src/screens/RecordsScreens';

type TabKey =
  | 'billing'
  | 'products'
  | 'invoices'
  | 'barcodes'
  | 'inventory'
  | 'customers'
  | 'wa_orders'
  | 'incoming'
  | 'payments'
  | 'printer';

const TOOLBAR_ITEMS: { key: TabKey; label: string }[] = [
  { key: 'billing', label: 'POS Billing' },
  { key: 'products', label: 'Products' },
  { key: 'invoices', label: 'Invoices' },
  { key: 'barcodes', label: 'Barcodes' },
  { key: 'inventory', label: 'Inventory' },
  { key: 'customers', label: 'Customers' },
  { key: 'wa_orders', label: 'WA Orders' },
  { key: 'incoming', label: 'Bills Received' },
  { key: 'payments', label: 'Payments' },
  { key: 'printer', label: 'Printer' },
];

export default function App() {
  const [activeTab, setActiveTab] = useState<TabKey>('billing');
  const [sharedBillNo, setSharedBillNo] = useState<string | null>(null);
  const [sharedBill, setSharedBill] = useState<Bill | null>(null);
  const [verifyPhone, setVerifyPhone] = useState('');
  const [isVerified, setIsVerified] = useState(false);

  useEffect(() => {
    if (Platform.OS === 'web' && typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      const b = params.get('bill');
      if (b) {
        setSharedBillNo(b);
        getBills().then((all) => {
          const found = all.find((x) => x.billNumber === b) || null;
          setSharedBill(found);
          if (found && !found.customerPhone) setIsVerified(true);
        });
      }
    }
  }, []);

  if (sharedBillNo) {
    return (
      <View style={[styles.root, { justifyContent: 'center', padding: 20 }]}>
        <View style={{ backgroundColor: '#FFF', borderRadius: 16, padding: 20, borderWidth: 1, borderColor: '#CBD5E1' }}>
          <Text style={{ fontSize: 20, fontWeight: '700', color: '#1E3A8A', textAlign: 'center' }}>
            Digital Bill • {sharedBillNo}
          </Text>
          {!sharedBill ? (
            <Text style={{ textAlign: 'center', marginTop: 16, color: '#64748B' }}>
              Bill nahi mila.
            </Text>
          ) : !isVerified ? (
            <View style={{ marginTop: 16 }}>
              <Text style={{ fontSize: 13, fontWeight: '600', color: '#334155', marginBottom: 6 }}>
                Bill dekhne ke liye Registered Mobile No. daalein:
              </Text>
              <TextInput
                style={{ borderWidth: 1, borderColor: '#CBD5E1', borderRadius: 8, paddingHorizontal: 12, height: 42 }}
                placeholder="10-digit phone number"
                keyboardType="phone-pad"
                value={verifyPhone}
                onChangeText={setVerifyPhone}
              />
              <TouchableOpacity
                style={{ backgroundColor: '#16A34A', paddingVertical: 12, borderRadius: 8, alignItems: 'center', marginTop: 12 }}
                onPress={() => {
                  const cleanIn = verifyPhone.replace(/\D/g, '');
                  const cleanSaved = sharedBill.customerPhone.replace(/\D/g, '');
                  if (cleanIn && cleanSaved.endsWith(cleanIn)) {
                    setIsVerified(true);
                  }
                }}
              >
                <Text style={{ color: '#FFF', fontWeight: '700' }}>Verify & View Bill</Text>
              </TouchableOpacity>
            </View>
          ) : (
            <View style={{ marginTop: 14 }}>
              {sharedBill.items.map((i) => (
                <View key={i.productId} style={{ flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 6, borderBottomWidth: 1, borderBottomColor: '#E2E8F0' }}>
                  <Text>{i.name} x{i.qty}</Text>
                  <Text style={{ fontWeight: '700' }}>₹{(i.price * i.qty).toFixed(2)}</Text>
                </View>
              ))}
              <Text style={{ fontSize: 18, fontWeight: '700', color: '#16A34A', marginTop: 12, textAlign: 'right' }}>
                Total: ₹{sharedBill.total.toFixed(2)}
              </Text>
            </View>
          )}
        </View>
      </View>
    );
  }

  const renderScreen = () => {
    switch (activeTab) {
      case 'billing':
        return <BillingScreen />;
      case 'products':
        return <ProductsScreen />;
      case 'inventory':
        return <InventoryStatusScreen />;
      case 'invoices':
        return <InvoicesListScreen />;
      case 'barcodes':
        return <BarcodesListScreen />;
      case 'inventory':
        return <ProductsScreen />;
      case 'customers':
        return <CustomersListScreen />;
      case 'wa_orders':
        return <WhatsAppOrdersScreen />;
      case 'incoming':
        return <IncomingBillsScreen />;
      case 'payments':
        return <PaymentSettingsScreen />;
      case 'printer':
        return <PrinterSettingsScreen />;
    }
  };

  return (
    <View style={styles.root}>
      <StatusBar style="light" />
      <View style={styles.topToolbar}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.toolbarScroll}
        >
          {TOOLBAR_ITEMS.map((item) => {
            const active = activeTab === item.key;
            return (
              <TouchableOpacity
                key={item.key}
                style={[styles.toolBtn, active && styles.toolBtnActive]}
                onPress={() => setActiveTab(item.key)}
              >
                <Text style={[styles.toolText, active && styles.toolTextActive]}>
                  {item.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      </View>

      <View style={styles.body}>{renderScreen()}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#F4F6F9' },
  topToolbar: {
    backgroundColor: '#0F172A',
    paddingTop: 38,
    paddingBottom: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#1E293B',
  },
  toolbarScroll: {
    paddingHorizontal: 10,
    gap: 8,
    alignItems: 'center',
  },
  toolBtn: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 20,
    backgroundColor: '#1E293B',
  },
  toolBtnActive: {
    backgroundColor: '#2563EB',
  },
  toolText: {
    color: '#CBD5E1',
    fontSize: 13,
    fontWeight: '600',
  },
  toolTextActive: {
    color: '#FFFFFF',
    fontWeight: '700',
  },
  body: { flex: 1 },
});
