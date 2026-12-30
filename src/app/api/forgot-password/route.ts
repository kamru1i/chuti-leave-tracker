import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { setVapidDetails, sendNotification } from 'web-push';
import { createSlidingWindowRateLimiter, getClientIp, getCorsHeaders } from '../_lib/apiUtils';

// Initialize web-push
const vapidPublicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
const vapidPrivateKey = process.env.VAPID_PRIVATE_KEY;

if (vapidPublicKey && vapidPrivateKey) {
  setVapidDetails(
    'mailto:admin@office.local',
    vapidPublicKey,
    vapidPrivateKey
  );
}

interface PushSubscriptionRow {
  sub_id: string;
  sub_endpoint: string;
  sub_p256dh: string;
  sub_auth: string;
}

const forgotPasswordLimiter = createSlidingWindowRateLimiter(60_000, 5);

export async function OPTIONS(request: NextRequest) {
  return new NextResponse(null, {
    status: 204,
    headers: getCorsHeaders(request),
  });
}

export async function POST(request: NextRequest) {
  const corsHeaders = getCorsHeaders(request);

  try {
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

    if (!supabaseUrl || !supabaseServiceKey) {
      console.error('[ForgotPassword] Missing Supabase environment variables.');
      return NextResponse.json(
        { error: 'Server configuration error: missing credentials' },
        { status: 500, headers: corsHeaders }
      );
    }

    const ip = getClientIp(request);
    if (forgotPasswordLimiter.isLimited(ip)) {
      console.warn(`[ForgotPassword] Rate limit hit for IP: ${ip}`);
      return NextResponse.json(
        { error: 'Too many password reset requests. Please wait a minute and try again.' },
        { status: 429, headers: corsHeaders }
      );
    }

    const supabaseServer = createClient(supabaseUrl, supabaseServiceKey);

    const body = await request.json().catch(() => ({}));
    const { username } = body as { username?: unknown };

    if (!username || typeof username !== 'string') {
      return NextResponse.json(
        { error: 'Username (codename) is required' },
        { status: 400, headers: corsHeaders }
      );
    }

    const cleanUsername = username.trim().toUpperCase();
    if (!cleanUsername) {
      return NextResponse.json(
        { error: 'Username (codename) is required' },
        { status: 400, headers: corsHeaders }
      );
    }

    // 1. Resolve username to profile
    const { data: profile, error: profileError } = await supabaseServer
      .from('profiles')
      .select('id, username, full_name')
      .eq('username', cleanUsername)
      .maybeSingle();

    if (profileError) {
      console.error('[ForgotPassword] Error searching profile:', profileError.message);
      return NextResponse.json(
        { error: 'Server error processing request' },
        { status: 500, headers: corsHeaders }
      );
    }

    if (!profile) {
      return NextResponse.json(
        { error: 'Username (codename) not found' },
        { status: 404, headers: corsHeaders }
      );
    }

    // 2. Update profile password_reset_status to 'pending' and find admins in parallel
    const [{ error: updateError }, { data: admins, error: adminsError }] = await Promise.all([
      supabaseServer
        .from('profiles')
        .update({ password_reset_status: 'pending' })
        .eq('id', profile.id),
      supabaseServer
        .from('profiles')
        .select('id')
        .eq('role', 'admin'),
    ]);

    if (updateError) {
      console.error('[ForgotPassword] Error updating profile status:', updateError.message);
      return NextResponse.json(
        { error: 'Failed to request password reset' },
        { status: 500, headers: corsHeaders }
      );
    }

    if (adminsError) {
      console.error('[ForgotPassword] Error getting admins:', adminsError.message);
    }

    const adminIds = admins?.map((a) => a.id) || [];
    const displayName = profile.full_name || profile.username;
    const title = 'Password Reset Request';
    const notificationBody = `${displayName} has requested a password reset.`;

    if (adminIds.length > 0) {
      // 3. Send Web Push notifications to admins if VAPID keys are configured
      if (vapidPublicKey && vapidPrivateKey) {
        try {
          const { data: subscriptions } = await supabaseServer
            .rpc('get_push_subscriptions_for_users', { p_user_ids: adminIds });

          const typedSubscriptions = (subscriptions || []) as PushSubscriptionRow[];
          if (typedSubscriptions.length > 0) {
            const payload = JSON.stringify({
              title,
              body: notificationBody,
              url: '/',
              tag: 'password-reset-request',
            });

            await Promise.all(
              typedSubscriptions.map(async (sub) => {
                const pushSubscription = {
                  endpoint: sub.sub_endpoint,
                  keys: {
                    p256dh: sub.sub_p256dh,
                    auth: sub.sub_auth,
                  },
                };
                try {
                  await sendNotification(pushSubscription, payload);
                } catch (err: unknown) {
                  const statusCode = (err as { statusCode?: number } | null)?.statusCode;
                  if (statusCode === 410 || statusCode === 404) {
                    await supabaseServer.rpc('delete_push_subscription', { p_sub_id: sub.sub_id });
                  }
                }
              })
            );
          }
        } catch (pushErr) {
          console.warn('[ForgotPassword] Failed to send push notifications:', pushErr);
        }
      }

      // 4. Broadcast to active desktop clients (Tauri)
      const channel = supabaseServer.channel('desktop-notifications');
      try {
        await channel.send({
          type: 'broadcast',
          event: 'os-push',
          payload: {
            targetUserIds: adminIds,
            title,
            body: notificationBody,
          },
        });
      } catch (broadcastErr) {
        console.warn('[ForgotPassword] Failed to broadcast to desktop clients:', broadcastErr);
      } finally {
        await supabaseServer.removeChannel(channel);
      }
    }

    return NextResponse.json({ success: true }, { headers: corsHeaders });
  } catch (err) {
    console.error('[ForgotPassword] Unexpected error:', err);
    return NextResponse.json(
      { error: 'Internal Server Error' },
      { status: 500, headers: corsHeaders }
    );
  }
}
