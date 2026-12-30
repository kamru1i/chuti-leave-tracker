import { useEffect } from 'react';
import type { RealtimeChannel } from '@supabase/supabase-js';
import { supabase } from '@/utils/supabase';
import { isTauriApp } from '@/utils/apiUrlHelper';
import { isPermissionGranted, requestPermission, sendNotification } from '@tauri-apps/plugin-notification';

interface DesktopNotificationPayload {
  targetUserIds?: string[];
  title?: string;
  body?: string;
}

export function useDesktopNotifications(profileId?: string) {
  useEffect(() => {
    // Only run this logic if we are inside Tauri
    if (!isTauriApp() || !profileId) return;

    let mounted = true;
    let activeChannel: RealtimeChannel | null = null;

    async function setupNotifications() {
      try {
        let permissionGranted = await isPermissionGranted();
        if (!permissionGranted) {
          const permission = await requestPermission();
          permissionGranted = permission === 'granted';
        }
        
        if (!permissionGranted || !mounted) return;

        // Subscribe to Supabase realtime Broadcasts sent by /api/send-push
        activeChannel = supabase
          .channel('desktop-notifications')
          .on(
            'broadcast',
            { event: 'os-push' },
            (message) => {
              // Check user preference toggle dynamically
              const pushPref = localStorage.getItem('push_subscribed_pref_' + profileId);
              if (pushPref === 'false') return;

              const payload = (message?.payload ?? {}) as DesktopNotificationPayload;
              const { targetUserIds, title, body } = payload;
              
              // Only trigger if this notification was meant for the current user
              if (Array.isArray(targetUserIds) && targetUserIds.includes(profileId!)) {
                sendNotification({
                  title: title || 'Chuti Tracker',
                  body: body || 'You have a new notification'
                });
              }
            }
          )
          .subscribe();
      } catch (err) {
        console.error('Failed to setup desktop notifications:', err);
      }
    }

    setupNotifications();

    return () => {
      mounted = false;
      if (activeChannel) {
        supabase.removeChannel(activeChannel);
      }
    };
  }, [profileId]);
}
