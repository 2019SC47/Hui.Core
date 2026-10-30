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

# Icon.Save 写出的 ICO 头会声明超出文件实际长度的图像数据，打包工具读取时图标无效；
# 这里按 ICO 结构逐项写入 PNG 压缩的多尺寸条目。
function Save-BrandIcon([System.Drawing.Bitmap]$source, [string]$path) {
  $sizes = @(16, 32, 48, 256)
  $images = @()
  foreach ($size in $sizes) {
    $bitmap = New-Object System.Drawing.Bitmap($size, $size)
    $graphics = [System.Drawing.Graphics]::FromImage($bitmap)
    $graphics.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
    $graphics.DrawImage($source, 0, 0, $size, $size)
    $graphics.Dispose()
    $stream = New-Object System.IO.MemoryStream
    $bitmap.Save($stream, [System.Drawing.Imaging.ImageFormat]::Png)
    $images += , @($size, $stream.ToArray())
    $bitmap.Dispose()
    $stream.Dispose()
  }

  $iconStream = [System.IO.File]::Create($path)
  $writer = New-Object System.IO.BinaryWriter($iconStream)
  $writer.Write([UInt16]0)
  $writer.Write([UInt16]1)
  $writer.Write([UInt16]$images.Count)
  $offset = 6 + 16 * $images.Count
  foreach ($image in $images) {
    $size = $image[0]
    $bytes = $image[1]
    $dimension = if ($size -ge 256) { 0 } else { $size }
    $writer.Write([byte]$dimension)
    $writer.Write([byte]$dimension)
    $writer.Write([byte]0)
    $writer.Write([byte]0)
    $writer.Write([UInt16]1)
    $writer.Write([UInt16]32)
    $writer.Write([UInt32]$bytes.Length)
    $writer.Write([UInt32]$offset)
    $offset += $bytes.Length
  }
  foreach ($image in $images) {
    $writer.Write([byte[]]$image[1])
  }
  $writer.Flush()
  $writer.Close()
}

$tray = New-BrandBitmap 32
$tray.Save((Join-Path $resources 'tray.png'), [System.Drawing.Imaging.ImageFormat]::Png)
$tray.Dispose()

$icon = New-BrandBitmap 512
$icon.Save((Join-Path $resources 'icon.png'), [System.Drawing.Imaging.ImageFormat]::Png)
$icon.Save((Join-Path $buildDir 'icon.png'), [System.Drawing.Imaging.ImageFormat]::Png)
Save-BrandIcon $icon (Join-Path $buildDir 'icon.ico')
$icon.Dispose()

Write-Host '图标已生成：resources/tray.png、resources/icon.png、build/icon.png、build/icon.ico'
