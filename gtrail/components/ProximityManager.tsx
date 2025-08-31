// components/ProximityManager.tsx
import React, { useEffect } from "react";
import * as Notifications from "expo-notifications";
import { DeviceEventEmitter, Platform } from "react-native";

interface Props {
  proximityMeters?: number;
}

const ProximityManager: React.FC<Props> = ({
  proximityMeters = Number(process.env.EXPO_PUBLIC_DEFAULT_PROXIMITY_METERS || 100),
}) => {
  useEffect(() => {
    // Subscribe to custom "proximity" events via DeviceEventEmitter
    const subProximity = DeviceEventEmitter.addListener(
      "gremind:proximity",
      (e: any) => {
        const { distance, taskId } = e || {};
        showNotification(`Nearby: You're ${distance}m away`, {
          body: "You are near a location for one of your tasks.",
          tag: `${taskId}_proximity`,
        });
      }
    );

    const subExit = DeviceEventEmitter.addListener(
      "gremind:exit-proximity",
      async (e: any) => {
        const payload = e || {};
        const taskId = payload.taskId;
        const actions = [
          { identifier: "yes", buttonTitle: "Yes" },
          { identifier: "no", buttonTitle: "Not Yet" },
        ];
        showNotification("Did you complete the task?", {
          body: `Tap "Yes" if you completed it.`,
          actions,
          tag: taskId,
          requireInteraction: true,
          data: { taskId },
        });
      }
    );

    return () => {
      subProximity.remove();
      subExit.remove();
    };
  }, []);

  async function showNotification(
    title: string,
    options: {
      body?: string;
      tag?: string;
      data?: any;
      requireInteraction?: boolean;
      actions?: { identifier: string; buttonTitle: string }[];
    } = {}
  ) {
    // Ask for permissions if not granted
    const { status } = await Notifications.requestPermissionsAsync();
    if (status !== "granted") return;

    await Notifications.scheduleNotificationAsync({
      content: {
        title,
        body: options.body,
        data: options.data,
        categoryIdentifier: options.tag,
        ...(options.actions ? { actions: options.actions } : {}),
      },
      trigger: null, // fire immediately
    });
  }

  return null;
};

export default ProximityManager;
