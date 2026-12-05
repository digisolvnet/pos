import { Platform } from 'react-native';
import type * as SQLiteTypes from 'expo-sqlite';

export interface Product {
  id: number;
  name: string;
  price: number;
  cost_price: number;
  stock: number;
  unit: string;
  low_stock_threshold: number;
  barcode: string;
  created_at: string;
  updated_at: string;
}

export type NewProductInput = Omit<Product, 'id' | 'created_at' | 'updated_at'>;

const WEB_STORAGE_KEY = 'dukaan_products_v1';

function getWebProducts(): Product[] {
  try {
    const raw = typeof localStorage !== 'undefined' ? localStorage.getItem(WEB_STORAGE_KEY) : null;
    return raw ? (JSON.parse(raw) as Product[]) : [];
  } catch {
    return [];
  }
}

function saveWebProducts(items: Product[]): void {
  if (typeof localStorage !== 'undefined') {
    localStorage.setItem(WEB_STORAGE_KEY, JSON.stringify(items));
  }
}

let db: SQLiteTypes.SQLiteDatabase | null = null;

export async function getDatabase(): Promise<SQLiteTypes.SQLiteDatabase> {
  if (!db) {
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const SQLite = require('expo-sqlite') as typeof SQLiteTypes;
    db = await SQLite.openDatabaseAsync('dukaan.db');
    await db.execAsync(`
      PRAGMA journal_mode = WAL;
      CREATE TABLE IF NOT EXISTS products (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL,
        price REAL NOT NULL DEFAULT 0,
        cost_price REAL NOT NULL DEFAULT 0,
        stock REAL NOT NULL DEFAULT 0,
        unit TEXT NOT NULL DEFAULT 'pcs',
        low_stock_threshold REAL NOT NULL DEFAULT 5,
        barcode TEXT DEFAULT '',
        created_at TEXT DEFAULT (datetime('now', 'localtime')),
        updated_at TEXT DEFAULT (datetime('now', 'localtime'))
      );
      CREATE TABLE IF NOT EXISTS customers (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL,
        phone TEXT DEFAULT '',
        address TEXT DEFAULT '',
        created_at TEXT DEFAULT (datetime('now', 'localtime'))
      );
      CREATE TABLE IF NOT EXISTS udhaar (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        customer_name TEXT NOT NULL,
        customer_phone TEXT DEFAULT '',
        type TEXT NOT NULL,
        amount REAL NOT NULL,
        notes TEXT DEFAULT '',
        created_at TEXT DEFAULT (datetime('now', 'localtime'))
      );
      CREATE TABLE IF NOT EXISTS wa_orders (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        customer_name TEXT NOT NULL,
        customer_phone TEXT DEFAULT '',
        order_text TEXT NOT NULL,
        status TEXT NOT NULL DEFAULT 'pending',
        created_at TEXT DEFAULT (datetime('now', 'localtime'))
      );
      CREATE TABLE IF NOT EXISTS incoming_bills (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        supplier_name TEXT NOT NULL,
        bill_number TEXT DEFAULT '',
        amount REAL NOT NULL,
        notes TEXT DEFAULT '',
        created_at TEXT DEFAULT (datetime('now', 'localtime'))
      );
    `);
  }
  return db;
}

export async function getProducts(searchQuery: string = ''): Promise<Product[]> {
  const q = searchQuery.trim().toLowerCase();
  if (Platform.OS === 'web') {
    const all = getWebProducts();
    if (!q) return all;
    return all.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        (p.barcode && p.barcode.toLowerCase().includes(q))
    );
  }

  const database = await getDatabase();
  if (!q) {
    return await database.getAllAsync<Product>(
      'SELECT * FROM products ORDER BY updated_at DESC, id DESC'
    );
  }
  const like = `%${searchQuery.trim()}%`;
  return await database.getAllAsync<Product>(
    'SELECT * FROM products WHERE name LIKE ? OR barcode LIKE ? ORDER BY updated_at DESC, id DESC',
    [like, like]
  );
}

