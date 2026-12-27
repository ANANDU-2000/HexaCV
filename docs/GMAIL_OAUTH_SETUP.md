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
- Apply for verification before opening it to the public.

## Applying for verification

**Submitted on 27 December 2026. Google shows data access as under review.** Branding is verified and published. The demo video is on YouTube as unlisted, with its link saved under Data access.

**While the review runs**

- Watch the project's contact inbox: Google sends questions and rejections there.
- The home page does not yet describe Auto Apply or why it asks for Gmail, which Google's verification requirements ask for. Expect a question about it, or fix it first.
- The support address is now on the live privacy, refund, terms and contact pages (`VITE_SUPPORT_EMAIL`, set 27 December 2026).

**Justification given**

> HexaCV helps job seekers in India apply for jobs by email. A user uploads a CV, chooses roles and limits, connects Gmail and turns sending on. HexaCV then writes a CV and a short email for each suitable job and sends it from the user's own address, within the daily limit and hours the user set. The user can pause or disconnect at any time.
>
> The only sensitive permission we request is `gmail.send`, to send those emails with the CV attached. We do not request access to read, search, change or delete mail. A narrower scope cannot send a message. Drafts would need the broader `gmail.compose` scope and would still leave the user to send each one by hand.
>
> The refresh token is stored encrypted, used only for the sends the user authorised, and revoked and deleted when the user disconnects or deletes the account. Google user data is not sold, used for advertising or used to train AI models.

**Demo video** (unlisted on YouTube, in English, a few minutes)

1. The home page at `www.hexacv.online`, then sign in.
2. Auto Apply, **Connect Gmail**. On Google's consent screen show the app name, the send permission and the address bar with the client ID in it.
3. The limits and the consent box, then **Activate**.
4. A test email arriving in your own inbox with the CV attached.
5. **Auto Apply, Disconnect**, and the privacy page's Gmail section.

Use a test account and made-up details. Do not show another person's address.

## Test it

1. Start the local app, sign in, open **Auto Apply**, press **Connect Gmail**. If Google refuses the built-in browser, use Chrome.
2. Keep **Test mode** on. Add a hiring post, activate, wait for the review delay.
3. The email arrives in your own inbox with the CV attached, and the tracker shows the Gmail message ID.
