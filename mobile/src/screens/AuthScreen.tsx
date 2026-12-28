import React, { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  Alert,
} from 'react-native';
import { useAuth, UserRole } from '../context/AuthContext';

export function AuthScreen() {
  const { login, register, devSwitchRole } = useAuth();
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('9000000001');
  const [password, setPassword] = useState('password123');
  const [role, setRole] = useState<UserRole>('customer');
  const [neighborhood, setNeighborhood] = useState('Indiranagar');
  const [address, setAddress] = useState('100 Feet Rd, Indiranagar');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async () => {
    setLoading(true);
    try {
      if (mode === 'login') {
        await login(phone, password);
      } else {
        await register({ name, phone, password, role, neighborhood, address });
      }
    } catch (e: any) {
      Alert.alert('Auth Error', e.message);
    } finally {
      setLoading(false);
    }
  };

  const handleDevSwitch = async (r: UserRole) => {
    setLoading(true);
    try {
      await devSwitchRole(r);
    } catch (e: any) {
      Alert.alert('Switch Error', e.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <Text style={styles.brand}>KiranaMap</Text>
      <Text style={styles.tagline}>15-min Hyperlocal Groceries • Bengaluru</Text>

      <View style={styles.card}>
        <View style={styles.tabRow}>
          <TouchableOpacity
            style={[styles.tab, mode === 'login' && styles.tabActive]}
            onPress={() => setMode('login')}
          >
            <Text style={[styles.tabText, mode === 'login' && styles.tabTextActive]}>Sign In</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.tab, mode === 'register' && styles.tabActive]}
            onPress={() => setMode('register')}
          >
            <Text style={[styles.tabText, mode === 'register' && styles.tabTextActive]}>Register</Text>
          </TouchableOpacity>
        </View>

        {mode === 'register' && (
          <>
            <TextInput
              style={styles.input}
              placeholder="Full Name"
              value={name}
              onChangeText={setName}
            />
            <View style={styles.roleRow}>
              {(['customer', 'store', 'agent'] as UserRole[]).map((r) => (
                <TouchableOpacity
                  key={r}
                  style={[styles.roleChip, role === r && styles.roleChipActive]}
                  onPress={() => setRole(r)}
                >
                  <Text style={[styles.roleChipText, role === r && styles.roleChipTextActive]}>
                    {r.toUpperCase()}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
            <TextInput
              style={styles.input}
              placeholder="Neighborhood (e.g. Indiranagar)"
              value={neighborhood}
              onChangeText={setNeighborhood}
            />
            <TextInput
              style={styles.input}
              placeholder="Address"
              value={address}
              onChangeText={setAddress}
            />
          </>
        )}

        <TextInput
          style={styles.input}
          placeholder="Phone Number"
          keyboardType="phone-pad"
          value={phone}
          onChangeText={setPhone}
        />
        <TextInput
          style={styles.input}
          placeholder="Password"
          secureTextEntry
          value={password}
          onChangeText={setPassword}
        />

        <TouchableOpacity style={styles.primaryBtn} onPress={handleSubmit} disabled={loading}>
          <Text style={styles.primaryBtnText}>
            {loading ? 'Please wait...' : mode === 'login' ? 'Sign In' : 'Create Account'}
          </Text>
        </TouchableOpacity>
      </View>

      <View style={styles.devBox}>
        <Text style={styles.devTitle}>DEV ROLE SWITCHER (Rapid Testing)</Text>
        <View style={styles.devRow}>
          <TouchableOpacity style={styles.devBtn} onPress={() => handleDevSwitch('customer')}>
            <Text style={styles.devBtnText}>Customer</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.devBtn} onPress={() => handleDevSwitch('store')}>
            <Text style={styles.devBtnText}>Kirana Store</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.devBtn} onPress={() => handleDevSwitch('agent')}>
            <Text style={styles.devBtnText}>Delivery Agent</Text>
          </TouchableOpacity>
        </View>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flexGrow: 1, backgroundColor: '#F7F5FF', padding: 20, justifyContent: 'center' },
  brand: { fontSize: 34, fontWeight: '800', color: '#4B164C', textAlign: 'center' },
  tagline: { fontSize: 14, color: '#6B5E7A', textAlign: 'center', marginBottom: 24 },
  card: { backgroundColor: '#FFF', borderRadius: 16, padding: 18, shadowColor: '#000', shadowOpacity: 0.06, shadowRadius: 10, elevation: 3 },
  tabRow: { flexDirection: 'row', marginBottom: 16, backgroundColor: '#F1ECF9', borderRadius: 10, padding: 4 },
  tab: { flex: 1, paddingVertical: 8, alignItems: 'center', borderRadius: 8 },
  tabActive: { backgroundColor: '#4B164C' },
  tabText: { fontWeight: '600', color: '#4B164C' },
  tabTextActive: { color: '#FFF' },
  input: { borderWidth: 1, borderColor: '#E2DCF0', borderRadius: 10, padding: 12, marginBottom: 12, backgroundColor: '#FAFAFD' },
  roleRow: { flexDirection: 'row', gap: 8, marginBottom: 12 },
  roleChip: { flex: 1, paddingVertical: 8, borderRadius: 8, borderWidth: 1, borderColor: '#D6CCE8', alignItems: 'center' },
  roleChipActive: { backgroundColor: '#FF3269', borderColor: '#FF3269' },
  roleChipText: { fontSize: 12, fontWeight: '700', color: '#4B164C' },
  roleChipTextActive: { color: '#FFF' },
  primaryBtn: { backgroundColor: '#FF3269', paddingVertical: 14, borderRadius: 12, alignItems: 'center', marginTop: 4 },
  primaryBtnText: { color: '#FFF', fontWeight: '700', fontSize: 16 },
  devBox: { marginTop: 24, padding: 14, borderRadius: 12, backgroundColor: '#EFE9FA', borderWidth: 1, borderColor: '#D9CEF0' },
  devTitle: { fontSize: 11, fontWeight: '800', color: '#4B164C', textAlign: 'center', marginBottom: 10 },
  devRow: { flexDirection: 'row', gap: 8 },
  devBtn: { flex: 1, backgroundColor: '#4B164C', paddingVertical: 10, borderRadius: 8, alignItems: 'center' },
  devBtnText: { color: '#FFF', fontWeight: '600', fontSize: 12 },
});