export async function addProduct(input: NewProductInput): Promise<number> {
  if (Platform.OS === 'web') {
    const all = getWebProducts();
    const now = new Date().toISOString();
    const nextId = all.length > 0 ? Math.max(...all.map((p) => p.id)) + 1 : 1;
    const newItem: Product = {
      id: nextId,
      name: input.name.trim(),
      price: input.price,
      cost_price: input.cost_price,
      stock: input.stock,
      unit: input.unit,
      low_stock_threshold: input.low_stock_threshold,
      barcode: input.barcode.trim(),
      created_at: now,
      updated_at: now,
    };
    saveWebProducts([newItem, ...all]);
    return nextId;
  }

  const database = await getDatabase();
  const result = await database.runAsync(
    `INSERT INTO products (name, price, cost_price, stock, unit, low_stock_threshold, barcode)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
    [
      input.name.trim(),
      input.price,
      input.cost_price,
      input.stock,
      input.unit,
      input.low_stock_threshold,
      input.barcode.trim(),
    ]
  );
  return result.lastInsertRowId;
}

export async function updateProduct(id: number, input: NewProductInput): Promise<void> {
  if (Platform.OS === 'web') {
    const all = getWebProducts();
    const now = new Date().toISOString();
    const updated = all.map((p) =>
      p.id === id
        ? {
            ...p,
            name: input.name.trim(),
            price: input.price,
            cost_price: input.cost_price,
            stock: input.stock,
            unit: input.unit,
            low_stock_threshold: input.low_stock_threshold,
            barcode: input.barcode.trim(),
            updated_at: now,
          }
        : p
    );
    saveWebProducts(updated);
    return;
  }

  const database = await getDatabase();
  await database.runAsync(
    `UPDATE products
     SET name = ?, price = ?, cost_price = ?, stock = ?, unit = ?, low_stock_threshold = ?, barcode = ?,
         updated_at = datetime('now', 'localtime')
     WHERE id = ?`,
    [
      input.name.trim(),
      input.price,
      input.cost_price,
      input.stock,
      input.unit,
      input.low_stock_threshold,
      input.barcode.trim(),
      id,
    ]
  );
}

export async function adjustProductStock(id: number, delta: number): Promise<void> {
  if (Platform.OS === 'web') {
    const all = getWebProducts();
    const now = new Date().toISOString();
    const updated = all.map((p) =>
      p.id === id
        ? { ...p, stock: Math.max(0, p.stock + delta), updated_at: now }
        : p
    );
    saveWebProducts(updated);
    return;
  }

  const database = await getDatabase();
  await database.runAsync(
    `UPDATE products
     SET stock = MAX(0, stock + ?),
         updated_at = datetime('now', 'localtime')
     WHERE id = ?`,
    [delta, id]
  );
}

export async function deleteProduct(id: number): Promise<void> {
  if (Platform.OS === 'web') {
    const all = getWebProducts();
    saveWebProducts(all.filter((p) => p.id !== id));
    return;
  }

  const database = await getDatabase();
  await database.runAsync('DELETE FROM products WHERE id = ?', [id]);
}

export async function getProductByBarcode(barcode: string): Promise<Product | null> {
  const code = barcode.trim();
  if (!code) return null;

  if (Platform.OS === 'web') {
    const all = getWebProducts();
    return all.find((p) => p.barcode === code) || null;
  }

  const database = await getDatabase();
  const row = await database.getFirstAsync<Product>(
    'SELECT * FROM products WHERE barcode = ? LIMIT 1',
    [code]
  );
  return row || null;
}

export interface PrinterSettings {
  shopName: string;
  printerName: string;
  printerType: '58mm' | '80mm' | 'a4';
  stickerSize: '38x25mm' | '50x25mm' | '50x38mm';
  stickerTemplate: 'full' | 'compact' | 'barcode_only';
}

export const DEFAULT_PRINTER_SETTINGS: PrinterSettings = {
  shopName: 'Meri Dukaan',
  printerName: 'Shop Thermal Printer',
  printerType: '58mm',
  stickerSize: '50x25mm',
  stickerTemplate: 'full',
};

const WEB_PRINTER_KEY = 'dukaan_printer_settings_v1';

export async function getPrinterSettings(): Promise<PrinterSettings> {
  if (Platform.OS === 'web') {
    try {
      const raw = typeof localStorage !== 'undefined' ? localStorage.getItem(WEB_PRINTER_KEY) : null;
      return raw ? { ...DEFAULT_PRINTER_SETTINGS, ...JSON.parse(raw) } : DEFAULT_PRINTER_SETTINGS;
    } catch {
      return DEFAULT_PRINTER_SETTINGS;
    }
  }

  const database = await getDatabase();
  await database.execAsync(
    'CREATE TABLE IF NOT EXISTS app_settings (key TEXT PRIMARY KEY, value TEXT NOT NULL);'
  );
  const row = await database.getFirstAsync<{ value: string }>(
    'SELECT value FROM app_settings WHERE key = ?',
    ['printer_settings']
  );
  if (!row) return DEFAULT_PRINTER_SETTINGS;
  try {
    return { ...DEFAULT_PRINTER_SETTINGS, ...JSON.parse(row.value) };
  } catch {
    return DEFAULT_PRINTER_SETTINGS;
  }
}

export async function savePrinterSettings(settings: PrinterSettings): Promise<void> {
  if (Platform.OS === 'web') {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(WEB_PRINTER_KEY, JSON.stringify(settings));
    }
    return;
  }

  const database = await getDatabase();
  await database.execAsync(
    'CREATE TABLE IF NOT EXISTS app_settings (key TEXT PRIMARY KEY, value TEXT NOT NULL);'
  );
  await database.runAsync(
    'INSERT OR REPLACE INTO app_settings (key, value) VALUES (?, ?)',
    ['printer_settings', JSON.stringify(settings)]
  );
}

export type PaymentMode = 'cash' | 'upi' | 'card' | 'split' | 'udhaar';
export type BillType = 'invoice' | 'estimate';

export interface BillItem {
  productId: number;
  name: string;
  price: number;
  qty: number;
  unit: string;
}

export interface Bill {
  id: number;
  billNumber: string;
  billType: BillType;
  customerName: string;
  customerPhone: string;
  items: BillItem[];
  subtotal: number;
  discount: number;
  gstRate: number;
  gstAmount: number;
  total: number;
  paymentMode: PaymentMode;
  cashAmount: number;
  upiAmount: number;
  createdAt: string;
}

export type NewBillInput = Omit<Bill, 'id' | 'billNumber' | 'createdAt'>;

const WEB_BILLS_KEY = 'dukaan_bills_v1';

export async function getBills(): Promise<Bill[]> {
  if (Platform.OS === 'web') {
    try {
      const raw = typeof localStorage !== 'undefined' ? localStorage.getItem(WEB_BILLS_KEY) : null;
      return raw ? (JSON.parse(raw) as Bill[]) : [];
    } catch {
      return [];
    }
  }

  const database = await getDatabase();
  await database.execAsync(`
    CREATE TABLE IF NOT EXISTS bills (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      bill_number TEXT NOT NULL,
      bill_type TEXT NOT NULL,
      customer_name TEXT DEFAULT '',
      customer_phone TEXT DEFAULT '',
      items_json TEXT NOT NULL,
      subtotal REAL NOT NULL,
      discount REAL NOT NULL DEFAULT 0,
      gst_rate REAL NOT NULL DEFAULT 0,
      gst_amount REAL NOT NULL DEFAULT 0,
      total REAL NOT NULL,
      payment_mode TEXT NOT NULL,
      cash_amount REAL NOT NULL DEFAULT 0,
      upi_amount REAL NOT NULL DEFAULT 0,
      created_at TEXT DEFAULT (datetime('now', 'localtime'))
    );
  `);
  const rows = await database.getAllAsync<{
    id: number;
    bill_number: string;
    bill_type: BillType;
    customer_name: string;
    customer_phone: string;
    items_json: string;
    subtotal: number;
    discount: number;
    gst_rate: number;
    gst_amount: number;
    total: number;
    payment_mode: PaymentMode;
    cash_amount: number;
    upi_amount: number;
    created_at: string;
  }>('SELECT * FROM bills ORDER BY id DESC');

  return rows.map((r) => ({
    id: r.id,
    billNumber: r.bill_number,
    billType: r.bill_type,
    customerName: r.customer_name,
    customerPhone: r.customer_phone,
    items: JSON.parse(r.items_json) as BillItem[],
    subtotal: r.subtotal,
    discount: r.discount,
    gstRate: r.gst_rate,
    gstAmount: r.gst_amount,
    total: r.total,
    paymentMode: r.payment_mode,
    cashAmount: r.cash_amount,
    upiAmount: r.upi_amount,
    createdAt: r.created_at,
  }));
}

export async function createBill(input: NewBillInput): Promise<Bill> {
  const existing = await getBills();
  const nextNum = existing.length + 1;
  const prefix = input.billType === 'estimate' ? 'EST' : 'INV';
  const billNumber = `${prefix}-${String(nextNum).padStart(4, '0')}`;
  const now = new Date().toISOString();

  if (Platform.OS === 'web') {
    const newBill: Bill = {
      ...input,
      id: existing.length > 0 ? Math.max(...existing.map((b) => b.id)) + 1 : 1,
      billNumber,
      createdAt: now,
    };
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(WEB_BILLS_KEY, JSON.stringify([newBill, ...existing]));
    }
    if (input.billType === 'invoice') {
      for (const item of input.items) {
        await adjustProductStock(item.productId, -item.qty);
      }
    }
    return newBill;
  }

  const database = await getDatabase();
  const res = await database.runAsync(
    `INSERT INTO bills (bill_number, bill_type, customer_name, customer_phone, items_json, subtotal, discount, gst_rate, gst_amount, total, payment_mode, cash_amount, upi_amount)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      billNumber,
      input.billType,
      input.customerName,
      input.customerPhone,
      JSON.stringify(input.items),
      input.subtotal,
      input.discount,
      input.gstRate,
      input.gstAmount,
      input.total,
      input.paymentMode,
      input.cashAmount,
      input.upiAmount,
    ]
  );

  if (input.billType === 'invoice') {
    for (const item of input.items) {
      await adjustProductStock(item.productId, -item.qty);
    }
  }

  return {
    ...input,
    id: res.lastInsertRowId,
    billNumber,
    createdAt: now,
  };
}

