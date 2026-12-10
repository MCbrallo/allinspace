# Environment variables

Create a `.env` file in the project root (it is ignored by git). Required:

| Variable | Purpose |
| --- | --- |
| `DEEPSEEK_API_KEY` | DeepSeek API key (server side) · powers Ask. Optional: Ask answers filter questions from the table with no key at all, and falls back to `GEMINI_API_KEY` for the rest if this is unset |
| `GEMINI_API_KEY` | Google Gemini API key (server side) · legacy Ask fallback, and the translation and analysis helpers |
| `DEEPL_API_KEY` | DeepL translation API key (server side) |
| `NEXT_PUBLIC_FIREBASE_API_KEY` | Firebase web config (client) |
| `NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN` | Firebase web config (client) |
| `NEXT_PUBLIC_FIREBASE_PROJECT_ID` | Firebase web config (client) |
| `NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET` | Firebase web config (client) |
| `NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID` | Firebase web config (client) |
| `NEXT_PUBLIC_FIREBASE_APP_ID` | Firebase web config (client) |
| `FIREBASE_ADMIN_PROJECT_ID` | Firebase Admin SDK (server) |
| `FIREBASE_ADMIN_CLIENT_EMAIL` | Firebase Admin SDK service account (server) |
| `FIREBASE_ADMIN_PRIVATE_KEY` | Firebase Admin SDK private key (server, `\n` escaped) |
| `NEXT_PUBLIC_GA_MEASUREMENT_ID` | Google Analytics measurement ID |

Admin access (the `/admin` console and `/api/admin/*` routes):

| Variable | Purpose |
| --- | --- |
| `ADMIN_EMAILS` | Comma separated admin email allowlist (server only, recommended) |
| `NEXT_PUBLIC_ADMIN_EMAIL` | Fallback admin allowlist if `ADMIN_EMAILS` is unset |

> Admin API routes verify a Firebase ID token on the server against this allowlist.
