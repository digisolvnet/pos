import React, { useCallback, useEffect, useState } from 'react';
import {
  Alert,
  FlatList,
  KeyboardAvoidingView,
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
import {
  addProduct,
  adjustProductStock,
  deleteProduct,
  getPrinterSettings,
  getProductByBarcode,
  getProducts,
  NewProductInput,
  Product,
  updateProduct,
} from '../db/database';
import BarcodeView, {
  buildBarcodeSvgString,
  generateUniqueBarcode,
} from '../components/BarcodeView';
import BarcodeScannerModal from '../components/BarcodeScannerModal';

const UNITS = ['pcs', 'kg', 'g', 'L', 'ml', 'pkt', 'box'];

export default function ProductsScreen() {
  const [products, setProducts] = useState<Product[]>([]);
  const [search, setSearch] = useState('');
  const [showLowStockOnly, setShowLowStockOnly] = useState(false);
  const [modalVisible, setModalVisible] = useState(false);
  const [scannerVisible, setScannerVisible] = useState(false);
  const [formScannerVisible, setFormScannerVisible] = useState(false);
  const [stickerProduct, setStickerProduct] = useState<Product | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Product | null>(null);
  const [printCopies, setPrintCopies] = useState<number>(1);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);

  // Form state
  const [name, setName] = useState('');
  const [price, setPrice] = useState('');
  const [costPrice, setCostPrice] = useState('');
  const [stock, setStock] = useState('');
  const [unit, setUnit] = useState('pcs');
  const [lowStockThreshold, setLowStockThreshold] = useState('5');
  const [barcode, setBarcode] = useState('');

  const loadProducts = useCallback(async () => {
    try {
      const list = await getProducts(search);
      setProducts(list);
    } catch (err) {
      console.error('Failed to load products:', err);
    }
  }, [search]);

  useEffect(() => {
    loadProducts();
  }, [loadProducts]);

  const openAddModal = () => {
    setEditingProduct(null);
    setName('');
    setPrice('');
    setCostPrice('');
    setStock('');
    setUnit('pcs');
    setLowStockThreshold('5');
    setBarcode('');
    setModalVisible(true);
  };

  const openEditModal = (item: Product) => {
    setEditingProduct(item);
    setName(item.name);
    setPrice(String(item.price));
    setCostPrice(item.cost_price ? String(item.cost_price) : '');
    setStock(String(item.stock));
    setUnit(item.unit || 'pcs');
    setLowStockThreshold(String(item.low_stock_threshold ?? 5));
    setBarcode(item.barcode || '');
    setModalVisible(true);
  };

  const handleSave = async () => {
    if (!name.trim()) {
      Alert.alert('Zaroori Jankari', 'Product ka naam daalna zaroori hai.');
      return;
    }
    const parsedPrice = parseFloat(price);
    if (isNaN(parsedPrice) || parsedPrice < 0) {
      Alert.alert('Galat Rate', 'Sahi selling price daalein.');
      return;
    }
    const parsedStock = parseFloat(stock || '0');
    if (isNaN(parsedStock) || parsedStock < 0) {
      Alert.alert('Galat Stock', 'Sahi stock quantity daalein.');
      return;
    }

    const input: NewProductInput = {
      name: name.trim(),
      price: parsedPrice,
      cost_price: parseFloat(costPrice || '0') || 0,
      stock: parsedStock,
      unit,
      low_stock_threshold: parseFloat(lowStockThreshold || '5') || 5,
      barcode: barcode.trim(),
    };

    try {
      if (editingProduct) {
        await updateProduct(editingProduct.id, input);
      } else {
        await addProduct(input);
      }
      setModalVisible(false);
      await loadProducts();
    } catch (err) {
      Alert.alert('Error', 'Product save karne mein dikkat aayi.');
      console.error(err);
    }
  };

  const handleDelete = (item: Product) => {
    setDeleteTarget(item);
  };

  const handleQuickStock = async (id: number, delta: number) => {
    await adjustProductStock(id, delta);
    await loadProducts();
  };

  const handleBarcodeScanned = async (code: string) => {
    setScannerVisible(false);
    const existing = await getProductByBarcode(code);
    if (existing) {
      setShowLowStockOnly(false);
      setSearch(code);
    } else {
      setEditingProduct(null);
      setName('');
      setPrice('');
      setCostPrice('');
      setStock('');
      setUnit('pcs');
      setLowStockThreshold('5');
      setBarcode(code);
      setModalVisible(true);
    }
  };

  const lowStockCount = products.filter(
    (p) => p.stock <= p.low_stock_threshold
  ).length;

  const displayedProducts = showLowStockOnly
    ? products.filter((p) => p.stock <= p.low_stock_threshold)
    : products;

  const renderProduct = ({ item }: { item: Product }) => {
    const isLow = item.stock <= item.low_stock_threshold;
    return (
      <TouchableOpacity
        style={[styles.card, isLow && styles.cardLowStock]}
        onPress={() => openEditModal(item)}
        activeOpacity={0.8}
      >
        <View style={styles.cardLeft}>
          <View style={styles.titleRow}>
            <Text style={styles.productName}>{item.name}</Text>
            {isLow && (
              <View style={styles.lowBadge}>
                <Text style={styles.lowBadgeText}>Low Stock</Text>
              </View>
            )}
          </View>
          <Text style={styles.productPrice}>
            ₹{item.price.toFixed(2)} / {item.unit}
          </Text>
          {item.barcode ? (
            <Text style={styles.barcodeText}>Barcode: {item.barcode}</Text>
          ) : null}
        </View>

        <View style={styles.cardRight}>
          <View style={styles.stockControls}>
            <TouchableOpacity
              style={styles.stockBtn}
              onPress={() => handleQuickStock(item.id, -1)}
            >
              <Text style={styles.stockBtnText}>−</Text>
            </TouchableOpacity>
            <Text style={[styles.stockValue, isLow && styles.stockValueLow]}>
              {item.stock} {item.unit}
            </Text>
            <TouchableOpacity
              style={styles.stockBtn}
              onPress={() => handleQuickStock(item.id, 1)}
            >
              <Text style={styles.stockBtnText}>+</Text>
            </TouchableOpacity>
          </View>

          <View style={styles.cardActions}>
            {item.barcode ? (
              <TouchableOpacity
                onPress={() => setStickerProduct(item)}
                style={styles.barcodeViewBtn}
              >
                <Text style={styles.barcodeViewBtnText}>Barcode</Text>
              </TouchableOpacity>
            ) : null}
            <TouchableOpacity
              onPress={() => handleDelete(item)}
              style={styles.deleteBtn}
            >
              <Text style={styles.deleteBtnText}>Delete</Text>
            </TouchableOpacity>
          </View>
        </View>
      </TouchableOpacity>
    );
  };

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Dukaan Inventory</Text>
        <Text style={styles.headerSubtitle}>
          Manage Products, Stock & Barcodes
        </Text>
      </View>

      {/* Search & Scan */}
      <View style={styles.searchRow}>
        <View style={styles.searchContainer}>
          <TextInput
            style={styles.searchInput}
            placeholder="Product naam ya barcode search karein..."
            placeholderTextColor="#888"
            value={search}
            onChangeText={setSearch}
          />
          {search.length > 0 && (
            <TouchableOpacity onPress={() => setSearch('')} style={styles.clearBtn}>
              <Text style={styles.clearBtnText}>✕</Text>
            </TouchableOpacity>
          )}
        </View>
        <TouchableOpacity
          style={styles.scanBtn}
          onPress={() => setScannerVisible(true)}
        >
          <Text style={styles.scanBtnText}>Scan</Text>
        </TouchableOpacity>
      </View>

      {/* Summary Strip */}
      <View style={styles.statsRow}>
        <TouchableOpacity
          style={[styles.statBox, !showLowStockOnly && styles.statBoxActive]}
          onPress={() => setShowLowStockOnly(false)}
        >
          <Text style={styles.statNumber}>{products.length}</Text>
          <Text style={styles.statLabel}>Total Products</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[
            styles.statBox,
            lowStockCount > 0 && styles.statBoxAlert,
            showLowStockOnly && styles.statBoxActive,
          ]}
          onPress={() => setShowLowStockOnly(!showLowStockOnly)}
        >
          <Text style={[styles.statNumber, lowStockCount > 0 && styles.statNumberAlert]}>
            {lowStockCount}
          </Text>
          <Text style={styles.statLabel}>Low Stock</Text>
        </TouchableOpacity>
      </View>

      {/* Product List */}
      <FlatList
        data={displayedProducts}
        keyExtractor={(item) => String(item.id)}
        renderItem={renderProduct}
        contentContainerStyle={styles.listContent}
        ListEmptyComponent={
          <View style={styles.emptyState}>
            <Text style={styles.emptyTitle}>Koi product nahi mila</Text>
            <Text style={styles.emptySubtitle}>
              Naya product add karne ke liye neeche "+ Add Product" dabayein.
            </Text>
          </View>
        }
      />

      {/* Floating Add Button */}
      <TouchableOpacity style={styles.fab} onPress={openAddModal}>
        <Text style={styles.fabText}>+ Add Product</Text>
      </TouchableOpacity>

      {/* Add / Edit Modal */}
      <Modal visible={modalVisible} animationType="slide" transparent>
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          style={styles.modalOverlay}
        >
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>
              {editingProduct ? 'Product Update Karein' : 'Naya Product Add Karein'}
            </Text>

            <ScrollView showsVerticalScrollIndicator={false}>
              <Text style={styles.label}>Product Ka Naam *</Text>
              <TextInput
                style={styles.input}
                placeholder="Jaise: Tata Salt 1kg"
                value={name}
                onChangeText={setName}
              />

              <View style={styles.row}>
                <View style={styles.half}>
                  <Text style={styles.label}>Selling Price (₹) *</Text>
                  <TextInput
                    style={styles.input}
                    placeholder="28"
                    keyboardType="numeric"
                    value={price}
                    onChangeText={setPrice}
                  />
                </View>
                <View style={styles.half}>
                  <Text style={styles.label}>Kharid Rate (₹)</Text>
                  <TextInput
                    style={styles.input}
                    placeholder="22 (Optional)"
                    keyboardType="numeric"
                    value={costPrice}
                    onChangeText={setCostPrice}
                  />
                </View>
              </View>

              <View style={styles.row}>
                <View style={styles.half}>
                  <Text style={styles.label}>Stock Quantity *</Text>
                  <TextInput
                    style={styles.input}
                    placeholder="20"
                    keyboardType="numeric"
                    value={stock}
                    onChangeText={setStock}
                  />
                </View>
                <View style={styles.half}>
                  <Text style={styles.label}>Low Stock Alert</Text>
                  <TextInput
                    style={styles.input}
                    placeholder="5"
                    keyboardType="numeric"
                    value={lowStockThreshold}
                    onChangeText={setLowStockThreshold}
                  />
                </View>
              </View>

              <Text style={styles.label}>Unit (Naap)</Text>
              <View style={styles.unitRow}>
                {UNITS.map((u) => (
                  <TouchableOpacity
                    key={u}
                    style={[styles.unitChip, unit === u && styles.unitChipActive]}
                    onPress={() => setUnit(u)}
                  >
                    <Text
                      style={[
                        styles.unitChipText,
                        unit === u && styles.unitChipTextActive,
                      ]}
                    >
                      {u}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>

              <Text style={styles.label}>Barcode (Optional)</Text>
              <View style={styles.barcodeInputRow}>
                <TextInput
                  style={[styles.input, { flex: 1 }]}
                  placeholder="8901234567890"
                  value={barcode}
                  onChangeText={setBarcode}
                />
                <TouchableOpacity
                  style={[styles.generateBtn, { backgroundColor: '#0F172A' }]}
                  onPress={() => {
                    setModalVisible(false);
                    setFormScannerVisible(true);
                  }}
                >
                  <Text style={styles.generateBtnText}>Scan</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={styles.generateBtn}
                  onPress={() => setBarcode(generateUniqueBarcode())}
                >
                  <Text style={styles.generateBtnText}>Generate</Text>
                </TouchableOpacity>
              </View>
              {barcode.trim().length > 0 && (
                <View style={{ marginTop: 10, alignItems: 'center' }}>
                  <BarcodeView value={barcode.trim()} width={220} height={56} />
                </View>
              )}
            </ScrollView>

            <View style={styles.modalActions}>
              <TouchableOpacity
                style={styles.cancelBtn}
                onPress={() => setModalVisible(false)}
              >
                <Text style={styles.cancelBtnText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[
                  styles.saveBtn,
                  (!name.trim() || !price.trim()) && { backgroundColor: '#94A3B8' },
                ]}
                disabled={!name.trim() || !price.trim()}
                onPress={handleSave}
              >
                <Text style={styles.saveBtnText}>Save Karein</Text>
              </TouchableOpacity>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* Barcode Scanner Modal (Search) */}
      <BarcodeScannerModal
        visible={scannerVisible}
        onClose={() => setScannerVisible(false)}
        onScanned={handleBarcodeScanned}
      />

      {/* Barcode Scanner Modal (Add/Edit Form) */}
      <BarcodeScannerModal
        visible={formScannerVisible}
        onClose={() => {
          setFormScannerVisible(false);
          setModalVisible(true);
        }}
        onScanned={(code) => {
          setBarcode(code);
          setFormScannerVisible(false);
          setModalVisible(true);
        }}
      />

      {/* Barcode Sticker Preview Modal */}
      <Modal visible={!!stickerProduct} animationType="fade" transparent>
        <View style={styles.stickerOverlay}>
          <View style={styles.stickerCard}>
            <Text style={styles.stickerTitle}>{stickerProduct?.name}</Text>
            <Text style={styles.stickerPrice}>
              MRP: ₹{stickerProduct?.price.toFixed(2)} / {stickerProduct?.unit}
            </Text>
            {stickerProduct?.barcode ? (
              <BarcodeView value={stickerProduct.barcode} width={240} height={70} />
            ) : null}
            <View style={{ flexDirection: 'row', gap: 10, marginTop: 16 }}>
              <TouchableOpacity
                style={[styles.stickerCloseBtn, { marginTop: 0, flex: 1, alignItems: 'center' }]}
                onPress={async () => {
                  if (!stickerProduct) return;
                  const settings = await getPrinterSettings();
                  const svgWidth = settings.stickerSize === '38x25mm' ? 130 : 170;
                  const boxWidth = settings.stickerSize === '38x25mm' ? '156px' : '196px';
                  const boxHeight = settings.stickerSize === '50x38mm' ? 'min-height:136px;' : '';
                  const svg = buildBarcodeSvgString(stickerProduct.barcode, svgWidth, 44);
                  const stickerHtml = `
                    <div style="display:inline-block;box-sizing:border-box;border:1.5px dashed #64748b;border-radius:4px;padding:8px 10px;margin:8px;page-break-inside:avoid;text-align:center;font-family:sans-serif;width:${boxWidth};${boxHeight}overflow:hidden;">
                      ${settings.stickerTemplate === 'full' ? `<div style="font-size:10px;font-weight:bold;color:#333;">${settings.shopName}</div>` : ''}
                      ${settings.stickerTemplate !== 'barcode_only' ? `<div style="font-size:12px;font-weight:bold;margin:2px 0;">${stickerProduct.name}</div><div style="font-size:12px;font-weight:bold;color:#16a34a;margin-bottom:4px;">MRP: ₹${stickerProduct.price.toFixed(2)}</div>` : ''}
                      <div style="max-width:100%;overflow:hidden;">${svg}</div>
                      <div style="font-size:10px;letter-spacing:1.5px;margin-top:2px;">${stickerProduct.barcode}</div>
                    </div>
                  `;
                  const html = `<html><head><title>Barcode Stickers</title></head><body style="margin:12px auto;display:flex;flex-direction:column;align-items:center;">${Array(printCopies).fill(stickerHtml).join('')}</body></html>`;
                  if (Platform.OS === 'web' && typeof window !== 'undefined') {
                    const printWin = window.open('', '_blank', 'width=600,height=500');
                    if (printWin) {
                      printWin.document.write(html);
                      printWin.document.close();
                      printWin.focus();
                      printWin.print();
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
                <Text style={styles.stickerCloseText}>
                  Print ({printCopies}x)
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.stickerCloseBtn, { marginTop: 0, flex: 1, backgroundColor: '#16A34A', alignItems: 'center' }]}
                onPress={async () => {
                  if (!stickerProduct) return;
                  const settings = await getPrinterSettings();
                  const svgWidth = settings.stickerSize === '38x25mm' ? 130 : 170;
                  const boxWidth = settings.stickerSize === '38x25mm' ? '156px' : '196px';
                  const boxHeight = settings.stickerSize === '50x38mm' ? 'min-height:136px;' : '';
                  const svg = buildBarcodeSvgString(stickerProduct.barcode, svgWidth, 44);
                  const stickerHtml = `
                    <div style="display:inline-block;box-sizing:border-box;border:1.5px dashed #64748b;border-radius:4px;padding:8px 10px;margin:8px;page-break-inside:avoid;text-align:center;font-family:sans-serif;width:${boxWidth};${boxHeight}overflow:hidden;">
                      ${settings.stickerTemplate === 'full' ? `<div style="font-size:10px;font-weight:bold;color:#333;">${settings.shopName}</div>` : ''}
                      ${settings.stickerTemplate !== 'barcode_only' ? `<div style="font-size:12px;font-weight:bold;margin:2px 0;">${stickerProduct.name}</div><div style="font-size:12px;font-weight:bold;color:#16a34a;margin-bottom:4px;">MRP: ₹${stickerProduct.price.toFixed(2)}</div>` : ''}
                      <div style="max-width:100%;overflow:hidden;">${svg}</div>
                      <div style="font-size:10px;letter-spacing:1.5px;margin-top:2px;">${stickerProduct.barcode}</div>
                    </div>
                  `;
                  const html = `<html><head><meta charset="utf-8"><title>${stickerProduct.name} Barcode</title></head><body style="margin:12px auto;display:flex;flex-direction:column;align-items:center;">${Array(printCopies).fill(stickerHtml).join('')}</body></html>`;
                  if (Platform.OS === 'web' && typeof document !== 'undefined') {
                    const blob = new Blob([html], { type: 'text/html' });
                    const url = URL.createObjectURL(blob);
                    const a = document.createElement('a');
                    a.href = url;
                    a.download = `${stickerProduct.name.replace(/\s+/g, '_')}_barcode.html`;
                    document.body.appendChild(a);
                    a.click();
                    document.body.removeChild(a);
                    URL.revokeObjectURL(url);
                  } else {
                    const { uri } = await Print.printToFileAsync({ html });
                    Alert.alert('Downloaded', `PDF saved at:\n${uri}`);
                  }
                }}
              >
                <Text style={styles.stickerCloseText}>Download</Text>
              </TouchableOpacity>
            </View>
            <View style={{ flexDirection: 'row', gap: 8, marginTop: 10 }}>
              {[1, 5, 10].map((c) => (
                <TouchableOpacity
                  key={c}
                  onPress={() => setPrintCopies(c)}
                  style={[
                    styles.unitChip,
                    printCopies === c && styles.unitChipActive,
                  ]}
                >
                  <Text
                    style={[
                      styles.unitChipText,
                      printCopies === c && styles.unitChipTextActive,
                    ]}
                  >
                    {c}x
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
            <TouchableOpacity
              style={[styles.stickerCloseBtn, { backgroundColor: '#64748B', marginTop: 10 }]}
              onPress={() => setStickerProduct(null)}
            >
              <Text style={styles.stickerCloseText}>Close</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* Delete Confirmation Modal */}
      <Modal visible={!!deleteTarget} animationType="fade" transparent>
        <View style={styles.stickerOverlay}>
          <View style={styles.stickerCard}>
            <Text style={styles.stickerTitle}>Product Delete Karein?</Text>
            <Text style={{ fontSize: 14, color: '#475569', textAlign: 'center', marginTop: 8, marginBottom: 16 }}>
              Kya aap "{deleteTarget?.name}" ko list se hatana chahte hain?
            </Text>
            <View style={{ flexDirection: 'row', gap: 10, width: '100%' }}>
              <TouchableOpacity
                style={[styles.stickerCloseBtn, { flex: 1, marginTop: 0, backgroundColor: '#64748B', alignItems: 'center' }]}
                onPress={() => setDeleteTarget(null)}
              >
                <Text style={styles.stickerCloseText}>Nahi</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.stickerCloseBtn, { flex: 1, marginTop: 0, backgroundColor: '#DC2626', alignItems: 'center' }]}
                onPress={async () => {
                  if (!deleteTarget) return;
                  await deleteProduct(deleteTarget.id);
                  setDeleteTarget(null);
                  await loadProducts();
                }}
              >
                <Text style={styles.stickerCloseText}>Haan, Delete</Text>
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
    paddingBottom: 14,
    paddingHorizontal: 16,
  },
  headerTitle: { color: '#FFF', fontSize: 22, fontWeight: '700' },
  headerSubtitle: { color: '#BFDBFE', fontSize: 13, marginTop: 2 },
  searchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    margin: 12,
    gap: 8,
  },
  searchContainer: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFF',
    borderRadius: 10,
    paddingHorizontal: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  searchInput: { flex: 1, height: 44, fontSize: 15, color: '#1E293B' },
  clearBtn: { padding: 6 },
  clearBtnText: { fontSize: 16, color: '#64748B' },
  scanBtn: {
    backgroundColor: '#0F172A',
    height: 44,
    paddingHorizontal: 16,
    borderRadius: 10,
    justifyContent: 'center',
    alignItems: 'center',
  },
  scanBtnText: { color: '#FFF', fontWeight: '700', fontSize: 14 },
  statsRow: {
    flexDirection: 'row',
    paddingHorizontal: 12,
    gap: 10,
    marginBottom: 8,
  },
  statBox: {
    flex: 1,
    backgroundColor: '#FFF',
    borderRadius: 10,
    padding: 12,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  statBoxActive: { borderColor: '#1E3A8A', borderWidth: 2 },
  statBoxAlert: { backgroundColor: '#FEF2F2' },
  statNumber: { fontSize: 20, fontWeight: '700', color: '#1E293B' },
  statNumberAlert: { color: '#DC2626' },
  statLabel: { fontSize: 12, color: '#64748B', marginTop: 2 },
  listContent: { padding: 12, paddingBottom: 90 },
  card: {
    backgroundColor: '#FFF',
    borderRadius: 12,
    padding: 14,
    marginBottom: 10,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  cardLowStock: { borderColor: '#FCA5A5', backgroundColor: '#FFFBFB' },
  cardLeft: { flex: 1, paddingRight: 10 },
  titleRow: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 6 },
  productName: { fontSize: 16, fontWeight: '600', color: '#0F172A' },
  lowBadge: {
    backgroundColor: '#FEE2E2',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
  },
  lowBadgeText: { color: '#DC2626', fontSize: 11, fontWeight: '600' },
  productPrice: { fontSize: 15, fontWeight: '700', color: '#16A34A', marginTop: 4 },
  barcodeText: { fontSize: 12, color: '#64748B', marginTop: 2 },
  cardRight: { alignItems: 'flex-end' },
  stockControls: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  stockBtn: {
    width: 32,
    height: 32,
    borderRadius: 8,
    backgroundColor: '#E2E8F0',
    justifyContent: 'center',
    alignItems: 'center',
  },
  stockBtnText: { fontSize: 18, fontWeight: '700', color: '#1E293B' },
  stockValue: {
    fontSize: 14,
    fontWeight: '600',
    color: '#334155',
    minWidth: 50,
    textAlign: 'center',
  },
  stockValueLow: { color: '#DC2626' },
  cardActions: { flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 8 },
  barcodeViewBtn: {
    backgroundColor: '#EFF6FF',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: '#BFDBFE',
  },
  barcodeViewBtnText: { color: '#1D4ED8', fontSize: 12, fontWeight: '600' },
  deleteBtn: {},
  deleteBtnText: { color: '#EF4444', fontSize: 12, fontWeight: '600' },
  emptyState: { alignItems: 'center', marginTop: 60, paddingHorizontal: 24 },
  emptyTitle: { fontSize: 17, fontWeight: '600', color: '#475569' },
  emptySubtitle: { fontSize: 14, color: '#64748B', textAlign: 'center', marginTop: 6 },
  fab: {
    position: 'absolute',
    right: 18,
    bottom: 24,
    backgroundColor: '#1E3A8A',
    paddingHorizontal: 20,
    paddingVertical: 14,
    borderRadius: 30,
    elevation: 5,
  },
  fabText: { color: '#FFF', fontSize: 15, fontWeight: '700' },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'flex-end',
  },
  modalCard: {
    backgroundColor: '#FFF',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    padding: 20,
    maxHeight: '88%',
  },
  modalTitle: { fontSize: 18, fontWeight: '700', color: '#0F172A', marginBottom: 12 },
  label: { fontSize: 13, fontWeight: '600', color: '#334155', marginTop: 10, marginBottom: 4 },
  input: {
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 8,
    paddingHorizontal: 12,
    height: 42,
    fontSize: 15,
    color: '#0F172A',
    backgroundColor: '#F8FAFC',
  },
  row: { flexDirection: 'row', gap: 10 },
  half: { flex: 1 },
  unitRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 4 },
  unitChip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
    backgroundColor: '#E2E8F0',
  },
  unitChipActive: { backgroundColor: '#1E3A8A' },
  unitChipText: { fontSize: 13, color: '#334155', fontWeight: '600' },
  unitChipTextActive: { color: '#FFF' },
  barcodeInputRow: { flexDirection: 'row', gap: 8, alignItems: 'center' },
  generateBtn: {
    backgroundColor: '#1E3A8A',
    height: 42,
    paddingHorizontal: 14,
    borderRadius: 8,
    justifyContent: 'center',
  },
  generateBtnText: { color: '#FFF', fontWeight: '700', fontSize: 13 },
  modalActions: { flexDirection: 'row', gap: 10, marginTop: 18 },
  cancelBtn: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 10,
    backgroundColor: '#E2E8F0',
    alignItems: 'center',
  },
  cancelBtnText: { fontSize: 15, fontWeight: '600', color: '#334155' },
  saveBtn: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 10,
    backgroundColor: '#16A34A',
    alignItems: 'center',
  },
  saveBtnText: { fontSize: 15, fontWeight: '700', color: '#FFF' },
  stickerOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.6)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  stickerCard: {
    backgroundColor: '#FFF',
    borderRadius: 16,
    padding: 20,
    alignItems: 'center',
    width: '100%',
    maxWidth: 320,
  },
  stickerTitle: { fontSize: 18, fontWeight: '700', color: '#0F172A', textAlign: 'center' },
  stickerPrice: {
    fontSize: 15,
    fontWeight: '700',
    color: '#16A34A',
    marginTop: 4,
    marginBottom: 14,
  },
  stickerCloseBtn: {
    marginTop: 16,
    backgroundColor: '#1E3A8A',
    paddingHorizontal: 24,
    paddingVertical: 10,
    borderRadius: 8,
  },
  stickerCloseText: { color: '#FFF', fontWeight: '700', fontSize: 14 },
});
