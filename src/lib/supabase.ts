import AsyncStorage from "@react-native-async-storage/async-storage";
import { createClient } from "@supabase/supabase-js";
import { Platform } from "react-native";

const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL;
const supabaseAnonKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;

if (!supabaseUrl || !supabaseAnonKey) {
  throw new Error(
    "Missing EXPO_PUBLIC_SUPABASE_URL or EXPO_PUBLIC_SUPABASE_ANON_KEY environment variables"
  );
}

// persistSession must be off while Expo Router's static export prerenders
// routes in Node (no `window`): AsyncStorage's web adapter reads
// `window.localStorage` as soon as persistSession triggers a session load at
// client construction, crashing `expo export`/`expo start --web`. In an actual
// browser `window` exists, so the session IS persisted — otherwise every page
// reload on web would drop the (anonymous) user and orphan their data.
const canPersistSession = Platform.OS !== "web" || typeof window !== "undefined";

export const supabase = createClient(supabaseUrl, supabaseAnonKey, {
  auth: {
    storage: AsyncStorage,
    autoRefreshToken: true,
    persistSession: canPersistSession,
    detectSessionInUrl: false,
  },
});
