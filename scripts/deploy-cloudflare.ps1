param(
  [string]$ProjectName = "mini-agent-issue",
  [string]$BucketName = "mini-agent-issue-attachments",
  [string]$AuthToken = ""
)

$ErrorActionPreference = "Stop"

Write-Host "==> Checking Wrangler authentication"
npx wrangler whoami

Write-Host "==> Installing dependencies"
npm --prefix worker install
npm --prefix web install

Write-Host "==> Creating D1 database: $ProjectName"
$d1Output = npx wrangler d1 create $ProjectName 2>&1 | Out-String
Write-Host $d1Output
$dbId = [regex]::Match($d1Output, 'database_id\s*=\s*"([^"]+)"').Groups[1].Value
if (-not $dbId) { throw "Cannot parse database_id from wrangler output. Paste it into worker/wrangler.toml manually." }

Write-Host "==> Writing worker/wrangler.toml database_id"
$toml = Get-Content worker/wrangler.toml -Raw
$toml = $toml -replace 'database_id = "REPLACE_WITH_YOUR_D1_DATABASE_ID"', "database_id = `"$dbId`""
Set-Content worker/wrangler.toml $toml -Encoding UTF8

Write-Host "==> Creating R2 bucket: $BucketName"
npx wrangler r2 bucket create $BucketName

Write-Host "==> Applying D1 migrations"
npx wrangler d1 execute $ProjectName --file=./worker/migrations/0001_init.sql --remote

if (-not $AuthToken) {
  $AuthToken = Read-Host "Enter AUTH_TOKEN for web login"
}
Write-Host "==> Setting Worker secret AUTH_TOKEN"
$AuthToken | npx wrangler secret put AUTH_TOKEN --config worker/wrangler.toml

Write-Host "==> Deploying Worker"
$deployOutput = npx wrangler deploy --config worker/wrangler.toml 2>&1 | Out-String
Write-Host $deployOutput
$workerUrl = [regex]::Match($deployOutput, 'https://[^\s]+\.workers\.dev').Value
if (-not $workerUrl) {
  $workerUrl = Read-Host "Paste the deployed Worker URL, e.g. https://mini-agent-issue.<subdomain>.workers.dev"
}

Write-Host "==> Building and deploying Pages"
"VITE_API_BASE=$workerUrl" | Set-Content web/.env -Encoding UTF8
npm --prefix web run build
npx wrangler pages deploy web/dist --project-name=$ProjectName

Write-Host ""
Write-Host "Done. Worker: $workerUrl"
Write-Host "Open the Pages URL printed above and login with your AUTH_TOKEN."
