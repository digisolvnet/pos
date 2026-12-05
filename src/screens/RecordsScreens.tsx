import React, { useEffect, useState } from 'react';
import {
  Alert,
  FlatList,
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import * as Print from 'expo-print';
import {
  addCustomer,
  addIncomingBill,
  AdminLicense,
  Bill,
  BillItem,
  createReturnInvoice,
  CustomerRecord,
  DEFAULT_ADMIN_LICENSE,
  DEFAULT_PAYMENT_SETTINGS,
  deleteBill,
  deleteCustomer,
  deleteIncomingBill,
  deleteReturnInvoice,
  getAdminLicense,
  getBills,
  getCustomers,
  getIncomingBills,
  getPaymentSettings,
  getPrinterSettings,
  getProducts,
  getReturns,
  IncomingBill,
  PaymentSettings,
  Product,
  ReturnInvoice,
  saveAdminLicense,
  savePaymentSettings,
  updateCustomer,
} from '../db/database';
import BarcodeView from '../components/BarcodeView';

export function InvoicesListScreen() {
  const [bills, setBills] = useState<Bill[]>([]);
  const [returns, setReturns] = useState<ReturnInvoice[]>([]);
  const [viewMode, setViewMode] = useState<'invoices' | 'returns'>('invoices');
  const [returnTarget, setReturnTarget] = useState<Bill | null>(null);
  const [viewTarget, setViewTarget] = useState<Bill | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectMode, setSelectMode] = useState(false);
  const [selectedIds, setSelectedIds] = useState<number[]>([]);
  const [returnQtys, setReturnQtys] = useState<Record<number, number>>({});
  const [refundMode, setRefundMode] = useState<'cash' | 'upi'>('cash');
  const [reason, setReason] = useState('');

  const loadAll = () => {
    getBills().then(setBills);
    getReturns().then(setReturns);
  };

  useEffect(() => {
    loadAll();
  }, []);

  const openReturnModal = (bill: Bill) => {
    const initial: Record<number, number> = {};
    bill.items.forEach((i) => {
      initial[i.productId] = i.qty;
    });
    setReturnQtys(initial);
    setRefundMode('cash');
    setReason('');
    setReturnTarget(bill);
  };

  const handleProcessReturn = async () => {
    if (!returnTarget) return;
    const selectedItems: BillItem[] = returnTarget.items
      .map((i) => ({ ...i, qty: returnQtys[i.productId] || 0 }))
      .filter((i) => i.qty > 0);

    if (selectedItems.length === 0) {
      Alert.alert('Select Item', 'Return karne ke liye kam se kam 1 item select karein.');
      return;
    }

    const refundAmount = selectedItems.reduce((s, i) => s + i.price * i.qty, 0);
    const ret = await createReturnInvoice({
      originalBillNumber: returnTarget.billNumber,
      items: selectedItems,
      refundAmount,
      refundMode,
      reason: reason.trim() || 'Customer Return',
    });

    setReturnTarget(null);
    loadAll();
    setViewMode('returns');
    Alert.alert(
      'Return Complete!',
      `${ret.returnNumber} ban gaya hai aur stock wapas add ho gaya hai.`
    );
  };

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>
          {viewMode === 'invoices'
            ? `Invoices Generated (${bills.length})`
            : `Returns / Credit Notes (${returns.length})`}
        </Text>
        <View style={{ flexDirection: 'row', gap: 8, marginTop: 8 }}>
          <TouchableOpacity
            style={[
              styles.addBtn,
              {
                paddingVertical: 6,
                backgroundColor: viewMode === 'invoices' ? '#FFF' : '#1E40AF',
              },
            ]}
            onPress={() => setViewMode('invoices')}
          >
            <Text
              style={{
                fontWeight: '700',
                fontSize: 12,
                color: viewMode === 'invoices' ? '#1E3A8A' : '#BFDBFE',
              }}
            >
              Invoices ({bills.length})
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[
              styles.addBtn,
              {
                paddingVertical: 6,
                backgroundColor: viewMode === 'returns' ? '#FFF' : '#1E40AF',
              },
            ]}
            onPress={() => setViewMode('returns')}
          >
            <Text
              style={{
                fontWeight: '700',
                fontSize: 12,
                color: viewMode === 'returns' ? '#1E3A8A' : '#BFDBFE',
              }}
            >
              Returns ({returns.length})
            </Text>
          </TouchableOpacity>
          {viewMode === 'invoices' && (
            <TouchableOpacity
              style={[
                styles.addBtn,
                {
                  paddingVertical: 6,
                  backgroundColor: selectMode ? '#DC2626' : '#0F172A',
                },
              ]}
              onPress={() => {
                setSelectMode(!selectMode);
                setSelectedIds([]);
              }}
            >
              <Text style={{ fontWeight: '700', fontSize: 12, color: '#FFF' }}>
                {selectMode ? 'Cancel' : 'Clear'}
              </Text>
            </TouchableOpacity>
          )}
        </View>
        {selectMode && selectedIds.length > 0 && (
          <TouchableOpacity
            style={{
              marginTop: 8,
              backgroundColor: '#DC2626',
              paddingVertical: 8,
              borderRadius: 8,
              alignItems: 'center',
            }}
            onPress={async () => {
              for (const id of selectedIds) {
                await deleteBill(id);
              }
              setSelectedIds([]);
              setSelectMode(false);
              loadAll();
            }}
          >
            <Text style={{ color: '#FFF', fontWeight: '700', fontSize: 13 }}>
              Delete Selected ({selectedIds.length})
            </Text>
          </TouchableOpacity>
        )}
      </View>

      <View style={{ paddingHorizontal: 12, paddingTop: 10 }}>
        <TextInput
          style={styles.input}
          placeholder="Search by Invoice #, Customer Name, ya Phone..."
          value={searchQuery}
          onChangeText={setSearchQuery}
        />
      </View>

      {viewMode === 'invoices' ? (
        <FlatList
          data={bills.filter((b) => {
            const q = searchQuery.trim().toLowerCase();
            if (!q) return true;
            return (
              b.billNumber.toLowerCase().includes(q) ||
              (b.customerName && b.customerName.toLowerCase().includes(q)) ||
              (b.customerPhone && b.customerPhone.toLowerCase().includes(q))
            );
          })}
          keyExtractor={(b) => String(b.id)}
          contentContainerStyle={styles.list}
          ListEmptyComponent={
            <Text style={styles.empty}>Abhi koi invoice nahi bana hai.</Text>
          }
          renderItem={({ item }) => {
            const isSelected = selectedIds.includes(item.id);
            return (
            <View style={styles.card}>
              {selectMode && (
                <TouchableOpacity
                  onPress={() =>
                    setSelectedIds((prev) =>
                      isSelected ? prev.filter((x) => x !== item.id) : [...prev, item.id]
                    )
                  }
                  style={{
                    width: 22,
                    height: 22,
                    borderRadius: 4,
                    borderWidth: 2,
                    borderColor: isSelected ? '#1E3A8A' : '#94A3B8',
                    backgroundColor: isSelected ? '#1E3A8A' : '#FFF',
                    justifyContent: 'center',
                    alignItems: 'center',
                    marginRight: 10,
                  }}
                >
                  {isSelected && <Text style={{ color: '#FFF', fontSize: 12, fontWeight: '700' }}>✓</Text>}
                </TouchableOpacity>
              )}
              <View style={{ flex: 1 }}>
                <Text style={styles.cardTitle}>
                  {item.billNumber} •{' '}
                  {item.billType === 'estimate' ? 'Estimate' : 'Invoice'}
                </Text>
                <Text style={styles.cardSub}>
                  {item.items.length} items • {item.paymentMode.toUpperCase()}
                  {item.customerName ? ` • ${item.customerName}` : ''}
                </Text>
              </View>
              <View style={{ alignItems: 'flex-end', gap: 6 }}>
                <Text style={styles.amount}>₹{item.total.toFixed(2)}</Text>
                <View style={{ flexDirection: 'row', gap: 6 }}>
                  <TouchableOpacity
                    style={{
                      backgroundColor: '#EFF6FF',
                      paddingHorizontal: 10,
                      paddingVertical: 4,
                      borderRadius: 6,
                    }}
                    onPress={() => setViewTarget(item)}
                  >
                    <Text style={{ color: '#1D4ED8', fontSize: 12, fontWeight: '700' }}>
                      View
                    </Text>
                  </TouchableOpacity>
                  {item.billType === 'invoice' && (
                    <TouchableOpacity
                      style={{
                        backgroundColor: '#FEE2E2',
                        paddingHorizontal: 10,
                        paddingVertical: 4,
                        borderRadius: 6,
                      }}
                      onPress={() => openReturnModal(item)}
                    >
                      <Text style={{ color: '#DC2626', fontSize: 12, fontWeight: '700' }}>
                        Return
                      </Text>
                    </TouchableOpacity>
                  )}
                  <TouchableOpacity
                    style={{
                      backgroundColor: '#F1F5F9',
                      paddingHorizontal: 10,
                      paddingVertical: 4,
                      borderRadius: 6,
                    }}
                    onPress={async () => {
                      await deleteBill(item.id);
                      loadAll();
                    }}
                  >
                    <Text style={{ color: '#EF4444', fontSize: 12, fontWeight: '700' }}>
                      Delete
                    </Text>
                  </TouchableOpacity>
                </View>
              </View>
            </View>
            );
          }}
        />
      ) : (
        <FlatList
          data={returns}
          keyExtractor={(r) => String(r.id)}
          contentContainerStyle={styles.list}
          ListEmptyComponent={
            <Text style={styles.empty}>Abhi koi return invoice nahi hai.</Text>
          }
          renderItem={({ item }) => {
            const isSelected = selectedIds.includes(item.id);
            return (
            <View style={styles.card}>
              {selectMode && (
                <TouchableOpacity
                  onPress={() =>
                    setSelectedIds((prev) =>
                      isSelected ? prev.filter((x) => x !== item.id) : [...prev, item.id]
                    )
                  }
                  style={{
                    width: 22,
                    height: 22,
                    borderRadius: 4,
                    borderWidth: 2,
                    borderColor: isSelected ? '#1E3A8A' : '#94A3B8',
                    backgroundColor: isSelected ? '#1E3A8A' : '#FFF',
                    justifyContent: 'center',
                    alignItems: 'center',
                    marginRight: 10,
                  }}
                >
                  {isSelected && <Text style={{ color: '#FFF', fontSize: 12, fontWeight: '700' }}>✓</Text>}
                </TouchableOpacity>
              )}
              <View style={{ flex: 1 }}>
                <Text style={styles.cardTitle}>
                  {item.returnNumber} (Ref: {item.originalBillNumber})
                </Text>
                <Text style={styles.cardSub}>
                  {item.items.length} items • Refund: {item.refundMode.toUpperCase()} •{' '}
                  {item.reason}
                </Text>
              </View>
              <View style={{ alignItems: 'flex-end', gap: 6 }}>
                <Text style={[styles.amount, { color: '#DC2626' }]}>
                  -₹{item.refundAmount.toFixed(2)}
                </Text>
                <TouchableOpacity
                  style={{
                    backgroundColor: '#EFF6FF',
                    paddingHorizontal: 10,
                    paddingVertical: 4,
                    borderRadius: 6,
                    borderWidth: 1,
                    borderColor: '#BFDBFE',
                  }}
                  onPress={async () => {
                    const settings = await getPrinterSettings();
                    const rowsHtml = item.items
                      .map(
                        (i) =>
                          `<tr><td>${i.name}</td><td style="text-align:center;">${i.qty}</td><td style="text-align:right;">₹${(i.price * i.qty).toFixed(2)}</td></tr>`
                      )
                      .join('');
                    const html = `
                      <html><body style="font-family:sans-serif;max-width:300px;margin:10px auto;font-size:12px;">
                        <h3 style="text-align:center;margin:0;">${settings.shopName}</h3>
                        <p style="text-align:center;margin:2px 0 8px;">CREDIT NOTE / RETURN • ${item.returnNumber}</p>
                        <p style="margin:2px 0;">Ref Invoice: ${item.originalBillNumber}</p>
                        <p style="margin:2px 0;">Reason: ${item.reason}</p>
                        <hr/>
                        <table style="width:100%;border-collapse:collapse;">
                          <thead><tr><th style="text-align:left;">Item</th><th>Qty</th><th style="text-align:right;">Amt</th></tr></thead>
                          <tbody>${rowsHtml}</tbody>
                        </table>
                        <hr/>
                        <h3 style="display:flex;justify-content:space-between;margin:6px 0;"><span>Refund (${item.refundMode.toUpperCase()}):</span><span>₹${item.refundAmount.toFixed(2)}</span></h3>
                        <p style="text-align:center;margin-top:12px;">Credit Note Issued</p>
                      </body></html>
                    `;
                    if (Platform.OS === 'web' && typeof window !== 'undefined') {
                      const w = window.open('', '_blank', 'width=400,height=550');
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
                  }}
                >
                  <Text style={{ color: '#1D4ED8', fontSize: 12, fontWeight: '700' }}>
                    Print
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={{
                    backgroundColor: '#F1F5F9',
                    paddingHorizontal: 10,
                    paddingVertical: 4,
                    borderRadius: 6,
                  }}
                  onPress={async () => {
                    await deleteReturnInvoice(item.id);
                    loadAll();
                  }}
                >
                  <Text style={{ color: '#EF4444', fontSize: 12, fontWeight: '700' }}>
                    Delete
                  </Text>
                </TouchableOpacity>
              </View>
            </View>
            );
          }}
        />
      )}

      {/* View Invoice Modal */}
      <Modal visible={!!viewTarget} animationType="fade" transparent>
        <View
          style={{
            flex: 1,
            backgroundColor: 'rgba(0,0,0,0.55)',
            justifyContent: 'center',
            padding: 16,
          }}
        >
          <View
            style={{
              backgroundColor: '#FFF',
              borderRadius: 16,
              padding: 20,
              maxHeight: '85%',
              maxWidth: 360,
              width: '100%',
              alignSelf: 'center',
            }}
          >
            <Text style={{ fontSize: 18, fontWeight: '800', color: '#0F172A', textAlign: 'center' }}>
              Dukaan Store
            </Text>
            <Text style={{ fontSize: 12, color: '#334155', textAlign: 'center', marginTop: 2 }}>
              {viewTarget?.billType === 'estimate' ? 'ESTIMATE / QUOTATION' : 'TAX INVOICE'} • {viewTarget?.billNumber}
            </Text>
            <Text style={{ fontSize: 11, color: '#64748B', textAlign: 'center', marginTop: 2, marginBottom: 8 }}>
              {viewTarget ? new Date(viewTarget.createdAt).toLocaleString() : ''}
            </Text>
            {viewTarget?.customerName ? (
              <Text style={{ fontSize: 12, color: '#0F172A' }}>
                Customer: {viewTarget.customerName}
              </Text>
            ) : null}
            {viewTarget?.customerPhone ? (
              <Text style={{ fontSize: 12, color: '#0F172A', marginBottom: 6 }}>
                Phone: {viewTarget.customerPhone}
              </Text>
            ) : null}

            <View style={{ flexDirection: 'row', borderTopWidth: 1, borderBottomWidth: 1, borderColor: '#94A3B8', paddingVertical: 6, marginTop: 6 }}>
              <Text style={{ flex: 1, fontWeight: '700', fontSize: 12 }}>Item</Text>
              <Text style={{ width: 40, fontWeight: '700', fontSize: 12, textAlign: 'center' }}>Qty</Text>
              <Text style={{ width: 70, fontWeight: '700', fontSize: 12, textAlign: 'right' }}>Amt</Text>
            </View>

            <ScrollView style={{ maxHeight: 220 }}>
              {viewTarget?.items.map((i) => (
                <View
                  key={i.productId}
                  style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    paddingVertical: 6,
                    borderBottomWidth: 1,
                    borderBottomColor: '#E2E8F0',
                  }}
                >
                  <View style={{ flex: 1 }}>
                    <Text style={{ fontSize: 13, color: '#0F172A' }}>{i.name}</Text>
                    <Text style={{ fontSize: 10, color: '#64748B' }}>₹{i.price.toFixed(2)}/{i.unit}</Text>
                  </View>
                  <Text style={{ width: 40, fontSize: 13, textAlign: 'center' }}>{i.qty}</Text>
                  <Text style={{ width: 70, fontWeight: '700', fontSize: 13, textAlign: 'right' }}>
                    ₹{(i.price * i.qty).toFixed(2)}
                  </Text>
                </View>
              ))}
            </ScrollView>

            <View style={{ borderTopWidth: 1, borderTopColor: '#94A3B8', paddingTop: 8, marginTop: 4 }}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                <Text style={{ fontSize: 12, color: '#475569' }}>Subtotal:</Text>
                <Text style={{ fontSize: 12, color: '#475569' }}>₹{viewTarget?.subtotal.toFixed(2)}</Text>
              </View>
              {(viewTarget?.discount || 0) > 0 && (
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 2 }}>
                  <Text style={{ fontSize: 12, color: '#DC2626' }}>Discount:</Text>
                  <Text style={{ fontSize: 12, color: '#DC2626' }}>-₹{viewTarget?.discount.toFixed(2)}</Text>
                </View>
              )}
              {(viewTarget?.gstAmount || 0) > 0 && (
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 2 }}>
                  <Text style={{ fontSize: 12, color: '#475569' }}>GST ({viewTarget?.gstRate}%):</Text>
                  <Text style={{ fontSize: 12, color: '#475569' }}>₹{viewTarget?.gstAmount.toFixed(2)}</Text>
                </View>
              )}
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 6 }}>
                <Text style={{ fontSize: 15, fontWeight: '800', color: '#0F172A' }}>Total:</Text>
                <Text style={{ fontSize: 15, fontWeight: '800', color: '#0F172A' }}>₹{viewTarget?.total.toFixed(2)}</Text>
              </View>
              <Text style={{ fontSize: 12, color: '#475569', marginTop: 4 }}>
                Payment: {viewTarget?.paymentMode.toUpperCase()}
              </Text>
              <Text style={{ fontSize: 12, color: '#64748B', textAlign: 'center', marginTop: 10 }}>
                Thank You! Visit Again
              </Text>
            </View>

            <View style={{ flexDirection: 'row', gap: 10, marginTop: 14 }}>
              <TouchableOpacity
                style={[styles.saveBtn, { flex: 1, marginTop: 0, backgroundColor: '#1E3A8A' }]}
                onPress={async () => {
                  if (!viewTarget) return;
                  const settings = await getPrinterSettings();
                  const rowsHtml = viewTarget.items
                    .map(
                      (i) =>
                        `<tr><td>${i.name}<br/><span style="font-size:10px;color:#555;">₹${i.price.toFixed(2)}/${i.unit}</span></td><td style="text-align:center;">${i.qty}</td><td style="text-align:right;">₹${(i.price * i.qty).toFixed(2)}</td></tr>`
                    )
                    .join('');
                  const html = `
                    <html><body style="font-family:sans-serif;max-width:300px;margin:10px auto;font-size:12px;">
                      <h3 style="text-align:center;margin:0;">${settings.shopName}</h3>
                      <p style="text-align:center;margin:2px 0;">${viewTarget.billType === 'estimate' ? 'ESTIMATE / QUOTATION' : 'TAX INVOICE'} • ${viewTarget.billNumber}</p>
                      <p style="text-align:center;font-size:10px;color:#555;margin:0 0 8px;">${new Date(viewTarget.createdAt).toLocaleString()}</p>
                      ${viewTarget.customerName ? `<p style="margin:2px 0;">Customer: ${viewTarget.customerName}</p>` : ''}
                      ${viewTarget.customerPhone ? `<p style="margin:2px 0;">Phone: ${viewTarget.customerPhone}</p>` : ''}
                      <hr/>
                      <table style="width:100%;border-collapse:collapse;">
                        <thead><tr><th style="text-align:left;">Item</th><th>Qty</th><th style="text-align:right;">Amt</th></tr></thead>
                        <tbody>${rowsHtml}</tbody>
                      </table>
                      <hr/>
                      <p style="display:flex;justify-content:space-between;margin:2px 0;"><span>Subtotal:</span><span>₹${viewTarget.subtotal.toFixed(2)}</span></p>
                      ${viewTarget.discount > 0 ? `<p style="display:flex;justify-content:space-between;margin:2px 0;"><span>Discount:</span><span>-₹${viewTarget.discount.toFixed(2)}</span></p>` : ''}
                      ${viewTarget.gstAmount > 0 ? `<p style="display:flex;justify-content:space-between;margin:2px 0;"><span>GST (${viewTarget.gstRate}%):</span><span>₹${viewTarget.gstAmount.toFixed(2)}</span></p>` : ''}
                      <h3 style="display:flex;justify-content:space-between;margin:6px 0;"><span>Total:</span><span>₹${viewTarget.total.toFixed(2)}</span></h3>
                      <p style="margin:2px 0;">Payment: ${viewTarget.paymentMode.toUpperCase()}</p>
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
                    // cancelled
                  }
                }}
              >
                <Text style={styles.saveBtnText}>Reprint</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.saveBtn, { flex: 1, marginTop: 0, backgroundColor: '#64748B' }]}
                onPress={() => setViewTarget(null)}
              >
                <Text style={styles.saveBtnText}>Close</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Return & Refund Modal */}
      <Modal visible={!!returnTarget} animationType="slide" transparent>
        <View
          style={{
            flex: 1,
            backgroundColor: 'rgba(0,0,0,0.55)',
            justifyContent: 'center',
            padding: 16,
          }}
        >
          <View
            style={{
              backgroundColor: '#FFF',
              borderRadius: 16,
              padding: 16,
              maxHeight: '85%',
            }}
          >
            <Text style={{ fontSize: 18, fontWeight: '700', color: '#0F172A' }}>
              Return & Refund ({returnTarget?.billNumber})
            </Text>
            <ScrollView style={{ marginVertical: 10 }}>
              {returnTarget?.items.map((item) => {
                const q = returnQtys[item.productId] || 0;
                return (
                  <View
                    key={item.productId}
                    style={{
                      flexDirection: 'row',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      paddingVertical: 8,
                      borderBottomWidth: 1,
                      borderBottomColor: '#E2E8F0',
                    }}
                  >
                    <View style={{ flex: 1 }}>
                      <Text style={styles.cardTitle}>{item.name}</Text>
                      <Text style={styles.cardSub}>
                        ₹{item.price} x {item.qty}
                      </Text>
                    </View>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                      <TouchableOpacity
                        style={{
                          width: 28,
                          height: 28,
                          backgroundColor: '#E2E8F0',
                          borderRadius: 6,
                          alignItems: 'center',
                          justifyContent: 'center',
                        }}
                        onPress={() =>
                          setReturnQtys({
                            ...returnQtys,
                            [item.productId]: Math.max(0, q - 1),
                          })
                        }
                      >
                        <Text style={{ fontWeight: '700' }}>−</Text>
                      </TouchableOpacity>
                      <Text style={{ fontWeight: '700', minWidth: 20, textAlign: 'center' }}>
                        {q}
                      </Text>
                      <TouchableOpacity
                        style={{
                          width: 28,
                          height: 28,
                          backgroundColor: '#E2E8F0',
                          borderRadius: 6,
                          alignItems: 'center',
                          justifyContent: 'center',
                        }}
                        onPress={() =>
                          setReturnQtys({
                            ...returnQtys,
                            [item.productId]: Math.min(item.qty, q + 1),
                          })
                        }
                      >
                        <Text style={{ fontWeight: '700' }}>+</Text>
                      </TouchableOpacity>
                    </View>
                  </View>
                );
              })}

              <Text style={styles.label}>Refund Mode</Text>
              <View style={{ flexDirection: 'row', gap: 8 }}>
                {(['cash', 'upi'] as const).map((m) => (
                  <TouchableOpacity
                    key={m}
                    style={{
                      paddingHorizontal: 14,
                      paddingVertical: 8,
                      borderRadius: 16,
                      backgroundColor: refundMode === m ? '#1E3A8A' : '#E2E8F0',
                    }}
                    onPress={() => setRefundMode(m)}
                  >
                    <Text
                      style={{
                        fontWeight: '700',
                        color: refundMode === m ? '#FFF' : '#334155',
                      }}
                    >
                      {m.toUpperCase()}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>

              <Text style={styles.label}>Reason (Optional)</Text>
              <TextInput
                style={styles.input}
                placeholder="Jaise: Damaged / Customer Return"
                value={reason}
                onChangeText={setReason}
              />
            </ScrollView>

            <View style={{ flexDirection: 'row', gap: 10 }}>
              <TouchableOpacity
                style={[styles.saveBtn, { flex: 1, marginTop: 0, backgroundColor: '#64748B' }]}
                onPress={() => setReturnTarget(null)}
              >
                <Text style={styles.saveBtnText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[
                  styles.saveBtn,
                  {
                    flex: 1,
                    marginTop: 0,
                    backgroundColor: Object.values(returnQtys).some((q) => q > 0)
                      ? '#DC2626'
                      : '#94A3B8',
                  },
                ]}
                disabled={!Object.values(returnQtys).some((q) => q > 0)}
                onPress={handleProcessReturn}
              >
                <Text style={styles.saveBtnText}>Process Return</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

export function BarcodesListScreen() {
  const [items, setItems] = useState<Product[]>([]);
  useEffect(() => {
    getProducts().then((all) => setItems(all.filter((p) => p.barcode.trim().length > 0)));
  }, []);

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>All Barcodes ({items.length})</Text>
        <Text style={styles.headerSub}>Saare generated aur saved barcodes</Text>
      </View>
      <FlatList
        data={items}
        keyExtractor={(p) => String(p.id)}
        contentContainerStyle={styles.list}
        ListEmptyComponent={<Text style={styles.empty}>Koi barcode saved nahi hai.</Text>}
        renderItem={({ item }) => (
          <View style={[styles.card, { flexDirection: 'column', alignItems: 'center' }]}>
            <Text style={styles.cardTitle}>{item.name} — ₹{item.price}</Text>
            <View style={{ marginTop: 8 }}>
              <BarcodeView value={item.barcode} width={220} height={50} />
            </View>
          </View>
        )}
      />
    </View>
  );
}

export function CustomersListScreen() {
  const [customers, setCustomers] = useState<CustomerRecord[]>([]);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [editingId, setEditingId] = useState<number | null>(null);

  const load = () => getCustomers().then(setCustomers);
  useEffect(() => {
    load();
  }, []);

  const handleAdd = async () => {
    if (!name.trim()) return;
    if (editingId !== null) {
      await updateCustomer(editingId, name, phone);
      setEditingId(null);
    } else {
      await addCustomer(name, phone);
    }
    setName('');
    setPhone('');
    load();
  };

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Customers ({customers.length})</Text>
        <Text style={styles.headerSub}>Dukaan ke regular customers</Text>
      </View>
      <View style={styles.formRow}>
        <TextInput
          style={[styles.input, { flex: 1 }]}
          placeholder="Customer Naam"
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
        <TouchableOpacity
          style={[styles.addBtn, !name.trim() && { backgroundColor: '#94A3B8' }]}
          disabled={!name.trim()}
          onPress={handleAdd}
        >
          <Text style={styles.addBtnText}>{editingId !== null ? 'Update' : 'Add'}</Text>
        </TouchableOpacity>
      </View>
      <FlatList
        data={customers}
        keyExtractor={(c) => String(c.id)}
        contentContainerStyle={styles.list}
        ListEmptyComponent={<Text style={styles.empty}>Abhi koi customer add nahi hai.</Text>}
        renderItem={({ item }) => (
          <View style={styles.card}>
            <View style={{ flex: 1 }}>
              <Text style={styles.cardTitle}>{item.name}</Text>
              <Text style={styles.cardSub}>{item.phone || 'No Phone'}</Text>
            </View>
            <View style={{ flexDirection: 'row', gap: 12 }}>
              <TouchableOpacity
                onPress={() => {
                  setEditingId(item.id);
                  setName(item.name);
                  setPhone(item.phone || '');
                }}
              >
                <Text style={{ color: '#2563EB', fontSize: 12, fontWeight: '700' }}>Edit</Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={async () => {
                  await deleteCustomer(item.id);
                  load();
                }}
              >
                <Text style={{ color: '#EF4444', fontSize: 12, fontWeight: '700' }}>Delete</Text>
              </TouchableOpacity>
            </View>
          </View>
        )}
      />
    </View>
  );
}

export function IncomingBillsScreen() {
  const [bills, setBills] = useState<IncomingBill[]>([]);
  const [supplier, setSupplier] = useState('');
  const [billNo, setBillNo] = useState('');
  const [amount, setAmount] = useState('');

  const load = () => getIncomingBills().then(setBills);
  useEffect(() => {
    load();
  }, []);

  const handleAdd = async () => {
    if (!supplier.trim() || !amount) return;
    await addIncomingBill(supplier, billNo || 'SUP-1', parseFloat(amount) || 0, '');
    setSupplier('');
    setBillNo('');
    setAmount('');
    load();
  };

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Bills Received ({bills.length})</Text>
        <Text style={styles.headerSub}>Wholesaler / Supplier ke incoming bills</Text>
      </View>
      <View style={styles.formRow}>
        <TextInput
          style={[styles.input, { flex: 1 }]}
          placeholder="Supplier Naam"
          value={supplier}
          onChangeText={setSupplier}
        />
        <TextInput
          style={[styles.input, { width: 85 }]}
          placeholder="Bill No"
          value={billNo}
          onChangeText={setBillNo}
        />
        <TextInput
          style={[styles.input, { width: 85 }]}
          placeholder="₹ Amt"
          keyboardType="numeric"
          value={amount}
          onChangeText={setAmount}
        />
        <TouchableOpacity
          style={[
            styles.addBtn,
            (!supplier.trim() || !amount.trim()) && { backgroundColor: '#94A3B8' },
          ]}
          disabled={!supplier.trim() || !amount.trim()}
          onPress={handleAdd}
        >
          <Text style={styles.addBtnText}>Add</Text>
        </TouchableOpacity>
      </View>
      <FlatList
        data={bills}
        keyExtractor={(b) => String(b.id)}
        contentContainerStyle={styles.list}
        ListEmptyComponent={<Text style={styles.empty}>Koi incoming bill record nahi hai.</Text>}
        renderItem={({ item }) => (
          <View style={styles.card}>
            <View style={{ flex: 1 }}>
              <Text style={styles.cardTitle}>{item.supplierName}</Text>
              <Text style={styles.cardSub}>Bill #{item.billNumber}</Text>
            </View>
            <View style={{ alignItems: 'flex-end', gap: 4 }}>
              <Text style={styles.amount}>₹{item.amount.toFixed(2)}</Text>
              <TouchableOpacity
                onPress={async () => {
                  await deleteIncomingBill(item.id);
                  load();
                }}
              >
                <Text style={{ color: '#EF4444', fontSize: 12, fontWeight: '700' }}>Delete</Text>
              </TouchableOpacity>
            </View>
          </View>
        )}
      />
    </View>
  );
}

export function PaymentSettingsScreen() {
  const [settings, setSettings] = useState<PaymentSettings>(DEFAULT_PAYMENT_SETTINGS);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    getPaymentSettings().then(setSettings);
  }, []);

  const handleSave = async () => {
    await savePaymentSettings(settings);
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  };

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Payment Modes Setting</Text>
        <Text style={styles.headerSub}>Customer payment options aur UPI ID</Text>
      </View>
      <ScrollView contentContainerStyle={styles.list}>
        {saved && <Text style={styles.savedMsg}>Payment settings save ho gayi!</Text>}
        <Text style={styles.label}>Default UPI ID</Text>
        <TextInput
          style={styles.input}
          value={settings.upiId}
          onChangeText={(upiId) => setSettings({ ...settings, upiId })}
          placeholder="dukaan@upi"
        />
        {(
          [
            ['enableCash', 'Cash Payment'],
            ['enableUpi', 'UPI QR Payment'],
            ['enableCard', 'Card Payment'],
            ['enableSplit', 'Split Payment (Cash + UPI)'],
          ] as const
        ).map(([key, label]) => (
          <View key={key} style={styles.switchRow}>
            <Text style={styles.cardTitle}>{label}</Text>
            <Switch
              value={settings[key]}
              onValueChange={(val) => setSettings({ ...settings, [key]: val })}
            />
          </View>
        ))}
        <TouchableOpacity style={styles.saveBtn} onPress={handleSave}>
          <Text style={styles.saveBtnText}>Save Payment Settings</Text>
        </TouchableOpacity>
      </ScrollView>
    </View>
  );
}

export function InventoryStatusScreen() {
  const [items, setItems] = useState<Product[]>([]);
  const [filter, setFilter] = useState<'all' | 'available' | 'soldout'>('all');

  useEffect(() => {
    getProducts().then(setItems);
  }, []);

  const availableCount = items.filter((p) => p.stock > 0).length;
  const soldOutCount = items.filter((p) => p.stock <= 0).length;

  const filtered =
    filter === 'available'
      ? items.filter((p) => p.stock > 0)
      : filter === 'soldout'
      ? items.filter((p) => p.stock <= 0)
      : items;

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Inventory ({items.length})</Text>
        <Text style={styles.headerSub}>
          Available ({availableCount}) • Sold Out ({soldOutCount})
        </Text>
        <View style={{ flexDirection: 'row', gap: 8, marginTop: 8 }}>
          {(
            [
              ['all', `All (${items.length})`],
              ['available', `Available (${availableCount})`],
              ['soldout', `Sold Out (${soldOutCount})`],
            ] as const
          ).map(([key, label]) => (
            <TouchableOpacity
              key={key}
              style={[
                styles.addBtn,
                {
                  paddingVertical: 6,
                  backgroundColor: filter === key ? '#FFF' : '#1E40AF',
                },
              ]}
              onPress={() => setFilter(key)}
            >
              <Text
                style={{
                  fontWeight: '700',
                  fontSize: 12,
                  color: filter === key ? '#1E3A8A' : '#BFDBFE',
                }}
              >
                {label}
              </Text>
            </TouchableOpacity>
          ))}
        </View>
      </View>

      <FlatList
        data={filtered}
        keyExtractor={(p) => String(p.id)}
        contentContainerStyle={styles.list}
        ListEmptyComponent={
          <Text style={styles.empty}>Is filter mein koi product nahi hai.</Text>
        }
        renderItem={({ item }) => {
          const isOut = item.stock <= 0;
          return (
            <View style={styles.card}>
              <View style={{ flex: 1 }}>
                <Text style={styles.cardTitle}>{item.name}</Text>
                <Text style={styles.cardSub}>₹{item.price.toFixed(2)} / {item.unit}</Text>
              </View>
              <View
                style={{
                  backgroundColor: isOut ? '#FEE2E2' : '#DCFCE7',
                  paddingHorizontal: 10,
                  paddingVertical: 4,
                  borderRadius: 8,
                }}
              >
                <Text
                  style={{
                    fontWeight: '700',
                    fontSize: 13,
                    color: isOut ? '#DC2626' : '#166534',
                  }}
                >
                  {isOut ? 'Sold Out (0)' : `${item.stock} ${item.unit}`}
                </Text>
              </View>
            </View>
          );
        }}
      />
    </View>
  );
}

export function AdminLicenseScreen() {
  const [admin, setAdmin] = useState<AdminLicense>(DEFAULT_ADMIN_LICENSE);
  const [keyInput, setKeyInput] = useState('');

  useEffect(() => {
    getAdminLicense().then((a) => {
      setAdmin(a);
      setKeyInput(a.licenseKey);
    });
  }, []);

  const handleActivate = async () => {
    const trimmedKey = keyInput.trim().toUpperCase();
    if (!trimmedKey.startsWith('DUKAAN-') || trimmedKey.length < 10) {
      Alert.alert(
        'Invalid Key',
        'Valid License Key daalein (jaise: DUKAAN-2026-PRO).'
      );
      return;
    }
    if (!admin.shopName.trim()) {
      Alert.alert('Shop Name', 'Admin Shop Name daalna zaroori hai.');
      return;
    }
    const updated: AdminLicense = {
      shopName: admin.shopName.trim(),
      licenseKey: trimmedKey,
      isActivated: true,
      activatedAt: new Date().toLocaleDateString(),
    };
    await saveAdminLicense(updated);
    setAdmin(updated);
    Alert.alert('Validated!', 'App License activate aur Shop Name lock ho gaya hai.');
  };

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Admin & License Key</Text>
        <Text style={styles.headerSub}>Ek baar Shop Name set aur Key validate karein</Text>
      </View>
      <ScrollView contentContainerStyle={styles.list}>
        <View style={[styles.card, { flexDirection: 'column', alignItems: 'flex-start' }]}>
          <Text style={styles.cardTitle}>
            Status: {admin.isActivated ? 'ACTIVATED ✅' : 'NOT ACTIVATED ⚠️'}
          </Text>
          {admin.isActivated && (
            <Text style={styles.cardSub}>
              Shop: {admin.shopName} • Key: {admin.licenseKey}
            </Text>
          )}
        </View>

        <Text style={styles.label}>Shop Name (Admin Lock)</Text>
        <TextInput
          style={[styles.input, admin.isActivated && { backgroundColor: '#E2E8F0' }]}
          editable={!admin.isActivated}
          value={admin.shopName}
          onChangeText={(shopName) => setAdmin({ ...admin, shopName })}
          placeholder="Shop Name"
        />

        <Text style={styles.label}>License Key (e.g. DUKAAN-2026-PRO)</Text>
        <TextInput
          style={styles.input}
          value={keyInput}
          onChangeText={setKeyInput}
          placeholder="DUKAAN-2026-PRO"
          autoCapitalize="characters"
        />

        <TouchableOpacity style={styles.saveBtn} onPress={handleActivate}>
          <Text style={styles.saveBtnText}>
            {admin.isActivated ? 'Re-Validate Key' : 'Validate & Lock Shop Name'}
          </Text>
        </TouchableOpacity>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F4F6F9' },
  header: {
    backgroundColor: '#1E3A8A',
    paddingVertical: 14,
    paddingHorizontal: 16,
  },
  headerTitle: { color: '#FFF', fontSize: 19, fontWeight: '700' },
  headerSub: { color: '#BFDBFE', fontSize: 12, marginTop: 2 },
  list: { padding: 12 },
  empty: { textAlign: 'center', color: '#64748B', marginTop: 40, fontSize: 14 },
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
  amount: { fontSize: 16, fontWeight: '700', color: '#16A34A' },
  formRow: { flexDirection: 'row', padding: 12, gap: 6, paddingBottom: 0 },
  input: {
    backgroundColor: '#FFF',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 8,
    paddingHorizontal: 10,
    height: 40,
    fontSize: 14,
  },
  addBtn: {
    backgroundColor: '#1E3A8A',
    paddingHorizontal: 14,
    borderRadius: 8,
    justifyContent: 'center',
  },
  addBtnText: { color: '#FFF', fontWeight: '700' },
  label: { fontSize: 13, fontWeight: '600', color: '#334155', marginTop: 12, marginBottom: 4 },
  switchRow: {
    backgroundColor: '#FFF',
    padding: 12,
    borderRadius: 10,
    marginTop: 8,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  saveBtn: {
    backgroundColor: '#16A34A',
    paddingVertical: 14,
    borderRadius: 10,
    alignItems: 'center',
    marginTop: 18,
  },
  saveBtnText: { color: '#FFF', fontSize: 15, fontWeight: '700' },
  savedMsg: {
    backgroundColor: '#DCFCE7',
    color: '#166534',
    padding: 10,
    borderRadius: 8,
    textAlign: 'center',
    fontWeight: '700',
  },
});
