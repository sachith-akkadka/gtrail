// lib/notifications.ts
import * as Notifications from "expo-notifications";

// Ask user for notification permission
export const requestNotificationPermission = async (): Promise<boolean> => {
  const settings = await Notifications.getPermissionsAsync();

  if (settings.granted || settings.ios?.status === Notifications.IosAuthorizationStatus.PROVISIONAL) {
    return true;
  }

  const { granted } = await Notifications.requestPermissionsAsync();
  return granted;
};

// Show local notification
export const showNotification = async (
  title: string,
  body: string,
  data: Record<string, any> = {}
) => {
  try {
    await Notifications.scheduleNotificationAsync({
      content: {
        title,
        body,
        data,
      },
      trigger: null, // null = immediate
    });
  } catch (e) {
    console.error("Error showing notification", e);
  }
};
