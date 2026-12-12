import { createClient } from 'npm:@supabase/supabase-js@2';

function jsonResponse(body: unknown, status: number): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

Deno.serve(async (req: Request) => {
  const authHeader = req.headers.get('Authorization');
  if (!authHeader) {
    return jsonResponse({ error: 'Missing Authorization header' }, 401);
  }

  const supabaseUrl = Deno.env.get('SUPABASE_URL') ?? '';
  const anonKey = Deno.env.get('SUPABASE_ANON_KEY') ?? '';
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';

  const userClient = createClient(supabaseUrl, anonKey, {
    global: { headers: { Authorization: authHeader } },
  });

  const token = authHeader.replace('Bearer ', '');
  const { data: userData, error: userError } = await userClient.auth.getUser(token);

  if (userError || !userData.user) {
    return jsonResponse({ error: 'Invalid or expired session' }, 401);
  }

  // Service-role client, used only to delete exactly the user resolved above —
  // never an id taken from the request body.
  const adminClient = createClient(supabaseUrl, serviceRoleKey);

  // Every other table cascades on `auth.users` deletion via its own FK (see
  // the migrations), but a Storage object's `owner` column does NOT cascade
  // — the files would otherwise be orphaned forever. Best-effort: a failure
  // here still lets account deletion proceed (an unreachable leftover file
  // isn't worth blocking the user's actual request over).
  try {
    const bucket = adminClient.storage.from('progress-photos');
    const PAGE = 100;
    // list() returns at most 100 entries per call — remove each page and
    // list again (the next page then starts from what is left) until empty,
    // with a hard cap so a misbehaving listing can never loop forever.
    for (let round = 0; round < 100; round++) {
      const { data: photoObjects } = await bucket.list(userData.user.id, { limit: PAGE });
      if (!photoObjects || photoObjects.length === 0) {
        break;
      }
      const { error: removeError } = await bucket.remove(photoObjects.map((object) => `${userData.user.id}/${object.name}`));
      if (removeError) {
        break;
      }
    }
  } catch {
    // Best-effort — see comment above.
  }

  const { error: deleteError } = await adminClient.auth.admin.deleteUser(userData.user.id);

  if (deleteError) {
    return jsonResponse({ error: deleteError.message }, 500);
  }

  return jsonResponse({ success: true }, 200);
});
