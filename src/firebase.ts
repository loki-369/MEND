import { initializeApp } from "firebase/app";
import { initializeAppCheck, ReCaptchaEnterpriseProvider } from "firebase/app-check";

// The Firebase web config is not a secret, but it lives in .env.local so the repo stays clean.
const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID,
};

export const firebaseConfigured = Boolean(firebaseConfig.apiKey && firebaseConfig.projectId && firebaseConfig.appId);

// App Check debug mode must be switched on BEFORE initializeAppCheck (local development only).
// First run: the browser console prints a debug token. Register it in
// Firebase console > App Check > Apps > (your web app) > Manage debug tokens.
if (import.meta.env.DEV) {
  (self as unknown as { FIREBASE_APPCHECK_DEBUG_TOKEN?: string | boolean }).FIREBASE_APPCHECK_DEBUG_TOKEN =
    import.meta.env.VITE_APPCHECK_DEBUG_TOKEN || true;
}

export const app = initializeApp(firebaseConfig);

// An empty "VITE_RECAPTCHA_ENTERPRISE_KEY=" line in .env.local is the string "", so use || (not ??) throughout.
const siteKey = (import.meta.env.VITE_RECAPTCHA_ENTERPRISE_KEY as string | undefined) || "";
export const appCheckActive = Boolean(import.meta.env.DEV || siteKey);

if (appCheckActive) {
  initializeAppCheck(app, {
    // In dev the debug provider takes over automatically; the key matters for the deployed build.
    provider: new ReCaptchaEnterpriseProvider(siteKey || "dev-placeholder"),
    isTokenAutoRefreshEnabled: true,
  });
}