export interface PaymentSettings {
  upiId: string;
  enableCash: boolean;
  enableUpi: boolean;
  enableCard: boolean;
  enableSplit: boolean;
}

export const DEFAULT_PAYMENT_SETTINGS: PaymentSettings = {
  upiId: 'dukaan@upi',
  enableCash: true,
  enableUpi: true,
  enableCard: true,
  enableSplit: true,
};

export interface AdminLicense {
  shopName: string;
  licenseKey: string;
  isActivated: boolean;
  activatedAt: string;
}

export const DEFAULT_ADMIN_LICENSE: AdminLicense = {
  shopName: 'Meri Dukaan',
  licenseKey: '',
  isActivated: false,
  activatedAt: '',
};

export interface ReturnInvoice {
  id: number;
  returnNumber: string;
  originalBillNumber: string;
  items: BillItem[];
  refundAmount: number;
  refundMode: 'cash' | 'upi';
  reason: string;
  createdAt: string;
}

const WEB_RETURNS_KEY = 'dukaan_returns_v1';

export async function getReturns(): Promise<ReturnInvoice[]> {
  if (Platform.OS === 'web' && typeof localStorage !== 'undefined') {
    const raw = localStorage.getItem(WEB_RETURNS_KEY);
    return raw ? (JSON.parse(raw) as ReturnInvoice[]) : [];
  }
  const database = await getDatabase();
  await database.execAsync(`
    CREATE TABLE IF NOT EXISTS returns (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      return_number TEXT NOT NULL,
      original_bill_number TEXT NOT NULL,
      items_json TEXT NOT NULL,
      refund_amount REAL NOT NULL,
      refund_mode TEXT NOT NULL,
      reason TEXT DEFAULT '',
      created_at TEXT DEFAULT (datetime('now', 'localtime'))
    );
  `);
  const rows = await database.getAllAsync<{
    id: number;
    return_number: string;
    original_bill_number: string;
    items_json: string;
    refund_amount: number;
    refund_mode: 'cash' | 'upi';
    reason: string;
    created_at: string;
  }>('SELECT * FROM returns ORDER BY id DESC');

  return rows.map((r) => ({
    id: r.id,
    returnNumber: r.return_number,
    originalBillNumber: r.original_bill_number,
    items: JSON.parse(r.items_json) as BillItem[],
    refundAmount: r.refund_amount,
    refundMode: r.refund_mode,
    reason: r.reason,
    createdAt: r.created_at,
  }));
}

