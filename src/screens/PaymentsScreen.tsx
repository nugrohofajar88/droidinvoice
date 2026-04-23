import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { DetailRow } from '../components/DetailRow';
import { api } from '../services/api';
import { PaginatedResponse, PaymentItem } from '../types';
import { formatCurrency, formatShortDate } from '../utils/format';

export const PaymentsScreen = () => {
  const [items, setItems] = useState<PaymentItem[]>([]);
  const [selected, setSelected] = useState<PaymentItem | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [appliedSearch, setAppliedSearch] = useState('');

  const load = useCallback(async (searchOverride?: string) => {
    try {
      setError(null);
      const searchText = (searchOverride ?? appliedSearch).trim();

      const { data } = await api.get<PaginatedResponse<PaymentItem>>('/payments', {
        params: {
          per_page: 20,
          sort_by: 'id',
          sort_dir: 'desc',
          ...(searchText ? { search: searchText } : {}),
        },
      });

      setItems(data.data ?? []);
    } catch (err: any) {
      setError(err?.response?.data?.message ?? 'Gagal memuat pembayaran.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [appliedSearch]);

  const handleApplySearch = useCallback(async () => {
    const nextSearch = search.trim();
    setAppliedSearch(nextSearch);
    setRefreshing(true);
    await load(nextSearch);
  }, [load, search]);

  useEffect(() => {
    load();
  }, [load]);

  const onRefresh = async () => {
    setRefreshing(true);
    await load();
  };

  const filteredItems = useMemo(() => {
    const keyword = appliedSearch.trim().toLowerCase();

    return items.filter((item) => {
      if (!keyword) {
        return true;
      }

      const haystacks = [
        item.invoice_number,
        item.customer_name,
      ].map((value) => (value || '').toLowerCase());

      return haystacks.some((value) => value.includes(keyword));
    });
  }, [appliedSearch, items]);

  if (loading) {
    return (
      <View style={styles.centerState}>
        <ActivityIndicator size="large" color="#f97316" />
        <Text style={styles.centerText}>Memuat pembayaran...</Text>
      </View>
    );
  }

  if (selected) {
    return (
      <ScrollView contentContainerStyle={styles.container}>
        <Pressable onPress={() => setSelected(null)} style={styles.backButton}>
          <Text style={styles.backButtonText}>Kembali ke daftar pembayaran</Text>
        </Pressable>

        <View style={styles.heroCard}>
          <Text style={styles.heroLabel}>Detail Pembayaran</Text>
          <Text style={styles.heroTitle}>{selected.invoice_number}</Text>
          <Text style={styles.heroSubtitle}>
            {selected.customer_name || '-'} - {formatCurrency(selected.amount)} - {selected.method}
          </Text>
        </View>

        {error ? <Text style={styles.error}>{error}</Text> : null}

        <View style={styles.sectionCard}>
          <Text style={styles.sectionTitle}>Informasi Pembayaran</Text>
          <DetailRow label="Invoice" value={selected.invoice_number || '-'} />
          <DetailRow label="Pelanggan" value={selected.customer_name || '-'} />
          <DetailRow label="Tanggal" value={formatShortDate(selected.date)} />
          <DetailRow label="Nominal" value={formatCurrency(selected.amount)} />
          <DetailRow label="Metode" value={selected.method || '-'} />
          <DetailRow label="Tipe" value={selected.is_dp ? 'DP' : 'Pelunasan'} />
          <DetailRow label="Petugas" value={selected.handled_by || '-'} />
          <DetailRow label="Catatan" value={selected.note || '-'} />
        </View>

        <View style={styles.sectionCard}>
          <Text style={styles.sectionTitle}>Lampiran File</Text>
          {!selected.files?.length ? (
            <Text style={styles.emptyInline}>Belum ada lampiran file pada pembayaran ini.</Text>
          ) : (
            selected.files.map((file, index) => (
              <DetailRow
                key={`${selected.id}-${file.file_name ?? index}`}
                label={`File ${index + 1}`}
                value={file.file_name || file.file_path || '-'}
              />
            ))
          )}
        </View>
      </ScrollView>
    );
  }

  return (
    <ScrollView contentContainerStyle={styles.container} refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}>
      <View style={styles.listHeader}>
        <Text style={styles.title}>Pembayaran Terbaru</Text>
        <Text style={styles.subtitle}>Tap pembayaran untuk melihat detail nominal dan petugas.</Text>
      </View>
      <View style={styles.searchRow}>
        <TextInput
          value={search}
          onChangeText={setSearch}
          onSubmitEditing={handleApplySearch}
          returnKeyType="search"
          placeholder="Cari no. invoice atau nama pelanggan..."
          placeholderTextColor="#94a3b8"
          style={styles.searchInput}
        />
        <Pressable onPress={handleApplySearch} style={styles.searchButton}>
          <Text style={styles.searchButtonIcon}>⌕</Text>
        </Pressable>
      </View>
      <Text style={styles.searchHint}>
        Pencarian akan mencocokkan nomor invoice dan nama pelanggan.
        {search !== appliedSearch ? ' Tekan tombol cari untuk menjalankan pencarian.' : ''}
      </Text>
      {appliedSearch ? (
        <Text style={styles.activeSearchText}>Hasil pencarian untuk: "{appliedSearch}"</Text>
      ) : null}
      {error ? <Text style={styles.error}>{error}</Text> : null}
      {filteredItems.map((item) => {
        const paymentType = item.is_dp ? 'DP' : 'Pelunasan';

        return (
          <Pressable key={item.id} onPress={() => setSelected(item)} style={styles.paymentCard}>
            <View style={styles.paymentTopRow}>
              <View style={styles.paymentTopText}>
                <Text style={styles.paymentEyebrow}>PEMBAYARAN #{item.invoice_number}</Text>
                <Text style={styles.paymentTitle}>{item.invoice_number || '-'}</Text>
                <Text style={styles.paymentMeta}>{item.customer_name || item.note || 'Pembayaran invoice'}</Text>
              </View>
              <View style={[styles.methodBadge, item.is_dp ? styles.methodBadgeDp : styles.methodBadgePaid]}>
                <Text style={[styles.methodBadgeText, item.is_dp ? styles.methodBadgeTextDp : styles.methodBadgeTextPaid]}>
                  {paymentType}
                </Text>
              </View>
            </View>

            <View style={styles.divider} />

            <View style={styles.paymentBottomRow}>
              <View style={styles.paymentInfoLeft}>
                <Text style={styles.paymentDate}>{formatShortDate(item.date)}</Text>
                <Text style={styles.paymentSecondary}>Metode: {item.method || '-'}</Text>
                <Text style={styles.paymentSecondary}>Petugas: {item.handled_by || '-'}</Text>
              </View>

              <View style={styles.amountWrap}>
                <Text style={styles.amountText}>{formatCurrency(item.amount)}</Text>
                <Text style={styles.paymentSecondary}>{item.files?.length ? `${item.files.length} lampiran` : 'Tanpa lampiran'}</Text>
              </View>
            </View>
          </Pressable>
        );
      })}
      {!filteredItems.length ? (
        <Text style={styles.empty}>
          {appliedSearch ? 'Tidak ada pembayaran yang sesuai pencarian.' : 'Belum ada data pembayaran.'}
        </Text>
      ) : null}
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: {
    padding: 16,
    gap: 14,
    paddingBottom: 28,
  },
  listHeader: {
    gap: 4,
  },
  title: {
    color: '#0f172a',
    fontSize: 22,
    fontWeight: '800',
  },
  subtitle: {
    color: '#64748b',
    fontSize: 13,
  },
  searchRow: {
    flexDirection: 'row',
    gap: 10,
    alignItems: 'center',
  },
  searchInput: {
    flex: 1,
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#dbe2ea',
    borderRadius: 18,
    paddingHorizontal: 16,
    paddingVertical: 14,
    color: '#0f172a',
    fontSize: 15,
  },
  searchButton: {
    width: 52,
    height: 52,
    borderRadius: 16,
    backgroundColor: '#0f2c59',
    alignItems: 'center',
    justifyContent: 'center',
  },
  searchButtonIcon: {
    color: '#ffffff',
    fontSize: 22,
    fontWeight: '700',
    marginTop: -2,
  },
  searchHint: {
    marginTop: -6,
    color: '#64748b',
    fontSize: 12,
  },
  activeSearchText: {
    marginTop: -4,
    color: '#0f2c59',
    fontSize: 12,
    fontWeight: '700',
  },
  paymentCard: {
    backgroundColor: '#ffffff',
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#dbe2ea',
    padding: 18,
    gap: 14,
    shadowColor: '#0f172a',
    shadowOpacity: 0.05,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 3 },
    elevation: 2,
  },
  paymentTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 12,
  },
  paymentTopText: {
    flex: 1,
    gap: 6,
  },
  paymentEyebrow: {
    color: '#94a3b8',
    fontSize: 12,
    fontWeight: '700',
  },
  paymentTitle: {
    color: '#0f172a',
    fontSize: 16,
    fontWeight: '800',
  },
  paymentMeta: {
    color: '#64748b',
    fontSize: 13,
  },
  methodBadge: {
    alignSelf: 'flex-start',
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 7,
    maxWidth: 120,
  },
  methodBadgeDp: {
    backgroundColor: '#ffedd5',
  },
  methodBadgePaid: {
    backgroundColor: '#dcfce7',
  },
  methodBadgeText: {
    fontWeight: '800',
    fontSize: 12,
    textAlign: 'center',
  },
  methodBadgeTextDp: {
    color: '#c2410c',
  },
  methodBadgeTextPaid: {
    color: '#166534',
  },
  divider: {
    height: 1,
    backgroundColor: '#edf2f7',
  },
  paymentBottomRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-end',
    gap: 12,
  },
  paymentInfoLeft: {
    flex: 1,
    gap: 6,
  },
  paymentDate: {
    color: '#475569',
    fontSize: 14,
    fontWeight: '600',
  },
  paymentSecondary: {
    color: '#64748b',
    fontSize: 12,
    fontWeight: '600',
  },
  amountWrap: {
    alignItems: 'flex-end',
    gap: 4,
  },
  amountText: {
    color: '#ea580c',
    fontSize: 22,
    fontWeight: '800',
  },
  heroCard: {
    backgroundColor: '#ea580c',
    borderRadius: 24,
    padding: 18,
    gap: 6,
  },
  heroLabel: {
    color: '#ffedd5',
    fontWeight: '700',
    fontSize: 12,
    textTransform: 'uppercase',
  },
  heroTitle: {
    color: '#ffffff',
    fontSize: 24,
    fontWeight: '800',
  },
  heroSubtitle: {
    color: '#ffedd5',
    fontSize: 14,
  },
  sectionCard: {
    backgroundColor: '#ffffff',
    borderRadius: 20,
    padding: 16,
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  sectionTitle: {
    color: '#0f172a',
    fontSize: 16,
    fontWeight: '800',
    marginBottom: 4,
  },
  backButton: {
    alignSelf: 'flex-start',
    backgroundColor: '#e2e8f0',
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 14,
  },
  backButtonText: {
    color: '#0f172a',
    fontWeight: '700',
  },
  error: {
    color: '#b91c1c',
  },
  empty: {
    color: '#64748b',
  },
  emptyInline: {
    color: '#64748b',
    marginTop: 8,
  },
  centerState: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    gap: 12,
  },
  centerText: {
    color: '#475569',
  },
});

