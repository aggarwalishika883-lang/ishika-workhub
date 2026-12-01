# Ishika WorkHub social integrations

## Current state

- The GitHub Pages website is static and cannot safely hold provider secrets.
- Firebase project: `ishika-workhub`.
- This repository now contains a Firebase Functions webhook receiver for Meta events.
- The webhook receiver is not live until Firebase Functions are deployed and Meta is configured.
- OAuth login, token storage, provider-specific inbox readers/reply endpoints, and client inbox subscriptions are not yet enabled.

## Deploy the secure Meta webhook foundation

1. Install Node.js 20 and Firebase CLI.
2. Sign in with the Google account that owns the `ishika-workhub` Firebase project.
3. From the repository root run `npm install -g firebase-tools` (if needed), then `firebase login`.
4. Confirm the project with `firebase use ishika-workhub`.
5. Enable billing for the Firebase project if Firebase requires it for Cloud Functions.
6. Set two secrets. Generate a long random webhook verification token locally; never reuse your Meta password:
   - `firebase functions:secrets:set META_APP_SECRET` (enter the Meta App Secret in the secure CLI prompt)
   - `firebase functions:secrets:set META_WEBHOOK_VERIFY_TOKEN` (enter a separate random verification string)
7. Run `cd functions && npm install && cd ..`.
8. Deploy with `firebase deploy --only functions:metaWebhook`.
9. Copy the deployed HTTPS function URL into Meta Developer App > Webhooks. Use the same verification token and subscribe to the Instagram messaging and WhatsApp fields relevant to the products enabled in your Meta app.

## Security notes

- Never commit Meta App Secrets, access tokens, refresh tokens, or verification secrets.
- The webhook validates Meta's `X-Hub-Signature-256` before accepting events.
- Webhook events are stored in Firestore by this backend. A subsequent step must add owner-scoped read access and normalized inbox/reply endpoints before displaying them in WorkHub.
- Do not loosen Firestore rules to make the inbox work. Add explicit authenticated owner checks and rules first.

## Provider limitations and approvals

- Instagram messaging requires an Instagram Professional account and Meta permissions.
- WhatsApp Cloud API requires WhatsApp Business Platform onboarding and a business phone number.
- Facebook Messenger requires an eligible Page and messaging permissions.
- X API access and Direct Message permissions depend on the developer project tier and user authorization.
- LinkedIn inbox/messaging API access is restricted and may require LinkedIn partner approval.
- YouTube supports comments and channel activity APIs; it is not a general personal DM inbox.
