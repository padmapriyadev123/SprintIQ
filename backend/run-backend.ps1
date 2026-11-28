# Loads backend/.env into this PowerShell session, then starts Spring Boot.
$envFile = Join-Path $PSScriptRoot ".env"
if (-not (Test-Path $envFile)) { Write-Error "Missing backend\.env - copy .env.example to .env and set JWT_SECRET."; exit 1 }
Get-Content $envFile | ForEach-Object {
  $line = $_.Trim()
  if ($line -and -not $line.StartsWith("#") -and $line.Contains("=")) {
    $i = $line.IndexOf("=")
    [Environment]::SetEnvironmentVariable($line.Substring(0, $i).Trim(), $line.Substring($i + 1).Trim(), "Process")
  }
}
Set-Location $PSScriptRoot
mvn spring-boot:run
