# Firebase rules

Project `all-in-space`, set in `.firebaserc`. `firebase.json` only wires `firestore.rules`. There is no hosting, no functions and no storage.

## Deploy

```bash
npm install -g firebase-tools
firebase login
firebase deploy --only firestore:rules
```

`firestore.rules` is the source of truth. Change the rules there, not in the console.

## Check

Without signing in, every read must be refused.

```bash
# expect 403 PERMISSION_DENIED
curl -s -o /dev/null -w "%{http_code}\n" "https://firestore.googleapis.com/v1/projects/all-in-space/databases/(default)/documents/users/SOME_UID"
```

Then sign in on the site, save a profile and check that it persists.

## Admin is defined in three places

1. Server API routes. `src/lib/adminAuth.ts` reads `ADMIN_EMAILS`, with `NEXT_PUBLIC_ADMIN_EMAIL` as fallback.
2. Client interface. `src/components/AuthProvider.tsx` reads `NEXT_PUBLIC_ADMIN_EMAIL`.
3. Rules. `isAdmin()` in `firestore.rules` and `storage.rules` holds a fixed list, because rules cannot read environment variables.

When the admin email changes, update all three and deploy the rules again.

## Storage

The app does not use Firebase Storage. Avatars are the Google account photo or a data URL inside the user document. `storage.rules` is kept with a default deny in case a bucket is created later.
