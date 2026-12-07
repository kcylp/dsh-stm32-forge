# docx 排版：黑白、三级标题字号、A4 版面、页眉（文字 + 页码）。
#
# 不做任何 COM 调用——直接改 OOXML，因此可重复、可在 CI 里跑、不会卡在 Word 对话框上。
#
# 用法：
#   pwsh -NoProfile -File scripts/docx-typography.ps1 `
#        -In build/manual.docx -Out build/manual-styled.docx `
#        -HeaderText "STM32 Forge 使用手册 v1.0.0"

param(
  [Parameter(Mandatory = $true)][string]$In,
  [Parameter(Mandatory = $true)][string]$Out,
  [string]$HeaderText = "STM32 Forge 使用手册 v1.0.0"
)

$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.IO.Compression.FileSystem | Out-Null

$inPath = (Resolve-Path $In).Path
$outPath = [System.IO.Path]::GetFullPath((Join-Path (Get-Location) $Out))
$work = Join-Path ([System.IO.Path]::GetTempPath()) ("forge-docx-" + [guid]::NewGuid().ToString('N'))
New-Item -ItemType Directory -Force -Path $work | Out-Null

try {
  [System.IO.Compression.ZipFile]::ExtractToDirectory($inPath, $work)

  $stylesPath = Join-Path $work 'word/styles.xml'
  $docPath = Join-Path $work 'word/document.xml'
  $ctPath = Join-Path $work '[Content_Types].xml'
  $relsPath = Join-Path $work 'word/_rels/document.xml.rels'

  $styles = Get-Content $stylesPath -Raw -Encoding UTF8
  $doc = Get-Content $docPath -Raw -Encoding UTF8

  # ---------- 1. 每个样式：字体、字号、黑色、间距 ----------
  # 参数：styleId, 中文字体, 字号半磅, 加粗, 段前(twips), 段后, 是否段前分页, 是否与下段同页
  $plan = @(
    @{ id = 'Normal';        font = '宋体';     sz = 21;  bold = 0; before = 30;  after = 60;  brk = 0; keep = 0 },
    @{ id = 'BodyText';      font = '宋体';     sz = 21;  bold = 0; before = 30;  after = 60;  brk = 0; keep = 0 },
    @{ id = 'FirstParagraph';font = '宋体';     sz = 21;  bold = 0; before = 30;  after = 60;  brk = 0; keep = 0 },
    @{ id = 'Compact';       font = '宋体';     sz = 21;  bold = 0; before = 10;  after = 20;  brk = 0; keep = 0 },
    @{ id = 'Title';         font = '黑体';     sz = 52;  bold = 1; before = 0;   after = 120; brk = 0; keep = 1 },
    @{ id = 'Subtitle';      font = '宋体';     sz = 26;  bold = 0; before = 0;   after = 240; brk = 0; keep = 1 },
    @{ id = 'Heading1';      font = '黑体';     sz = 36;  bold = 1; before = 360; after = 180; brk = 0; keep = 1 },
    @{ id = 'Heading2';      font = '黑体';     sz = 28;  bold = 1; before = 220; after = 120; brk = 0; keep = 1 },
    @{ id = 'Heading3';      font = '黑体';     sz = 24;  bold = 1; before = 180; after = 90;  brk = 0; keep = 1 },
    @{ id = 'Heading4';      font = '黑体';     sz = 22;  bold = 1; before = 140; after = 60;  brk = 0; keep = 1 },
    @{ id = 'TOCHeading';    font = '黑体';     sz = 32;  bold = 1; before = 0;   after = 200; brk = 1; keep = 1 },
    @{ id = 'SourceCode';    font = 'Consolas'; sz = 17;  bold = 0; before = 60;  after = 60;  brk = 0; keep = 0 },
    @{ id = 'Table';         font = '宋体';     sz = 18;  bold = 0; before = 40;  after = 40;  brk = 0; keep = 0 }
  )

  foreach ($rule in $plan) {
    $pattern = '(?s)<w:style\b[^>]*w:styleId="' + [regex]::Escape($rule.id) + '"[^>]*>.*?</w:style>'
    if ($styles -notmatch $pattern) { continue }
    $block = [regex]::Match($styles, $pattern).Value
    $new = $block

    # 颜色：删掉所有 color（含 themeColor），统一插一个黑色
    $new = [regex]::Replace($new, '<w:color\b[^>]*/>', '')
    if ($new -match '</w:rPr>') {
      $new = $new -replace '</w:rPr>', '<w:color w:val="000000"/></w:rPr>'
    } else {
      $new = $new -replace '(<w:style\b[^>]*>)', '$1<w:rPr><w:color w:val="000000"/></w:rPr>'
    }

    # 字体：删掉现有 rFonts，插一个显式三平台字体
    $new = [regex]::Replace($new, '<w:rFonts\b[^>]*/>', '')
    $fonts = '<w:rFonts w:ascii="' + $rule.font + '" w:hAnsi="' + $rule.font + '" w:eastAsia="' + $rule.font + '" w:cs="' + $rule.font + '"/>'
    $new = $new -replace '<w:color w:val="000000"/>', ($fonts + '<w:color w:val="000000"/>')

    # 字号
    $new = [regex]::Replace($new, '<w:sz\b[^>]*/>', '')
    $new = [regex]::Replace($new, '<w:szCs\b[^>]*/>', '')
    $new = $new -replace '<w:color w:val="000000"/>', ('<w:sz w:val="' + $rule.sz + '"/><w:szCs w:val="' + $rule.sz + '"/><w:color w:val="000000"/>')

    # 加粗
    if ($rule.bold -eq 1) {
      if ($new -notmatch '<w:b/>') { $new = $new -replace '<w:sz w:val=', '<w:b/><w:sz w:val=' }
    }

    # 段落间距 / 分页 / 与下段同页
    $new = [regex]::Replace($new, '<w:spacing\b[^>]*/>', '')
    $spacing = '<w:spacing w:before="' + $rule.before + '" w:after="' + $rule.after + '" w:line="260" w:lineRule="auto"/>'
    if ($new -match '</w:pPr>') {
      $new = $new -replace '</w:pPr>', ($spacing + '</w:pPr>')
    } else {
      $new = $new -replace '(<w:style\b[^>]*>)', ('$1<w:pPr>' + $spacing + '</w:pPr>')
    }
    if ($rule.brk -eq 1 -and $new -notmatch '<w:pageBreakBefore/>') {
      $new = $new -replace '<w:spacing ', '<w:pageBreakBefore/><w:spacing '
    }
    if ($rule.keep -eq 1 -and $new -notmatch '<w:keepNext/>') {
      $new = $new -replace '<w:spacing ', '<w:keepNext/><w:spacing '
    }

    $styles = $styles.Replace($block, $new)
  }

  # 代码块：左侧黑色竖线 + 左缩进（黑白打印下也能一眼认出代码）
  $codePattern = '(?s)<w:style\b[^>]*w:styleId="SourceCode"[^>]*>.*?</w:style>'
  if ($styles -match $codePattern) {
    $codeBlock = [regex]::Match($styles, $codePattern).Value
    $withBorder = $codeBlock -replace '</w:pPr>', '<w:pBdr><w:left w:val="single" w:sz="12" w:space="6" w:color="000000"/></w:pBdr><w:ind w:left="227" w:right="114"/></w:pPr>'
    if ($withBorder -notmatch 'w:pBdr') {
      $withBorder = $codeBlock -replace '(<w:style\b[^>]*>)', '$1<w:pPr><w:pBdr><w:left w:val="single" w:sz="12" w:space="6" w:color="000000"/></w:pBdr><w:ind w:left="227" w:right="114"/></w:pPr>'
    }
    $styles = $styles.Replace($codeBlock, $withBorder)
  }

  # BLANKET：所有样式（含字符样式与未列入 plan 的）颜色一律归零为黑，并去掉底纹
  $styles = [regex]::Replace($styles, '<w:color\b[^>]*/>', '<w:color w:val="000000"/>')
  $styles = [regex]::Replace($styles, '<w:shd\b[^>]*/>', '')
  $doc = [regex]::Replace($doc, '<w:color\b[^>]*/>', '<w:color w:val="000000"/>')

  # ---------- 2. 正文段：行距 1.3，避免密不透风 ----------
  $styles = [regex]::Replace($styles, '<w:docDefaults>.*?</w:docDefaults>', {
    param($m)
    $block = $m.Value
    $block = [regex]::Replace($block, '<w:spacing\b[^>]*/>', '<w:spacing w:before="20" w:after="60" w:line="280" w:lineRule="auto"/>')
    $block = [regex]::Replace($block, '<w:color\b[^>]*/>', '<w:color w:val="000000"/>')
    $block
  })

  Set-Content -Path $stylesPath -Value $styles -Encoding UTF8 -NoNewline

  # ---------- 3. 页面与页眉引用 ----------
  $headerRelId = 'rIdHeaderForge'
  $twipsW = 11906; $twipsH = 16838
  $marTop = 1247; $marBottom = 1134; $marSide = 1134; $marHeader = 680; $marFooter = 680
  $textRight = $twipsW - 2 * $marSide   # 正文宽度（tab 位置是相对左页边距的）

  $sectPr = '<w:sectPr><w:headerReference w:type="default" r:id="' + $headerRelId + '"/>' +
            '<w:pgSz w:w="' + $twipsW + '" w:h="' + $twipsH + '"/>' +
            '<w:pgMar w:top="' + $marTop + '" w:right="' + $marSide + '" w:bottom="' + $marBottom + '" w:left="' + $marSide +
            '" w:header="' + $marHeader + '" w:footer="' + $marFooter + '" w:gutter="0"/>' +
            '<w:cols w:space="425"/><w:docGrid w:type="lines" w:linePitch="312"/></w:sectPr>'

  if ($doc -match '(?s)<w:sectPr\b.*?</w:sectPr>') {
    $doc = [regex]::Replace($doc, '(?s)<w:sectPr\b.*?</w:sectPr>', $sectPr, 'None', [TimeSpan]::FromSeconds(30))
  } else {
    $doc = $doc -replace '</w:body>', ($sectPr + '</w:body>')
  }
  Set-Content -Path $docPath -Value $doc -Encoding UTF8 -NoNewline

  # ---------- 4. 页眉部件 ----------
  $rpr = '<w:rPr><w:rFonts w:ascii="宋体" w:hAnsi="宋体" w:eastAsia="宋体"/><w:sz w:val="18"/><w:szCs w:val="18"/><w:color w:val="000000"/></w:rPr>'
  $headerXml = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' + "`r`n" +
    '<w:hdr xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">' +
    '<w:p><w:pPr><w:tabs><w:tab w:val="right" w:pos="' + $textRight + '"/></w:tabs>' +
    '<w:spacing w:before="0" w:after="0"/><w:rPr><w:rFonts w:ascii="宋体" w:hAnsi="宋体" w:eastAsia="宋体"/><w:sz w:val="18"/><w:color w:val="000000"/></w:rPr></w:pPr>' +
    '<w:r>' + $rpr + '<w:t xml:space="preserve">' + [System.Security.SecurityElement]::Escape($HeaderText) + '</w:t></w:r>' +
    '<w:r>' + $rpr + '<w:tab/></w:r>' +
    '<w:r>' + $rpr + '<w:t xml:space="preserve">第 </w:t></w:r>' +
    '<w:r>' + $rpr + '<w:fldChar w:fldCharType="begin"/></w:r>' +
    '<w:r>' + $rpr + '<w:instrText xml:space="preserve"> PAGE  \* MERGEFORMAT </w:instrText></w:r>' +
    '<w:r>' + $rpr + '<w:fldChar w:fldCharType="separate"/></w:r>' +
    '<w:r>' + $rpr + '<w:t>1</w:t></w:r>' +
    '<w:r>' + $rpr + '<w:fldChar w:fldCharType="end"/></w:r>' +
    '<w:r>' + $rpr + '<w:t xml:space="preserve"> 页</w:t></w:r>' +
    '</w:p></w:hdr>'
  Set-Content -Path (Join-Path $work 'word/header1.xml') -Value $headerXml -Encoding UTF8 -NoNewline

  # [Content_Types].xml
  $ct = Get-Content -LiteralPath $ctPath -Raw -Encoding UTF8
  if ($ct -notmatch 'header1\.xml') {
    $ct = $ct -replace '</Types>', '<Override PartName="/word/header1.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.header+xml"/></Types>'
    Set-Content -LiteralPath $ctPath -Value $ct -Encoding UTF8 -NoNewline
  }

  # document.xml.rels
  $rels = Get-Content $relsPath -Raw -Encoding UTF8
  if ($rels -notmatch $headerRelId) {
    $rels = $rels -replace '</Relationships>', ('<Relationship Id="' + $headerRelId + '" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/header" Target="header1.xml"/></Relationships>')
    Set-Content -Path $relsPath -Value $rels -Encoding UTF8 -NoNewline
  }

  # ---------- 5. 重新打包 ----------
  if (Test-Path $outPath) { Remove-Item $outPath -Force }
  New-Item -ItemType Directory -Force -Path (Split-Path $outPath) | Out-Null
  [System.IO.Compression.ZipFile]::CreateFromDirectory($work, $outPath, [System.IO.Compression.CompressionLevel]::Optimal, $false)
  "排版完成: $outPath (" + [math]::Round((Get-Item $outPath).Length / 1KB, 1) + " KB)"
}
finally {
  Remove-Item -Recurse -Force $work -ErrorAction SilentlyContinue
}
