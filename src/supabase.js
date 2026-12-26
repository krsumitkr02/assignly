(() => {
const config = window.ASSIGNLY_SUPABASE_CONFIG || {};
const supabaseUrl = String(config.url || '').trim();
const supabaseKey = String(config.anonKey || '').trim();

let rememberSession = true;
let overrideRememberSetting = false;
const authStorage = {
  getItem(key) {
    return window.sessionStorage.getItem(key) || window.localStorage.getItem(key);
  },
  setItem(key, value) {
    const useSessionStorage = overrideRememberSetting
      ? !rememberSession
      : !rememberSession || window.sessionStorage.getItem(key) !== null;
    overrideRememberSetting = false;
    const target = useSessionStorage ? window.sessionStorage : window.localStorage;
    const other = useSessionStorage ? window.localStorage : window.sessionStorage;
    other.removeItem(key);
    target.setItem(key, value);
  },
  removeItem(key) {
    window.localStorage.removeItem(key);
    window.sessionStorage.removeItem(key);
  },
};

const sdk = window.supabase;
if (!sdk || typeof sdk.createClient !== 'function') {
  console.error('The Supabase browser SDK did not load. Check your internet connection and CDN access.');
}

const isSupabaseConfigured = Boolean(supabaseUrl && supabaseKey);
const isValidProjectUrl = /^https:\/\/[a-z0-9-]+\.supabase\.co$/i.test(supabaseUrl);
if (isSupabaseConfigured && !isValidProjectUrl) {
  console.error('The Supabase project URL is invalid. Copy the Project URL from Supabase Settings → API.');
}

const supabase = isSupabaseConfigured && isValidProjectUrl && sdk?.createClient
  ? sdk.createClient(supabaseUrl, supabaseKey, {
      auth: {
        storage: authStorage,
        autoRefreshToken: true,
        persistSession: true,
        detectSessionInUrl: true,
      },
    })
  : null;

function setRememberSession(remember) {
  rememberSession = remember;
  overrideRememberSetting = true;
}

window.assignlySupabaseClient = {
  client: supabase,
  isConfigured: isSupabaseConfigured,
  setRememberSession,
};
})();
