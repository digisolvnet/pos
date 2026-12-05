import React, { useCallback, useEffect, useState } from 'react';
import {
  Alert,
  Linking,
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import * as Print from 'expo-print';
import QRCode from 'react-native-qrcode-svg';
import {
  addCustomer,
  addUdhaarEntry,
  Bill,
  BillItem,
  BillType,
  createBill,
  CustomerRecord,
  DEFAULT_PAYMENT_SETTINGS,
  getCustomers,
  getPaymentSettings,
  getPrinterSettings,
  getProductByBarcode,
  getProducts,
  PaymentMode,
  PaymentSettings,
  Product,
} from '../db/database';
import { loadSavedSessionAsync } from './AuthScreen';
import BarcodeScannerModal from '../components/BarcodeScannerModal';

const GST_RATES = [5, 12, 18];

export default function BillingScreen() {
  const [products, setProducts] = useState<Product[]>([]);
  const [search, setSearch] = useState('');
  const [cart, setCart] = useState<BillItem[]>([]);
  const [billType, setBillType] = useState<BillType>('invoice');
  const [discount, setDiscount] = useState('');
  const [includeGst, setIncludeGst] = useState(false);
  const [gstRate, setGstRate] = useState(5);
  const [paymentMode, setPaymentMode] = useState<PaymentMode>('cash');
  const [splitCash, setSplitCash] = useState('');
  const [upiId, setUpiId] = useState('dukaan@upi');
  const [paySettings, setPaySettings] = useState<PaymentSettings>(DEFAULT_PAYMENT_SETTINGS);
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [customerAddress, setCustomerAddress] = useState('');
  const [allCustomers, setAllCustomers] = useState<CustomerRecord[]>([]);
  const [showCustomerSuggestions, setShowCustomerSuggestions] = useState(false);
  const [scannerVisible, setScannerVisible] = useState(false);
  const [completedBill, setCompletedBill] = useState<Bill | null>(null);

  const loadProducts = useCallback(async () => {
    const list = await getProducts(search);
    setProducts(list);
  }, [search]);

  useEffect(() => {
    loadProducts();
    getCustomers().then(setAllCustomers);
    getPaymentSettings().then((ps) => {
      setPaySettings(ps);
      if (ps.upiId) setUpiId(ps.upiId);
    });
  }, [loadProducts]);

  const addToCart = (product: Product) => {
    setCart((prev) => {
      const existing = prev.find((i) => i.productId === product.id);
      if (existing) {
        return prev.map((i) =>
          i.productId === product.id ? { ...i, qty: i.qty + 1 } : i
        );
      }
      return [
        ...prev,
        {
          productId: product.id,
          name: product.name,
          price: product.price,
          qty: 1,
          unit: product.unit,
        },
      ];
    });
    setSearch('');
  };

  const updateCartQty = (productId: number, delta: number) => {
    setCart((prev) =>
      prev
        .map((i) =>
          i.productId === productId ? { ...i, qty: i.qty + delta } : i
        )
        .filter((i) => i.qty > 0)
    );
  };

  const handleBarcodeScanned = async (code: string) => {
    setScannerVisible(false);
    const product = await getProductByBarcode(code);
    if (product) {
      addToCart(product);
    } else {
      Alert.alert('Nahi Mila', `Barcode "${code}" ka koi product nahi mila.`);
    }
  };

  const subtotal = cart.reduce((sum, i) => sum + i.price * i.qty, 0);
  const discountNum = Math.min(subtotal, Math.max(0, parseFloat(discount || '0') || 0));
  const taxable = Math.max(0, subtotal - discountNum);
  const effectiveGstRate = includeGst ? gstRate : 0;
  const gstAmount = (taxable * effectiveGstRate) / 100;
  const grandTotal = taxable + gstAmount;

  const handleCompleteBill = async () => {
    if (cart.length === 0) {
      Alert.alert('Cart Khali Hai', 'Bill banane ke liye kam se kam 1 item add karein.');
      return;
    }

    let cashAmount = 0;
    let upiAmount = 0;
    if (paymentMode === 'cash') cashAmount = grandTotal;
    else if (paymentMode === 'upi') upiAmount = grandTotal;
    else if (paymentMode === 'split') {
      cashAmount = Math.min(grandTotal, Math.max(0, parseFloat(splitCash || '0') || 0));
      upiAmount = Math.max(0, grandTotal - cashAmount);
    }

    const bill = await createBill({
      billType,
      customerName: customerName.trim(),
      customerPhone: customerPhone.trim(),
      items: cart,
      subtotal,
      discount: discountNum,
      gstRate: effectiveGstRate,
      gstAmount,
      total: grandTotal,
      paymentMode,
      cashAmount,
      upiAmount,
    });

    if (customerName.trim() || customerPhone.trim()) {
      await addCustomer(
        customerName.trim() || customerPhone.trim(),
        customerPhone.trim(),
        customerAddress.trim()
      );
      getCustomers().then(setAllCustomers);
    }

    if (paymentMode === 'udhaar') {
      await addUdhaarEntry(
        customerName.trim() || customerPhone.trim() || 'Walk-in Customer',
        customerPhone.trim(),
        'udhaar',
        grandTotal,
        bill.billNumber
      );
    }

    setCompletedBill(bill);
    setCart([]);
    setDiscount('');
    setSplitCash('');
    setCustomerName('');
    setCustomerPhone('');
    setCustomerAddress('');
    await loadProducts();
  };

  const handlePrintBill = async (bill: Bill) => {
    const settings = await getPrinterSettings();
    const session = await loadSavedSessionAsync();
    const shopTitle = session?.shopName || settings.shopName;
    const rowsHtml = bill.items
      .map(
        (i) =>
          `<tr><td>${i.name}<br/><span style="font-size:10px;color:#555;">₹${i.price.toFixed(2)}/${i.unit}</span></td><td style="text-align:center;">${i.qty}</td><td style="text-align:right;">₹${(i.price * i.qty).toFixed(2)}</td></tr>`
      )
      .join('');
    const dateStr = new Date(bill.createdAt).toLocaleString();
    const html = `
      <html><body style="font-family:sans-serif;max-width:300px;margin:10px auto;font-size:12px;">
        <h3 style="text-align:center;margin:0;">${shopTitle}</h3>
        <p style="text-align:center;margin:2px 0;">${bill.billType === 'estimate' ? 'ESTIMATE / QUOTATION' : 'TAX INVOICE'} • ${bill.billNumber}</p>
        <p style="text-align:center;font-size:10px;color:#555;margin:0 0 8px;">${dateStr}</p>
        ${bill.customerName ? `<p style="margin:2px 0;">Customer: ${bill.customerName}</p>` : ''}
        ${bill.customerPhone ? `<p style="margin:2px 0;">Phone: ${bill.customerPhone}</p>` : ''}
        <hr/>
        <table style="width:100%;border-collapse:collapse;">
          <thead><tr><th style="text-align:left;">Item</th><th>Qty</th><th style="text-align:right;">Amt</th></tr></thead>
          <tbody>${rowsHtml}</tbody>
        </table>
        <hr/>
        <p style="display:flex;justify-content:space-between;margin:2px 0;"><span>Subtotal:</span><span>₹${bill.subtotal.toFixed(2)}</span></p>
        ${bill.discount > 0 ? `<p style="display:flex;justify-content:space-between;margin:2px 0;"><span>Discount:</span><span>-₹${bill.discount.toFixed(2)}</span></p>` : ''}
        ${bill.gstAmount > 0 ? `<p style="display:flex;justify-content:space-between;margin:2px 0;"><span>GST (${bill.gstRate}%):</span><span>₹${bill.gstAmount.toFixed(2)}</span></p>` : ''}
        <h3 style="display:flex;justify-content:space-between;margin:6px 0;"><span>Total:</span><span>₹${bill.total.toFixed(2)}</span></h3>
        <p style="margin:2px 0;">Payment: ${bill.paymentMode.toUpperCase()}${bill.paymentMode === 'split' ? ` (Cash: ₹${bill.cashAmount.toFixed(2)}, UPI: ₹${bill.upiAmount.toFixed(2)})` : ''}</p>
        <p style="text-align:center;margin-top:12px;">Thank You! Visit Again</p>
      </body></html>
    `;
    if (Platform.OS === 'web' && typeof window !== 'undefined') {
      const w = window.open('', '_blank', 'width=400,height=600');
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
        <Text style={styles.headerTitle}>Fast Billing (POS)</Text>
        <View style={styles.typeToggle}>
          <TouchableOpacity
            style={[styles.typeBtn, billType === 'invoice' && styles.typeBtnActive]}
            onPress={() => setBillType('invoice')}
          >
            <Text style={[styles.typeText, billType === 'invoice' && styles.typeTextActive]}>
              Pakka Bill
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.typeBtn, billType === 'estimate' && styles.typeBtnActive]}
            onPress={() => setBillType('estimate')}
          >
            <Text style={[styles.typeText, billType === 'estimate' && styles.typeTextActive]}>
              Estimate
            </Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* Search & Scan */}
      <View style={styles.searchRow}>
        <TextInput
          style={styles.searchInput}
          placeholder="Item naam ya barcode likhein..."
          value={search}
          onChangeText={setSearch}
        />
        <TouchableOpacity style={styles.scanBtn} onPress={() => setScannerVisible(true)}>
          <Text style={styles.scanBtnText}>Scan</Text>
        </TouchableOpacity>
      </View>

      <ScrollView contentContainerStyle={styles.scrollContent}>
        {/* Customer Details at Top */}
        <View style={[styles.summaryCard, { marginTop: 0, marginBottom: 10 }]}>
          <View style={styles.rowGap}>
            <View style={{ flex: 1 }}>
              <Text style={styles.smallLabel}>Customer Name</Text>
              <TextInput
                style={styles.smallInput}
                placeholder="Customer naam"
                value={customerName}
                onChangeText={(t) => {
                  setCustomerName(t);
                  setShowCustomerSuggestions(t.trim().length > 0);
                }}
              />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.smallLabel}>WhatsApp No.</Text>
              <TextInput
                style={styles.smallInput}
                placeholder="10-digit number"
                keyboardType="phone-pad"
                value={customerPhone}
                onChangeText={(t) => {
                  setCustomerPhone(t);
                  setShowCustomerSuggestions(t.trim().length > 0);
                }}
              />
            </View>
          </View>
          {showCustomerSuggestions && (
            <View style={{ marginTop: 6, borderTopWidth: 1, borderTopColor: '#E2E8F0', paddingTop: 4 }}>
              {allCustomers
                .filter((c) => {
                  const q = (customerName || customerPhone).trim().toLowerCase();
                  return (
                    q.length > 0 &&
                    (c.name.toLowerCase().includes(q) ||
                      (c.phone && c.phone.includes(q)))
                  );
                })
                .slice(0, 4)
                .map((c) => (
                  <TouchableOpacity
                    key={c.id}
                    style={{ paddingVertical: 6, borderBottomWidth: 1, borderBottomColor: '#F1F5F9' }}
                    onPress={() => {
                      setCustomerName(c.name);
                      setCustomerPhone(c.phone || '');
                      setCustomerAddress(c.address || '');
                      setShowCustomerSuggestions(false);
                    }}
                  >
                    <Text style={{ fontSize: 13, fontWeight: '700', color: '#1E3A8A' }}>
                      {c.name} {c.phone ? `• ${c.phone}` : ''}
                    </Text>
                  </TouchableOpacity>
                ))}
            </View>
          )}
          <Text style={styles.smallLabel}>Address (Optional)</Text>
          <TextInput
            style={styles.smallInput}
            placeholder="Customer address"
            value={customerAddress}
            onChangeText={setCustomerAddress}
          />
        </View>
        {/* Quick Add Products */}
        <Text style={styles.sectionLabel}>
          {search.trim() ? 'Search Results (Tap to Add)' : 'Quick Add Items'}
        </Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.quickRow}>
          {products.slice(0, 10).map((p) => (
            <TouchableOpacity key={p.id} style={styles.quickChip} onPress={() => addToCart(p)}>
              <Text style={styles.quickChipName}>{p.name}</Text>
              <Text style={styles.quickChipPrice}>₹{p.price} • {p.stock} {p.unit}</Text>
            </TouchableOpacity>
          ))}
        </ScrollView>

        {/* Cart */}
        <Text style={styles.sectionLabel}>Bill Items ({cart.length})</Text>
        {cart.length === 0 ? (
          <View style={styles.emptyCart}>
            <Text style={styles.emptyCartText}>
              Upar se item tap karein ya Scan button dabayein
            </Text>
          </View>
        ) : (
          cart.map((item) => (
            <View key={item.productId} style={styles.cartRow}>
              <View style={{ flex: 1 }}>
                <Text style={styles.cartName}>{item.name}</Text>
                <Text style={styles.cartPrice}>₹{item.price} / {item.unit}</Text>
              </View>
              <View style={styles.qtyControls}>
                <TouchableOpacity
                  style={styles.qtyBtn}
                  onPress={() => updateCartQty(item.productId, -1)}
                >
                  <Text style={styles.qtyBtnText}>−</Text>
                </TouchableOpacity>
                <Text style={styles.qtyText}>{item.qty}</Text>
                <TouchableOpacity
                  style={styles.qtyBtn}
                  onPress={() => updateCartQty(item.productId, 1)}
                >
                  <Text style={styles.qtyBtnText}>+</Text>
                </TouchableOpacity>
              </View>
              <Text style={styles.cartTotal}>₹{(item.price * item.qty).toFixed(2)}</Text>
            </View>
          ))
        )}

        {/* Discount, GST, Payment */}
        {cart.length > 0 && (
          <View style={styles.summaryCard}>
            <View style={styles.rowGap}>
              <View style={{ flex: 1 }}>
                <Text style={styles.smallLabel}>Discount (₹)</Text>
                <TextInput
                  style={styles.smallInput}
                  placeholder="0"
                  keyboardType="numeric"
                  value={discount}
                  onChangeText={setDiscount}
                />
              </View>
            </View>

            <TouchableOpacity
              style={{ flexDirection: 'row', alignItems: 'center', marginTop: 10, marginBottom: 6, gap: 8 }}
              onPress={() => setIncludeGst(!includeGst)}
            >
              <View
                style={{
                  width: 20,
                  height: 20,
                  borderRadius: 4,
                  borderWidth: 2,
                  borderColor: includeGst ? '#1E3A8A' : '#94A3B8',
                  backgroundColor: includeGst ? '#1E3A8A' : '#FFF',
                  justifyContent: 'center',
                  alignItems: 'center',
                }}
              >
                {includeGst && <Text style={{ color: '#FFF', fontSize: 12, fontWeight: '700' }}>✓</Text>}
              </View>
              <Text style={{ fontSize: 13, fontWeight: '600', color: '#334155' }}>
                Apply GST (CGST + SGST)
              </Text>
            </TouchableOpacity>
            {includeGst && (
              <View style={styles.chipRow}>
                {GST_RATES.map((r) => (
                  <TouchableOpacity
                    key={r}
                    style={[styles.chip, gstRate === r && styles.chipActive]}
                    onPress={() => setGstRate(r)}
                  >
                    <Text style={[styles.chipText, gstRate === r && styles.chipTextActive]}>
                      {r}%
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            )}

            <Text style={styles.smallLabel}>Payment Mode</Text>
            <View style={styles.chipRow}>
              {(
                [
                  paySettings.enableCash && 'cash',
                  paySettings.enableUpi && 'upi',
                  paySettings.enableCard && 'card',
                  paySettings.enableSplit && 'split',
                  'udhaar',
                ].filter(Boolean) as PaymentMode[]
              ).map((m) => (
                <TouchableOpacity
                  key={m}
                  style={[styles.chip, paymentMode === m && styles.chipActive]}
                  onPress={() => setPaymentMode(m)}
                >
                  <Text style={[styles.chipText, paymentMode === m && styles.chipTextActive]}>
                    {m === 'upi' ? 'UPI QR' : m.toUpperCase()}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>

            {paymentMode === 'split' && (
              <View style={styles.rowGap}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.smallLabel}>Cash (₹)</Text>
                  <TextInput
                    style={styles.smallInput}
                    placeholder="0"
                    keyboardType="numeric"
                    value={splitCash}
                    onChangeText={setSplitCash}
                  />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.smallLabel}>UPI (₹)</Text>
                  <View style={[styles.smallInput, { justifyContent: 'center' }]}>
                    <Text style={{ fontWeight: '700', color: '#1E3A8A' }}>
                      ₹{Math.max(0, grandTotal - (parseFloat(splitCash || '0') || 0)).toFixed(2)}
                    </Text>
                  </View>
                </View>
              </View>
            )}

            {(paymentMode === 'upi' || paymentMode === 'split') && (
              <View style={{ alignItems: 'center', marginTop: 12, padding: 12, backgroundColor: '#F8FAFC', borderRadius: 10, borderWidth: 1, borderColor: '#CBD5E1' }}>
                <Text style={{ fontSize: 13, fontWeight: '700', color: '#1E3A8A', marginBottom: 8 }}>
                  Scan & Pay ₹{(paymentMode === 'upi' ? grandTotal : Math.max(0, grandTotal - (parseFloat(splitCash || '0') || 0))).toFixed(2)}
                </Text>
                <QRCode
                  value={`upi://pay?pa=${upiId.trim() || 'dukaan@upi'}&pn=Dukaan&am=${(paymentMode === 'upi' ? grandTotal : Math.max(0, grandTotal - (parseFloat(splitCash || '0') || 0))).toFixed(2)}&cu=INR`}
                  size={150}
                />
                <TextInput
                  style={[styles.smallInput, { width: '100%', marginTop: 10, textAlign: 'center' }]}
                  placeholder="Apna UPI ID daalein (e.g. name@okaxis)"
                  value={upiId}
                  onChangeText={setUpiId}
                />
              </View>
            )}

            <View style={styles.totalsBox}>
              <Text style={styles.totalLine}>Subtotal: ₹{subtotal.toFixed(2)}</Text>
              {discountNum > 0 && (
                <Text style={[styles.totalLine, { color: '#DC2626' }]}>
                  Discount: -₹{discountNum.toFixed(2)}
                </Text>
              )}
              {gstAmount > 0 && (
                <Text style={styles.totalLine}>
                  GST ({effectiveGstRate}%): ₹{gstAmount.toFixed(2)} (CGST ₹{(gstAmount / 2).toFixed(2)} + SGST ₹{(gstAmount / 2).toFixed(2)})
                </Text>
              )}
              <Text style={styles.grandTotal}>Grand Total: ₹{grandTotal.toFixed(2)}</Text>
            </View>

            <TouchableOpacity style={styles.completeBtn} onPress={handleCompleteBill}>
              <Text style={styles.completeBtnText}>
                {billType === 'estimate' ? 'Save Estimate' : 'Complete Bill'} • ₹{grandTotal.toFixed(2)}
              </Text>
            </TouchableOpacity>
          </View>
        )}
      </ScrollView>

      <BarcodeScannerModal
        visible={scannerVisible}
        onClose={() => setScannerVisible(false)}
        onScanned={handleBarcodeScanned}
      />

      {/* Completed Bill Modal */}
      <Modal visible={!!completedBill} animationType="fade" transparent>
        <View style={styles.modalOverlay}>
          <View style={styles.receiptCard}>
            <Text style={styles.receiptTitle}>Bill Ban Gaya!</Text>
            <Text style={styles.receiptSub}>
              {completedBill?.billNumber} • {completedBill?.paymentMode.toUpperCase()}
            </Text>
            <Text style={styles.receiptAmount}>
              ₹{completedBill?.total.toFixed(2)}
            </Text>
            <View style={styles.receiptActions}>
              <TouchableOpacity
                style={styles.printBtn}
                onPress={() => completedBill && handlePrintBill(completedBill)}
              >
                <Text style={styles.printBtnText}>Print</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.printBtn, { backgroundColor: '#25D366' }]}
                onPress={async () => {
                  if (!completedBill) return;
                  const settings = await getPrinterSettings();
                  const lines = completedBill.items
                    .map((i) => `• ${i.name} x${i.qty} = ₹${(i.price * i.qty).toFixed(2)}`)
                    .join('\n');
                  const msg = `*${settings.shopName}*\nInvoice: ${completedBill.billNumber} (${completedBill.paymentMode.toUpperCase()})\n\n${lines}\n\n*Total: ₹${completedBill.total.toFixed(2)}*\nThank you for shopping!`;
                  const cleanPhone = (completedBill.customerPhone || '').replace(/\D/g, '');
                  const waPhone = cleanPhone.length === 10 ? `91${cleanPhone}` : cleanPhone;
                  const url = waPhone
                    ? `https://wa.me/${waPhone}?text=${encodeURIComponent(msg)}`
                    : `https://wa.me/?text=${encodeURIComponent(msg)}`;
                  if (Platform.OS === 'web' && typeof window !== 'undefined') {
                    window.open(url, '_blank');
                  } else {
                    Linking.openURL(url);
                  }
                }}
              >
                <Text style={styles.printBtnText}>WhatsApp</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.doneBtn}
                onPress={() => setCompletedBill(null)}
              >
                <Text style={styles.doneBtnText}>New Bill</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F4F6F9' },
  header: {
    backgroundColor: '#1E3A8A',
    paddingTop: 12,
    paddingBottom: 12,
    paddingHorizontal: 16,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  headerTitle: { color: '#FFF', fontSize: 20, fontWeight: '700' },
  typeToggle: { flexDirection: 'row', backgroundColor: '#1E40AF', borderRadius: 8, padding: 3 },
  typeBtn: { paddingHorizontal: 10, paddingVertical: 5, borderRadius: 6 },
  typeBtnActive: { backgroundColor: '#FFF' },
  typeText: { color: '#BFDBFE', fontSize: 12, fontWeight: '700' },
  typeTextActive: { color: '#1E3A8A' },
  searchRow: { flexDirection: 'row', margin: 12, gap: 8 },
  searchInput: {
    flex: 1,
    backgroundColor: '#FFF',
    borderRadius: 10,
    paddingHorizontal: 12,
    height: 44,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    fontSize: 15,
  },
  scanBtn: {
    backgroundColor: '#0F172A',
    height: 44,
    paddingHorizontal: 16,
    borderRadius: 10,
    justifyContent: 'center',
  },
  scanBtnText: { color: '#FFF', fontWeight: '700' },
  scrollContent: { paddingHorizontal: 12, paddingBottom: 30 },
  sectionLabel: { fontSize: 13, fontWeight: '700', color: '#475569', marginBottom: 6, marginTop: 4 },
  quickRow: { marginBottom: 12 },
  quickChip: {
    backgroundColor: '#FFF',
    borderRadius: 10,
    padding: 10,
    marginRight: 8,
    borderWidth: 1,
    borderColor: '#CBD5E1',
    minWidth: 120,
  },
  quickChipName: { fontSize: 14, fontWeight: '700', color: '#0F172A' },
  quickChipPrice: { fontSize: 12, color: '#16A34A', marginTop: 2, fontWeight: '600' },
  emptyCart: {
    backgroundColor: '#FFF',
    padding: 24,
    borderRadius: 12,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  emptyCartText: { color: '#64748B', fontSize: 14 },
  cartRow: {
    backgroundColor: '#FFF',
    borderRadius: 10,
    padding: 12,
    marginBottom: 8,
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  cartName: { fontSize: 15, fontWeight: '600', color: '#0F172A' },
  cartPrice: { fontSize: 12, color: '#64748B' },
  qtyControls: { flexDirection: 'row', alignItems: 'center', gap: 8, marginRight: 10 },
  qtyBtn: {
    width: 28,
    height: 28,
    borderRadius: 6,
    backgroundColor: '#E2E8F0',
    justifyContent: 'center',
    alignItems: 'center',
  },
  qtyBtnText: { fontSize: 16, fontWeight: '700' },
  qtyText: { fontSize: 14, fontWeight: '700', minWidth: 20, textAlign: 'center' },
  cartTotal: { fontSize: 15, fontWeight: '700', color: '#0F172A', minWidth: 65, textAlign: 'right' },
  summaryCard: {
    backgroundColor: '#FFF',
    borderRadius: 12,
    padding: 14,
    marginTop: 8,
    borderWidth: 1,
    borderColor: '#CBD5E1',
  },
  rowGap: { flexDirection: 'row', gap: 10 },
  smallLabel: { fontSize: 12, fontWeight: '600', color: '#475569', marginTop: 8, marginBottom: 4 },
  smallInput: {
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 8,
    paddingHorizontal: 10,
    height: 38,
    backgroundColor: '#F8FAFC',
  },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 16, backgroundColor: '#E2E8F0' },
  chipActive: { backgroundColor: '#1E3A8A' },
  chipText: { fontSize: 12, fontWeight: '700', color: '#334155' },
  chipTextActive: { color: '#FFF' },
  totalsBox: { borderTopWidth: 1, borderTopColor: '#E2E8F0', marginTop: 12, paddingTop: 10 },
  totalLine: { fontSize: 13, color: '#475569', marginBottom: 2 },
  grandTotal: { fontSize: 18, fontWeight: '700', color: '#16A34A', marginTop: 4 },
  completeBtn: {
    backgroundColor: '#16A34A',
    paddingVertical: 14,
    borderRadius: 10,
    alignItems: 'center',
    marginTop: 14,
  },
  completeBtnText: { color: '#FFF', fontSize: 16, fontWeight: '700' },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.6)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  receiptCard: {
    backgroundColor: '#FFF',
    borderRadius: 16,
    padding: 24,
    alignItems: 'center',
    width: '100%',
    maxWidth: 320,
  },
  receiptTitle: { fontSize: 20, fontWeight: '700', color: '#16A34A' },
  receiptSub: { fontSize: 13, color: '#64748B', marginTop: 4 },
  receiptAmount: { fontSize: 28, fontWeight: '700', color: '#0F172A', marginVertical: 14 },
  receiptActions: { flexDirection: 'row', gap: 10, width: '100%' },
  printBtn: {
    flex: 1,
    backgroundColor: '#1E3A8A',
    paddingVertical: 12,
    borderRadius: 8,
    alignItems: 'center',
  },
  printBtnText: { color: '#FFF', fontWeight: '700' },
  doneBtn: {
    flex: 1,
    backgroundColor: '#16A34A',
    paddingVertical: 12,
    borderRadius: 8,
    alignItems: 'center',
  },
  doneBtnText: { color: '#FFF', fontWeight: '700' },
});
