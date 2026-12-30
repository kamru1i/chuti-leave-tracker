import { NextRequest, NextResponse } from 'next/server';
import { setVapidDetails, sendNotification } from 'web-push';
import { createClient } from '@supabase/supabase-js';
import { createSlidingWindowRateLimiter, getCorsHeaders } from '../_lib/apiUtils';

// Initialize web-push
const vapidPublicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
const vapidPrivateKey = process.env.VAPID_PRIVATE_KEY;
const hasVapidConfig = Boolean(vapidPublicKey && vapidPrivateKey);

if (!hasVapidConfig) {
  console.warn('VAPID public or private key is missing in environmental variables. Web Push will fail.');
} else if (vapidPublicKey && vapidPrivateKey) {
  setVapidDetails(
    'mailto:admin@office.local',
    vapidPublicKey,
    vapidPrivateKey
  );
}

// Bounded rate limiter (1 request per 5 seconds cooldown for regular users)
const userPushLimiter = createSlidingWindowRateLimiter(5_000, 1);

interface PushSubscriptionRow {
  sub_id: string;
  sub_user_id: string;
  sub_endpoint: string;
  sub_p256dh: string;
  sub_auth: string;
}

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
    const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

    if (!supabaseUrl || !supabaseAnonKey) {
      console.error('[SendPush] Missing Supabase environment variables.');
      return NextResponse.json(
        { error: 'Server configuration error: missing database credentials' },
        { status: 500, headers: corsHeaders }
      );
    }

    // 1. Authenticate the requester using their Supabase JWT
    const authHeader = request.headers.get('Authorization');
    if (!authHeader || !authHeader.toLowerCase().startsWith('bearer ')) {
      console.error('[SendPush] Missing or malformed Authorization header');
      return NextResponse.json(
        { error: 'Unauthorized: Missing Authorization header' },
        { status: 401, headers: corsHeaders }
      );
    }

    const token = authHeader.slice(7).trim();
    if (!token) {
      return NextResponse.json(
        { error: 'Unauthorized: Missing token' },
        { status: 401, headers: corsHeaders }
      );
    }

    const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY || supabaseAnonKey;
    const supabaseServer = createClient(supabaseUrl, supabaseServiceKey);

    // Create a Supabase client with the user's JWT for auth verification only
    const supabaseWithAuth = createClient(supabaseUrl, supabaseAnonKey, {
      global: { headers: { Authorization: `Bearer ${token}` } },
    });

    const { data: { user }, error: authError } = await supabaseWithAuth.auth.getUser(token);

    if (authError || !user) {
      console.error('[SendPush] Auth verification failed:', authError?.message || 'No user session');
      return NextResponse.json(
        { error: 'Unauthorized: Invalid token' },
        { status: 401, headers: corsHeaders }
      );
    }

    // Fetch sender's role to check if admin/supervisor
    const { data: senderProfile } = await supabaseWithAuth
      .from('profiles')
      .select('role')
      .eq('id', user.id)
      .maybeSingle();

    const isRateLimitedRole = !senderProfile || senderProfile.role === 'user';

    // Rate limiting check (Only for regular users to prevent spam)
    if (isRateLimitedRole && userPushLimiter.isLimited(user.id)) {
      console.warn(`[SendPush] Rate limit hit for user ${user.id}`);
      return NextResponse.json(
        { error: 'Too Many Requests: Please wait 5 seconds between notification requests.' },
        { status: 429, headers: corsHeaders }
      );
    }

    // 2. Parse request body safely
    const parsedBody = await request.json().catch(() => null);
    if (!parsedBody || typeof parsedBody !== 'object') {
      return NextResponse.json(
        { error: 'Bad Request: Invalid JSON body' },
        { status: 400, headers: corsHeaders }
      );
    }

    const { userIds, title, body, url, tag } = parsedBody as {
      userIds?: unknown;
      title?: unknown;
      body?: unknown;
      url?: unknown;
      tag?: unknown;
    };

    if (!Array.isArray(userIds) || userIds.length === 0 || !userIds.every((id) => typeof id === 'string')) {
      return NextResponse.json(
        { error: 'Bad Request: Missing or invalid userIds array' },
        { status: 400, headers: corsHeaders }
      );
    }

    if (typeof title !== 'string' || !title.trim() || typeof body !== 'string' || !body.trim()) {
      return NextResponse.json(
        { error: 'Bad Request: Missing title or body' },
        { status: 400, headers: corsHeaders }
      );
    }

    // 3. Resolve special keywords like 'admins' or 'supervisors' using clean server client
    let targetUserIds: string[] = userIds.filter((id) => id !== 'admins' && id !== 'supervisors');

    const needsAdmins = userIds.includes('admins');
    const needsSupervisors = userIds.includes('supervisors');

    if (needsAdmins || needsSupervisors) {
      const rolesToFetch: string[] = [];
      if (needsAdmins) rolesToFetch.push('admin');
      if (needsSupervisors) rolesToFetch.push('supervisor');

      const { data: roleUsers, error: roleError } = await supabaseServer
        .rpc('get_user_ids_by_roles', { p_roles: rolesToFetch });

      if (roleError) {
        console.error('[SendPush] Error resolving role-based user IDs:', roleError);
      } else if (roleUsers && roleUsers.length > 0) {
        const ids = roleUsers.map((r: { user_id: string }) => r.user_id);
        targetUserIds = Array.from(new Set([...targetUserIds, ...ids]));
      }
    }

    if (targetUserIds.length === 0) {
      return NextResponse.json(
        { success: true, sentCount: 0, message: 'Resolved targets are empty' },
        { headers: corsHeaders }
      );
    }

    // 4. Fetch active subscriptions using clean server client
    const { data: subscriptions, error: dbError } = await supabaseServer
      .rpc('get_push_subscriptions_for_users', { p_user_ids: targetUserIds });

    if (dbError) {
      console.error('[SendPush] Error fetching push subscriptions:', dbError);
      return NextResponse.json(
        { error: 'Internal Server Error' },
        { status: 500, headers: corsHeaders }
      );
    }

    // BROADCAST TO ACTIVE DESKTOP CLIENTS (TAURI)
    const channel = supabaseServer.channel('desktop-notifications');
    try {
      await channel.send({
        type: 'broadcast',
        event: 'os-push',
        payload: {
          targetUserIds,
          title,
          body,
        },
      });
    } catch (broadcastErr) {
      console.warn('[SendPush] Failed to broadcast to desktop clients:', broadcastErr);
    } finally {
      await supabaseServer.removeChannel(channel);
    }

    const typedSubscriptions = (subscriptions || []) as PushSubscriptionRow[];
    if (typedSubscriptions.length === 0) {
      return NextResponse.json(
        { success: true, sentCount: 0, message: 'Broadcasted to desktop clients. No active web push subscriptions found.' },
        { headers: corsHeaders }
      );
    }

    if (!hasVapidConfig) {
      return NextResponse.json(
        { success: true, sentCount: 0, totalCount: typedSubscriptions.length, message: 'Broadcasted to desktop clients. VAPID keys are not configured.' },
        { headers: corsHeaders }
      );
    }

    // 5. Send notifications
    const payload = JSON.stringify({
      title,
      body,
      url: typeof url === 'string' && url ? url : '/',
      tag: typeof tag === 'string' && tag ? tag : 'chuti-alert',
    });

    const results = await Promise.all(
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
          return { id: sub.sub_id, success: true };
        } catch (err) {
          const errorObject = err as { message?: string; statusCode?: number } | null | undefined;
          console.warn(`[SendPush] Failed to send push notification to sub ${sub.sub_id}:`, errorObject?.message || String(err));

          // Purge subscription if it's expired or gone (404 / 410)
          if (errorObject?.statusCode === 410 || errorObject?.statusCode === 404) {
            await supabaseServer.rpc('delete_push_subscription', { p_sub_id: sub.sub_id });
          }

          return { id: sub.sub_id, success: false, statusCode: errorObject?.statusCode };
        }
      })
    );

    const successfulSends = results.filter((r) => r.success).length;

    return NextResponse.json(
      {
        success: true,
        sentCount: successfulSends,
        totalCount: typedSubscriptions.length,
      },
      { headers: corsHeaders }
    );
  } catch (err) {
    console.error('[SendPush] Unexpected error in send-push API route:', err);
    return NextResponse.json(
      { error: 'Internal Server Error' },
      { status: 500, headers: corsHeaders }
    );
  }
}