export async function createReturnInvoice(input: {
  originalBillNumber: string;
  items: BillItem[];
  refundAmount: number;
  refundMode: 'cash' | 'upi';
  reason: string;
}): Promise<ReturnInvoice> {
  const existing = await getReturns();
  const returnNumber = `RET-${String(existing.length + 1).padStart(4, '0')}`;
  const now = new Date().toISOString();

  if (Platform.OS === 'web' && typeof localStorage !== 'undefined') {
    const newRet: ReturnInvoice = {
      id: existing.length > 0 ? Math.max(...existing.map((r) => r.id)) + 1 : 1,
      returnNumber,
      ...input,
      createdAt: now,
    };
    localStorage.setItem(WEB_RETURNS_KEY, JSON.stringify([newRet, ...existing]));
    for (const item of input.items) {
      await adjustProductStock(item.productId, item.qty);
    }
    return newRet;
  }

  const database = await getDatabase();
  const res = await database.runAsync(
    `INSERT INTO returns (return_number, original_bill_number, items_json, refund_amount, refund_mode, reason)
     VALUES (?, ?, ?, ?, ?, ?)`,
    [
      returnNumber,
      input.originalBillNumber,
      JSON.stringify(input.items),
      input.refundAmount,
      input.refundMode,
      input.reason,
    ]
  );

  for (const item of input.items) {
    await adjustProductStock(item.productId, item.qty);
  }

  return {
    id: res.lastInsertRowId,
    returnNumber,
    ...input,
    createdAt: now,
  };
}

