<#  Post-deployment smoke test. Run it yourself AFTER deploying:
      .\scripts\smoke-test.ps1 -AppUrl https://your-app.vercel.app -AdminEmail you@example.com
    It prompts for the admin password; nothing is stored. Exit code 1 if any check fails. #>
param(
  [Parameter(Mandatory)] [string]$AppUrl,
  [string]$AdminEmail
)
$ErrorActionPreference = 'Stop'
$AppUrl = $AppUrl.TrimEnd('/')
$fail = 0
function Check($name, [scriptblock]$test) {
  try { $r = & $test; if ($r) { Write-Host "PASS  $name" -ForegroundColor Green } else { Write-Host "FAIL  $name" -ForegroundColor Red; $script:fail++ } }
  catch { Write-Host "FAIL  $name -> $($_.Exception.Message)" -ForegroundColor Red; $script:fail++ }
}
$s = New-Object Microsoft.PowerShell.Commands.WebRequestSession

Check "Frontend serves the SPA"                 { (Invoke-WebRequest "$AppUrl/" -UseBasicParsing).Content -match '<div id="root"' }
Check "Deep link works after refresh (/board)"  { (Invoke-WebRequest "$AppUrl/board" -UseBasicParsing).StatusCode -eq 200 }
Check "Providers endpoint reachable"            { $null -ne (Invoke-RestMethod "$AppUrl/api/auth/providers").google }
Check "Protected API rejects anonymous (401)"   { try { Invoke-RestMethod "$AppUrl/api/projects"; $false } catch { $_.Exception.Response.StatusCode.value__ -eq 401 } }
Check "Admin API rejects anonymous (401)"       { try { Invoke-RestMethod "$AppUrl/api/admin/users"; $false } catch { $_.Exception.Response.StatusCode.value__ -eq 401 } }
Check "CSRF endpoint issues a token"            { (Invoke-RestMethod "$AppUrl/api/auth/csrf" -WebSession $s).token.Length -gt 10 }
Check "Refresh without CSRF header is refused"  { try { Invoke-RestMethod "$AppUrl/api/auth/refresh" -Method Post -WebSession $s; $false } catch { $_.Exception.Response.StatusCode.value__ -eq 403 } }
Check "Wrong password gives a generic 401"      { try { Invoke-RestMethod "$AppUrl/api/auth/login" -Method Post -ContentType 'application/json' -Body (@{email='nobody@example.invalid';password='Wrong#Pass1'} | ConvertTo-Json); $false } catch { $_.Exception.Response.StatusCode.value__ -eq 401 } }
Check "Security headers present"                { $h = (Invoke-WebRequest "$AppUrl/" -UseBasicParsing).Headers; $h['Strict-Transport-Security'] -and $h['Content-Security-Policy'] }

if ($AdminEmail) {
  $pw = Read-Host "Admin password" -AsSecureString
  $plain = [Runtime.InteropServices.Marshal]::PtrToStringAuto([Runtime.InteropServices.Marshal]::SecureStringToBSTR($pw))
  $login = $null
  Check "Admin login returns an access token + refresh cookie" {
    $script:login = Invoke-RestMethod "$AppUrl/api/auth/login" -Method Post -ContentType 'application/json' -WebSession $s -Body (@{email=$AdminEmail;password=$plain;rememberMe=$true} | ConvertTo-Json)
    $script:login.accessToken -and ($s.Cookies.GetCookies($AppUrl) | Where-Object Name -eq 'siq_refresh')
  }
  $hdr = @{ Authorization = "Bearer $($login.accessToken)" }
  Check "/api/auth/me with the access token"    { (Invoke-RestMethod "$AppUrl/api/auth/me" -Headers $hdr).role -eq 'ADMIN' }
  Check "Admin can list users"                  { $null -ne (Invoke-RestMethod "$AppUrl/api/admin/users" -Headers $hdr) }
  Check "Refresh rotates the cookie"            {
    $before = ($s.Cookies.GetCookies($AppUrl) | Where-Object Name -eq 'siq_refresh').Value
    $c = Invoke-RestMethod "$AppUrl/api/auth/csrf" -WebSession $s
    $r = Invoke-RestMethod "$AppUrl/api/auth/refresh" -Method Post -WebSession $s -Headers @{ $c.headerName = $c.token }
    $after = ($s.Cookies.GetCookies($AppUrl) | Where-Object Name -eq 'siq_refresh').Value
    $r.accessToken -and ($before -ne $after)
  }
  Check "Logout revokes the session"            {
    $c = Invoke-RestMethod "$AppUrl/api/auth/csrf" -WebSession $s
    Invoke-RestMethod "$AppUrl/api/auth/logout" -Method Post -WebSession $s -Headers @{ $c.headerName = $c.token } | Out-Null
    try { $c2 = Invoke-RestMethod "$AppUrl/api/auth/csrf" -WebSession $s; Invoke-RestMethod "$AppUrl/api/auth/refresh" -Method Post -WebSession $s -Headers @{ $c2.headerName = $c2.token }; $false } catch { $_.Exception.Response.StatusCode.value__ -eq 401 }
  }
}
Write-Host "`n$fail check(s) failed."; exit ([int]($fail -gt 0))
