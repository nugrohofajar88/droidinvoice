import Constants from 'expo-constants';
import * as Device from 'expo-device';
import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

export type RegisteredPushToken = {
  type: string;
  data: string;
};

export type NotificationSetupResult = {
  token: RegisteredPushToken | null;
  error: string | null;
  requiresDevelopmentBuild: boolean;
};

const DEFAULT_ANDROID_CHANNEL = 'default';

export const configureNotificationChannelAsync = async () => {
  if (Platform.OS !== 'android') {
    return;
  }

  await Notifications.setNotificationChannelAsync(DEFAULT_ANDROID_CHANNEL, {
    name: 'Default',
    importance: Notifications.AndroidImportance.MAX,
    vibrationPattern: [0, 250, 250, 250],
    lightColor: '#f97316',
  });
};

export const registerForPushNotificationsAsync = async (): Promise<NotificationSetupResult> => {
  const isExpoGo = Constants.appOwnership === 'expo';

  await configureNotificationChannelAsync();

  if (!Device.isDevice) {
    return {
      token: null,
      error: 'Push notification hanya didukung di device fisik.',
      requiresDevelopmentBuild: false,
    };
  }

  const { status: existingStatus } = await Notifications.getPermissionsAsync();
  let finalStatus = existingStatus;

  if (existingStatus !== 'granted') {
    const permissionRequest = await Notifications.requestPermissionsAsync();
    finalStatus = permissionRequest.status;
  }

  if (finalStatus !== 'granted') {
    return {
      token: null,
      error: 'Izin notifikasi belum diberikan oleh user.',
      requiresDevelopmentBuild: false,
    };
  }

  if (Platform.OS === 'android' && isExpoGo) {
    return {
      token: null,
      error: 'Remote push notification Android membutuhkan development build, bukan Expo Go.',
      requiresDevelopmentBuild: true,
    };
  }

  try {
    const devicePushToken = await Notifications.getDevicePushTokenAsync();

    return {
      token: {
        type: devicePushToken.type,
        data: String(devicePushToken.data),
      },
      error: null,
      requiresDevelopmentBuild: false,
    };
  } catch (error: any) {
    return {
      token: null,
      error: error?.message ?? 'Gagal mengambil device push token.',
      requiresDevelopmentBuild: isExpoGo && Platform.OS === 'android',
    };
  }
};

export const addNotificationReceivedListener = (
  listener: (event: Notifications.Notification) => void,
) => Notifications.addNotificationReceivedListener(listener);

export const addNotificationResponseListener = (
  listener: (event: Notifications.NotificationResponse) => void,
) => Notifications.addNotificationResponseReceivedListener(listener);
