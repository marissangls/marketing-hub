# Marketing Hub, AIESEC in BINUS

One place for leads, cross-selling, targets, Instagram, content, physical activities and the oGX exchange pipeline.

- **Website:** the `web` folder. Plain HTML, CSS and JavaScript modules, no framework and no build step.
- **Database, sign-in and access rules:** the Supabase project `marketing-hub`.
- **Hosting:** Vercel. Every push to `main` updates the website. Settings are in `vercel.json`.

## Run it on your computer

JavaScript modules do not load when you double-click `index.html`, so start a small local server:

```
npx serve web
```

It uses the real database, so be careful with test data.

## Folder structure

```
web/
  index.html          page layout and menu
  config.js           Supabase address and publishable key (safe to be public)
  starter.js          products, message templates and 26.27 numbers for a new database
  css/                styles, one file per area
  js/
    main.js           starts the app and keeps live data in core/state.js
    events.js         every click, form and filter, and which function handles it
    app-shell.js      menu, filters, access and drawing the current page
    api/              Supabase: sign-in, live tables, and merging edits from two people
    core/             shared helpers: state, dates, formatting, permissions, dialogs
    components/       charts, tables and small reusable pieces
    pages/            one file per page: overview, leads, ogx, expa, targets, social, team and so on
    leads/            lead dialogs, WhatsApp chat and lead rules
    products/         products and their message templates
    import/           Excel import, paste from Sheets, backup and restore
supabase/
  1_schema.sql        tables and access rules
  2_starter_data.sql  starter data as SQL, if you do not use the button in the hub
  3_first_superadmin.sql
  4_instagram.sql     Instagram connection and the daily update
  functions/          accounts, instagram and expa, which run on Supabase
```

The files in `supabase` are already installed and are kept for reference or for moving to another project. Pushing to GitHub does not deploy them.

### Add a page

1. Create `web/js/pages/your-page.js` that exports one draw function.
2. Add its name to `VIEWS` and `PAGE_TITLES` in `core/constants.js`.
3. Add it to `draw()` in `app-shell.js`.
4. Add a `<section id="v-your-page">` and a menu link in `index.html`.

## Who can do what

| Position | Access |
| --- | --- |
| Staff | Add and edit leads, chat, log content and activities |
| Functional, Team leader | Staff access, plus import, delete, targets and shared templates |
| VP | The above, plus products, downloads and accounts for their own function |
| Superadmin | Everything |

oGX edits targets and messages for exchange products, EwA for local and event products, Marketing for all. The database enforces position and function rules, not only the screen.

In the database the functions are stored as `Marketing`, `OGX` and `EWA`. The names shown on screen are in `FUNCTION_NAMES`.

## Accounts

Create them in **Team > New account**. The temporary password is shown once and must be replaced at first sign-in. Public sign-up is turned off in Supabase and should stay off.

## Instagram

**Social media > Connect Instagram**, superadmin only. Paste the token from Meta into that form, never into a chat or a file. Numbers update every day around 06:17 WIB, or with **Update now**. Titles and products edited by hand are kept.

## EXPA

**oGX > Update from EXPA**, for Functional, TL and VP in Marketing or oGX, and superadmins. Get a token from [Xtract](https://xtract.aiesec.net) and paste it into the form. The hub first shows what would change, then saves after you confirm.

- It reads this term's BINUS sign-ups and applications for GV and GTa, and matches people by EXPA ID, then by phone number.
- It adds new people, fills in empty fields and moves stages. Names, notes and other text typed in the hub are never replaced.
- A token lasts 2 hours and is not stored, so this cannot run by itself every day.

People with an EXPA account but no GV or GTa yet are in **oGX > No preference yet**. Chat with them there, then choose their answer to move them to the right program.

## Set up a new database

1. Run `supabase/1_schema.sql` in the Supabase SQL editor and deploy the functions.
2. Authentication > Users > Add user, with Auto Confirm User ticked.
3. Put that email in `supabase/3_first_superadmin.sql` and run it.
4. Update `web/config.js`, sign in, and choose **Load starter data**.
5. Import the workbook in **Setup > Import Excel**.

## Safety

- Never put the `service_role` or secret key, tokens or passwords in this repository.
- Do not commit spreadsheets or backups. They hold personal data, and `.gitignore` blocks the common types.

## Handover, every new term

1. Download a backup in **Setup**.
2. Create the new superadmin, then archive old accounts.
3. Transfer the GitHub repository, the Vercel project and the Supabase organization.

A free Supabase project can pause after about a week with almost no use. The data is kept: open the Supabase dashboard and choose Restore.