export async function deleteReturnInvoice(id: number): Promise<void> {
  if (Platform.OS === 'web' && typeof localStorage !== 'undefined') {
    const all = await getReturns();
    localStorage.setItem(WEB_RETURNS_KEY, JSON.stringify(all.filter((r) => r.id !== id)));
    return;
  }
  const database = await getDatabase();
  await database.runAsync('DELETE FROM returns WHERE id = ?', [id]);
}

export interface CustomerRecord {
  id: number;
  name: string;
  phone: string;
  address?: string;
  createdAt: string;
}

export interface IncomingBill {
  id: number;
  supplierName: string;
  billNumber: string;
  amount: number;
  notes: string;
  createdAt: string;
}

const WEB_PAYMENT_KEY = 'dukaan_payment_settings_v1';
const WEB_ADMIN_KEY = 'dukaan_admin_license_v1';
const WEB_CUSTOMERS_KEY = 'dukaan_customers_v1';
const WEB_INCOMING_KEY = 'dukaan_incoming_bills_v1';

export async function getPaymentSettings(): Promise<PaymentSettings> {
  if (Platform.OS === 'web' && typeof localStorage !== 'undefined') {
    const raw = localStorage.getItem(WEB_PAYMENT_KEY);
    return raw ? { ...DEFAULT_PAYMENT_SETTINGS, ...JSON.parse(raw) } : DEFAULT_PAYMENT_SETTINGS;
  }
  const database = await getDatabase();
  await database.execAsync(
    'CREATE TABLE IF NOT EXISTS app_settings (key TEXT PRIMARY KEY, value TEXT NOT NULL);'
  );
  const row = await database.getFirstAsync<{ value: string }>(
    'SELECT value FROM app_settings WHERE key = ?',
    ['payment_settings']
  );
  if (!row) return DEFAULT_PAYMENT_SETTINGS;
  try {
    return { ...DEFAULT_PAYMENT_SETTINGS, ...JSON.parse(row.value) };
  } catch {
    return DEFAULT_PAYMENT_SETTINGS;
  }
}

export async function savePaymentSettings(s: PaymentSettings): Promise<void> {
  if (Platform.OS === 'web' && typeof localStorage !== 'undefined') {
    localStorage.setItem(WEB_PAYMENT_KEY, JSON.stringify(s));
    return;
  }
  const database = await getDatabase();
  await database.execAsync(
    'CREATE TABLE IF NOT EXISTS app_settings (key TEXT PRIMARY KEY, value TEXT NOT NULL);'
  );
  await database.runAsync(
    'INSERT OR REPLACE INTO app_settings (key, value) VALUES (?, ?)',
    ['payment_settings', JSON.stringify(s)]
  );
}

export async function getAdminLicense(): Promise<AdminLicense> {
  if (Platform.OS === 'web' && typeof localStorage !== 'undefined') {
    const raw = localStorage.getItem(WEB_ADMIN_KEY);
    return raw ? { ...DEFAULT_ADMIN_LICENSE, ...JSON.parse(raw) } : DEFAULT_ADMIN_LICENSE;
  }
  return DEFAULT_ADMIN_LICENSE;
}

export async function saveAdminLicense(a: AdminLicense): Promise<void> {
  if (Platform.OS === 'web' && typeof localStorage !== 'undefined') {
    localStorage.setItem(WEB_ADMIN_KEY, JSON.stringify(a));
  }
}

export async function getCustomers(): Promise<CustomerRecord[]> {
  if (Platform.OS === 'web' && typeof localStorage !== 'undefined') {
    const raw = localStorage.getItem(WEB_CUSTOMERS_KEY);
    return raw ? (JSON.parse(raw) as CustomerRecord[]) : [];
  }
  const database = await getDatabase();
  return await database.getAllAsync<CustomerRecord>(
    'SELECT id, name, phone, address, created_at as createdAt FROM customers ORDER BY id DESC'
  );
}

export async function addCustomer(
  name: string,
  phone: string,
  address: string = ''
): Promise<void> {
  const all = await getCustomers();
  const cleanName = name.trim();
  const cleanPhone = phone.trim();
  const exists = all.some(
    (c) =>
      (cleanPhone && c.phone === cleanPhone) ||
      (!cleanPhone && c.name.toLowerCase() === cleanName.toLowerCase())
  );
  if (exists) return;

  if (Platform.OS === 'web' && typeof localStorage !== 'undefined') {
    const next: CustomerRecord = {
      id: all.length > 0 ? Math.max(...all.map((c) => c.id)) + 1 : 1,
      name: cleanName,
      phone: cleanPhone,
      address: address.trim(),
      createdAt: new Date().toISOString(),
    };
    localStorage.setItem(WEB_CUSTOMERS_KEY, JSON.stringify([next, ...all]));
    return;
  }

  const database = await getDatabase();
  await database.runAsync(
    'INSERT INTO customers (name, phone, address) VALUES (?, ?, ?)',
    [cleanName, cleanPhone, address.trim()]
  );
}

