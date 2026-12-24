# 내 컴퓨터에서만 열리는 지도 서버 (Windows 기본 PowerShell 사용)
$root = $PSScriptRoot
$config = Join-Path $root 'config.js'
$saved = if (Test-Path -LiteralPath $config) { [IO.File]::ReadAllText($config) } else { '' }
if ($saved -notmatch 'KAKAO_JS_KEY\s*=\s*["''][0-9a-zA-Z]{20,}["'']') {
  $key = "$(Read-Host '카카오 JavaScript 키를 붙여넣고 Enter (없으면 그냥 Enter)')".Trim()
  if ($key -match '^[0-9a-zA-Z]{20,64}$') {
    [IO.File]::WriteAllText($config, "window.KAKAO_JS_KEY = `"$key`";`n")
    Write-Host '키를 이 컴퓨터의 config.js에 저장했습니다.'
  } elseif ($key) {
    Write-Host '키 모양이 아니라 저장하지 않았습니다. 동 경계 지도로 엽니다.'
  } else {
    Write-Host '키 없이 동 경계 지도로 엽니다.'
  }
}
$types = @{
  '/index.html' = 'text/html; charset=utf-8'
  '/config.js' = 'text/javascript; charset=utf-8'
  '/data/dong.js' = 'text/javascript; charset=utf-8'
  '/data/universities.js' = 'text/javascript; charset=utf-8'
  '/data/rent.js' = 'text/javascript; charset=utf-8'
  '/data/local.js' = 'text/javascript; charset=utf-8'
  '/data/place.js' = 'text/javascript; charset=utf-8'
  '/data/commute.js' = 'text/javascript; charset=utf-8'
}
$server = New-Object System.Net.HttpListener
$server.Prefixes.Add('http://localhost:8000/')
try { $server.Start() } catch {
  Write-Host '지도를 열지 못했습니다. 이미 열려 있는 지도 창을 닫고 다시 실행하세요.'
  Write-Host $_.Exception.Message
  exit 1
}
Write-Host '지도 주소: http://localhost:8000  (지도를 보는 동안 이 창을 닫지 마세요)'
try { Start-Process 'http://localhost:8000' } catch { Write-Host '브라우저에 위 주소를 직접 입력하세요.' }
while ($server.IsListening) {
  $c = $server.GetContext()
  try {
    $path = $c.Request.Url.AbsolutePath
    if ($path -eq '/') { $path = '/index.html' }
    $file = Join-Path $root $path.TrimStart('/')
    if ($types.ContainsKey($path) -and (Test-Path -LiteralPath $file)) {
      $bytes = [IO.File]::ReadAllBytes($file)
      $c.Response.ContentType = $types[$path]
      $c.Response.Headers.Add('Cache-Control', 'no-store')
      $c.Response.ContentLength64 = $bytes.Length
      $c.Response.OutputStream.Write($bytes, 0, $bytes.Length)
    } else { $c.Response.StatusCode = 404 }
  } catch { } finally { try { $c.Response.Close() } catch { } }
}
