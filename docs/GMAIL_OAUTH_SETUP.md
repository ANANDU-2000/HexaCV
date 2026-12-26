# Gmail setup

Use the Google Cloud project **hexacv** (the Firebase one), not "My First Project". You type the secrets; never paste them into chat or commit them.

1. **APIs & Services, Library:** enable **Gmail API**.
2. **Google Auth Platform (consent screen):** on `hexacv` this already exists (Firebase sign-in made it): audience **External**, status **In production** (checked 26 December 2026). Leave it. The `.../auth/gmail.send` scope goes under **Data access** when you apply for verification.
3. **Clients, Create client:** a new one named `HexaCV Gmail`, leaving the Firebase sign-in client alone. Type **Web application**. Authorised redirect URIs:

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

- Until Google verifies `gmail.send`, people see an "unverified app" warning (Advanced, then continue), and at most 100 of them can ever grant it, over the life of the project.
- Apply for verification before opening it to the public. It needs the privacy policy (already states Limited Use), a home page on a verified domain and a short demo video.

## Test it

1. Start the local app, sign in, open **Auto Apply**, press **Connect Gmail**. If Google refuses the built-in browser, use Chrome.
2. Keep **Test mode** on. Add a hiring post, activate, wait for the review delay.
3. The email arrives in your own inbox with the CV attached, and the tracker shows the Gmail message ID.