export async function updateCustomer(id: number, name: string, phone: string): Promise<void> {
  if (Platform.OS === 'web' && typeof localStorage !== 'undefined') {
    const all = await getCustomers();
    const updated = all.map((c) =>
      c.id === id ? { ...c, name: name.trim(), phone: phone.trim() } : c
    );
    localStorage.setItem(WEB_CUSTOMERS_KEY, JSON.stringify(updated));
    return;
  }
  const database = await getDatabase();
  await database.runAsync('UPDATE customers SET name = ?, phone = ? WHERE id = ?', [
    name.trim(),
    phone.trim(),
    id,
  ]);
}

export async function deleteCustomer(id: number): Promise<void> {
  if (Platform.OS === 'web' && typeof localStorage !== 'undefined') {
    const all = await getCustomers();
    localStorage.setItem(WEB_CUSTOMERS_KEY, JSON.stringify(all.filter((c) => c.id !== id)));
    return;
  }
  const database = await getDatabase();
  await database.runAsync('DELETE FROM customers WHERE id = ?', [id]);
}

export async function getIncomingBills(): Promise<IncomingBill[]> {
  if (Platform.OS === 'web' && typeof localStorage !== 'undefined') {
    const raw = localStorage.getItem(WEB_INCOMING_KEY);
    return raw ? (JSON.parse(raw) as IncomingBill[]) : [];
  }
  return [];
}

export async function addIncomingBill(
  supplierName: string,
  billNumber: string,
  amount: number,
  notes: string
): Promise<void> {
  const all = await getIncomingBills();
  const next: IncomingBill = {
    id: all.length > 0 ? Math.max(...all.map((b) => b.id)) + 1 : 1,
    supplierName: supplierName.trim(),
    billNumber: billNumber.trim(),
    amount,
    notes: notes.trim(),
    createdAt: new Date().toISOString(),
  };
  if (Platform.OS === 'web' && typeof localStorage !== 'undefined') {
    localStorage.setItem(WEB_INCOMING_KEY, JSON.stringify([next, ...all]));
  }
}

export async function deleteIncomingBill(id: number): Promise<void> {
  const all = await getIncomingBills();
  if (Platform.OS === 'web' && typeof localStorage !== 'undefined') {
    localStorage.setItem(WEB_INCOMING_KEY, JSON.stringify(all.filter((b) => b.id !== id)));
  }
}

export async function deleteBill(id: number): Promise<void> {
  const all = await getBills();
  if (Platform.OS === 'web' && typeof localStorage !== 'undefined') {
    localStorage.setItem(WEB_BILLS_KEY, JSON.stringify(all.filter((b) => b.id !== id)));
  }
}

export interface WhatsAppOrder {
  id: number;
  customerName: string;
  customerPhone: string;
  orderText: string;
  status: 'pending' | 'billed';
  createdAt: string;
}

const WEB_WA_ORDERS_KEY = 'dukaan_wa_orders_v1';

export async function getWhatsAppOrders(): Promise<WhatsAppOrder[]> {
  if (Platform.OS === 'web' && typeof localStorage !== 'undefined') {
    const raw = localStorage.getItem(WEB_WA_ORDERS_KEY);
    return raw ? (JSON.parse(raw) as WhatsAppOrder[]) : [];
  }
  return [];
}

export async function addWhatsAppOrder(
  customerName: string,
  customerPhone: string,
  orderText: string
): Promise<void> {
  const all = await getWhatsAppOrders();
  const next: WhatsAppOrder = {
    id: all.length > 0 ? Math.max(...all.map((o) => o.id)) + 1 : 1,
    customerName: customerName.trim(),
    customerPhone: customerPhone.trim(),
    orderText: orderText.trim(),
    status: 'pending',
    createdAt: new Date().toISOString(),
  };
  if (Platform.OS === 'web' && typeof localStorage !== 'undefined') {
    localStorage.setItem(WEB_WA_ORDERS_KEY, JSON.stringify([next, ...all]));
  }
}

export async function markWhatsAppOrderBilled(id: number): Promise<void> {
  const all = await getWhatsAppOrders();
  const updated = all.map((o) => (o.id === id ? { ...o, status: 'billed' as const } : o));
  if (Platform.OS === 'web' && typeof localStorage !== 'undefined') {
    localStorage.setItem(WEB_WA_ORDERS_KEY, JSON.stringify(updated));
  }
}

export async function deleteWhatsAppOrder(id: number): Promise<void> {
  const all = await getWhatsAppOrders();
  if (Platform.OS === 'web' && typeof localStorage !== 'undefined') {
    localStorage.setItem(WEB_WA_ORDERS_KEY, JSON.stringify(all.filter((o) => o.id !== id)));
  }
}

