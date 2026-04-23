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
import { InvoiceDetail, InvoiceItem, PaginatedResponse } from '../types';
import { formatCurrency, formatShortDate, monthRangeIso, shiftDateIso, todayIso } from '../utils/format';

type StatusFilter = 'all' | 'belum' | 'dp' | 'lunas';
type DateFilter = 'all' | 'today' | '7days' | 'month';

type ResolvedPaymentStatus = 'paid' | 'partially_paid' | 'unpaid';

const STATUS_OPTIONS: Array<{ key: StatusFilter; label: string }> = [
  { key: 'all', label: 'Semua' },
  { key: 'belum', label: 'Unpaid' },
  { key: 'dp', label: 'Partially Paid' },
  { key: 'lunas', label: 'Paid' },
];

const DATE_OPTIONS: Array<{ key: DateFilter; label: string }> = [
  { key: 'all', label: 'Semua Tanggal' },
  { key: 'today', label: 'Hari Ini' },
  { key: '7days', label: '7 Hari' },
  { key: 'month', label: 'Bulan Ini' },
];

const getDateRange = (filter: DateFilter) => {
  const today = todayIso();

  switch (filter) {
    case 'today':
      return { date_from: today, date_to: today };
    case '7days':
      return { date_from: shiftDateIso(today, -6), date_to: today };
    case 'month': {
      const month = monthRangeIso();
      return { date_from: month.from, date_to: month.to };
    }
    case 'all':
    default:
      return {};
  }
};

const resolvePaymentStatus = (item: Pick<InvoiceItem, 'payment_status' | 'paid' | 'grand_total' | 'status'>): ResolvedPaymentStatus => {
  if (item.payment_status) {
    return item.payment_status;
  }

  if ((item.grand_total || 0) > 0 && (item.paid || 0) >= (item.grand_total || 0)) {
    return 'paid';
  }

  if ((item.paid || 0) > 0) {
    return 'partially_paid';
  }

  const legacyStatus = (item.status || '').toLowerCase();
  if (legacyStatus.includes('lunas')) {
    return 'paid';
  }
  if (legacyStatus.includes('dp')) {
    return 'partially_paid';
  }

  return 'unpaid';
};

const resolvePaymentStatusLabel = (item: Pick<InvoiceItem, 'payment_status_label' | 'payment_status' | 'paid' | 'grand_total' | 'status'>) => {
  if (item.payment_status_label) {
    return item.payment_status_label;
  }

  return resolvePaymentStatus(item) === 'paid'
    ? 'Paid'
    : resolvePaymentStatus(item) === 'partially_paid'
      ? 'Partially Paid'
      : 'Unpaid';
};

const resolveIsOverdue = (item: Pick<InvoiceItem, 'is_overdue' | 'payment_status' | 'paid' | 'grand_total' | 'status' | 'production_status' | 'overdue_days'>) => {
  if (typeof item.is_overdue === 'boolean') {
    return item.is_overdue;
  }

  const paymentStatus = resolvePaymentStatus(item);
  return item.production_status === 'completed' && paymentStatus !== 'paid' && (item.overdue_days || 0) > 0;
};

const resolveOverdueLabel = (item: Pick<InvoiceItem, 'overdue_label' | 'overdue_days' | 'is_overdue' | 'payment_status' | 'paid' | 'grand_total' | 'status' | 'production_status'>) => {
  if (item.overdue_label) {
    return item.overdue_label;
  }

  if (resolveIsOverdue(item) && (item.overdue_days || 0) > 0) {
    return `Overdue ${item.overdue_days} hari`;
  }

  return null;
};

const getStatusBadge = (item: InvoiceItem) => {
  const paymentStatus = resolvePaymentStatus(item);

  if (paymentStatus === 'paid') {
    return { label: 'Paid', bg: '#dcfce7', color: '#166534' };
  }

  if (paymentStatus === 'partially_paid') {
    return { label: 'Partially Paid', bg: '#ffedd5', color: '#c2410c' };
  }

  return { label: 'Unpaid', bg: '#fee2e2', color: '#b91c1c' };
};

