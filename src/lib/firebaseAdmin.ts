import { initializeApp, getApps, cert, App } from 'firebase-admin/app';
import { getAuth, Auth } from 'firebase-admin/auth';

/**
 * Firebase Admin SDK singleton for server-side operations.
 *
 * Configuration (env variables):
 *   FIREBASE_ADMIN_PROJECT_ID         — Firebase project ID
 *   FIREBASE_ADMIN_CLIENT_EMAIL       — Service account email
 *   FIREBASE_ADMIN_PRIVATE_KEY        — Service account private key (with \n escaped)
 *
 * Or alternatively:
 *   GOOGLE_APPLICATION_CREDENTIALS    — Path to service account JSON file
 */

let adminApp: App;
let adminAuth: Auth;

function getAdminApp(): App {
    if (adminApp) return adminApp;

    if (getApps().length > 0) {
        adminApp = getApps()[0];
        return adminApp;
    }

    // Try service account credentials from env
    const projectId = process.env.FIREBASE_ADMIN_PROJECT_ID || process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID;
    const clientEmail = process.env.FIREBASE_ADMIN_CLIENT_EMAIL;
    const privateKey = process.env.FIREBASE_ADMIN_PRIVATE_KEY?.replace(/\\n/g, '\n');

    if (projectId && clientEmail && privateKey) {
        adminApp = initializeApp({
            credential: cert({ projectId, clientEmail, privateKey }),
        });
    } else if (process.env.GOOGLE_APPLICATION_CREDENTIALS) {
        // If a service account JSON file path is set
        adminApp = initializeApp();
    } else {
        // Fallback: initialize without credentials (works in Google Cloud environments)
        adminApp = initializeApp({ projectId });
    }

    return adminApp;
}

export function getAdminAuth(): Auth {
    if (adminAuth) return adminAuth;
    adminAuth = getAuth(getAdminApp());
    return adminAuth;
}
