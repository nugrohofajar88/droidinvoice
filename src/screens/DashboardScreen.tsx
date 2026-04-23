import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { MiniBarChart } from '../components/MiniBarChart';
import { DashboardSummaryResponse, UserNotificationItem } from '../types';
import { api } from '../services/api';
import { formatCurrency, formatShortDate } from '../utils/format';

type DashboardMetrics = {
  omzetBulanIni: number;
  transaksiBulanIni: number;
  totalPiutang: number;
  produksiBerjalan: number;
  invoiceLunas: number;
  invoiceDp: number;
  invoiceBelumBayar: number;
};

type Props = {
  notifications: UserNotificationItem[];
  unreadCount: number;
  onOpenNotifications: () => void;
  onNotificationPress: (notification: UserNotificationItem) => Promise<void>;
};

const formatNotificationDate = (value?: string | null) => {
  if (!value) {
    return '-';
  }

  const date = new Date(value);
  return new Intl.DateTimeFormat('id-ID', {
    day: '2-digit',
    month: 'short',
  }).format(date);
};

export const DashboardScreen = ({
  notifications,
  unreadCount,
  onOpenNotifications,
  onNotificationPress,
}: Props) => {
  const [metrics, setMetrics] = useState<DashboardMetrics | null>(null);
  const [summary, setSummary] = useState<DashboardSummaryResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async (refresh = false) => {
    try {
      setError(null);
      if (!refresh) {
        setLoading(true);
      }

      const { data } = await api.get<DashboardSummaryResponse>('/dashboard/summary', {
        params: refresh ? { refresh: true } : undefined,
      });

      setSummary(data);
      setMetrics({
        omzetBulanIni: data.stats.total_omzet_bulan_ini,
        transaksiBulanIni: data.stats.total_invoice_bulan_ini,
        totalPiutang: data.stats.total_piutang,
        produksiBerjalan: data.stats.produksi_berjalan,
        invoiceLunas: data.stats.invoice_lunas,
        invoiceDp: data.stats.invoice_dp,
        invoiceBelumBayar: data.stats.invoice_belum_bayar,
      });
    } catch (err: any) {
      setError(err?.response?.data?.message ?? 'Gagal memuat dashboard.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const onRefresh = async () => {
    setRefreshing(true);
    await load(true);
  };

  const latestNotification = notifications[0] ?? null;

  if (loading) {
    return (
      <View style={styles.centerState}>
        <ActivityIndicator size="large" color="#f97316" />
        <Text style={styles.centerText}>Memuat beranda...</Text>
      </View>
    );
  }

  return (
    <ScrollView
      contentContainerStyle={styles.container}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
      showsVerticalScrollIndicator={false}
    >
      <Pressable style={styles.bannerCard} onPress={onOpenNotifications}>
        <Text style={styles.bannerEyebrow}>Reminder Aktif</Text>
        <Text style={styles.bannerTitle}>
          {latestNotification
            ? latestNotification.title
            : 'Notifikasi invoice, pembayaran, dan stok minimum akan tampil di sini.'}
        </Text>
        <Text style={styles.bannerBody}>
          {latestNotification
            ? latestNotification.body
            : 'Saat ada update penting dari backend, Anda bisa buka lonceng di header untuk melihat inbox notifikasi.'}
        </Text>
        <Text style={styles.bannerMeta}>
          {unreadCount > 0 ? `${unreadCount} notifikasi belum dibaca` : 'Tidak ada notifikasi baru'}
        </Text>
      </Pressable>

      {error ? <Text style={styles.error}>{error}</Text> : null}

      <View style={styles.sectionHeader}>
        <Text style={styles.sectionTitle}>Ringkasan Kamu</Text>
      </View>

      <View style={styles.scopeTagRow}>
        <View style={[styles.scopeTag, styles.scopeTagCurrent]}>
          <Text style={[styles.scopeTagText, styles.scopeTagTextCurrent]}>BULAN INI</Text>
        </View>
        <Text style={styles.scopeCaption}>Omzet, jumlah invoice, lunas, DP, dan belum bayar</Text>
      </View>

      <View style={styles.summaryCard}>
        <View style={styles.summaryTopRow}>
          <View>
            <Text style={styles.summarySmallLabel}>Omzet bulan ini</Text>
            <Text style={styles.summaryValue}>{formatCurrency(metrics?.omzetBulanIni ?? 0)}</Text>
            <Text style={styles.summaryHint}>Periode bulan berjalan</Text>
          </View>
          <View style={styles.summaryPill}>
            <Text style={styles.summaryPillText}>{metrics?.transaksiBulanIni ?? 0} invoice</Text>
            <Text style={styles.summaryPillHint}>Bulan ini</Text>
          </View>
        </View>
      </View>

      <View style={styles.quickGrid}>
        <View style={[styles.quickCard, styles.quickCardSuccess]}>
          <Text style={styles.quickLabel}>Lunas</Text>
          <Text style={styles.quickValue}>{metrics?.invoiceLunas ?? 0}</Text>
          <Text style={styles.quickMeta}>Bulan ini</Text>
        </View>
        <View style={[styles.quickCard, styles.quickCardWarning]}>
          <Text style={styles.quickLabel}>DP</Text>
          <Text style={styles.quickValue}>{metrics?.invoiceDp ?? 0}</Text>
          <Text style={styles.quickMeta}>Bulan ini</Text>
        </View>
        <View style={[styles.quickCard, styles.quickCardDanger]}>
          <Text style={styles.quickLabel}>Belum Bayar</Text>
          <Text style={styles.quickValue}>{metrics?.invoiceBelumBayar ?? 0}</Text>
          <Text style={styles.quickMeta}>Bulan ini</Text>
        </View>
      </View>

      <View style={styles.scopeTagRow}>
        <View style={[styles.scopeTag, styles.scopeTagOverall]}>
          <Text style={[styles.scopeTagText, styles.scopeTagTextOverall]}>AKUMULASI KESELURUHAN</Text>
        </View>
        <Text style={styles.scopeCaption}>Piutang dan produksi berjalan dari seluruh data</Text>
      </View>

      <View style={styles.summaryCard}>
        <View style={styles.summaryStatsRow}>
          <View style={styles.summaryStatItem}>
            <Text style={styles.summaryStatLabel}>Piutang</Text>
            <Text style={styles.summaryStatValue}>{formatCurrency(metrics?.totalPiutang ?? 0)}</Text>
            <Text style={styles.summaryStatHint}>Akumulasi keseluruhan</Text>
          </View>
          <View style={styles.summaryStatItem}>
            <Text style={styles.summaryStatLabel}>Produksi</Text>
            <Text style={styles.summaryStatValue}>{metrics?.produksiBerjalan ?? 0} job</Text>
            <Text style={styles.summaryStatHint}>Akumulasi keseluruhan</Text>
          </View>
        </View>
      </View>

      <View style={styles.sectionHeader}>
        <Text style={styles.sectionTitle}>Omzet 6 Bulan</Text>
      </View>

      <View style={styles.chartCard}>
        <Text style={styles.chartTitle}>Tren omzet enam bulan terakhir</Text>
        <Text style={styles.chartSubtitle}>Termasuk bulan berjalan untuk memantau arah penjualan.</Text>
        <MiniBarChart
          labels={summary?.revenue_chart?.labels ?? []}
          data={summary?.revenue_chart?.data ?? []}
          color="#f97316"
        />
      </View>

      <View style={styles.sectionHeader}>
        <Text style={styles.sectionTitle}>Invoice Terbaru</Text>
      </View>

      {summary?.recent_invoices?.length ? (
        summary.recent_invoices.map((invoice) => (
          <View key={invoice.id} style={styles.orderCard}>
            <View style={styles.orderTopRow}>
              <View>
                <Text style={styles.orderLabel}>No Invoice</Text>
                <Text style={styles.orderNumber}>{invoice.number}</Text>
              </View>
              <View style={styles.orderStatusPill}>
                <Text style={styles.orderStatusText}>{invoice.status}</Text>
              </View>
            </View>

            <View style={styles.orderBottomRow}>
              <View style={styles.orderAvatar}>
                <Text style={styles.orderAvatarText}>INV</Text>
              </View>
              <View style={styles.orderContent}>
                <Text style={styles.orderTitle}>{invoice.customer || '-'}</Text>
                <Text style={styles.orderSubtitle}>{invoice.branch || '-'} / {formatShortDate(invoice.date)}</Text>
                <Text style={styles.orderPrice}>{formatCurrency(invoice.grand_total)}</Text>
              </View>
            </View>
          </View>
        ))
      ) : (
        <Text style={styles.empty}>Belum ada invoice terbaru.</Text>
      )}

      <View style={styles.sectionHeader}>
        <Text style={styles.sectionTitle}>Notifikasi Baru</Text>
        <Pressable onPress={onOpenNotifications}>
          <Text style={styles.sectionAction}>Lihat Semua</Text>
        </Pressable>
      </View>

      {notifications.length ? (
        notifications.slice(0, 5).map((notification) => (
          <Pressable
            key={notification.id}
            style={[
              styles.notificationCard,
              !notification.read_at && styles.notificationCardUnread,
            ]}
            onPress={() => onNotificationPress(notification)}
          >
            <View style={styles.notificationTopRow}>
              <Text style={styles.notificationTag}>{notification.type.replaceAll('_', ' ')}</Text>
              <Text style={styles.notificationDate}>
                {formatNotificationDate(notification.created_at)}
              </Text>
            </View>
            <Text style={styles.notificationTitle}>{notification.title}</Text>
            <Text style={styles.notificationBody}>{notification.body}</Text>
          </Pressable>
        ))
      ) : (
        <Text style={styles.empty}>Belum ada notifikasi baru.</Text>
      )}
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: {
    padding: 16,
    gap: 18,
    paddingBottom: 24,
  },
  bannerCard: {
    backgroundColor: '#f97316',
    borderRadius: 28,
    padding: 22,
    gap: 10,
    overflow: 'hidden',
  },
  bannerEyebrow: {
    color: '#ffedd5',
    fontSize: 12,
    fontWeight: '800',
    textTransform: 'uppercase',
    letterSpacing: 0.6,
  },
  bannerTitle: {
    color: '#ffffff',
    fontSize: 24,
    lineHeight: 30,
    fontWeight: '900',
  },
  bannerBody: {
    color: '#fff7ed',
    fontSize: 14,
    lineHeight: 21,
  },
  bannerMeta: {
    color: '#ffedd5',
    fontSize: 12,
    fontWeight: '800',
    marginTop: 4,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 12,
  },
  sectionTitle: {
    color: '#111827',
    fontSize: 20,
    fontWeight: '900',
  },
  sectionAction: {
    color: '#0ea5e9',
    fontSize: 14,
    fontWeight: '700',
  },
  scopeTagRow: {
    gap: 8,
    marginTop: -4,
  },
  scopeTag: {
    alignSelf: 'flex-start',
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  scopeTagCurrent: {
    backgroundColor: '#ffedd5',
  },
  scopeTagOverall: {
    backgroundColor: '#e5e7eb',
  },
  scopeTagText: {
    fontSize: 11,
    fontWeight: '900',
    letterSpacing: 0.5,
  },
  scopeTagTextCurrent: {
    color: '#c2410c',
  },
  scopeTagTextOverall: {
    color: '#374151',
  },
  scopeCaption: {
    color: '#64748b',
    fontSize: 12,
    lineHeight: 18,
  },
  summaryCard: {
    backgroundColor: '#ffffff',
    borderRadius: 24,
    padding: 18,
    gap: 14,
    borderWidth: 1,
    borderColor: '#e5e7eb',
    shadowColor: '#0f172a',
    shadowOpacity: 0.08,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
    elevation: 4,
  },
  summaryTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 12,
    alignItems: 'flex-start',
  },
  summarySmallLabel: {
    color: '#6b7280',
    fontSize: 13,
    fontWeight: '700',
  },
  summaryValue: {
    color: '#111827',
    fontSize: 28,
    fontWeight: '900',
    marginTop: 4,
  },
  summaryHint: {
    color: '#6b7280',
    fontSize: 12,
    marginTop: 4,
  },
  summaryPill: {
    backgroundColor: '#f3f4f6',
    borderRadius: 999,
    paddingHorizontal: 14,
    paddingVertical: 10,
    alignItems: 'center',
  },
  summaryPillText: {
    color: '#374151',
    fontSize: 13,
    fontWeight: '700',
  },
  summaryPillHint: {
    color: '#6b7280',
    fontSize: 11,
    marginTop: 2,
  },
  summaryDivider: {
    height: 1,
    backgroundColor: '#e5e7eb',
  },
  summaryStatsRow: {
    flexDirection: 'row',
    gap: 12,
  },
  summaryStatItem: {
    flex: 1,
    gap: 4,
  },
  summaryStatLabel: {
    color: '#6b7280',
    fontSize: 12,
    fontWeight: '700',
  },
  summaryStatValue: {
    color: '#111827',
    fontSize: 16,
    fontWeight: '800',
  },
  summaryStatHint: {
    color: '#6b7280',
    fontSize: 11,
  },
  chartCard: {
    backgroundColor: '#ffffff',
    borderRadius: 24,
    padding: 18,
    gap: 12,
    borderWidth: 1,
    borderColor: '#e5e7eb',
    shadowColor: '#0f172a',
    shadowOpacity: 0.06,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
    elevation: 3,
  },
  chartTitle: {
    color: '#111827',
    fontSize: 16,
    fontWeight: '800',
  },
  chartSubtitle: {
    color: '#64748b',
    fontSize: 13,
    lineHeight: 19,
  },
  quickGrid: {
    flexDirection: 'row',
    gap: 10,
  },
  quickCard: {
    flex: 1,
    borderRadius: 20,
    paddingVertical: 16,
    paddingHorizontal: 12,
    gap: 6,
  },
  quickCardSuccess: {
    backgroundColor: '#dcfce7',
  },
  quickCardWarning: {
    backgroundColor: '#ffedd5',
  },
  quickCardDanger: {
    backgroundColor: '#fee2e2',
  },
  quickLabel: {
    color: '#334155',
    fontSize: 12,
    fontWeight: '800',
  },
  quickValue: {
    color: '#0f172a',
    fontSize: 24,
    fontWeight: '900',
  },
  quickMeta: {
    color: '#475569',
    fontSize: 11,
    fontWeight: '700',
  },
  orderCard: {
    backgroundColor: '#ffffff',
    borderRadius: 22,
    padding: 18,
    gap: 14,
    borderWidth: 1,
    borderColor: '#e5e7eb',
    shadowColor: '#0f172a',
    shadowOpacity: 0.07,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
    elevation: 4,
  },
  orderTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 12,
    alignItems: 'center',
  },
  orderLabel: {
    color: '#6b7280',
    fontSize: 12,
    fontWeight: '700',
  },
  orderNumber: {
    color: '#ea580c',
    fontSize: 16,
    fontWeight: '900',
    marginTop: 2,
  },
  orderStatusPill: {
    backgroundColor: '#f3f4f6',
    borderRadius: 999,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  orderStatusText: {
    color: '#4b5563',
    fontSize: 13,
    fontWeight: '700',
    textTransform: 'capitalize',
  },
  orderBottomRow: {
    flexDirection: 'row',
    gap: 14,
    alignItems: 'center',
  },
  orderAvatar: {
    width: 54,
    height: 54,
    borderRadius: 14,
    backgroundColor: '#ffedd5',
    alignItems: 'center',
    justifyContent: 'center',
  },
  orderAvatarText: {
    color: '#c2410c',
    fontSize: 14,
    fontWeight: '900',
  },
  orderContent: {
    flex: 1,
    gap: 4,
  },
  orderTitle: {
    color: '#111827',
    fontSize: 16,
    fontWeight: '900',
  },
  orderSubtitle: {
    color: '#6b7280',
    fontSize: 13,
  },
  orderPrice: {
    color: '#111827',
    fontSize: 15,
    fontWeight: '800',
    marginTop: 2,
  },
  notificationCard: {
    backgroundColor: '#ffffff',
    borderRadius: 20,
    padding: 18,
    gap: 10,
    borderWidth: 1,
    borderColor: '#e5e7eb',
  },
  notificationCardUnread: {
    borderColor: '#fdba74',
    backgroundColor: '#fff7ed',
  },
  notificationTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 12,
  },
  notificationTag: {
    color: '#f59e0b',
    fontSize: 13,
    fontWeight: '900',
    textTransform: 'capitalize',
  },
  notificationDate: {
    color: '#6b7280',
    fontSize: 13,
  },
  notificationTitle: {
    color: '#111827',
    fontSize: 18,
    lineHeight: 24,
    fontWeight: '900',
  },
  notificationBody: {
    color: '#6b7280',
    fontSize: 14,
    lineHeight: 21,
  },
  error: {
    color: '#b91c1c',
  },
  empty: {
    color: '#6b7280',
  },
  centerState: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    gap: 12,
    backgroundColor: '#f8fafc',
  },
  centerText: {
    color: '#475569',
  },
});
