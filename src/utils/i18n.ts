export type AppLanguage = 'hinglish' | 'english' | 'hindi';

export const LANGUAGE_LABELS: Record<AppLanguage, string> = {
  hinglish: 'Hinglish',
  english: 'English',
  hindi: 'हिन्दी (Hindi)',
};

const DICTIONARY: Record<AppLanguage, Record<string, string>> = {
  hinglish: {
    billing: 'POS Billing',
    products: 'Products',
    invoices: 'Invoices & Returns',
    barcodes: 'Barcodes',
    inventory: 'Inventory',
    customers: 'Customers',
    khata: 'Udhaar / Khata',
    reports: 'Daily Reports',
    wa_orders: 'WA Orders',
    incoming: 'Bills Received',
    payments: 'Payment Settings',
    printer: 'Printer & Templates',
    backup: 'Backup & Sync',
    profile: 'Profile & Theme',
    logout: 'Logout',
    menu: '☰ Menu',
    language: 'App Language',
  },
  english: {
    billing: 'POS Billing',
    products: 'Products',
    invoices: 'Invoices & Returns',
    barcodes: 'Barcodes',
    inventory: 'Inventory',
    customers: 'Customers',
    wa_orders: 'WhatsApp Orders',
    incoming: 'Bills Received',
    payments: 'Payment Settings',
    printer: 'Printer & Templates',
    backup: 'Backup & Sync',
    profile: 'Profile & Theme',
    logout: 'Logout',
    menu: '☰ Menu',
    language: 'App Language',
  },
  hindi: {
    billing: 'बिलिंग (POS)',
    products: 'प्रोडक्ट्स',
    invoices: 'बिल और रिटर्न',
    barcodes: 'बारकोड',
    inventory: 'इन्वेंटरी (स्टॉक)',
    customers: 'ग्राहक (Customers)',
    khata: 'उधार / खाता',
    reports: 'दैनिक रिपोर्ट',
    wa_orders: 'व्हाट्सएप ऑर्डर',
    incoming: 'आने वाले बिल',
    payments: 'पेमेंट सेटिंग्स',
    printer: 'प्रिंटर और टेम्पलेट',
    backup: 'बैकअप और सिंक',
    profile: 'प्रोफाइल और थीम',
    logout: 'लॉगआउट',
    menu: '☰ मेनू',
    language: 'ऐप की भाषा',
  },
};

export function t(lang: AppLanguage, key: string): string {
  return DICTIONARY[lang]?.[key] || DICTIONARY.hinglish[key] || key;
}
