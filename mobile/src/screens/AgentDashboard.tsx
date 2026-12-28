import React, { useEffect, useState } from 'react';
import { View, Text, TouchableOpacity, ScrollView, TextInput, StyleSheet, Alert } from 'react-native';
import { apiRequest, WS_URL } from '../api/client';
import { useAuth } from '../context/AuthContext';

export function AgentDashboard() {
  const { token, logout } = useAuth();
  const [agent, setAgent] = useState<any>(null);
  const [available, setAvailable] = useState<any[]>([]);
  const [active, setActive] = useState<any[]>([]);
  const [earnings, setEarnings] = useState<any>({ total_earnings: 0, incentives: 0, completed_trips: 0, trips: [] });
  const [otpInput, setOtpInput] = useState('');
  const [tab, setTab] = useState<'jobs' | 'active' | 'earnings'>('jobs');

  const loadAll = async () => {
    const [p, av, ac, e] = await Promise.all([
      apiRequest<{ agent: any }>('/api/agent/profile', {}, token),
      apiRequest<{ jobs: any[] }>('/api/agent/jobs/available', {}, token),
      apiRequest<{ jobs: any[] }>('/api/agent/jobs/active', {}, token),
      apiRequest<{ earnings: any }>('/api/agent/earnings', {}, token),
    ]);
    setAgent(p.agent);
    setAvailable(av.jobs);
    setActive(ac.jobs);
    setEarnings(e.earnings);
  };

  useEffect(() => {
    loadAll();
    const ws = new WebSocket(WS_URL);
    ws.onmessage = () => loadAll();
    return () => ws.close();
  }, []);

  const toggleOnline = async () => {
    const res = await apiRequest<{ agent: any }>(
      '/api/agent/toggle',
      { method: 'PATCH', body: JSON.stringify({ is_online: !agent.is_online }) },
      token
    );
    setAgent(res.agent);
  };

  const pingLocation = async () => {
    const lat = 12.9784 + (Math.random() - 0.5) * 0.005;
    const lng = 77.6408 + (Math.random() - 0.5) * 0.005;
    await apiRequest('/api/agent/location', { method: 'POST', body: JSON.stringify({ lat, lng }) }, token);
    Alert.alert('GPS Ping Sent', `Lat: ${lat.toFixed(4)}, Lng: ${lng.toFixed(4)}`);
  };

  const acceptJob = async (orderId: number) => {
    try {
      await apiRequest(`/api/agent/jobs/${orderId}/accept`, { method: 'POST' }, token);
      await loadAll();
      setTab('active');
    } catch (e: any) {
      Alert.alert('Error', e.message);
    }
  };

  const confirmPickup = async (orderId: number) => {
    try {
      await apiRequest(`/api/agent/jobs/${orderId}/pickup`, {
        method: 'POST',
        body: JSON.stringify({ otp: otpInput }),
      }, token);
      setOtpInput('');
      loadAll();
    } catch (e: any) {
      Alert.alert('Pickup Failed', e.message);
    }
  };

  const confirmDeliver = async (orderId: number) => {
    try {
      await apiRequest(`/api/agent/jobs/${orderId}/deliver`, {
        method: 'POST',
        body: JSON.stringify({ otp: otpInput }),
      }, token);
      setOtpInput('');
      loadAll();
      Alert.alert('Delivered!', 'Payout credited to your ledger.');
    } catch (e: any) {
      Alert.alert('Delivery Failed', e.message);
    }
  };

  return (
    <View style={styles.root}>
      <View style={styles.header}>
        <View>
          <Text style={styles.title}>Rider Partner</Text>
          <Text style={styles.sub}>{agent?.vehicle_type} • ₹{earnings.total_earnings} earned</Text>
        </View>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <TouchableOpacity
            onPress={toggleOnline}
            style={[styles.pillBtn, { backgroundColor: agent?.is_online ? '#2E7D32' : '#C62828' }]}
          >
            <Text style={styles.btnText}>{agent?.is_online ? 'ONLINE' : 'OFFLINE'}</Text>
          </TouchableOpacity>
          <TouchableOpacity onPress={pingLocation} style={styles.pillBtn}>
            <Text style={styles.btnText}>GPS Ping</Text>
          </TouchableOpacity>
          <TouchableOpacity onPress={logout} style={styles.pillBtn}>
            <Text style={styles.btnText}>Logout</Text>
          </TouchableOpacity>
        </View>
      </View>

      <View style={styles.tabs}>
        {(['jobs', 'active', 'earnings'] as const).map((t) => (
          <TouchableOpacity key={t} style={[styles.tab, tab === t && styles.tabActive]} onPress={() => setTab(t)}>
            <Text style={[styles.tabText, tab === t && { color: '#FFF' }]}>{t.toUpperCase()}</Text>
          </TouchableOpacity>
        ))}
      </View>

      <ScrollView style={styles.body}>
        {tab === 'jobs' && available.map((j) => (
          <View key={j.id} style={styles.card}>
            <Text style={styles.cardTitle}>Pickup: {j.store_name}</Text>
            <Text style={styles.meta}>Store: {j.store_address}</Text>
            <Text style={styles.meta}>Drop-off: {j.delivery_address}</Text>
            <Text style={styles.payout}>Est. Payout: ₹{j.agent_payout}</Text>
            <TouchableOpacity style={styles.acceptBtn} onPress={() => acceptJob(j.id)}>
              <Text style={styles.btnText}>Accept Job</Text>
            </TouchableOpacity>
          </View>
        ))}

        {tab === 'active' && active.map((j) => (
          <View key={j.id} style={styles.card}>
            <Text style={styles.cardTitle}>Order #{j.id} • {j.status}</Text>
            <Text style={styles.meta}>
              {j.status === 'PACKED'
                ? `1. Navigate to ${j.store_name} (${j.store_address})`
                : `2. Navigate to ${j.customer_name} (${j.delivery_address})`}
            </Text>
            <TextInput
              style={styles.input}
              placeholder={j.status === 'PACKED' ? 'Enter Pickup OTP' : 'Enter Customer Delivery OTP'}
              keyboardType="numeric"
              value={otpInput}
              onChangeText={setOtpInput}
            />
            {j.status === 'PACKED' ? (
              <TouchableOpacity style={styles.acceptBtn} onPress={() => confirmPickup(j.id)}>
                <Text style={styles.btnText}>Confirm Pickup</Text>
              </TouchableOpacity>
            ) : (
              <TouchableOpacity style={styles.acceptBtn} onPress={() => confirmDeliver(j.id)}>
                <Text style={styles.btnText}>Complete Delivery</Text>
              </TouchableOpacity>
            )}
          </View>
        ))}

        {tab === 'earnings' && (
          <View style={styles.card}>
            <Text style={styles.cardTitle}>Earnings Ledger</Text>
            <Text style={styles.meta}>Completed Trips: {earnings.completed_trips}</Text>
            <Text style={styles.meta}>Incentives: ₹{earnings.incentives}</Text>
            <Text style={styles.payout}>Total Earnings: ₹{earnings.total_earnings}</Text>
          </View>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#F3F6FA' },
  header: { backgroundColor: '#0F172A', padding: 16, paddingTop: 44, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  title: { color: '#FFF', fontWeight: '800', fontSize: 16 },
  sub: { color: '#94A3B8', fontSize: 11 },
  pillBtn: { backgroundColor: '#334155', paddingHorizontal: 10, paddingVertical: 6, borderRadius: 8 },
  btnText: { color: '#FFF', fontWeight: '700', fontSize: 12 },
  tabs: { flexDirection: 'row', backgroundColor: '#FFF', padding: 6, gap: 6 },
  tab: { flex: 1, paddingVertical: 8, alignItems: 'center', borderRadius: 8 },
  tabActive: { backgroundColor: '#0F172A' },
  tabText: { fontWeight: '700', fontSize: 12, color: '#0F172A' },
  body: { flex: 1, padding: 12 },
  card: { backgroundColor: '#FFF', padding: 14, borderRadius: 12, marginBottom: 10 },
  cardTitle: { fontWeight: '800', fontSize: 15, color: '#0F172A' },
  meta: { fontSize: 12, color: '#475569', marginVertical: 4 },
  payout: { fontSize: 14, fontWeight: '800', color: '#15803D', marginVertical: 6 },
  acceptBtn: { backgroundColor: '#2563EB', paddingVertical: 10, borderRadius: 8, alignItems: 'center', marginTop: 6 },
  input: { borderWidth: 1, borderColor: '#CBD5E1', borderRadius: 8, padding: 10, marginVertical: 8 },
});