export interface WhatsAppCrmConfig {
  apiUrl: string;
  apiKey: string;
  enabled: boolean;
}

export const DEFAULT_WA_CRM_CONFIG: WhatsAppCrmConfig = {
  apiUrl: '',
  apiKey: '',
  enabled: false,
};

const WEB_WA_CRM_KEY = 'dukaan_wa_crm_v1';

export async function getWhatsAppCrmConfig(): Promise<WhatsAppCrmConfig> {
  if (Platform.OS === 'web' && typeof localStorage !== 'undefined') {
    const raw = localStorage.getItem(WEB_WA_CRM_KEY);
    return raw ? { ...DEFAULT_WA_CRM_CONFIG, ...JSON.parse(raw) } : DEFAULT_WA_CRM_CONFIG;
  }
  const database = await getDatabase();
  await database.execAsync(
    'CREATE TABLE IF NOT EXISTS app_settings (key TEXT PRIMARY KEY, value TEXT NOT NULL);'
  );
  const row = await database.getFirstAsync<{ value: string }>(
    'SELECT value FROM app_settings WHERE key = ?',
    ['wa_crm_config']
  );
  return row ? { ...DEFAULT_WA_CRM_CONFIG, ...JSON.parse(row.value) } : DEFAULT_WA_CRM_CONFIG;
}

export async function saveWhatsAppCrmConfig(cfg: WhatsAppCrmConfig): Promise<void> {
  if (Platform.OS === 'web' && typeof localStorage !== 'undefined') {
    localStorage.setItem(WEB_WA_CRM_KEY, JSON.stringify(cfg));
    return;
  }
  const database = await getDatabase();
  await database.execAsync(
    'CREATE TABLE IF NOT EXISTS app_settings (key TEXT PRIMARY KEY, value TEXT NOT NULL);'
  );
  await database.runAsync(
    'INSERT OR REPLACE INTO app_settings (key, value) VALUES (?, ?)',
    ['wa_crm_config', JSON.stringify(cfg)]
  );
}

export interface AuditLogEntry {
  id: number;
  action: 'CREATE' | 'UPDATE' | 'DELETE' | 'RETURN' | 'SECURITY';
  entity: string;
  details: string;
  createdAt: string;
}

const WEB_AUDIT_KEY = 'dukaan_audit_logs_v1';

export async function getAuditLogs(): Promise<AuditLogEntry[]> {
  if (Platform.OS === 'web' && typeof localStorage !== 'undefined') {
    const raw = localStorage.getItem(WEB_AUDIT_KEY);
    return raw ? (JSON.parse(raw) as AuditLogEntry[]) : [];
  }
  const database = await getDatabase();
  await database.execAsync(
    'CREATE TABLE IF NOT EXISTS audit_logs (id INTEGER PRIMARY KEY AUTOINCREMENT, action TEXT NOT NULL, entity TEXT NOT NULL, details TEXT NOT NULL, created_at TEXT DEFAULT (datetime(\'now\', \'localtime\')));'
  );
  return await database.getAllAsync<AuditLogEntry>(
    'SELECT id, action, entity, details, created_at as createdAt FROM audit_logs ORDER BY id DESC LIMIT 100'
  );
}

export async function addAuditLog(
  action: AuditLogEntry['action'],
  entity: string,
  details: string
): Promise<void> {
  if (Platform.OS === 'web' && typeof localStorage !== 'undefined') {
    const all = await getAuditLogs();
    const next: AuditLogEntry = {
      id: all.length > 0 ? Math.max(...all.map((a) => a.id)) + 1 : 1,
      action,
      entity,
      details,
      createdAt: new Date().toISOString(),
    };
    localStorage.setItem(WEB_AUDIT_KEY, JSON.stringify([next, ...all].slice(0, 100)));
    return;
  }
  const database = await getDatabase();
  await database.execAsync(
    'CREATE TABLE IF NOT EXISTS audit_logs (id INTEGER PRIMARY KEY AUTOINCREMENT, action TEXT NOT NULL, entity TEXT NOT NULL, details TEXT NOT NULL, created_at TEXT DEFAULT (datetime(\'now\', \'localtime\')));'
  );
  await database.runAsync(
    'INSERT INTO audit_logs (action, entity, details) VALUES (?, ?, ?)',
    [action, entity, details]
  );
}

export interface ExpenseEntry {
  id: number;
  title: string;
  category: string;
  amount: number;
  createdAt: string;
}

const WEB_EXPENSES_KEY = 'dukaan_expenses_v1';