export const InvoicesScreen = () => {
  const [items, setItems] = useState<InvoiceItem[]>([]);
  const [selected, setSelected] = useState<InvoiceDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [detailLoading, setDetailLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [appliedSearch, setAppliedSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [dateFilter, setDateFilter] = useState<DateFilter>('all');

  const load = useCallback(async (searchOverride?: string) => {
    try {
      setError(null);
      const dateParams = getDateRange(dateFilter);
      const searchText = (searchOverride ?? appliedSearch).trim();

      const { data } = await api.get<PaginatedResponse<InvoiceItem>>('/invoices', {
        params: {
          per_page: 50,
          sort_by: 'id',
          sort_dir: 'desc',
          ...dateParams,
          ...(searchText ? { search: searchText } : {}),
        },
      });

      setItems(data.data ?? []);
    } catch (err: any) {
      setError(err?.response?.data?.message ?? 'Gagal memuat invoice.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [appliedSearch, dateFilter]);

  const handleApplySearch = useCallback(async () => {
    const nextSearch = search.trim();
    setAppliedSearch(nextSearch);
    setRefreshing(true);
    await load(nextSearch);
  }, [load, search]);

  const loadDetail = useCallback(async (id: number) => {
    try {
      setError(null);
      setDetailLoading(true);
      const { data } = await api.get<InvoiceDetail>(`/invoices/${id}`);
      setSelected(data);
    } catch (err: any) {
      setError(err?.response?.data?.message ?? 'Gagal memuat detail invoice.');
    } finally {
      setDetailLoading(false);
    }
  }, []);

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
      if (keyword) {
        const haystacks = [
          item.number,
          item.customer,
          item.branch,
        ]
          .map((value) => (value || '').toLowerCase());

        const matchesKeyword = haystacks.some((value) => value.includes(keyword));

        if (!matchesKeyword) {
          return false;
        }
      }

      const paymentStatus = resolvePaymentStatus(item);

      if (statusFilter === 'belum' && paymentStatus !== 'unpaid') {
        return false;
      }

      if (statusFilter === 'dp' && paymentStatus !== 'partially_paid') {
        return false;
      }

      if (statusFilter === 'lunas' && paymentStatus !== 'paid') {
        return false;
      }

      return true;
    });
  }, [items, statusFilter]);

  if (loading) {
    return (
      <View style={styles.centerState}>
        <ActivityIndicator size="large" color="#f97316" />
        <Text style={styles.centerText}>Memuat invoice...</Text>
      </View>
    );
  }

  if (selected) {
    const selectedOverdueLabel = resolveOverdueLabel(selected);

    return (
      <ScrollView contentContainerStyle={styles.container}>
        <Pressable onPress={() => setSelected(null)} style={styles.backButton}>
          <Text style={styles.backButtonText}>Kembali ke daftar invoice</Text>
        </Pressable>

        <View style={styles.heroCard}>
          <Text style={styles.heroLabel}>Detail Invoice</Text>
          <Text style={styles.heroTitle}>{selected.number}</Text>
          <Text style={styles.heroSubtitle}>{selected.customer} - {selected.branch}</Text>
        </View>

        {error ? <Text style={styles.error}>{error}</Text> : null}

        <View style={styles.sectionCard}>
          <Text style={styles.sectionTitle}>Informasi Utama</Text>
          <DetailRow label="Tanggal" value={formatShortDate(selected.date)} />
          <DetailRow label="Status Pembayaran" value={resolvePaymentStatusLabel(selected)} />
          <DetailRow label="Status Produksi" value={selected.production_status_label || '-'} />
          <DetailRow label="Overdue" value={selectedOverdueLabel || '-'} />
          <DetailRow label="Machine" value={selected.machine || '-'} />
          <DetailRow label="Petugas" value={selected.petugas || '-'} />
          <DetailRow label="Catatan" value={selected.notes || '-'} />
        </View>

        <View style={styles.sectionCard}>
          <Text style={styles.sectionTitle}>Nilai Transaksi</Text>
          <DetailRow label="Subtotal" value={formatCurrency(selected.subtotal || 0)} />
          <DetailRow label="Diskon (%)" value={`${selected.discount_pct || 0}%`} />
          <DetailRow label="Diskon (Rp)" value={formatCurrency(selected.discount_amount || 0)} />
          <DetailRow label="Grand Total" value={formatCurrency(selected.grand_total || 0)} />
          <DetailRow label="Terbayar" value={formatCurrency(selected.paid || 0)} />
          <DetailRow label="Sisa" value={formatCurrency(selected.remaining || 0)} />
        </View>

        <View style={styles.sectionCard}>
          <Text style={styles.sectionTitle}>Item Invoice</Text>
          {!selected.items?.length ? (
            <Text style={styles.emptyInline}>Belum ada item yang tampil pada invoice ini.</Text>
          ) : (
            selected.items.map((item) => (
              <View key={item.id} style={styles.paymentItem}>
                <DetailRow label="Tipe" value={item.type || '-'} />
                <DetailRow label="Deskripsi" value={item.desc || '-'} />
                <DetailRow label="Qty" value={`${item.qty || 0}`} />
                {item.minutes ? <DetailRow label="Menit" value={`${item.minutes} menit`} /> : null}
                <DetailRow label="Harga" value={formatCurrency(item.price || 0)} />
                <DetailRow label="Diskon" value={`${item.discount || 0}%`} />
                <DetailRow label="Subtotal" value={formatCurrency(item.subtotal || 0)} />
                {item.files?.length ? (
                  <DetailRow
                    label="File"
                    value={item.files.map((file) => file.file_name || 'Lampiran').join(', ')}
                  />
                ) : null}
              </View>
            ))
          )}
        </View>

        <View style={styles.sectionCard}>
          <Text style={styles.sectionTitle}>Riwayat Pembayaran</Text>
          {!selected.payments?.length ? (
            <Text style={styles.emptyInline}>Belum ada pembayaran untuk invoice ini.</Text>
          ) : (
            selected.payments.map((payment, index) => (
              <View key={payment.id} style={styles.paymentItem}>
                <View style={styles.paymentItemHeader}>
                  <View>
                    <Text style={styles.paymentItemEyebrow}>Pembayaran {index + 1}</Text>
                    <Text style={styles.paymentItemDate}>{formatShortDate(payment.date)}</Text>
                  </View>
                  <View style={[styles.paymentTypeBadge, payment.is_dp ? styles.paymentTypeBadgeDp : styles.paymentTypeBadgePaid]}>
                    <Text style={[styles.paymentTypeBadgeText, payment.is_dp ? styles.paymentTypeBadgeTextDp : styles.paymentTypeBadgeTextPaid]}>
                      {payment.is_dp ? 'DP' : 'Pelunasan'}
                    </Text>
                  </View>
                </View>
                <DetailRow label="Tanggal" value={formatShortDate(payment.date)} />
                <DetailRow label="Nominal" value={formatCurrency(payment.amount)} />
                <DetailRow label="Metode" value={payment.method || '-'} />
                <DetailRow label="Petugas" value={payment.handled_by || '-'} />
                <DetailRow label="Catatan" value={payment.note || '-'} />
              </View>
            ))
          )}
        </View>
      </ScrollView>
    );
  }

  return (
    <ScrollView contentContainerStyle={styles.container} refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}>
      <View style={styles.listHeader}>
        <Text style={styles.title}>Invoice</Text>
        <Text style={styles.subtitle}>Pantau status paid, partially paid, unpaid, dan overdue langsung dari backend.</Text>
      </View>

      <View style={styles.searchRow}>
        <TextInput
          value={search}
          onChangeText={setSearch}
          onSubmitEditing={handleApplySearch}
          returnKeyType="search"
          placeholder="Cari no. invoice atau nama customer..."
          placeholderTextColor="#94a3b8"
          style={styles.searchInput}
        />
        <Pressable onPress={handleApplySearch} style={styles.searchButton}>
          <Text style={styles.searchButtonIcon}>⌕</Text>
        </Pressable>
      </View>
      <Text style={styles.searchHint}>
        Pencarian akan mencocokkan nomor invoice dan nama customer.
        {search !== appliedSearch ? ' Tekan tombol cari untuk menjalankan pencarian.' : ''}
      </Text>
      {appliedSearch ? (
        <Text style={styles.activeSearchText}>Hasil pencarian untuk: "{appliedSearch}"</Text>
      ) : null}

      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filterRow}>
        {STATUS_OPTIONS.map((option) => {
          const active = option.key === statusFilter;
          return (
            <Pressable
              key={option.key}
              onPress={() => setStatusFilter(option.key)}
              style={[styles.filterChip, active && styles.filterChipActive]}
            >
              <Text style={[styles.filterText, active && styles.filterTextActive]}>{option.label}</Text>
            </Pressable>
          );
        })}
      </ScrollView>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filterRow}>
        {DATE_OPTIONS.map((option) => {
          const active = option.key === dateFilter;
          return (
            <Pressable
              key={option.key}
              onPress={() => setDateFilter(option.key)}
              style={[styles.filterChipSecondary, active && styles.filterChipSecondaryActive]}
            >
              <Text style={[styles.filterSecondaryText, active && styles.filterSecondaryTextActive]}>{option.label}</Text>
            </Pressable>
          );
        })}
      </ScrollView>

      {error ? <Text style={styles.error}>{error}</Text> : null}
      {detailLoading ? <Text style={styles.helperText}>Memuat detail invoice...</Text> : null}

      {filteredItems.map((item) => {
        const badge = getStatusBadge(item);
        const paymentStatus = resolvePaymentStatus(item);
        const overdueLabel = resolveOverdueLabel(item);
        const isOverdue = resolveIsOverdue(item);

        return (
          <Pressable key={item.id} onPress={() => loadDetail(item.id)} style={styles.invoiceCard}>
            <View style={styles.invoiceTopRow}>
              <View style={styles.invoiceTopText}>
                <Text style={styles.invoiceEyebrow}>INVOICE #{item.number}</Text>
                <Text style={styles.invoiceCustomer}>{item.customer || '-'}</Text>
                <Text style={styles.invoiceMeta}>{item.branch || '-'}</Text>
              </View>
              <View style={[styles.statusBadge, { backgroundColor: badge.bg }]}>
                <Text style={[styles.statusBadgeText, { color: badge.color }]}>{badge.label}</Text>
              </View>
            </View>

            <View style={styles.divider} />

            <View style={styles.invoiceBottomRow}>
              <View style={styles.invoiceInfoLeft}>
                {isOverdue && overdueLabel ? (
                  <Text style={[styles.invoiceDueText, styles.invoiceDueTextOverdue]}>{overdueLabel}</Text>
                ) : (
                  <Text style={styles.invoiceDate}>{formatShortDate(item.date)}</Text>
                )}
                {item.production_status === 'completed' && paymentStatus !== 'paid' ? (
                  <Text style={styles.productionDoneText}>Produksi selesai, pembayaran belum lunas</Text>
                ) : null}
                {paymentStatus !== 'paid' ? (
                  <Text style={styles.balanceText}>Outstanding: {formatCurrency(item.remaining)}</Text>
                ) : null}
              </View>

              <View style={styles.amountWrap}>
                <Text style={styles.amountText}>{formatCurrency(item.grand_total)}</Text>
                {paymentStatus === 'partially_paid' ? (
                  <Text style={styles.balanceText}>Terbayar: {formatCurrency(item.paid)}</Text>
                ) : null}
              </View>
            </View>
          </Pressable>
        );
      })}

      {!filteredItems.length ? <Text style={styles.empty}>Tidak ada invoice yang sesuai filter.</Text> : null}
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
    lineHeight: 18,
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
  searchRow: {
    flexDirection: 'row',
    gap: 10,
    alignItems: 'center',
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
  filterRow: {
    gap: 10,
    paddingRight: 8,
  },
  filterChip: {
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#dbe2ea',
    paddingHorizontal: 16,
    paddingVertical: 11,
    borderRadius: 16,
  },
  filterChipActive: {
    backgroundColor: '#0f2c59',
    borderColor: '#0f2c59',
  },
  filterText: {
    color: '#334155',
    fontWeight: '700',
  },
  filterTextActive: {
    color: '#ffffff',
  },
  filterChipSecondary: {
    backgroundColor: '#f8fafc',
    borderWidth: 1,
    borderColor: '#dbe2ea',
    paddingHorizontal: 16,
    paddingVertical: 11,
    borderRadius: 16,
  },
  filterChipSecondaryActive: {
    backgroundColor: '#e0f2fe',
    borderColor: '#7dd3fc',
  },
  filterSecondaryText: {
    color: '#475569',
    fontWeight: '700',
  },
  filterSecondaryTextActive: {
    color: '#0c4a6e',
  },
  invoiceCard: {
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
  invoiceTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 12,
  },
  invoiceTopText: {
    flex: 1,
    gap: 6,
  },
  invoiceEyebrow: {
    color: '#94a3b8',
    fontSize: 12,
    fontWeight: '700',
  },
  invoiceCustomer: {
    color: '#0f172a',
    fontSize: 16,
    fontWeight: '800',
  },
  invoiceMeta: {
    color: '#64748b',
    fontSize: 13,
  },
  statusBadge: {
    alignSelf: 'flex-start',
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 7,
    maxWidth: 120,
  },
  statusBadgeText: {
    fontWeight: '800',
    fontSize: 12,
    textAlign: 'center',
  },
  divider: {
    height: 1,
    backgroundColor: '#edf2f7',
  },
  invoiceBottomRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-end',
    gap: 12,
  },
  invoiceInfoLeft: {
    flex: 1,
    gap: 6,
  },
  invoiceDate: {
    color: '#475569',
    fontSize: 14,
    fontWeight: '600',
  },
  invoiceDueText: {
    color: '#475569',
    fontSize: 14,
    fontWeight: '700',
  },
  invoiceDueTextOverdue: {
    color: '#b91c1c',
  },
  productionDoneText: {
    color: '#7c2d12',
    fontSize: 12,
    fontWeight: '700',
  },
  amountWrap: {
    alignItems: 'flex-end',
    gap: 4,
  },
  amountText: {
    color: '#0f2c59',
    fontSize: 22,
    fontWeight: '800',
  },
  balanceText: {
    color: '#64748b',
    fontSize: 12,
    fontWeight: '600',
  },
  heroCard: {
    backgroundColor: '#1d4ed8',
    borderRadius: 24,
    padding: 18,
    gap: 6,
  },
  heroLabel: {
    color: '#bfdbfe',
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
    color: '#dbeafe',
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
  paymentItem: {
    marginTop: 12,
    paddingTop: 14,
    paddingHorizontal: 14,
    paddingBottom: 8,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#fed7aa',
    backgroundColor: '#fff7ed',
  },
  paymentItemHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: 12,
    marginBottom: 8,
  },
  paymentItemEyebrow: {
    color: '#9a3412',
    fontSize: 11,
    fontWeight: '800',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  paymentItemDate: {
    color: '#111827',
    fontSize: 16,
    fontWeight: '800',
    marginTop: 2,
  },
  paymentTypeBadge: {
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  paymentTypeBadgeDp: {
    backgroundColor: '#ffedd5',
  },
  paymentTypeBadgePaid: {
    backgroundColor: '#dcfce7',
  },
  paymentTypeBadgeText: {
    fontSize: 12,
    fontWeight: '800',
  },
  paymentTypeBadgeTextDp: {
    color: '#c2410c',
  },
  paymentTypeBadgeTextPaid: {
    color: '#166534',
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
  helperText: {
    color: '#475569',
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
