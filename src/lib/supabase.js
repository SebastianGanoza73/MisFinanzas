import { nativeAndroid, secureSessionStorage } from './nativeSession'
import { createClient } from '@supabase/supabase-js'

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY

export const supabase = createClient(supabaseUrl, supabaseAnonKey, nativeAndroid ? { auth: { persistSession: true, autoRefreshToken: true, storage: secureSessionStorage, flowType: 'pkce', detectSessionInUrl: false } } : undefined)
