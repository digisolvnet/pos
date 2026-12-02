import React, { useEffect, useState } from 'react';
import {
  Alert,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { getDatabase } from '../db/database';

export interface AuthUser {
  id: string;
  shopName: string;
  ownerName: string;
  phone: string;
  email: string;
  createdAt: string;
}

interface StoredUser extends AuthUser {
  password: string;
}

const CRM_USERS_KEY = 'dukaan_crm_users_v1';
const SESSION_KEY = 'dukaan_auth_session_v1';

let memorySession: AuthUser | null = null;
let memoryUsers: StoredUser[] = [];

export async function loadSavedSessionAsync(): Promise<AuthUser | null> {
  if (Platform.OS === 'web' && typeof localStorage !== 'undefined') {
    const raw = localStorage.getItem(SESSION_KEY);
    return raw ? (JSON.parse(raw) as AuthUser) : null;
  }
  try {
    const db = await getDatabase();
    await db.execAsync(
      'CREATE TABLE IF NOT EXISTS auth_session (id INTEGER PRIMARY KEY, user_json TEXT);'
    );
    const row = await db.getFirstAsync<{ user_json: string }>(
      'SELECT user_json FROM auth_session WHERE id = 1'
    );
    return row ? (JSON.parse(row.user_json) as AuthUser) : null;
  } catch {
    return memorySession;
  }
}

export async function clearSavedSessionAsync(): Promise<void> {
  memorySession = null;
  if (Platform.OS === 'web' && typeof localStorage !== 'undefined') {
    localStorage.removeItem(SESSION_KEY);
    return;
  }
  try {
    const db = await getDatabase();
    await db.runAsync('DELETE FROM auth_session WHERE id = 1');
  } catch {
    // ignore
  }
}

async function getCrmUsersAsync(): Promise<StoredUser[]> {
  if (Platform.OS === 'web' && typeof localStorage !== 'undefined') {
    const raw = localStorage.getItem(CRM_USERS_KEY);
    return raw ? (JSON.parse(raw) as StoredUser[]) : [];
  }
  try {
    const db = await getDatabase();
    await db.execAsync(
      'CREATE TABLE IF NOT EXISTS crm_users (id TEXT PRIMARY KEY, phone TEXT UNIQUE, data_json TEXT);'
    );
    const rows = await db.getAllAsync<{ data_json: string }>(
      'SELECT data_json FROM crm_users'
    );
    return rows.map((r) => JSON.parse(r.data_json) as StoredUser);
  } catch {
    return memoryUsers;
  }
}

interface AuthScreenProps {
  onAuthenticated: (user: AuthUser) => void;
}

export default function AuthScreen({ onAuthenticated }: AuthScreenProps) {
  const [mode, setMode] = useState<'login' | 'signup'>('login');
  const [shopName, setShopName] = useState('');
  const [ownerName, setOwnerName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  const canLogin = phone.trim().length >= 10 && password.trim().length >= 4;
  const canSignup =
    shopName.trim().length > 0 &&
    ownerName.trim().length > 0 &&
    phone.trim().length >= 10 &&
    password.trim().length >= 4;

  const handleLogin = async () => {
    const users = await getCrmUsersAsync();
    const cleanPhone = phone.trim();
    const found = users.find(
      (u) => u.phone === cleanPhone && u.password === password
    );
    if (!found) {
      Alert.alert(
        'Login Failed',
        'Mobile number ya password galat hai. Agar naye hain toh Sign Up karein.'
      );
      return;
    }
    const { password: _p, ...sessionUser } = found;
    memorySession = sessionUser;
    if (Platform.OS === 'web' && typeof localStorage !== 'undefined') {
      localStorage.setItem(SESSION_KEY, JSON.stringify(sessionUser));
    } else {
      const db = await getDatabase();
      await db.execAsync(
        'CREATE TABLE IF NOT EXISTS auth_session (id INTEGER PRIMARY KEY, user_json TEXT);'
      );
      await db.runAsync(
        'INSERT OR REPLACE INTO auth_session (id, user_json) VALUES (1, ?)',
        [JSON.stringify(sessionUser)]
      );
    }
    onAuthenticated(sessionUser);
  };

  const handleSignup = async () => {
    const users = await getCrmUsersAsync();
    const cleanPhone = phone.trim();
    if (users.some((u) => u.phone === cleanPhone)) {
      Alert.alert('Already Registered', 'Ye mobile number pehle se registered hai. Login karein.');
      return;
    }
    const newUser: StoredUser = {
      id: `USR-${Date.now()}`,
      shopName: shopName.trim(),
      ownerName: ownerName.trim(),
      phone: cleanPhone,
      email: email.trim(),
      password,
      createdAt: new Date().toISOString(),
    };
    memoryUsers = [newUser, ...users];
    const { password: _p, ...sessionUser } = newUser;
    memorySession = sessionUser;
    if (Platform.OS === 'web' && typeof localStorage !== 'undefined') {
      localStorage.setItem(CRM_USERS_KEY, JSON.stringify(memoryUsers));
      localStorage.setItem(SESSION_KEY, JSON.stringify(sessionUser));
    } else {
      const db = await getDatabase();
      await db.execAsync(
        'CREATE TABLE IF NOT EXISTS crm_users (id TEXT PRIMARY KEY, phone TEXT UNIQUE, data_json TEXT);'
      );
      await db.runAsync(
        'INSERT OR REPLACE INTO crm_users (id, phone, data_json) VALUES (?, ?, ?)',
        [newUser.id, newUser.phone, JSON.stringify(newUser)]
      );
      await db.execAsync(
        'CREATE TABLE IF NOT EXISTS auth_session (id INTEGER PRIMARY KEY, user_json TEXT);'
      );
      await db.runAsync(
        'INSERT OR REPLACE INTO auth_session (id, user_json) VALUES (1, ?)',
        [JSON.stringify(sessionUser)]
      );
    }
    onAuthenticated(sessionUser);
  };

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      style={styles.container}
    >
      <ScrollView contentContainerStyle={styles.scroll}>
        <View style={styles.card}>
          <Text style={styles.brand}>Dukaan POS</Text>
          <Text style={styles.sub}>Apni Dukaan ka Smart Billing & Inventory</Text>

          <View style={styles.tabRow}>
            <TouchableOpacity
              style={[styles.tab, mode === 'login' && styles.tabActive]}
              onPress={() => setMode('login')}
            >
              <Text style={[styles.tabText, mode === 'login' && styles.tabTextActive]}>
                Login
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.tab, mode === 'signup' && styles.tabActive]}
              onPress={() => setMode('signup')}
            >
              <Text style={[styles.tabText, mode === 'signup' && styles.tabTextActive]}>
                Sign Up
              </Text>
            </TouchableOpacity>
          </View>

          {mode === 'signup' && (
            <>
              <Text style={styles.label}>Dukaan Ka Naam (Shop Name) *</Text>
              <TextInput
                style={styles.input}
                placeholder="Jaise: Aggarwal General Store"
                value={shopName}
                onChangeText={setShopName}
              />

              <Text style={styles.label}>Owner Ka Naam *</Text>
              <TextInput
                style={styles.input}
                placeholder="Aapka naam"
                value={ownerName}
                onChangeText={setOwnerName}
              />
            </>
          )}

          <Text style={styles.label}>Mobile Number *</Text>
          <TextInput
            style={styles.input}
            placeholder="10-digit mobile number"
            keyboardType="phone-pad"
            value={phone}
            onChangeText={setPhone}
          />

          {mode === 'signup' && (
            <>
              <Text style={styles.label}>Email (Optional)</Text>
              <TextInput
                style={styles.input}
                placeholder="email@example.com"
                keyboardType="email-address"
                autoCapitalize="none"
                value={email}
                onChangeText={setEmail}
              />
            </>
          )}

          <Text style={styles.label}>Password (min 4 chars) *</Text>
          <TextInput
            style={styles.input}
            placeholder="••••"
            secureTextEntry
            value={password}
            onChangeText={setPassword}
          />

          <TouchableOpacity
            style={[
              styles.submitBtn,
              !(mode === 'login' ? canLogin : canSignup) && {
                backgroundColor: '#94A3B8',
              },
            ]}
            disabled={!(mode === 'login' ? canLogin : canSignup)}
            onPress={mode === 'login' ? handleLogin : handleSignup}
          >
            <Text style={styles.submitText}>
              {mode === 'login' ? 'Login Karein' : 'Account Banayein'}
            </Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#0F172A' },
  scroll: {
    flexGrow: 1,
    justifyContent: 'center',
    padding: 20,
  },
  card: {
    backgroundColor: '#FFF',
    borderRadius: 16,
    padding: 22,
    maxWidth: 420,
    width: '100%',
    alignSelf: 'center',
  },
  brand: { fontSize: 26, fontWeight: '800', color: '#1E3A8A', textAlign: 'center' },
  sub: { fontSize: 13, color: '#64748B', textAlign: 'center', marginTop: 4, marginBottom: 18 },
  tabRow: {
    flexDirection: 'row',
    backgroundColor: '#F1F5F9',
    borderRadius: 10,
    padding: 4,
    marginBottom: 14,
  },
  tab: { flex: 1, paddingVertical: 10, borderRadius: 8, alignItems: 'center' },
  tabActive: { backgroundColor: '#1E3A8A' },
  tabText: { fontWeight: '700', color: '#475569' },
  tabTextActive: { color: '#FFF' },
  label: { fontSize: 12, fontWeight: '600', color: '#334155', marginTop: 10, marginBottom: 4 },
  input: {
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 8,
    paddingHorizontal: 12,
    height: 42,
    backgroundColor: '#F8FAFC',
    fontSize: 15,
  },
  submitBtn: {
    backgroundColor: '#16A34A',
    paddingVertical: 14,
    borderRadius: 10,
    alignItems: 'center',
    marginTop: 20,
  },
  submitText: { color: '#FFF', fontSize: 16, fontWeight: '700' },
});
