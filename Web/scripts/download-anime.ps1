$wallpapers = @(
  @{ name = "bg-anime-sunset.jpg"; file = "1005374.jpg"; title = "夕暮微光" },
  @{ name = "bg-anime-railway.jpg"; file = "1307022.jpg"; title = "彼方铁道" },
  @{ name = "bg-anime-classroom.jpg"; file = "1397691544922.jpg"; title = "放课后教室" },
  @{ name = "bg-anime-city-view.jpg"; file = "1397691610941.jpg"; title = "天际回廊" },
  @{ name = "bg-anime-rain.jpg"; file = "1397700480474.jpg"; title = "雨后晴空" },
  @{ name = "bg-anime-night-sky.jpg"; file = "1397716997927.jpg"; title = "繁星之夜" },
  @{ name = "bg-anime-shrine.jpg"; file = "1397717273533.jpg"; title = "神社夕影" },
  @{ name = "bg-anime-cloud.jpg"; file = "1397822926255.jpg"; title = "风起云涌" },
  @{ name = "bg-anime-station.jpg"; file = "1437212783083.jpg"; title = "夏末站台" },
  @{ name = "bg-anime-summer-sea.jpg"; file = "1446264470612.jpg"; title = "盛夏海岸" },
  @{ name = "bg-anime-garden.jpg"; file = "1453663569229.jpg"; title = "绿野庭院" },
  @{ name = "bg-anime-cherry-blossom.jpg"; file = "177264.jpg"; title = "樱落坂道" },
  @{ name = "bg-anime-galaxy.jpg"; file = "177343.jpg"; title = "银河彼端" },
  @{ name = "bg-anime-town.jpg"; file = "332270.jpg"; title = "静谧小镇" },
  @{ name = "bg-anime-fantasy.jpg"; file = "411888.jpg"; title = "幻想之境" },
  @{ name = "bg-anime-water-city.png"; file = "1453663091539.png"; title = "水之都" },
  @{ name = "bg-anime-cloudy-sky.jpg"; file = "644011.jpg"; title = "晴空浮云" },
  @{ name = "bg-anime-dreamy-lake.jpg"; file = "653610.jpg"; title = "梦幻湖泊" },
  @{ name = "bg-anime-twilight.jpg"; file = "673526.jpg"; title = "暮色霞彩" }
)

$targetDir = "Web/public/assets/backgrounds"
if (!(Test-Path $targetDir)) {
    New-Item -ItemType Directory -Force -Path $targetDir
}

Write-Host "Starting batch download of high-resolution anime wallpapers..."
$success = 0

foreach ($item in $wallpapers) {
    $outPath = Join-Path $targetDir $item.name
    if ((Test-Path $outPath) -and ((Get-Item $outPath).Length -gt 10000)) {
        Write-Host "[SKIP] Already exists: $($item.name)"
        $success++
        continue
    }

    $url = "https://fastly.jsdelivr.net/gh/Asthetic/AnimeBackgrounds@master/$($item.file)"
    Write-Host "[DOWNLOADING] $($item.title) ($($item.name))..."
    & curl.exe -L -s -S --connect-timeout 8 --max-time 25 -o $outPath $url

    if ((Test-Path $outPath) -and ((Get-Item $outPath).Length -gt 10000)) {
        $sizeMB = [math]::Round((Get-Item $outPath).Length / 1MB, 2)
        Write-Host "[OK] $($item.name) saved ($sizeMB MB)"
        $success++
    } else {
        Write-Warning "[WARN] Failed or empty: $($item.name)"
    }
}

Write-Host "`nCompleted: $success / $($wallpapers.Count) wallpapers ready."
