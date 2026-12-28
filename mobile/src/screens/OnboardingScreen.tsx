import React, { useState } from 'react';
import { View, Text, TextInput, TouchableOpacity, StyleSheet, Alert } from 'react-native';
import { useAuth } from '../context/AuthContext';

const NEIGHBORHOODS = ['Indiranagar', 'Koramangala', 'HSR Layout'];

export function OnboardingScreen() {
  const { user, completeOnboarding } = useAuth();
  const [neighborhood, setNeighborhood] = useState(user?.neighborhood || 'Indiranagar');
  const [address, setAddress] = useState(user?.address || '');

  const handleSave = async () => {
    try {
      await completeOnboarding(neighborhood, address);
    } catch (e: any) {
      Alert.alert('Error', e.message);
    }
  };

  return (
    <View style={styles.container}>
      <Text style={styles.title}>Welcome, {user?.name}</Text>
      <Text style={styles.subtitle}>Confirm your Bengaluru neighborhood to get started ({user?.role})</Text>

      <View style={styles.row}>
        {NEIGHBORHOODS.map((n) => (
          <TouchableOpacity
            key={n}
            style={[styles.chip, neighborhood === n && styles.chipActive]}
            onPress={() => setNeighborhood(n)}
          >
            <Text style={[styles.chipText, neighborhood === n && styles.chipTextActive]}>{n}</Text>
          </TouchableOpacity>
        ))}
      </View>

      <TextInput
        style={styles.input}
        placeholder="Street / Flat / Landmark"
        value={address}
        onChangeText={setAddress}
      />

      <TouchableOpacity style={styles.btn} onPress={handleSave}>
        <Text style={styles.btnText}>Continue to Dashboard</Text>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, justifyContent: 'center', padding: 24, backgroundColor: '#F7F5FF' },
  title: { fontSize: 24, fontWeight: '800', color: '#4B164C', marginBottom: 6 },
  subtitle: { fontSize: 14, color: '#6B5E7A', marginBottom: 20 },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 16 },
  chip: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 20, backgroundColor: '#EDE7F6' },
  chipActive: { backgroundColor: '#4B164C' },
  chipText: { color: '#4B164C', fontWeight: '600' },
  chipTextActive: { color: '#FFF' },
  input: { backgroundColor: '#FFF', borderWidth: 1, borderColor: '#DDD', borderRadius: 10, padding: 12, marginBottom: 16 },
  btn: { backgroundColor: '#FF3269', paddingVertical: 14, borderRadius: 12, alignItems: 'center' },
  btnText: { color: '#FFF', fontWeight: '700', fontSize: 16 },
});
