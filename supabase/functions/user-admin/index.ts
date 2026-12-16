import { createClient } from "npm:@supabase/supabase-js@2";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...cors, "Content-Type": "application/json" },
  });

const allowedRoles = ["TOWN_COUNCIL_SUPERVISOR", "SACCO_SUPERVISOR", "DATA_ENTRY", "VIEWER"];

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);

  const url = Deno.env.get("SUPABASE_URL") ?? "";
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY") ?? "";
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
  if (!url || !anonKey || !serviceKey) return json({ error: "Server configuration is incomplete" }, 500);

  const authHeader = req.headers.get("Authorization") ?? "";
  const token = authHeader.replace(/^Bearer\s+/i, "");
  if (!token) return json({ error: "Sign in is required" }, 401);

  const callerClient = createClient(url, anonKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const admin = createClient(url, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const { data: callerData, error: callerError } = await callerClient.auth.getUser(token);
  const caller = callerData?.user;
  if (callerError || !caller) return json({ error: "Invalid session" }, 401);
  if (caller.app_metadata?.role !== "TOWN_COUNCIL_SUPERVISOR") {
    return json({ error: "Only the Town Council Supervisor can manage accounts" }, 403);
  }

  const { data: callerProfile } = await admin
    .from("user_profiles").select("active").eq("id", caller.id).maybeSingle();
  if (callerProfile?.active === false) return json({ error: "This account is disabled" }, 403);

  try {
    const body = await req.json();
    const action = String(body?.action ?? "");

    if (action === "list") {
      const { data: usersData, error: usersError } = await admin.auth.admin.listUsers({ page: 1, perPage: 1000 });
      if (usersError) throw usersError;
      const users = usersData.users ?? [];
      const ids = users.map((u) => u.id);
      const { data: profiles, error: profilesError } = ids.length
        ? await admin.from("user_profiles").select("id,full_name,role,sacco_id,active,created_at").in("id", ids)
        : { data: [], error: null };
      if (profilesError) throw profilesError;
      const profileMap = new Map((profiles ?? []).map((p) => [p.id, p]));
      return json({
        users: users.map((u) => {
          const p = profileMap.get(u.id);
          return {
            id: u.id, email: u.email, full_name: p?.full_name ?? u.user_metadata?.full_name ?? "",
            role: p?.role ?? u.app_metadata?.role ?? "", sacco_id: p?.sacco_id ?? u.app_metadata?.sacco_id ?? null,
            active: p?.active ?? !u.banned_until, created_at: p?.created_at ?? u.created_at,
          };
        }),
      });
    }

    if (action === "create") {
      const full_name = String(body?.full_name ?? "").trim();
      const email = String(body?.email ?? "").trim().toLowerCase();
      const password = String(body?.password ?? "");
      const role = String(body?.role ?? "");
      const sacco_id = body?.sacco_id ? String(body.sacco_id) : null;
      if (!full_name || !email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return json({ error: "Enter a valid name and email" }, 400);
      if (password.length < 12) return json({ error: "Use a password of at least 12 characters" }, 400);
      if (!allowedRoles.includes(role)) return json({ error: "Invalid role" }, 400);
      if (role === "TOWN_COUNCIL_SUPERVISOR" ? sacco_id !== null : !sacco_id) return json({ error: "Assign parish SACCO users to exactly one SACCO" }, 400);
      if (sacco_id) {
        const { data: sacco, error } = await admin.from("saccos").select("id").eq("id", sacco_id).eq("active", true).maybeSingle();
        if (error || !sacco) return json({ error: "Selected SACCO does not exist or is inactive" }, 400);
      }
      const { data, error } = await admin.auth.admin.createUser({
        email, password, email_confirm: true,
        user_metadata: { full_name },
        app_metadata: { role, sacco_id },
      });
      if (error) throw error;
      const newUser = data.user;
      const { error: profileError } = await admin.from("user_profiles").insert({
        id: newUser.id, full_name, role, sacco_id, active: true,
      });
      if (profileError) {
        await admin.auth.admin.deleteUser(newUser.id);
        throw profileError;
      }
      await admin.from("audit_logs").insert({
        sacco_id, user_id: caller.id, user_email: caller.email, action: "CREATE_USER",
        table_name: "auth.users", record_id: newUser.id, details: { email, role, sacco_id },
      });
      return json({ success: true, user: { id: newUser.id, email, full_name, role, sacco_id } }, 201);
    }

    if (action === "change_role") {
      const user_id = String(body?.user_id ?? "");
      const role = String(body?.role ?? "");
      const sacco_id = body?.sacco_id ? String(body.sacco_id) : null;
      if (!user_id || !allowedRoles.includes(role)) return json({ error: "Invalid user or role" }, 400);
      if (role === "TOWN_COUNCIL_SUPERVISOR" ? sacco_id !== null : !sacco_id) return json({ error: "Assign parish SACCO users to exactly one SACCO" }, 400);
      if (sacco_id) {
        const { data: sacco } = await admin.from("saccos").select("id").eq("id", sacco_id).eq("active", true).maybeSingle();
        if (!sacco) return json({ error: "Selected SACCO does not exist or is inactive" }, 400);
      }
      const { data: target, error: targetError } = await admin.auth.admin.getUserById(user_id);
      if (targetError || !target.user) throw targetError ?? new Error("User not found");
      const { error: authError } = await admin.auth.admin.updateUserById(user_id, {
        app_metadata: { ...(target.user.app_metadata ?? {}), role, sacco_id },
      });
      if (authError) throw authError;
      const { error: profileError } = await admin.from("user_profiles").upsert({
        id: user_id, full_name: String(body?.full_name ?? target.user.user_metadata?.full_name ?? target.user.email ?? "User"),
        role, sacco_id, active: true, updated_at: new Date().toISOString(),
      });
      if (profileError) throw profileError;
      await admin.from("audit_logs").insert({
        sacco_id, user_id: caller.id, user_email: caller.email, action: "CHANGE_USER_ROLE",
        table_name: "user_profiles", record_id: user_id, details: { role, sacco_id },
      });
      return json({ success: true });
    }

    if (action === "set_active") {
      const user_id = String(body?.user_id ?? "");
      const active = Boolean(body?.active);
      if (!user_id || user_id === caller.id) return json({ error: "Cannot disable your own account" }, 400);
      const { data: target, error: targetError } = await admin.auth.admin.getUserById(user_id);
      if (targetError || !target.user) throw targetError ?? new Error("User not found");
      const { error: authError } = await admin.auth.admin.updateUserById(user_id, {
        ban_duration: active ? "none" : "876000h",
        app_metadata: { ...(target.user.app_metadata ?? {}), active },
      });
      if (authError) throw authError;
      const { error: profileError } = await admin.from("user_profiles").update({
        active, updated_at: new Date().toISOString(),
      }).eq("id", user_id);
      if (profileError) throw profileError;
      await admin.from("audit_logs").insert({
        sacco_id: target.user.app_metadata?.sacco_id ?? null, user_id: caller.id,
        user_email: caller.email, action: active ? "ENABLE_USER" : "DISABLE_USER",
        table_name: "user_profiles", record_id: user_id, details: {},
      });
      return json({ success: true });
    }

    if (action === "reset_password") {
      const user_id = String(body?.user_id ?? "");
      const password = String(body?.password ?? "");
      if (!user_id || password.length < 12) return json({ error: "Use a new password of at least 12 characters" }, 400);
      const { error } = await admin.auth.admin.updateUserById(user_id, { password });
      if (error) throw error;
      await admin.from("audit_logs").insert({
        user_id: caller.id, user_email: caller.email, action: "RESET_USER_PASSWORD",
        table_name: "auth.users", record_id: user_id, details: {},
      });
      return json({ success: true });
    }

    return json({ error: "Unsupported account action" }, 400);
  } catch (error) {
    return json({ error: error instanceof Error ? error.message : "Account management failed" }, 400);
  }
});
