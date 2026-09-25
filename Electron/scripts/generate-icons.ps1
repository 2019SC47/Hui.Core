# 生成 Electron 图标（托盘 / 应用图标）。
# 只在缺少 resources/tray.png、resources/icon.png、build/icon.ico 时需要手动执行。
# 用法：powershell -ExecutionPolicy Bypass -File scripts/generate-icons.ps1

Add-Type -AssemblyName System.Drawing

$root = Split-Path -Parent $PSScriptRoot
$resources = Join-Path $root 'resources'
$buildDir = Join-Path $root 'build'
New-Item -ItemType Directory -Force -Path $resources, $buildDir | Out-Null

function New-BrandBitmap([int]$size) {
  $bitmap = New-Object System.Drawing.Bitmap($size, $size)
  $graphics = [System.Drawing.Graphics]::FromImage($bitmap)
  $graphics.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::AntiAlias
  $graphics.TextRenderingHint = [System.Drawing.Text.TextRenderingHint]::AntiAlias
  $graphics.Clear([System.Drawing.Color]::Transparent)

  $padding = [Math]::Round($size * 0.06)
  $radius = [Math]::Round($size * 0.24)
  $rectSize = $size - 2 * $padding
  $path = New-Object System.Drawing.Drawing2D.GraphicsPath
  $path.AddArc($padding, $padding, $radius, $radius, 180, 90)
  $path.AddArc($padding + $rectSize - $radius, $padding, $radius, $radius, 270, 90)
  $path.AddArc($padding + $rectSize - $radius, $padding + $rectSize - $radius, $radius, $radius, 0, 90)
  $path.AddArc($padding, $padding + $rectSize - $radius, $radius, $radius, 90, 90)
  $path.CloseFigure()

  $brush = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(255, 251, 114, 153))
  $graphics.FillPath($brush, $path)

  $font = New-Object System.Drawing.Font('Segoe UI', [float]($size * 0.5), [System.Drawing.FontStyle]::Bold, [System.Drawing.GraphicsUnit]::Pixel)
  $textBrush = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::White)
  $format = New-Object System.Drawing.StringFormat
  $format.Alignment = [System.Drawing.StringAlignment]::Center
  $format.LineAlignment = [System.Drawing.StringAlignment]::Center
  $graphics.DrawString('P', $font, $textBrush, (New-Object System.Drawing.RectangleF(0, 0, $size, $size)), $format)

  $graphics.Dispose()
  $brush.Dispose()
  $textBrush.Dispose()
  $font.Dispose()
  return $bitmap
}

$tray = New-BrandBitmap 32
$tray.Save((Join-Path $resources 'tray.png'), [System.Drawing.Imaging.ImageFormat]::Png)
$tray.Dispose()

$icon = New-BrandBitmap 512
$icon.Save((Join-Path $resources 'icon.png'), [System.Drawing.Imaging.ImageFormat]::Png)
$icon.Save((Join-Path $buildDir 'icon.png'), [System.Drawing.Imaging.ImageFormat]::Png)

$handle = $icon.GetHicon()
$ico = [System.Drawing.Icon]::FromHandle($handle)
$stream = [System.IO.File]::Create((Join-Path $buildDir 'icon.ico'))
$ico.Save($stream)
$stream.Close()
$ico.Dispose()
$icon.Dispose()

Write-Host '图标已生成：resources/tray.png、resources/icon.png、build/icon.png、build/icon.ico'
