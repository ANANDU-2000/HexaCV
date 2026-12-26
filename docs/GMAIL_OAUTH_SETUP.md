# Gmail setup

Use the Google Cloud project **hexacv** (the Firebase one), not "My First Project". You type the secrets; never paste them into chat or commit them.

1. **APIs & Services, Library:** enable **Gmail API**.
2. **Google Auth Platform (consent screen):** app name HexaCV, your support email, audience **External**. Add the scopes `openid`, `email` and `.../auth/gmail.send`. While the app is in Testing, add your own address under **Test users**.
3. **Clients, Create client:** type **Web application**. Authorised redirect URIs:

```
http://localhost:3100/api/gmail/callback
https://www.hexacv.online/api/gmail/callback
```

4. Put the values in `.env` (not committed):

```
GOOGLE_CLIENT_ID=
GOOGLE_CLIENT_SECRET=
GOOGLE_REDIRECT_URI=http://localhost:3100/api/gmail/callback
TOKEN_ENCRYPTION_KEY=   # 32 random bytes in base64
```

A new key, if you need one:

```powershell
node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"
```

Changing the key later means everyone connects Gmail again.

5. **For the deployed site:** put the client ID in `functions.env`, then set the two secrets. Use a different encryption key from your local one.

```powershell
npx firebase-tools functions:secrets:set GOOGLE_CLIENT_SECRET
```

```powershell
npx firebase-tools functions:secrets:set TOKEN_ENCRYPTION_KEY
```

## Before real users

- While the app is in **Testing**, Google ends each person's access after 7 days and allows 100 test users ([Google](https://support.google.com/cloud/answer/15549945?hl=en)).
- Publish the app and apply for verification of `gmail.send`. Until verified, users see a warning and there is a user cap. Verification needs the privacy policy (already states Limited Use), a home page on a verified domain and a short demo video.

## Test it

1. Start the local app, sign in, open **Auto Apply**, press **Connect Gmail**. If Google refuses the built-in browser, use Chrome.
2. Keep **Test mode** on. Add a hiring post, activate, wait for the review delay.
3. The email arrives in your own inbox with the CV attached, and the tracker shows the Gmail message ID.
