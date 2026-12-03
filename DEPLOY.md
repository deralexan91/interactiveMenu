# Deploying MenuIA for free

Three free services, no credit card:

| Part | Service | Address you'll get |
|---|---|---|
| Database + photos | Supabase | (private) |
| API | Render (free web service) | `https://menuia-api.onrender.com` |
| Menu + owner panel | Netlify | `https://<your-name>.netlify.app` |

Do the steps in this order: each one needs an address from the one before. Keep a notepad open for the values marked 📋.

---

## 1. GitHub

1. Create a **private** repository named `menuia`. Leave it empty: no README, no .gitignore, no license.
2. In PowerShell, inside the `menuia` folder:
   ```powershell
   git remote add origin https://github.com/<your-user>/menuia.git
   git push -u origin main
   ```
   A browser window opens the first time to sign in to GitHub.

## 2. Supabase (database + photos)

1. At supabase.com sign in with GitHub → **New project**.
   - Name: `menuia`
   - Database password: click **Generate**, then make sure it has **only letters and numbers**. Symbols break the connection URL. 📋 Save it.
   - Region: **East US (North Virginia)**, the same region as the API, so they're close together.
2. When the project is ready, click **Connect** (top of the page) → **Session pooler** → copy the URI. 📋 This is `DATABASE_URL`. Replace `[YOUR-PASSWORD]` with your password.
   Use the *Session pooler* URI, not *Direct connection*: Render can't reach the direct one.
3. **Storage** → **New bucket** → name `menuia`, turn **Public bucket** ON → Create.
4. **Project Settings → API Keys**:
   - 📋 Project URL (`https://xxxx.supabase.co`) → `SUPABASE_URL`
   - 📋 A **secret** key (`sb_secret_…`; on older projects the `service_role` key) → `SUPABASE_SERVICE_KEY`.
   Never put this key in the website or share it: it has full access.
5. Create the tables from your PC. In PowerShell, inside `menuia`:
   ```powershell
   $env:DATABASE_URL="<the Session pooler URI>"
   $env:DATABASE_SSL="true"
   npm run db:migrate
   ```
   You should see `[migrate] applied 001_initial.sql`.
   Optional, for sales demos: `npm run db:seed` loads El Fogón Ibagueño. Its login (`demo@menuia.co` / `demo1234`) is public in this repo, so anyone could edit that demo.
   Close this PowerShell window when you finish, so the production address doesn't stay set.

## 3. Render (API)

1. At render.com sign in with GitHub → **New → Blueprint** → choose the `menuia` repository. Render reads `render.yaml`.
2. It asks for the values marked `sync: false`:
   | Variable | Value |
   |---|---|
   | `DATABASE_URL` | 📋 from Supabase step 2 |
   | `SUPABASE_URL` | 📋 from Supabase step 4 |
   | `SUPABASE_SERVICE_KEY` | 📋 from Supabase step 4 |
   | `PUBLIC_API_URL` | `https://menuia-api.onrender.com` |
   | `CORS_ORIGIN` | `https://menuia.netlify.app` for now; it's fixed in step 5 |
   | `PUBLIC_MENU_URL` | the same as `CORS_ORIGIN` |
   | `ANTHROPIC_API_KEY` | your Claude key, or leave empty |
   `JWT_SECRET` is generated automatically.
3. **Apply**. The first deploy takes a few minutes. Then open `https://menuia-api.onrender.com/health`. It should show `"db":"ok"`.
   If Render gave the service a different address (when `menuia-api` is taken), use that address everywhere below, and fix `PUBLIC_API_URL`.

## 4. Netlify (menu + owner panel)

1. At netlify.com sign in with GitHub → **Add new project → Import an existing project** → GitHub → `menuia`. The build settings come from `netlify.toml`; don't change them.
2. Before deploying, add an environment variable: `VITE_API_URL` = `https://menuia-api.onrender.com/api/v1`.
3. **Deploy**. Then **Project configuration → Change project name** to choose your address, e.g. `menuia` → `https://menuia.netlify.app`. 📋 Save it.

## 5. Connect them

1. Render → `menuia-api` → **Environment**: set `CORS_ORIGIN` and `PUBLIC_MENU_URL` to your exact Netlify address (no `/` at the end) → **Save, rebuild and deploy**.
2. Open `https://<your-netlify>/admin/registro`, create your restaurant, and check that the menu, photos and QR work.

## 6. Keep it awake (UptimeRobot)

Render's free API sleeps after 15 minutes without visits. The first scan after that waits about a minute, and the hourly "Popular" and nightly statistics jobs don't run while it sleeps.

At uptimerobot.com (free) → **New monitor** → HTTP(s) → URL `https://menuia-api.onrender.com/health` → every **5 minutes**.
This also keeps the Supabase database active (free projects pause after 7 days without activity).

## 7. Weekly backup

The free Supabase plan makes no backups. Once a week, in PowerShell inside `menuia`:
```powershell
$env:DATABASE_URL="<the Session pooler URI>"
$env:DATABASE_SSL="true"
npm run db:backup
```
It saves every table to `backups/<date>/`. Copy that folder somewhere safe, such as Google Drive. It contains password hashes, so keep it private.
To restore into a new, empty database: `npm run db:migrate` and then `npm run db:restore -- backups/<date>`.

## Updating the site later

Commit and `git push`. Render and Netlify redeploy by themselves within a few minutes.

## Before printing QR codes

The QR codes point to `PUBLIC_MENU_URL`. If that address changes, every printed QR stops working. Buy the domain first, then:
1. Netlify → **Domain management** → add the domain.
2. Render → set `CORS_ORIGIN` and `PUBLIC_MENU_URL` to the new domain.
