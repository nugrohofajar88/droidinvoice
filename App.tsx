import React, { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  BackHandler,
  Image,
  Modal,
  Platform,
  Pressable,
  StatusBar as RNStatusBar,
  StatusBar,
  StyleSheet,
  Text,
  ScrollView,
  ToastAndroid,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as Notifications from 'expo-notifications';
import { LoginScreen } from './src/screens/LoginScreen';
import { DashboardScreen } from './src/screens/DashboardScreen';
import { InvoicesScreen } from './src/screens/InvoicesScreen';
import { PaymentsScreen } from './src/screens/PaymentsScreen';
import { clearSession, getSession, saveSession } from './src/services/storage';
import { LoginResponse, PaginatedResponse, SessionData, TabKey, UnreadNotificationResponse, UserNotificationItem } from './src/types';
import { api, setAuthToken } from './src/services/api';
import {
  addNotificationReceivedListener,
  addNotificationResponseListener,
  registerForPushNotificationsAsync,
} from './src/services/notifications';

const TABS: Array<{ key: TabKey; label: string; icon: string }> = [
  { key: 'dashboard', label: 'Beranda', icon: '⌂' },
  { key: 'invoices', label: 'Invoice', icon: '▤' },
  { key: 'payments', label: 'Bayar', icon: '¤' },
];

export default function App() {
  const [session, setSession] = useState<SessionData | null>(null);
  const [activeTab, setActiveTab] = useState<TabKey>('dashboard');
  const [booting, setBooting] = useState(true);
  const [notifications, setNotifications] = useState<UserNotificationItem[]>([]);
  const [notificationModalVisible, setNotificationModalVisible] = useState(false);
  const [notificationLoading, setNotificationLoading] = useState(false);
  const [hasUnreadNotification, setHasUnreadNotification] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);
  const [notificationToken, setNotificationToken] = useState<string | null>(null);
  const [notificationInfo, setNotificationInfo] = useState<string | null>(null);
  const [lastBackPressAt, setLastBackPressAt] = useState(0);

  useEffect(() => {
    let mounted = true;

    const bootstrap = async () => {
      try {
        const saved = await getSession();
        if (mounted && saved?.token) {
          setAuthToken(saved.token);
          setSession(saved);
        }
      } finally {
        if (mounted) {
          setBooting(false);
        }
      }
    };

    bootstrap();

    return () => {
      mounted = false;
    };
  }, []);

  useEffect(() => {
    if (!session) {
      return;
    }

    let mounted = true;

    const setupNotifications = async () => {
      const result = await registerForPushNotificationsAsync();

      if (!mounted) {
        return;
      }

      if (result.token?.data) {
        setNotificationToken(result.token.data);
        setNotificationInfo(null);

        try {
          await api.post('/device-tokens', {
            token: result.token.data,
            provider: result.token.type,
            platform: Platform.OS,
          });
        } catch (error: any) {
          if (mounted) {
            setNotificationInfo(error?.response?.data?.message ?? 'Token notifikasi belum berhasil dikirim ke backend.');
          }
        }

        return;
      }

      setNotificationToken(null);
      setNotificationInfo(result.error);
    };

    setupNotifications();

    const receivedSubscription = addNotificationReceivedListener((notification: Notifications.Notification) => {
      if (!mounted) {
        return;
      }

      setHasUnreadNotification(true);
      setUnreadCount((current) => current + 1);
      void loadNotifications();
      console.log('Notification received:', notification.request.content);
    });

    const responseSubscription = addNotificationResponseListener((response: Notifications.NotificationResponse) => {
      if (!mounted) {
        return;
      }

      void loadNotifications();
      console.log('Notification response:', response);
    });

    return () => {
      mounted = false;
      receivedSubscription.remove();
      responseSubscription.remove();
    };
  }, [session]);

  const loadNotifications = async () => {
    if (!session) {
      return;
    }

    setNotificationLoading(true);

    try {
      const [notificationsRes, unreadRes] = await Promise.all([
        api.get<PaginatedResponse<UserNotificationItem>>('/notifications', {
          params: { per_page: 20 },
        }),
        api.get<UnreadNotificationResponse>('/notifications/unread-count'),
      ]);

      setNotifications(notificationsRes.data.data ?? []);
      setUnreadCount(unreadRes.data.unread_count ?? 0);
      setHasUnreadNotification((unreadRes.data.unread_count ?? 0) > 0);
    } catch (error: any) {
      setNotificationInfo(error?.response?.data?.message ?? 'Gagal memuat notifikasi.');
    } finally {
      setNotificationLoading(false);
    }
  };

  useEffect(() => {
    if (!session) {
      setNotifications([]);
      setUnreadCount(0);
      setHasUnreadNotification(false);
      return;
    }

    void loadNotifications();
  }, [session]);

  const handleOpenNotifications = async () => {
    setNotificationModalVisible(true);
    await loadNotifications();
  };

  const handleNotificationPress = async (notification: UserNotificationItem) => {
    if (!notification.read_at) {
      try {
        await api.patch(`/notifications/${notification.id}/read`);
      } catch {
        // Keep UI responsive even if mark-as-read fails.
      }
    }

    await loadNotifications();
  };

  const handleMarkAllNotificationsRead = async () => {
    try {
      await api.patch('/notifications/read-all');
      await loadNotifications();
    } catch (error: any) {
      setNotificationInfo(error?.response?.data?.message ?? 'Gagal menandai semua notifikasi.');
    }
  };

  const handleLogin = async (payload: LoginResponse) => {
    const nextSession: SessionData = {
      token: payload.token,
      user: payload.user,
    };

    setAuthToken(payload.token);
    await saveSession(nextSession);
    setSession(nextSession);
    setActiveTab('dashboard');
  };

  const handleLogout = async () => {
    await clearSession();
    setAuthToken(null);
    setSession(null);
    setActiveTab('dashboard');
    setNotifications([]);
    setUnreadCount(0);
    setHasUnreadNotification(false);
    setNotificationModalVisible(false);
  };

  const handleConfirmLogout = () => {
    Alert.alert(
      'Logout dari akun?',
      'Anda akan keluar dari sesi saat ini dan perlu login lagi untuk masuk.',
      [
        {
          text: 'Batal',
          style: 'cancel',
        },
        {
          text: 'Logout',
          style: 'destructive',
          onPress: () => {
            void handleLogout();
          },
        },
      ],
    );
  };

  useEffect(() => {
    if (Platform.OS !== 'android' || booting) {
      return;
    }

    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      if (notificationModalVisible) {
        setNotificationModalVisible(false);
        return true;
      }

      if (session && activeTab !== 'dashboard') {
        setActiveTab('dashboard');
        return true;
      }

      const now = Date.now();
      if (now - lastBackPressAt < 2000) {
        BackHandler.exitApp();
        return true;
      }

      setLastBackPressAt(now);
      ToastAndroid.show('Tekan lagi untuk keluar', ToastAndroid.SHORT);
      return true;
    });

    return () => subscription.remove();
  }, [activeTab, booting, lastBackPressAt, notificationModalVisible, session]);

  const content = useMemo(() => {
    if (!session) {
      return <LoginScreen onLoginSuccess={handleLogin} />;
    }

    switch (activeTab) {
      case 'invoices':
        return <InvoicesScreen />;
      case 'payments':
        return <PaymentsScreen />;
      case 'dashboard':
      default:
        return (
          <DashboardScreen
            notifications={notifications}
            unreadCount={unreadCount}
            onOpenNotifications={handleOpenNotifications}
            onNotificationPress={handleNotificationPress}
          />
        );
    }
  }, [activeTab, notifications, session, unreadCount]);

  if (booting) {
    return (
      <View style={styles.bootContainer}>
        <StatusBar barStyle="dark-content" />
        <View style={styles.topSafeInset} />
        <ActivityIndicator size="large" color="#f8fafc" />
        <Text style={styles.bootText}>Menyiapkan Pioneer CNC Mobile...</Text>
      </View>
    );
  }

  if (!session) {
    return (
      <View style={styles.loginContainer}>
        <StatusBar barStyle="light-content" />
        <View style={styles.topSafeInsetDark} />
        {content}
      </View>
    );
  }

  return (
    <View style={styles.appContainer}>
      <StatusBar barStyle="dark-content" />
      <View style={styles.topSafeInsetLight} />

      <View style={styles.topShell}>
        <View style={styles.topHeader}>
          <View style={styles.brandWrap}>
            <View style={styles.brandMark}>
              <Image source={require('./logo-min.png')} style={styles.brandLogo} resizeMode="contain" />
            </View>
            <View>
              <Text style={styles.brand}>Pioneer CNC</Text>
              <Text style={styles.userText}>
                {session.user.name} | {session.user.role_name ?? session.user.role?.name ?? 'User'}
              </Text>
            </View>
          </View>
          <View style={styles.headerActions}>
            <Pressable style={styles.bellButton} onPress={handleOpenNotifications}>
              <Ionicons name="notifications-outline" size={20} color="#c2410c" />
              {hasUnreadNotification ? <View style={styles.bellDot} /> : null}
            </Pressable>
            <Pressable onPress={handleConfirmLogout} style={styles.logoutButton}>
              <Text style={styles.logoutText}>Logout</Text>
            </Pressable>
          </View>
        </View>
        {notificationInfo ? <Text style={styles.headerInfo}>{notificationInfo}</Text> : null}
      </View>

      <View style={styles.contentWrap}>{content}</View>

      <View style={styles.bottomBarShell}>
        <View style={styles.bottomBar}>
          {TABS.map((tab) => {
            const active = tab.key === activeTab;
            return (
              <Pressable
              key={tab.key}
              onPress={() => setActiveTab(tab.key)}
              style={[styles.navButton, active && styles.navButtonActive]}
            >
              <View style={[styles.navIconWrap, active && styles.navIconWrapActive]}>
                <Text style={[styles.navIcon, active && styles.navIconActive]}>{tab.icon}</Text>
              </View>
              <Text style={[styles.navCaption, active && styles.navCaptionActive]}>{tab.label}</Text>
            </Pressable>
          );
          })}
        </View>
        <View style={styles.bottomSafeInset} />
      </View>

      <Modal
        visible={notificationModalVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setNotificationModalVisible(false)}
      >
        <View style={styles.modalBackdrop}>
          <Pressable style={styles.modalOverlay} onPress={() => setNotificationModalVisible(false)} />
          <View style={styles.modalSheet}>
            <View style={styles.modalHeader}>
              <View>
                <Text style={styles.modalTitle}>Notifikasi</Text>
                <Text style={styles.modalSubtitle}>{unreadCount} belum dibaca</Text>
              </View>
              <View style={styles.modalActions}>
                <Pressable onPress={handleMarkAllNotificationsRead} style={styles.modalActionButton}>
                  <Text style={styles.modalActionText}>Baca Semua</Text>
                </Pressable>
                <Pressable onPress={() => setNotificationModalVisible(false)} style={styles.modalCloseButton}>
                  <Text style={styles.modalCloseText}>Tutup</Text>
                </Pressable>
              </View>
            </View>

            <ScrollView contentContainerStyle={styles.modalList}>
              {notificationLoading ? (
                <ActivityIndicator size="small" color="#f97316" />
              ) : notifications.length ? (
                notifications.map((notification) => (
                  <Pressable
                    key={notification.id}
                    style={[
                      styles.modalNotificationCard,
                      !notification.read_at && styles.modalNotificationCardUnread,
                    ]}
                    onPress={() => handleNotificationPress(notification)}
                  >
                    <View style={styles.modalNotificationTopRow}>
                      <Text style={styles.modalNotificationType}>{notification.type.replaceAll('_', ' ')}</Text>
                      <Text style={styles.modalNotificationDate}>
                        {new Date(notification.created_at).toLocaleDateString('id-ID')}
                      </Text>
                    </View>
                    <Text style={styles.modalNotificationTitle}>{notification.title}</Text>
                    <Text style={styles.modalNotificationBody}>{notification.body}</Text>
                  </Pressable>
                ))
              ) : (
                <Text style={styles.modalEmpty}>Belum ada notifikasi.</Text>
              )}
            </ScrollView>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  appContainer: {
    flex: 1,
    backgroundColor: '#ffffff',
  },
  loginContainer: {
    flex: 1,
    backgroundColor: '#111827',
  },
  topSafeInset: {
    height: Platform.OS === 'android' ? (RNStatusBar.currentHeight ?? 0) + 10 : 16,
    backgroundColor: '#f97316',
  },
  topSafeInsetLight: {
    height: Platform.OS === 'android' ? (RNStatusBar.currentHeight ?? 0) + 8 : 16,
    backgroundColor: '#ffffff',
  },
  topSafeInsetDark: {
    height: Platform.OS === 'android' ? (RNStatusBar.currentHeight ?? 0) + 8 : 16,
    backgroundColor: '#111827',
  },
  bootContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#f97316',
    gap: 12,
  },
  bootText: {
    color: '#f8fafc',
    fontSize: 15,
  },
  topShell: {
    backgroundColor: '#ffffff',
    paddingHorizontal: 18,
    paddingTop: 8,
    paddingBottom: 10,
  },
  topHeader: {
    backgroundColor: '#ffffff',
    paddingHorizontal: 2,
    paddingVertical: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  brandWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  brandMark: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: '#fff7ed',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  brandLogo: {
    width: 28,
    height: 28,
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  bellButton: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: '#f1f5f9',
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  bellIcon: {
    color: '#64748b',
    fontSize: 10,
    fontWeight: '900',
  },
  bellDot: {
    position: 'absolute',
    top: 10,
    right: 10,
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#ea580c',
  },
  brand: {
    color: '#0f172a',
    fontSize: 22,
    fontWeight: '800',
  },
  userText: {
    color: '#64748b',
    marginTop: 4,
    fontSize: 13,
  },
  headerInfo: {
    marginTop: 8,
    color: '#64748b',
    fontSize: 12,
    lineHeight: 18,
  },
  logoutButton: {
    backgroundColor: '#fff7ed',
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 14,
  },
  logoutText: {
    color: '#c2410c',
    fontWeight: '700',
  },
  contentWrap: {
    flex: 1,
    backgroundColor: '#f8fafc',
    overflow: 'hidden',
  },
  bottomBarShell: {
    backgroundColor: '#ffffff',
    paddingHorizontal: 16,
    paddingTop: 8,
    paddingBottom: Platform.OS === 'android' ? 22 : 12,
  },
  bottomBar: {
    flexDirection: 'row',
    gap: 10,
    paddingHorizontal: 12,
    paddingTop: 12,
    paddingBottom: 12,
    backgroundColor: '#ffffff',
    borderRadius: 28,
    borderWidth: 1,
    borderColor: '#eef2f7',
    marginBottom: Platform.OS === 'android' ? 14 : 6,
    shadowColor: '#0f172a',
    shadowOpacity: 0.1,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 4 },
    elevation: 10,
  },
  bottomSafeInset: {
    height: Platform.OS === 'android' ? 10 : 4,
  },
  navButton: {
    flex: 1,
    borderRadius: 18,
    paddingVertical: 4,
    paddingHorizontal: 8,
    alignItems: 'center',
    gap: 6,
  },
  navButtonActive: {
    transform: [{ translateY: -2 }],
  },
  navIconWrap: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: '#fff7ed',
    alignItems: 'center',
    justifyContent: 'center',
  },
  navIconWrapActive: {
    backgroundColor: '#f97316',
  },
  navIcon: {
    color: '#64748b',
    fontSize: 18,
    fontWeight: '900',
  },
  navIconActive: {
    color: '#ffffff',
  },
  navCaption: {
    color: '#64748b',
    fontSize: 12,
    fontWeight: '700',
  },
  navCaptionActive: {
    color: '#ea580c',
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.28)',
    justifyContent: 'flex-end',
  },
  modalOverlay: {
    flex: 1,
  },
  modalSheet: {
    maxHeight: '72%',
    backgroundColor: '#ffffff',
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    paddingHorizontal: 18,
    paddingTop: 18,
    paddingBottom: Platform.OS === 'android' ? 24 : 16,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 12,
    alignItems: 'flex-start',
    marginBottom: 16,
  },
  modalTitle: {
    color: '#111827',
    fontSize: 22,
    fontWeight: '900',
  },
  modalSubtitle: {
    color: '#64748b',
    fontSize: 13,
    marginTop: 4,
  },
  modalActions: {
    flexDirection: 'row',
    gap: 8,
  },
  modalActionButton: {
    backgroundColor: '#fff7ed',
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 12,
  },
  modalActionText: {
    color: '#c2410c',
    fontWeight: '700',
    fontSize: 12,
  },
  modalCloseButton: {
    backgroundColor: '#f1f5f9',
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 12,
  },
  modalCloseText: {
    color: '#4338ca',
    fontWeight: '700',
    fontSize: 12,
  },
  modalList: {
    gap: 12,
    paddingBottom: 12,
  },
  modalNotificationCard: {
    backgroundColor: '#ffffff',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: '#e5e7eb',
    padding: 16,
    gap: 8,
  },
  modalNotificationCardUnread: {
    backgroundColor: '#fff7ed',
    borderColor: '#fdba74',
  },
  modalNotificationTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 10,
  },
  modalNotificationType: {
    color: '#f59e0b',
    fontSize: 12,
    fontWeight: '900',
    textTransform: 'capitalize',
  },
  modalNotificationDate: {
    color: '#64748b',
    fontSize: 12,
  },
  modalNotificationTitle: {
    color: '#111827',
    fontSize: 16,
    fontWeight: '900',
  },
  modalNotificationBody: {
    color: '#64748b',
    fontSize: 13,
    lineHeight: 20,
  },
  modalEmpty: {
    color: '#64748b',
    textAlign: 'center',
    paddingVertical: 20,
  },
});

