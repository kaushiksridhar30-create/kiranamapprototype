import React, { useEffect, useMemo, useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
  Alert,
} from 'react-native';
import { apiRequest, WS_URL } from '../api/client';
import { useAuth } from '../context/AuthContext';

const CATEGORIES = ['All', 'Dairy & Bread', 'Staples', 'Fruits & Veg', 'Beverages', 'Snacks'];
const ORDER_STEPS = ['PLACED', 'STORE_ACCEPTED', 'PACKED', 'OUT_FOR_DELIVERY', 'DELIVERED'];

export function CustomerDashboard() {
  const { user, token, logout } = useAuth();
  const [stores, setStores] = useState<any[]>([]);
  const [selectedStore, setSelectedStore] = useState<any>(null);
  const [products, setProducts] = useState<any[]>([]);
  const [category, setCategory] = useState('All');
  const [search, setSearch] = useState('');
  const [cart, setCart] = useState<Record<number, { product: any; qty: number }>>({});
  const [coupon, setCoupon] = useState('');
  const [address, setAddress] = useState(user?.address || '100 Feet Rd, Indiranagar');
  const [deliverySlot, setDeliverySlot] = useState('15-25 mins');
  const [orders, setOrders] = useState<any[]>([]);
  const [tab, setTab] = useState<'shop' | 'cart' | 'orders'>('shop');

  const loadStores = async () => {
    const res = await apiRequest<{ stores: any[] }>('/api/customer/stores', {}, token);
    setStores(res.stores);
    if (res.stores.length > 0 && !selectedStore) {
      setSelectedStore(res.stores[0]);
    }
  };

  const loadProducts = async (storeId: number) => {
    const params = new URLSearchParams();
    if (category !== 'All') params.append('category', category);
    if (search.trim()) params.append('q', search.trim());
    const res = await apiRequest<{ products: any[] }>(
      `/api/customer/stores/${storeId}/products?${params.toString()}`,
      {},
      token
    );
    setProducts(res.products);
  };

  const loadOrders = async () => {
    const res = await apiRequest<{ orders: any[] }>('/api/customer/orders', {}, token);
    setOrders(res.orders);
  };

  useEffect(() => {
    loadStores();
    loadOrders();
  }, []);

  useEffect(() => {
    if (selectedStore) loadProducts(selectedStore.id);
  }, [selectedStore, category, search]);

  useEffect(() => {
    const ws = new WebSocket(WS_URL);
    ws.onmessage = (evt) => {
      const msg = JSON.parse(evt.data);
      if (msg.type === 'ORDER_UPDATED' || msg.type === 'ORDER_CREATED') {
        loadOrders();
      }
    };
    return () => ws.close();
  }, []);

  const updateCart = (product: any, delta: number) => {
    setCart((prev) => {
      const current = prev[product.id]?.qty || 0;
      const next = current + delta;
      if (next <= 0) {
        const copy = { ...prev };
        delete copy[product.id];
        return copy;
      }
      return { ...prev, [product.id]: { product, qty: next } };
    });
  };

  const cartItems = useMemo(() => Object.values(cart), [cart]);
  const subtotal = useMemo(
    () => cartItems.reduce((sum, item) => sum + item.product.price * item.qty, 0),
    [cartItems]
  );
  const discount = coupon.trim().toUpperCase() === 'KIRANA20' ? Math.min(40, Math.round(subtotal * 0.2)) : 0;
  const deliveryFee = subtotal >= 299 || subtotal === 0 ? 0 : 15;
  const total = Math.max(0, subtotal - discount + deliveryFee);

  const placeOrder = async () => {
    if (!selectedStore || cartItems.length === 0) return;
    try {
      await apiRequest(
        '/api/customer/orders',
        {
          method: 'POST',
          body: JSON.stringify({
            storeId: selectedStore.id,
            items: cartItems.map((c) => ({ productId: c.product.id, quantity: c.qty })),
            deliveryAddress: address,
            deliverySlot,
            couponCode: coupon.trim().toUpperCase() || undefined,
          }),
        },
        token
      );
      setCart({});
      setCoupon('');
      await loadOrders();
      setTab('orders');
      Alert.alert('Order Placed!', 'Your kirana order is live.');
    } catch (e: any) {
      Alert.alert('Checkout Failed', e.message);
    }
  };

  return (
    <View style={styles.root}>
      <View style={styles.header}>
        <View>
          <Text style={styles.etaBanner}>
            ⚡ Delivery in {selectedStore ? `${selectedStore.eta_min}-${selectedStore.eta_max} mins` : '15-25 mins'}
          </Text>
          <Text style={styles.locText}>{user?.neighborhood} • {address}</Text>
        </View>
        <TouchableOpacity onPress={logout} style={styles.logoutBtn}>
          <Text style={styles.logoutText}>Logout</Text>
        </TouchableOpacity>
      </View>

      <View style={styles.navBar}>
        {(['shop', 'cart', 'orders'] as const).map((t) => (
          <TouchableOpacity
            key={t}
            style={[styles.navBtn, tab === t && styles.navBtnActive]}
            onPress={() => setTab(t)}
          >
            <Text style={[styles.navText, tab === t && styles.navTextActive]}>
              {t === 'cart' ? `Cart (${cartItems.length})` : t.toUpperCase()}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      {tab === 'shop' && (
        <ScrollView style={styles.body}>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.storeRail}>
            {stores.map((s) => (
              <TouchableOpacity
                key={s.id}
                style={[styles.storeChip, selectedStore?.id === s.id && styles.storeChipActive]}
                onPress={() => {
                  setSelectedStore(s);
                  setCart({});
                }}
              >
                <Text style={[styles.storeName, selectedStore?.id === s.id && { color: '#FFF' }]}>
                  {s.name}
                </Text>
                <Text style={[styles.storeMeta, selectedStore?.id === s.id && { color: '#FDE8EF' }]}>
                  {s.neighborhood} • {s.eta_min}-{s.eta_max}m • ★{s.rating}
                </Text>
              </TouchableOpacity>
            ))}
          </ScrollView>

          <TextInput
            style={styles.search}
            placeholder="Search milk, atta, tomatoes..."
            value={search}
            onChangeText={setSearch}
          />

          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.catRail}>
            {CATEGORIES.map((c) => (
              <TouchableOpacity
                key={c}
                style={[styles.catChip, category === c && styles.catChipActive]}
                onPress={() => setCategory(c)}
              >
                <Text style={[styles.catText, category === c && { color: '#FFF' }]}>{c}</Text>
              </TouchableOpacity>
            ))}
          </ScrollView>

          <View style={styles.grid}>
            {products.map((p) => {
              const qty = cart[p.id]?.qty || 0;
              return (
                <View key={p.id} style={styles.productCard}>
                  <Text style={styles.emoji}>{p.image_emoji}</Text>
                  <Text style={styles.pName} numberOfLines={2}>{p.name}</Text>
                  <Text style={styles.pPack}>{p.pack_size}</Text>
                  <View style={styles.priceRow}>
                    <Text style={styles.price}>₹{p.price}</Text>
                    {p.mrp > p.price && <Text style={styles.mrp}>₹{p.mrp}</Text>}
                  </View>
                  <Text style={[styles.stockBadge, !p.in_stock && { color: '#C62828' }]}>
                    {p.in_stock ? `In Stock (${p.stock})` : 'Out of Stock'}
                  </Text>
                  {p.in_stock ? (
                    qty === 0 ? (
                      <TouchableOpacity style={styles.addBtn} onPress={() => updateCart(p, 1)}>
                        <Text style={styles.addBtnText}>ADD</Text>
                      </TouchableOpacity>
                    ) : (
                      <View style={styles.stepper}>
                        <TouchableOpacity onPress={() => updateCart(p, -1)} style={styles.stepBtn}>
                          <Text style={styles.stepText}>-</Text>
                        </TouchableOpacity>
                        <Text style={styles.qtyText}>{qty}</Text>
                        <TouchableOpacity onPress={() => updateCart(p, 1)} style={styles.stepBtn}>
                          <Text style={styles.stepText}>+</Text>
                        </TouchableOpacity>
                      </View>
                    )
                  ) : null}
                </View>
              );
            })}
          </View>
        </ScrollView>
      )}

      {tab === 'cart' && (
        <ScrollView style={styles.body}>
          {cartItems.length === 0 ? (
            <Text style={styles.empty}>Your cart is empty. Add items from a nearby kirana!</Text>
          ) : (
            <>
              {cartItems.map(({ product, qty }) => (
                <View key={product.id} style={styles.cartRow}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.pName}>{product.name}</Text>
                    <Text style={styles.pPack}>{product.pack_size} • ₹{product.price}</Text>
                  </View>
                  <View style={styles.stepper}>
                    <TouchableOpacity onPress={() => updateCart(product, -1)} style={styles.stepBtn}>
                      <Text style={styles.stepText}>-</Text>
                    </TouchableOpacity>
                    <Text style={styles.qtyText}>{qty}</Text>
                    <TouchableOpacity onPress={() => updateCart(product, 1)} style={styles.stepBtn}>
                      <Text style={styles.stepText}>+</Text>
                    </TouchableOpacity>
                  </View>
                </View>
              ))}

              <TextInput
                style={styles.search}
                placeholder="Coupon code (try KIRANA20)"
                value={coupon}
                onChangeText={setCoupon}
              />
              <TextInput
                style={styles.search}
                placeholder="Delivery Address"
                value={address}
                onChangeText={setAddress}
              />
              <View style={styles.slotRow}>
                {['15-25 mins', '1-2 hrs slot'].map((s) => (
                  <TouchableOpacity
                    key={s}
                    style={[styles.catChip, deliverySlot === s && styles.catChipActive]}
                    onPress={() => setDeliverySlot(s)}
                  >
                    <Text style={[styles.catText, deliverySlot === s && { color: '#FFF' }]}>{s}</Text>
                  </TouchableOpacity>
                ))}
              </View>

              <View style={styles.billBox}>
                <Text style={styles.billLine}>Subtotal: ₹{subtotal}</Text>
                <Text style={styles.billLine}>Discount: -₹{discount}</Text>
                <Text style={styles.billLine}>Delivery Fee: ₹{deliveryFee}</Text>
                <Text style={styles.billTotal}>Total: ₹{total}</Text>
              </View>

              <TouchableOpacity style={styles.checkoutBtn} onPress={placeOrder}>
                <Text style={styles.checkoutText}>Place Order • ₹{total}</Text>
              </TouchableOpacity>
            </>
          )}
        </ScrollView>
      )}

      {tab === 'orders' && (
        <ScrollView style={styles.body}>
          {orders.map((o) => (
            <View key={o.id} style={styles.orderCard}>
              <Text style={styles.orderTitle}>Order #{o.id} • {o.store_name}</Text>
              <Text style={styles.orderStatus}>Status: {o.status} • Delivery OTP: {o.delivery_otp}</Text>
              <View style={styles.timeline}>
                {ORDER_STEPS.map((step) => {
                  const active = ORDER_STEPS.indexOf(o.status) >= ORDER_STEPS.indexOf(step);
                  return (
                    <Text key={step} style={[styles.stepPill, active && styles.stepPillActive]}>
                      {step.replace(/_/g, ' ')}
                    </Text>
                  );
                })}
              </View>
              <Text style={styles.billTotal}>Paid: ₹{o.total}</Text>
            </View>
          ))}
        </ScrollView>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#F7F5FF' },
  header: { backgroundColor: '#4B164C', padding: 16, paddingTop: 44, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  etaBanner: { color: '#FFD6E4', fontWeight: '800', fontSize: 15 },
  locText: { color: '#FFF', fontSize: 12, marginTop: 2 },
  logoutBtn: { backgroundColor: '#6D286F', paddingHorizontal: 12, paddingVertical: 6, borderRadius: 8 },
  logoutText: { color: '#FFF', fontWeight: '600', fontSize: 12 },
  navBar: { flexDirection: 'row', backgroundColor: '#FFF', padding: 6, gap: 6 },
  navBtn: { flex: 1, paddingVertical: 8, alignItems: 'center', borderRadius: 8 },
  navBtnActive: { backgroundColor: '#FF3269' },
  navText: { fontWeight: '700', color: '#4B164C', fontSize: 12 },
  navTextActive: { color: '#FFF' },
  body: { flex: 1, padding: 12 },
  storeRail: { marginBottom: 10 },
  storeChip: { backgroundColor: '#FFF', padding: 10, borderRadius: 12, marginRight: 8, borderWidth: 1, borderColor: '#E5DCF5' },
  storeChipActive: { backgroundColor: '#4B164C', borderColor: '#4B164C' },
  storeName: { fontWeight: '700', color: '#2D142C' },
  storeMeta: { fontSize: 11, color: '#6B5E7A' },
  search: { backgroundColor: '#FFF', borderRadius: 10, padding: 10, borderWidth: 1, borderColor: '#E2DCF0', marginBottom: 10 },
  catRail: { marginBottom: 12 },
  catChip: { backgroundColor: '#EDE7F6', paddingHorizontal: 12, paddingVertical: 6, borderRadius: 16, marginRight: 8 },
  catChipActive: { backgroundColor: '#FF3269' },
  catText: { fontSize: 12, fontWeight: '600', color: '#4B164C' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  productCard: { width: '48%', backgroundColor: '#FFF', borderRadius: 12, padding: 10, borderWidth: 1, borderColor: '#EEE8F6' },
  emoji: { fontSize: 28, marginBottom: 4 },
  pName: { fontWeight: '700', fontSize: 13, color: '#222' },
  pPack: { fontSize: 11, color: '#666', marginVertical: 2 },
  priceRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  price: { fontWeight: '800', fontSize: 14, color: '#111' },
  mrp: { fontSize: 11, color: '#999', textDecorationLine: 'line-through' },
  stockBadge: { fontSize: 10, color: '#2E7D32', fontWeight: '700', marginVertical: 4 },
  addBtn: { borderWidth: 1, borderColor: '#FF3269', borderRadius: 8, paddingVertical: 6, alignItems: 'center' },
  addBtnText: { color: '#FF3269', fontWeight: '800', fontSize: 12 },
  stepper: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', backgroundColor: '#FF3269', borderRadius: 8, paddingHorizontal: 8, paddingVertical: 4 },
  stepBtn: { paddingHorizontal: 8 },
  stepText: { color: '#FFF', fontWeight: '800', fontSize: 16 },
  qtyText: { color: '#FFF', fontWeight: '800' },
  empty: { textAlign: 'center', marginTop: 40, color: '#666' },
  cartRow: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#FFF', padding: 12, borderRadius: 10, marginBottom: 8 },
  slotRow: { flexDirection: 'row', gap: 8, marginBottom: 12 },
  billBox: { backgroundColor: '#FFF', padding: 14, borderRadius: 12, marginBottom: 12 },
  billLine: { fontSize: 13, color: '#444', marginBottom: 4 },
  billTotal: { fontSize: 16, fontWeight: '800', color: '#4B164C', marginTop: 4 },
  checkoutBtn: { backgroundColor: '#FF3269', padding: 14, borderRadius: 12, alignItems: 'center' },
  checkoutText: { color: '#FFF', fontWeight: '800', fontSize: 16 },
  orderCard: { backgroundColor: '#FFF', padding: 14, borderRadius: 12, marginBottom: 10 },
  orderTitle: { fontWeight: '800', fontSize: 15, color: '#4B164C' },
  orderStatus: { fontSize: 12, color: '#333', marginVertical: 4 },
  timeline: { flexDirection: 'row', flexWrap: 'wrap', gap: 4, marginVertical: 6 },
  stepPill: { fontSize: 10, paddingHorizontal: 6, paddingVertical: 3, borderRadius: 6, backgroundColor: '#EEE', color: '#666' },
  stepPillActive: { backgroundColor: '#4B164C', color: '#FFF' },
});
