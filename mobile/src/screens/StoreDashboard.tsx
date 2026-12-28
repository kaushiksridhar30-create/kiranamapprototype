import React, { useEffect, useState } from 'react';
import { View, Text, TouchableOpacity, ScrollView, TextInput, StyleSheet, Alert } from 'react-native';
import { apiRequest, WS_URL } from '../api/client';
import { useAuth } from '../context/AuthContext';

export function StoreDashboard() {
  const { token, logout } = useAuth();
  const [store, setStore] = useState<any>(null);
  const [orders, setOrders] = useState<any[]>([]);
  const [products, setProducts] = useState<any[]>([]);
  const [summary, setSummary] = useState<any>({ total_orders: 0, gross_sales: 0, settled_amount: 0 });
  const [tab, setTab] = useState<'orders' | 'catalog' | 'summary'>('orders');
  const [newName, setNewName] = useState('');
  const [newPrice, setNewPrice] = useState('');

  const loadAll = async () => {
    const [p, o, c, s] = await Promise.all([
      apiRequest<{ store: any }>('/api/store/profile', {}, token),
      apiRequest<{ orders: any[] }>('/api/store/orders', {}, token),
      apiRequest<{ products: any[] }>('/api/store/products', {}, token),
      apiRequest<{ summary: any }>('/api/store/summary', {}, token),
    ]);
    setStore(p.store);
    setOrders(o.orders);
    setProducts(c.products);
    setSummary(s.summary);
  };

  useEffect(() => {
    loadAll();
    const ws = new WebSocket(WS_URL);
    ws.onmessage = () => loadAll();
    return () => ws.close();
  }, []);

  const toggleStoreActive = async () => {
    const res = await apiRequest<{ store: any }>(
      '/api/store/profile',
      { method: 'PATCH', body: JSON.stringify({ is_active: !store.is_active }) },
      token
    );
    setStore(res.store);
  };

  const updateOrderStatus = async (orderId: number, status: string) => {
    try {
      await apiRequest(`/api/store/orders/${orderId}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      }, token);
      loadAll();
    } catch (e: any) {
      Alert.alert('Error', e.message);
    }
  };

  const togglePackItem = async (orderId: number, itemId: number, packed: boolean) => {
    await apiRequest(`/api/store/orders/${orderId}/items/${itemId}/pack`, {
      method: 'PATCH',
      body: JSON.stringify({ packed }),
    }, token);
    loadAll();
  };

  const toggleStock = async (p: any) => {
    await apiRequest(`/api/store/products/${p.id}`, {
      method: 'PATCH',
      body: JSON.stringify({ in_stock: !p.in_stock }),
    }, token);
    loadAll();
  };

  const addProduct = async () => {
    if (!newName || !newPrice) return;
    await apiRequest('/api/store/products', {
      method: 'POST',
      body: JSON.stringify({
        name: newName,
        category: 'Staples',
        pack_size: '1 unit',
        mrp: Number(newPrice) + 10,
        price: Number(newPrice),
        stock: 25,
      }),
    }, token);
    setNewName('');
    setNewPrice('');
    loadAll();
  };

  return (
    <View style={styles.root}>
      <View style={styles.header}>
        <View>
          <Text style={styles.title}>{store?.name || 'Kirana Merchant'}</Text>
          <Text style={styles.sub}>{store?.open_time} - {store?.close_time} • Radius {store?.service_radius_km} km</Text>
        </View>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <TouchableOpacity
            onPress={toggleStoreActive}
            style={[styles.statusBtn, { backgroundColor: store?.is_active ? '#2E7D32' : '#C62828' }]}
          >
            <Text style={styles.btnText}>{store?.is_active ? 'OPEN' : 'OFFLINE'}</Text>
          </TouchableOpacity>
          <TouchableOpacity onPress={logout} style={styles.logoutBtn}>
            <Text style={styles.btnText}>Logout</Text>
          </TouchableOpacity>
        </View>
      </View>

      <View style={styles.tabs}>
        {(['orders', 'catalog', 'summary'] as const).map((t) => (
          <TouchableOpacity key={t} style={[styles.tab, tab === t && styles.tabActive]} onPress={() => setTab(t)}>
            <Text style={[styles.tabText, tab === t && { color: '#FFF' }]}>{t.toUpperCase()}</Text>
          </TouchableOpacity>
        ))}
      </View>

      <ScrollView style={styles.body}>
        {tab === 'orders' && orders.map((o) => (
          <View key={o.id} style={styles.card}>
            <Text style={styles.cardTitle}>Order #{o.id} • {o.customer_name} • ₹{o.total}</Text>
            <Text style={styles.meta}>Status: {o.status} • Pickup OTP: {o.pickup_otp}</Text>
            {o.items?.map((it: any) => (
              <TouchableOpacity
                key={it.id}
                style={styles.checkRow}
                onPress={() => togglePackItem(o.id, it.id, !it.packed)}
              >
                <Text>{it.packed ? '☑' : '☐'} {it.product_name} x{it.quantity}</Text>
              </TouchableOpacity>
            ))}
            <View style={styles.actionRow}>
              {o.status === 'PLACED' && (
                <>
                  <TouchableOpacity style={styles.acceptBtn} onPress={() => updateOrderStatus(o.id, 'STORE_ACCEPTED')}>
                    <Text style={styles.btnText}>Accept</Text>
                  </TouchableOpacity>
                  <TouchableOpacity style={styles.rejectBtn} onPress={() => updateOrderStatus(o.id, 'CANCELLED')}>
                    <Text style={styles.btnText}>Reject</Text>
                  </TouchableOpacity>
                </>
              )}
              {o.status === 'STORE_ACCEPTED' && (
                <TouchableOpacity style={styles.acceptBtn} onPress={() => updateOrderStatus(o.id, 'PACKED')}>
                  <Text style={styles.btnText}>Ready for Pickup (Broadcast)</Text>
                </TouchableOpacity>
              )}
            </View>
          </View>
        ))}

        {tab === 'catalog' && (
          <>
            <View style={styles.card}>
              <Text style={styles.cardTitle}>Quick Add SKU</Text>
              <TextInput style={styles.input} placeholder="Product Name" value={newName} onChangeText={setNewName} />
              <TextInput style={styles.input} placeholder="Selling Price (₹)" keyboardType="numeric" value={newPrice} onChangeText={setNewPrice} />
              <TouchableOpacity style={styles.acceptBtn} onPress={addProduct}>
                <Text style={styles.btnText}>Add Product</Text>
              </TouchableOpacity>
            </View>
            {products.map((p) => (
              <View key={p.id} style={styles.card}>
                <Text style={styles.cardTitle}>{p.image_emoji} {p.name} ({p.pack_size})</Text>
                <Text style={styles.meta}>₹{p.price} (MRP ₹{p.mrp}) • Stock: {p.stock}</Text>
                <TouchableOpacity
                  style={[styles.statusBtn, { backgroundColor: p.in_stock ? '#2E7D32' : '#C62828', alignSelf: 'flex-start', marginTop: 6 }]}
                  onPress={() => toggleStock(p)}
                >
                  <Text style={styles.btnText}>{p.in_stock ? 'In Stock' : 'Out of Stock'}</Text>
                </TouchableOpacity>
              </View>
            ))}
          </>
        )}

        {tab === 'summary' && (
          <View style={styles.card}>
            <Text style={styles.cardTitle}>Daily Settlement Summary</Text>
            <Text style={styles.meta}>Total Orders: {summary.total_orders}</Text>
            <Text style={styles.meta}>Gross Sales: ₹{summary.gross_sales}</Text>
            <Text style={styles.meta}>Settled Payout: ₹{summary.settled_amount}</Text>
          </View>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#F4F7F5' },
  header: { backgroundColor: '#1B4332', padding: 16, paddingTop: 44, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  title: { color: '#FFF', fontWeight: '800', fontSize: 16 },
  sub: { color: '#B7E4C7', fontSize: 11 },
  statusBtn: { paddingHorizontal: 10, paddingVertical: 6, borderRadius: 8 },
  logoutBtn: { backgroundColor: '#2D6A4F', paddingHorizontal: 10, paddingVertical: 6, borderRadius: 8 },
  btnText: { color: '#FFF', fontWeight: '700', fontSize: 12 },
  tabs: { flexDirection: 'row', backgroundColor: '#FFF', padding: 6, gap: 6 },
  tab: { flex: 1, paddingVertical: 8, alignItems: 'center', borderRadius: 8 },
  tabActive: { backgroundColor: '#1B4332' },
  tabText: { fontWeight: '700', fontSize: 12, color: '#1B4332' },
  body: { flex: 1, padding: 12 },
  card: { backgroundColor: '#FFF', padding: 14, borderRadius: 12, marginBottom: 10 },
  cardTitle: { fontWeight: '800', fontSize: 14, color: '#1B4332' },
  meta: { fontSize: 12, color: '#555', marginVertical: 4 },
  checkRow: { paddingVertical: 4 },
  actionRow: { flexDirection: 'row', gap: 8, marginTop: 8 },
  acceptBtn: { backgroundColor: '#2D6A4F', paddingHorizontal: 14, paddingVertical: 8, borderRadius: 8 },
  rejectBtn: { backgroundColor: '#C62828', paddingHorizontal: 14, paddingVertical: 8, borderRadius: 8 },
  input: { borderWidth: 1, borderColor: '#DDD', borderRadius: 8, padding: 8, marginVertical: 6 },
});
