import React, { useEffect, useState } from 'react';
import {
  Modal,
  Platform,
  SafeAreaView,
  ScrollView,
  StatusBar as RNStatusBar,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { StatusBar as ExpoStatusBar } from 'expo-status-bar';
import * as Updates from 'expo-updates';
import { Bill, getBills } from './src/db/database';
import BillingScreen from './src/screens/BillingScreen';
import ProductsScreen from './src/screens/ProductsScreen';
import PrinterSettingsScreen from './src/screens/PrinterSettingsScreen';
import WhatsAppOrdersScreen from './src/screens/WhatsAppOrdersScreen';
import KhataBookScreen from './src/screens/KhataBookScreen';
import ReportsScreen from './src/screens/ReportsScreen';
import BackupSyncScreen from './src/screens/BackupSyncScreen';
import SecurityAuditScreen from './src/screens/SecurityAuditScreen';
import DaybookExpensesScreen from './src/screens/DaybookExpensesScreen';
import { HelpSupportScreen, PrivacyTermsScreen } from './src/screens/InfoSupportScreens';
import AuthScreen, { AuthUser, clearSavedSessionAsync, loadSavedSessionAsync } from './src/screens/AuthScreen';
import { AppLanguage, LANGUAGE_LABELS, t } from './src/utils/i18n';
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
  | 'khata'
  | 'reports'
  | 'expenses'
  | 'wa_orders'
  | 'incoming'
  | 'payments'
  | 'printer'
  | 'backup'
  | 'security'
  | 'legal'
  | 'support'
  | 'profile';

const THEME_COLORS = [
  { name: 'Royal Blue', hex: '#1E3A8A' },
  { name: 'Emerald', hex: '#065F46' },
  { name: 'Purple', hex: '#5B21B6' },
  { name: 'Crimson', hex: '#991B1B' },
  { name: 'Dark Slate', hex: '#0F172A' },
];

const TOOLBAR_ITEMS: { key: TabKey; label: string }[] = [
  { key: 'billing', label: 'POS Billing' },
  { key: 'products', label: 'Products' },
  { key: 'invoices', label: 'Invoices & Returns' },
  { key: 'barcodes', label: 'Barcodes' },
  { key: 'inventory', label: 'Inventory' },
  { key: 'customers', label: 'Customers' },
  { key: 'khata', label: 'Udhaar / Khata' },
  { key: 'reports', label: 'Daily Reports' },
  { key: 'expenses', label: 'Daybook & Expenses' },
  { key: 'wa_orders', label: 'WA Orders' },
  { key: 'incoming', label: 'Bills Received' },
  { key: 'payments', label: 'Payment Settings' },
  { key: 'printer', label: 'Printer & Templates' },
  { key: 'backup', label: 'Backup & Sync' },
  { key: 'security', label: 'Security & Audit' },
  { key: 'legal', label: 'Privacy & Terms' },
  { key: 'support', label: 'Help & Support' },
  { key: 'profile', label: 'Profile & Theme' },
];

export default function App() {
  const [authUser, setAuthUser] = useState<AuthUser | null>(null);
  const [authLoaded, setAuthLoaded] = useState(false);

  useEffect(() => {
    loadSavedSessionAsync().then((u) => {
      setAuthUser(u);
      setAuthLoaded(true);
    });
    if (Platform.OS !== 'web' && !__DEV__) {
      Updates.checkForUpdateAsync()
        .then(async (res) => {
          if (res.isAvailable) {
            await Updates.fetchUpdateAsync();
            await Updates.reloadAsync();
          }
        })
        .catch(() => {});
    }
  }, []);
  const [activeTab, setActiveTab] = useState<TabKey>('billing');
  const [menuOpen, setMenuOpen] = useState(false);
  const [themeColor, setThemeColor] = useState('#1E3A8A');
  const [language, setLanguage] = useState<AppLanguage>('hinglish');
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
    if (!authUser) {
    return <AuthScreen onAuthenticated={setAuthUser} />;
  }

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
      case 'khata':
        return <KhataBookScreen />;
      case 'reports':
        return <ReportsScreen />;
      case 'expenses':
        return <DaybookExpensesScreen />;
      case 'wa_orders':
        return <WhatsAppOrdersScreen />;
      case 'incoming':
        return <IncomingBillsScreen />;
      case 'payments':
        return <PaymentSettingsScreen />;
      case 'printer':
        return <PrinterSettingsScreen />;
      case 'backup':
        return <BackupSyncScreen />;
      case 'security':
        return <SecurityAuditScreen />;
      case 'legal':
        return <PrivacyTermsScreen />;
      case 'support':
        return <HelpSupportScreen />;
      case 'profile':
        return (
          <ScrollView style={{ flex: 1, backgroundColor: '#F4F6F9', padding: 16 }}>
            <View style={{ backgroundColor: '#FFF', borderRadius: 12, padding: 16, borderWidth: 1, borderColor: '#E2E8F0' }}>
              <Text style={{ fontSize: 18, fontWeight: '700', color: '#0F172A' }}>
                Profile & Theme Settings
              </Text>
              <Text style={{ fontSize: 13, color: '#64748B', marginTop: 4 }}>
                Owner: {authUser?.ownerName} • {authUser?.phone}
              </Text>
              <Text style={{ fontSize: 13, color: '#64748B', marginTop: 2 }}>
                Shop: {authUser?.shopName}
              </Text>

              <Text style={{ fontSize: 13, fontWeight: '700', color: '#334155', marginTop: 18, marginBottom: 8 }}>
                App Theme Color
              </Text>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
                {THEME_COLORS.map((c) => (
                  <TouchableOpacity
                    key={c.hex}
                    onPress={() => setThemeColor(c.hex)}
                    style={{
                      flexDirection: 'row',
                      alignItems: 'center',
                      gap: 6,
                      paddingHorizontal: 12,
                      paddingVertical: 8,
                      borderRadius: 20,
                      borderWidth: 2,
                      borderColor: themeColor === c.hex ? '#0F172A' : '#E2E8F0',
                      backgroundColor: '#FFF',
                    }}
                  >
                    <View style={{ width: 16, height: 16, borderRadius: 8, backgroundColor: c.hex }} />
                    <Text style={{ fontSize: 12, fontWeight: '600' }}>{c.name}</Text>
                  </TouchableOpacity>
                ))}
              </View>

              <Text style={{ fontSize: 13, fontWeight: '700', color: '#334155', marginTop: 18, marginBottom: 8 }}>
                {t(language, 'language')}
              </Text>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                {(['hinglish', 'english', 'hindi'] as AppLanguage[]).map((lang) => (
                  <TouchableOpacity
                    key={lang}
                    onPress={() => setLanguage(lang)}
                    style={{
                      paddingHorizontal: 14,
                      paddingVertical: 8,
                      borderRadius: 20,
                      backgroundColor: language === lang ? themeColor : '#E2E8F0',
                    }}
                  >
                    <Text
                      style={{
                        fontSize: 13,
                        fontWeight: '700',
                        color: language === lang ? '#FFF' : '#334155',
                      }}
                    >
                      {LANGUAGE_LABELS[lang]}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>

              <TouchableOpacity
                style={{
                  marginTop: 24,
                  backgroundColor: '#DC2626',
                  paddingVertical: 12,
                  borderRadius: 10,
                  alignItems: 'center',
                }}
                onPress={() => {
                  clearSavedSessionAsync();
                  setAuthUser(null);
                }}
              >
                <Text style={{ color: '#FFF', fontWeight: '700', fontSize: 15 }}>Logout</Text>
              </TouchableOpacity>
            </View>
          </ScrollView>
        );
    }
  };

  if (!authUser) {
    return <AuthScreen onAuthenticated={setAuthUser} />;
  }

  return (
    <SafeAreaView style={[styles.root, { backgroundColor: themeColor }]}>
      <ExpoStatusBar style="light" />
      {/* App Top Bar */}
      <View style={[styles.topToolbar, { backgroundColor: themeColor, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 14 }]}>
        <TouchableOpacity
          onPress={() => setMenuOpen(true)}
          style={{ padding: 6, backgroundColor: 'rgba(255,255,255,0.15)', borderRadius: 8 }}
        >
          <Text style={{ color: '#FFF', fontSize: 16, fontWeight: '700' }}>{t(language, 'menu')}</Text>
        </TouchableOpacity>
        <Text style={{ color: '#FFF', fontSize: 17, fontWeight: '700' }}>
          {t(language, activeTab)}
        </Text>
        <TouchableOpacity
          onPress={() => setActiveTab('profile')}
          style={{ padding: 6, backgroundColor: 'rgba(255,255,255,0.15)', borderRadius: 8 }}
        >
          <Text style={{ color: '#FFF', fontSize: 12, fontWeight: '700' }}>Profile</Text>
        </TouchableOpacity>
      </View>

      <View style={styles.body}>{renderScreen()}</View>

      {/* App Drawer Menu Modal */}
      <Modal visible={menuOpen} animationType="fade" transparent>
        <View style={{ flex: 1, flexDirection: 'row', backgroundColor: 'rgba(0,0,0,0.5)' }}>
          <View style={{ width: 270, backgroundColor: '#FFF', height: '100%', paddingTop: 44 }}>
            <View style={{ padding: 16, backgroundColor: themeColor }}>
              <Text style={{ color: '#FFF', fontSize: 18, fontWeight: '800' }}>
                {authUser.shopName}
              </Text>
              <Text style={{ color: '#E2E8F0', fontSize: 12, marginTop: 2 }}>
                {authUser.ownerName} • {authUser.phone}
              </Text>
            </View>
            <ScrollView style={{ flex: 1, paddingVertical: 8 }}>
              {TOOLBAR_ITEMS.map((item) => {
                const active = activeTab === item.key;
                return (
                  <TouchableOpacity
                    key={item.key}
                    style={{
                      paddingVertical: 13,
                      paddingHorizontal: 18,
                      backgroundColor: active ? '#EFF6FF' : 'transparent',
                      borderLeftWidth: active ? 4 : 0,
                      borderLeftColor: themeColor,
                    }}
                    onPress={() => {
                      setActiveTab(item.key);
                      setMenuOpen(false);
                    }}
                  >
                    <Text
                      style={{
                        fontSize: 15,
                        fontWeight: active ? '700' : '500',
                        color: active ? themeColor : '#1E293B',
                      }}
                    >
                      {t(language, item.key)}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
            <TouchableOpacity
              style={{ padding: 16, borderTopWidth: 1, borderTopColor: '#E2E8F0', backgroundColor: '#FEF2F2' }}
              onPress={() => {
                setMenuOpen(false);
                clearSavedSessionAsync();
                setAuthUser(null);
              }}
            >
              <Text style={{ color: '#DC2626', fontWeight: '700', fontSize: 15, textAlign: 'center' }}>
                {t(language, 'logout')}
              </Text>
            </TouchableOpacity>
            <Text style={{ fontSize: 10, color: '#64748B', textAlign: 'center', paddingVertical: 6, backgroundColor: '#F8FAFC' }}>
              Powered by DIGISOLVNET
            </Text>
          </View>
          <TouchableOpacity style={{ flex: 1 }} onPress={() => setMenuOpen(false)} />
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#0F172A' },
  topToolbar: {
    backgroundColor: '#0F172A',
    paddingTop: Platform.OS === 'android' ? (RNStatusBar.currentHeight || 24) + 6 : 8,
    paddingBottom: 10,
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
