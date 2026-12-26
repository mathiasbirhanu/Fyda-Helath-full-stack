# Fyda Health

Monorepo with the ASP.NET Core API (`backend/`) and the pnpm workspace of web apps
(`front-end/`).

## Run everything locally

Prerequisites: .NET SDK (the API targets `net10.0` and rolls forward to the installed
runtime), Node.js, pnpm 12.

1. Start the API (HTTP profile, port 5211):

   ```powershell
   cd backend
   dotnet run --launch-profile http
   ```

   Swagger is available at `http://localhost:5211/swagger` in Development. The API
   seeds demo staff, patients and a demo prescription on startup (in-memory data —
   restarting clears it).

2. Start the web apps (each Vite dev server proxies `/api` to `http://127.0.0.1:5211`):

   ```powershell
   cd front-end
   pnpm install
   pnpm dev
   ```

   | App      | URL                     | Sign in                                              |
   |----------|-------------------------|------------------------------------------------------|
   | Admin    | http://localhost:5173   | `0911000006` / `Passw0rd!` (Super Admin)             |
   | Staff    | http://localhost:5174   | `0911000001`–`0911000005` / `Passw0rd!`              |
   | Pharmacy | http://localhost:5175   | `0911000004` / `Passw0rd!` (Pharmacist)              |
   | Portal   | http://localhost:5176   | Fayda ID `3078213602903794` (Almaz Bekele)           |

   Sign-in is two steps: password (or Fayda ID for the portal), then the 6-digit code.
   In Development the API has no SMS provider and logs the code to its console
   (`SMS StaffMfa code to ****0001: 123456`, `SMS PatientLogin ...`). Copy it from the
   backend terminal.

   Seeded patients: `3078213602903794` (Almaz Bekele) and `6250724964867341`
   (Dawit Tesfaye). The seeded prescription for Almaz is visible in the Pharmacy app
   after looking up her Fayda ID.

## Tests

```powershell
cd backend
dotnet test tests/FydaHealth.Api.Tests/FydaHealth.Api.Tests.csproj

cd ../front-end
pnpm test
pnpm typecheck
```
