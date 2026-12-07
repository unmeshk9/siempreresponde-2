# Lead capture: landing form → Google Sheet + email alert (€0)

Files:
- `Code.gs`: the backend. It runs on Google Apps Script (free, no server).
- `index.html`: the v5 landing page with the form connected.

## 1. Create the Sheet and the script (5 min)
1. Signed in as **contact.siempreresponde@gmail.com**, go to sheets.google.com and create a blank sheet named **Leads – Landing**. Lead alerts go to the account that creates it.
2. In the menu, open **Extensions → Apps Script**.
3. Delete the sample code, paste all of `Code.gs` and save (💾).
4. In the function dropdown, choose **setup** and press **▶ Run**.
   Google asks for permission. Your own script will show "Google hasn't verified this app". Click **Advanced → Go to (project) → Allow**.
5. A **Leads** tab with headers appears in the Sheet. Alerts go to the email you're signed in with. To change the address, open **Project Settings → Script properties** and edit `ALERT_EMAIL`.

## 2. Publish it as a web app
1. Click **Deploy → New deployment**. Under the gear icon, choose **Web app**.
2. Set **Execute as: Me** and **Who has access: Anyone**.
3. Press **Deploy** and copy the **Web app URL**. It ends in `/exec`.
4. Open that URL in your browser. You should see "OK: el formulario de leads está activo."

## 3. Connect the page
1. In `index.html`, search for `PEGA_AQUI_LA_URL_DEL_WEB_APP`.
2. Replace it with your `/exec` URL and save.
3. Open the page, fill in the form with your own number, wait a few seconds, and send it. A new row appears in the Sheet and the alert email arrives.

## 4. Publish on GitHub Pages
1. Put `index.html` and `privacidad.html` in the **root** of your repository, next to each other. `Code.gs` and `SETUP.md` don't need to go in the repo.
2. Commit and push. The site updates in about a minute at `https://<your-user>.github.io/<repo>/`.
3. Open the live page and send one test lead from your phone.

On the free plan, GitHub Pages only works with **public** repositories, so anyone can read the code. That's fine: the `/exec` URL in the page is meant to be public, and there are no passwords or keys in these files. Never commit the demo bot's `.env`.

## If you edit Code.gs later
Saving is not enough. Go to **Deploy → Manage deployments → ✏️ → Version: New version → Deploy**. This keeps the same URL.

## Good to know
- **Limits:** a free Gmail account can send 100 alert emails a day. Rows in the Sheet have no practical limit.
- **Spam protection:**
  - a hidden honeypot field;
  - forms sent in under 3 seconds are ignored;
  - the same number within 10 minutes is ignored;
  - a maximum of 30 leads an hour;
  - text that looks like a formula is neutralised before it reaches the Sheet.
- **Ad tracking:** add `?utm_source=instagram&utm_campaign=dental` to the links in your ads or emails. The **Origen** column then shows which channel each lead came from.
- **Follow-up:** use the **Estado** column (Nuevo → Contactado → Auditoría → Cliente / Descartado) for your pipeline.
- **GDPR:** `privacidad.html` is the privacy page. The form and footer already link to it.
  - Upload it next to `index.html`.
  - Fill in the two placeholders left in [brackets]: your NIF and postal address.
  - Turn on 2-step verification on the Google account (the policy says you do).
  - Share the Sheet only with Unmesh.
  - Delete leads that don't become clients after 12 months (the policy promises it).
