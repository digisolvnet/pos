import React, { useEffect, useState } from 'react';
import {
  FlatList,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import {
  addExpense,
  deleteExpense,
  ExpenseEntry,
  getBills,
  getExpenses,
  getReturns,
} from '../db/database';

const CATEGORIES = ['Rent', 'Electricity', 'Staff', 'Transport', 'Other'];

export default function DaybookExpensesScreen() {
  const [expenses, setExpenses] = useState<ExpenseEntry[]>([]);
  const [netSales, setNetSales] = useState(0);
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState('Other');
  const [amount, setAmount] = useState('');

  const load = async () => {
    const [expList, bills, rets] = await Promise.all([
      getExpenses(),
      getBills(),
      getReturns(),
    ]);
    setExpenses(expList);
    const totalSales = bills
      .filter((b) => b.billType === 'invoice')
      .reduce((s, b) => s + b.total, 0);
    const totalRets = rets.reduce((s, r) => s + r.refundAmount, 0);
    setNetSales(Math.max(0, totalSales - totalRets));
  };

  useEffect(() => {
    load();
  }, []);

  const totalExpenses = expenses.reduce((s, e) => s + e.amount, 0);
  const netProfit = netSales - totalExpenses;
  const canAdd = title.trim().length > 0 && (parseFloat(amount) || 0) > 0;

  const handleAdd = async () => {
    if (!canAdd) return;
    await addExpense(title, category, parseFloat(amount) || 0);
    setTitle('');
    setAmount('');
    load();
  };

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Daybook & Expenses</Text>
        <Text style={styles.headerSub}>
          Expenses: ₹{totalExpenses.toFixed(2)} • Net Profit: ₹{netProfit.toFixed(2)}
        </Text>
      </View>

      <View style={styles.formCard}>
        <View style={styles.row}>
          <TextInput
            style={[styles.input, { flex: 1 }]}
            placeholder="Kharch ka naam (e.g. Bijli Bill) *"
            value={title}
            onChangeText={setTitle}
          />
          <TextInput
            style={[styles.input, { width: 100 }]}
            placeholder="₹ Amt *"
            keyboardType="numeric"
            value={amount}
            onChangeText={setAmount}
          />
        </View>
        <View style={styles.chipRow}>
          {CATEGORIES.map((c) => (
            <TouchableOpacity
              key={c}
              style={[styles.chip, category === c && styles.chipActive]}
              onPress={() => setCategory(c)}
            >
              <Text style={[styles.chipText, category === c && styles.chipTextActive]}>
                {c}
              </Text>
            </TouchableOpacity>
          ))}
        </View>
        <TouchableOpacity
          style={[styles.addBtn, !canAdd && { backgroundColor: '#94A3B8' }]}
          disabled={!canAdd}
          onPress={handleAdd}
        >
          <Text style={styles.addBtnText}>+ Add Expense</Text>
        </TouchableOpacity>
      </View>

      <FlatList
        data={expenses}
        keyExtractor={(e) => String(e.id)}
        contentContainerStyle={styles.list}
        ListEmptyComponent={
          <Text style={styles.empty}>Abhi koi kharch (expense) entry nahi hai.</Text>
        }
        renderItem={({ item }) => (
          <View style={styles.card}>
            <View style={{ flex: 1 }}>
              <Text style={styles.cardTitle}>{item.title}</Text>
              <Text style={styles.cardSub}>
                {item.category} • {new Date(item.createdAt).toLocaleDateString()}
              </Text>
            </View>
            <View style={{ alignItems: 'flex-end', gap: 4 }}>
              <Text style={styles.amount}>-₹{item.amount.toFixed(2)}</Text>
              <TouchableOpacity
                onPress={async () => {
                  await deleteExpense(item.id);
                  load();
                }}
              >
                <Text style={{ color: '#EF4444', fontSize: 12, fontWeight: '700' }}>
                  Delete
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        )}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F4F6F9' },
  header: { backgroundColor: '#1E3A8A', paddingVertical: 14, paddingHorizontal: 16 },
  headerTitle: { color: '#FFF', fontSize: 19, fontWeight: '700' },
  headerSub: { color: '#FDE68A', fontSize: 13, fontWeight: '700', marginTop: 2 },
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
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 8 },
  chip: { paddingHorizontal: 10, paddingVertical: 5, borderRadius: 14, backgroundColor: '#E2E8F0' },
  chipActive: { backgroundColor: '#1E3A8A' },
  chipText: { fontSize: 12, fontWeight: '600', color: '#334155' },
  chipTextActive: { color: '#FFF' },
  addBtn: {
    backgroundColor: '#DC2626',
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
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  cardTitle: { fontSize: 15, fontWeight: '700', color: '#0F172A' },
  cardSub: { fontSize: 12, color: '#64748B', marginTop: 2 },
  amount: { fontSize: 16, fontWeight: '700', color: '#DC2626' },
});
