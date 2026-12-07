# 在 docx 里把包含占位符的**整个段落**替换成给定 XML 片段（用于生成真目录）。
#
# 用法：pwsh -NoProfile -File scripts/replace-docx-placeholder.ps1 `
#        -Docx build/manual-styled.docx -Placeholder "@@TOC@@" -Fragment build/toc.xml

param(
  [Parameter(Mandatory = $true)][string]$Docx,
  [Parameter(Mandatory = $true)][string]$Placeholder,
  [Parameter(Mandatory = $true)][string]$Fragment
)

$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.IO.Compression.FileSystem | Out-Null

$docxPath = (Resolve-Path $Docx).Path
$fragmentXml = Get-Content -LiteralPath $Fragment -Raw -Encoding UTF8
$work = Join-Path ([System.IO.Path]::GetTempPath()) ("forge-toc-" + [guid]::NewGuid().ToString('N'))
New-Item -ItemType Directory -Force -Path $work | Out-Null

try {
  [System.IO.Compression.ZipFile]::ExtractToDirectory($docxPath, $work)
  $docPath = Join-Path $work 'word/document.xml'
  $doc = Get-Content -LiteralPath $docPath -Raw -Encoding UTF8

  $index = $doc.IndexOf($Placeholder)
  if ($index -lt 0) { throw "文档里没有占位符 $Placeholder" }

  # 向前找最近的段落起始（<w:p> 或 <w:p ...>），向后找最近的段落结束
  $start = -1
  foreach ($m in [regex]::Matches($doc.Substring(0, $index), '<w:p(\s[^>]*)?>')) {
    $start = $m.Index
  }
  if ($start -lt 0) { throw "占位符不在段落里" }
  $end = $doc.IndexOf('</w:p>', $index)
  if ($end -lt 0) { throw "没有找到段落结束标签" }
  $end += '</w:p>'.Length

  $old = $doc.Substring($start, $end - $start)
  $doc = $doc.Remove($start, $end - $start).Insert($start, $fragmentXml)

  Set-Content -LiteralPath $docPath -Value $doc -Encoding UTF8 -NoNewline

  $outPath = $docxPath
  if (Test-Path $outPath) { Remove-Item $outPath -Force }
  [System.IO.Compression.ZipFile]::CreateFromDirectory($work, $outPath, [System.IO.Compression.CompressionLevel]::Optimal, $false)
  "占位段落已替换（原段落 " + $old.Length + " 字节 → 目录 " + $fragmentXml.Length + " 字节）"
}
finally {
  Remove-Item -Recurse -Force $work -ErrorAction SilentlyContinue
}