export async function getExpenses(): Promise<ExpenseEntry[]> {
  if (Platform.OS === 'web' && typeof localStorage !== 'undefined') {
    const raw = localStorage.getItem(WEB_EXPENSES_KEY);
    return raw ? (JSON.parse(raw) as ExpenseEntry[]) : [];
  }
  const database = await getDatabase();
  await database.execAsync(
    'CREATE TABLE IF NOT EXISTS expenses (id INTEGER PRIMARY KEY AUTOINCREMENT, title TEXT NOT NULL, category TEXT DEFAULT "Other", amount REAL NOT NULL, created_at TEXT DEFAULT (datetime(\'now\', \'localtime\')));'
  );
  return await database.getAllAsync<ExpenseEntry>(
    'SELECT id, title, category, amount, created_at as createdAt FROM expenses ORDER BY id DESC'
  );
}

export async function addExpense(
  title: string,
  category: string,
  amount: number
): Promise<void> {
  if (Platform.OS === 'web' && typeof localStorage !== 'undefined') {
    const all = await getExpenses();
    const next: ExpenseEntry = {
      id: all.length > 0 ? Math.max(...all.map((e) => e.id)) + 1 : 1,
      title: title.trim(),
      category,
      amount,
      createdAt: new Date().toISOString(),
    };
    localStorage.setItem(WEB_EXPENSES_KEY, JSON.stringify([next, ...all]));
    return;
  }
  const database = await getDatabase();
  await database.execAsync(
    'CREATE TABLE IF NOT EXISTS expenses (id INTEGER PRIMARY KEY AUTOINCREMENT, title TEXT NOT NULL, category TEXT DEFAULT "Other", amount REAL NOT NULL, created_at TEXT DEFAULT (datetime(\'now\', \'localtime\')));'
  );
  await database.runAsync(
    'INSERT INTO expenses (title, category, amount) VALUES (?, ?, ?)',
    [title.trim(), category, amount]
  );
}

export async function deleteExpense(id: number): Promise<void> {
  if (Platform.OS === 'web' && typeof localStorage !== 'undefined') {
    const all = await getExpenses();
    localStorage.setItem(WEB_EXPENSES_KEY, JSON.stringify(all.filter((e) => e.id !== id)));
    return;
  }
  const database = await getDatabase();
  await database.runAsync('DELETE FROM expenses WHERE id = ?', [id]);
}

export interface UdhaarEntry {
  id: number;
  customerName: string;
  customerPhone: string;
  type: 'udhaar' | 'jama';
  amount: number;
  notes: string;
  createdAt: string;
}

const WEB_UDHAAR_KEY = 'dukaan_udhaar_v1';

export async function getUdhaarEntries(): Promise<UdhaarEntry[]> {
  if (Platform.OS === 'web' && typeof localStorage !== 'undefined') {
    const raw = localStorage.getItem(WEB_UDHAAR_KEY);
    return raw ? (JSON.parse(raw) as UdhaarEntry[]) : [];
  }
  const database = await getDatabase();
  return await database.getAllAsync<UdhaarEntry>(
    'SELECT id, customer_name as customerName, customer_phone as customerPhone, type, amount, notes, created_at as createdAt FROM udhaar ORDER BY id DESC'
  );
}

export async function addUdhaarEntry(
  customerName: string,
  customerPhone: string,
  type: 'udhaar' | 'jama',
  amount: number,
  notes: string = ''
): Promise<void> {
  if (Platform.OS === 'web' && typeof localStorage !== 'undefined') {
    const all = await getUdhaarEntries();
    const next: UdhaarEntry = {
      id: all.length > 0 ? Math.max(...all.map((u) => u.id)) + 1 : 1,
      customerName: customerName.trim(),
      customerPhone: customerPhone.trim(),
      type,
      amount,
      notes: notes.trim(),
      createdAt: new Date().toISOString(),
    };
    localStorage.setItem(WEB_UDHAAR_KEY, JSON.stringify([next, ...all]));
    return;
  }
  const database = await getDatabase();
  await database.runAsync(
    'INSERT INTO udhaar (customer_name, customer_phone, type, amount, notes) VALUES (?, ?, ?, ?, ?)',
    [customerName.trim(), customerPhone.trim(), type, amount, notes.trim()]
  );
}

export async function deleteUdhaarEntry(id: number): Promise<void> {
  if (Platform.OS === 'web' && typeof localStorage !== 'undefined') {
    const all = await getUdhaarEntries();
    localStorage.setItem(WEB_UDHAAR_KEY, JSON.stringify(all.filter((u) => u.id !== id)));
    return;
  }
  const database = await getDatabase();
  await database.runAsync('DELETE FROM udhaar WHERE id = ?', [id]);
}
