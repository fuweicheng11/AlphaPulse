/**
 * PPT 导出 —— 纯前端生成真实数据 PPT
 *
 * 调用后端所有 API 获取实时数据，生成包含以下内容的 PPT：
 *   1. 封面：标题 + 日期
 *   2. 大盘总览：涨跌家数、均价、成交额
 *   3. 涨幅榜 Top 10
 *   4. 跌幅榜 Top 10
 *   5. 模型看涨 Top 10（含置信度）
 *   6. 宏观概览：regime + takeaways
 *   7. 尾页
 */
import { fetchAllForPptx } from "@/api/client";

function pct(v: number | null | undefined, digits = 2): string {
  if (v == null || Number.isNaN(v)) return "—";
  return `${v >= 0 ? "+" : ""}${v.toFixed(digits)}%`;
}

function price(v: number | null | undefined): string {
  if (v == null || Number.isNaN(v)) return "—";
  return v.toFixed(2);
}

function amount(v: number | null | undefined): string {
  if (v == null || Number.isNaN(v)) return "—";
  const yi = v / 1e8;
  return yi >= 1 ? `${yi.toFixed(2)}亿` : `${(v / 1e4).toFixed(1)}万`;
}

function xmlEscape(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function slide(
  title: string,
  bullets: string[],
  opts?: { subtitle?: string; bg?: string; color?: string },
): string {
  const bg = opts?.bg ?? "000000";
  const color = opts?.color ?? "FFFFFF";
  const bulletXml = bullets
    .map(
      (b) =>
        `<a:p xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"><a:r><a:rPr lang="zh-CN" sz="1400" dirty="0" solidFill="${color}"/><a:t>${xmlEscape(b)}</a:t></a:r></a:p>`,
    )
    .join("");

  const titleSize = opts?.subtitle ? "2800" : "2400";
  const titleY = opts?.subtitle ? "600000" : "800000";

  return `
  <p:sld xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main">
    <p:cSld>
      <p:bg><p:bgRef idx="1001"><a:srgbFill val="${bg}"/></p:bgRef></p:bg>
      <p:spTree>
        <p:nvGrpSpPr><p:cNvPr id="1" name="bg"/><p:cNvGrpSpPr/></p:nvGrpSpPr>
        <p:grpSpPr/>
        <p:sp>
          <p:nvSpPr><p:cNvPr id="2" name="title"/><p:cNvSpPr><a:spLocks noGrp="1"/></p:cNvSpPr></p:nvSpPr>
          <p:spPr><a:xfrm><a:off x="600000" y="${titleY}"/><a:ext cx="8200000" cy="1200000"/></a:xfrm></p:spPr>
          <p:txBody><a:bodyPr/><a:lstStyle/>
            <a:p xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"><a:r><a:rPr lang="zh-CN" b="1" sz="${titleSize}" dirty="0" solidFill="${color}"/><a:t>${xmlEscape(title)}</a:t></a:r></a:p>
          </p:txBody>
        </p:sp>
        ${opts?.subtitle ? `
        <p:sp>
          <p:nvSpPr><p:cNvPr id="3" name="subtitle"/><p:cNvSpPr><a:spLocks noGrp="1"/></p:cNvSpPr></p:nvSpPr>
          <p:spPr><a:xfrm><a:off x="600000" y="1000000"/><a:ext cx="8200000" cy="600000"/></a:xfrm></p:spPr>
          <p:txBody><a:bodyPr/><a:lstStyle/>
            <a:p xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"><a:r><a:rPr lang="zh-CN" sz="1200" italic="1" dirty="0" solidFill="AAAAAA"/><a:t>${xmlEscape(opts.subtitle)}</a:t></a:r></a:p>
          </p:txBody>
        </p:sp>` : ""}
        <p:sp>
          <p:nvSpPr><p:cNvPr id="4" name="body"/><p:cNvSpPr><a:spLocks noGrp="1"/></p:cNvSpPr></p:nvSpPr>
          <p:spPr><a:xfrm><a:off x="600000" y="1800000"/><a:ext cx="8200000" cy="5000000"/></a:xfrm></p:spPr>
          <p:txBody><a:bodyPr/><a:lstStyle/>
            ${bulletXml}
          </p:txBody>
        </p:sp>
      </p:spTree>
    </p:cSld>
  </p:sld>`;
}

function downloadBlob(content: Blob, mimeType: string, filename: string) {
  const url = URL.createObjectURL(content);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  setTimeout(() => {
    URL.revokeObjectURL(url);
    a.remove();
  }, 1000);
}

export async function generatePptx(): Promise<string> {
  // 1. 调用后端所有 API 获取实时数据
  const fetched = await fetchAllForPptx();

  // 2. 构建幻灯片
  const slides: string[] = [];
  const { tradeDate: date, gainers, losers, picks, breadth, dashboard, macro } = fetched;

  // Slide 1: 封面
  slides.push(slide("AlphaPulse 市场日报", [date, "AI 驱动 · 实时数据 · 深度分析"], {
    bg: "000000", color: "FFFFFF",
  }));

  // Slide 2: 大盘总览
  const upCount = breadth?.up_count ?? dashboard?.up_count;
  const downCount = breadth?.down_count ?? dashboard?.down_count;
  const avgPctVal = breadth?.avg_pct_chg ?? null;
  const amountVal = breadth?.total_amount_yi ?? null;

  const kpiBullets: string[] = [];
  if (upCount != null) kpiBullets.push(`上涨家数：${upCount}`);
  if (downCount != null) kpiBullets.push(`下跌家数：${downCount}`);
  if (avgPctVal != null) kpiBullets.push(`今日均价：${pct(avgPctVal)}`);
  if (amountVal != null) kpiBullets.push(`成交额：${amountVal.toFixed(0)}亿`);
  kpiBullets.push(`数据日期：${date}`);
  slides.push(slide("大盘总览", kpiBullets, { bg: "000000", color: "FFFFFF" }));

  // Slide 3: 涨幅榜
  if (gainers.length > 0) {
    const lines = gainers.slice(0, 10).map((g, i) =>
      `${String(i + 1).padStart(2, "0")}. ${g.name}（${g.code}）  ¥${price(g.close)}  ${pct(g.pct_chg)}  ${amount(g.amount)}`
    );
    slides.push(slide(`涨幅 Top ${Math.min(10, gainers.length)}`, lines, { bg: "000000", color: "FFFFFF" }));
  }

  // Slide 4: 跌幅榜
  if (losers.length > 0) {
    const lines = losers.slice(0, 10).map((l, i) =>
      `${String(i + 1).padStart(2, "0")}. ${l.name}（${l.code}）  ¥${price(l.close)}  ${pct(l.pct_chg)}  ${amount(l.amount)}`
    );
    slides.push(slide(`跌幅 Top ${Math.min(10, losers.length)}`, lines, { bg: "1A0000", color: "FFFFFF" }));
  }

  // Slide 5: 模型看涨
  if (picks.length > 0) {
    const lines = picks.slice(0, 10).map((p, i) => {
      const conf = p.confidence != null ? `${Math.round(p.confidence * 100)}%` : "—";
      return `${String(i + 1).padStart(2, "0")}. ${p.name}（${p.code}）  ¥${price(p.close)}  ${pct(p.pct_chg)}  置信度 ${conf}`;
    });
    slides.push(slide(`模型看涨 Top ${Math.min(10, picks.length)}`, lines, { bg: "000A00", color: "FFFFFF" }));
  }

  // Slide 6: 宏观概览
  if (macro) {
    const macroBullets: string[] = [];
    if (macro.regime) {
      const r = macro.regime;
      macroBullets.push(`市场状态：${r.regime_label}（分数 ${(r.regime_score * 100).toFixed(0)}）`);
      macroBullets.push(`政策倾向：${r.policy_bias}`);
      macroBullets.push(`增长：${r.growth_state} / 通胀：${r.inflation_state} / 流动性：${r.liquidity_state}`);
      if (r.headline) {
        macroBullets.push("");
        macroBullets.push(r.headline);
      }
    }
    if (macro.takeaways && macro.takeaways.length > 0) {
      macroBullets.push("");
      macroBullets.push("今日要点：");
      macro.takeaways.forEach((t: string, i: number) => macroBullets.push(`${i + 1}. ${t}`));
    }
    slides.push(slide("宏观概览", macroBullets, { bg: "000000", color: "FFFFFF", subtitle: `AlphaPulse Macro · ${date}` }));
  }

  // Slide 7: 尾页
  slides.push(slide("AlphaPulse", ["", "AI 驱动的量化市场分析", "", `数据日期：${date}`, "hs300 · 实时 · 可视化"], {
    bg: "000000", color: "FFFFFF",
  }));

  // 3. 组装 PPT XML
  const slidesXml = slides.join("");
  const slideCount = slides.length;

  // 4. 打 ZIP 包
  const [JSZip] = await Promise.all([import("jszip")]).then(([m]) => [m.default]) as [typeof import("jszip")["default"]];
  const zip = new JSZip();

  // [Content_Types].xml
  zip.file("[Content_Types].xml", `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/ppt/presentation.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.presentation.main+xml"/>
  <Override PartName="/ppt/slides/slide1.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.slide+xml"/>
  <Override PartName="/ppt/slideLayouts/slideLayout1.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.slideLayout+xml"/>
  <Override PartName="/ppt/slideMasters/slideMaster1.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.slideMaster+xml"/>
  <Override PartName="/ppt/theme/theme1.xml" ContentType="application/vnd.openxmlformats-officedocument.theme+xml"/>
  <Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/>
  <Override PartName="/docProps/app.xml" ContentType="application/vnd.openxmlformats-officedocument.extended-properties+xml"/>
</Types>`);

  // _rels/.rels
  zip.folder("_rels")!.file(".rels", `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="ppt/presentation.xml"/>
  <Relationship Id="rId2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/>
  <Relationship Id="rId3" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/extended-properties" Target="docProps/app.xml"/>
</Relationships>`);

  // docProps
  const now = new Date().toISOString().replace(/\.\d{3}Z$/, "");
  zip.folder("docProps")!.file("core.xml", `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties"
  xmlns:dc="http://purl.org/dc/elements/1.1/"
  xmlns:dcterms="http://purl.org/dc/terms/"
  xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance">
  <dc:title>AlphaPulse 市场日报</dc:title>
  <dc:subject>AlphaPulse Stock Market Analysis</dc:subject>
  <dc:creator>AlphaPulse AI</dc:creator>
  <cp:lastModifiedBy>AlphaPulse</cp:lastModifiedBy>
  <cp:revision>1</cp:revision>
  <dcterms:created xsi:type="dcterms:W3CDTF">${now}</dcterms:created>
  <dcterms:modified xsi:type="dcterms:W3CDTF">${now}</dcterms:modified>
</cp:coreProperties>`);
  zip.folder("docProps")!.file("app.xml", `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Properties xmlns="http://schemas.openxmlformats.org/officeDocument/2006/extended-properties">
  <Application>AlphaPulse</Application>
  <PresentationFormat>On-screen Show (16:9)</PresentationFormat>
  <Slides>${slideCount}</Slides>
</Properties>`);

  // ppt/presentation.xml
  const slideIds = Array.from({ length: slideCount }, (_, i) =>
    `<p:sldId id="${256 + i}" r:id="rId${i + 1}"/>`
  ).join("\n    ");
  const slideRels = Array.from({ length: slideCount }, (_, i) =>
    `<Relationship Id="rId${i + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slide" Target="slides/slide${i + 1}.xml"/>`
  ).join("\n    ");

  zip.folder("ppt")!.file("presentation.xml", `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<p:presentation xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"
  xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main"
  xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
  <p:sldMasterIdLst>
    <p:sldMasterId id="2147483648" r:id="rId1"/>
  </p:sldMasterIdLst>
  <p:sldIdLst>
    ${slideIds}
  </p:sldIdLst>
  <p:sldSz cx="12192000" cy="6858000" type="screen16x9"/>
  <p:notesSz cx="6858000" cy="9144000"/>
</p:presentation>`);

  // ppt/_rels/presentation.xml.rels
  zip.folder("ppt")!.folder("_rels")!.file("presentation.xml.rels", `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  ${slideRels}
  <Relationship Id="rId${slideCount + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slideMaster" Target="slideMasters/slideMaster1.xml"/>
  <Relationship Id="rId${slideCount + 2}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/theme" Target="theme/theme1.xml"/>
</Relationships>`);

  // ppt/slides/
  const slidesFolder = zip.folder("ppt")!.folder("slides")!;
  const slidesRelsFolder = slidesFolder.folder("_rels")!;
  const slideXmlParts = slidesXml
    .split(/<p:sld>/)
    .filter((s) => s.includes("</p:sld>"))
    .map((s) => `<p:sld>${s.replace(/<\/p:sld>\s*$/, "")}</p:sld>`);

  slideXmlParts.forEach((sXml, i) => {
    slidesFolder.file(`slide${i + 1}.xml`, sXml);
    slidesRelsFolder.file(`slide${i + 1}.xml.rels`, `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slideLayout" Target="../slideLayouts/slideLayout1.xml"/>
</Relationships>`);
  });

  // ppt/slideLayouts/
  zip.folder("ppt")!.folder("slideLayouts")!.file("slideLayout1.xml", `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<p:sldLayout xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"
  xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main"
  xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"
  type="blank" preserve="1">
  <p:cSld name="Blank"/>
  <p:clrMapOvr><a:masterColorMapping/></p:clrMapOvr>
</p:sldLayout>`);
  zip.folder("ppt")!.folder("slideLayouts")!.folder("_rels")!.file("slideLayout1.xml.rels", `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slideMaster" Target="../slideMasters/slideMaster1.xml"/>
</Relationships>`);

  // ppt/slideMasters/
  zip.folder("ppt")!.folder("slideMasters")!.file("slideMaster1.xml", `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<p:sld xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main">
  <p:cSld><p:bg><p:bgRef idx="1001"><a:srgbFill val="000000"/></p:bgRef></p:bg>
  <p:spTree><p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/></p:nvGrpSpPr><p:grpSpPr/></p:spTree></p:cSld>
  <p:clrMap><a:dk1><a:srgbClr val="000000"/></a:dk1><a:lt1><a:srgbClr val="FFFFFF"/></a:lt1><a:dk2><a:srgbClr val="000000"/></a:dk2><a:lt2><a:srgbClr val="FFFFFF"/></a:lt2><a:accent1><a:srgbClr val="3B82F6"/></a:accent1><a:accent2><a:srgbClr val="3B82F6"/></a:accent2><a:accent3><a:srgbClr val="3B82F6"/></a:accent3><a:accent4><a:srgbClr val="3B82F6"/></a:accent4><a:accent5><a:srgbClr val="3B82F6"/></a:accent5><a:accent6><a:srgbClr val="3B82F6"/></a:accent6><a:hlink><a:srgbClr val="3B82F6"/></a:hlink><a:folHlink><a:srgbClr val="808080"/></a:folHlink></p:clrMap>
  <p:clrMapOvr><a:masterColorMapping/></p:clrMapOvr>
</p:sld>`);
  zip.folder("ppt")!.folder("slideMasters")!.folder("_rels")!.file("slideMaster1.xml.rels", `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slideLayout" Target="../slideLayouts/slideLayout1.xml"/>
  <Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/theme" Target="../theme/theme1.xml"/>
</Relationships>`);

  // ppt/theme/theme1.xml
  zip.folder("ppt")!.folder("theme")!.file("theme1.xml", `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<a:theme xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" name="AlphaPulse">
  <a:themeElements>
    <a:clrScheme name="Dark">
      <a:dk1><a:srgbClr val="000000"/></a:dk1><a:lt1><a:srgbClr val="FFFFFF"/></a:lt1>
      <a:dk2><a:srgbClr val="000000"/></a:dk2><a:lt2><a:srgbClr val="FFFFFF"/></a:lt2>
      <a:accent1><a:srgbClr val="3B82F6"/></a:accent1><a:accent2><a:srgbClr val="3B82F6"/></a:accent2>
      <a:accent3><a:srgbClr val="3B82F6"/></a:accent3><a:accent4><a:srgbClr val="3B82F6"/></a:accent4>
      <a:accent5><a:srgbClr val="3B82F6"/></a:accent5><a:accent6><a:srgbClr val="3B82F6"/></a:accent6>
      <a:hlink><a:srgbClr val="3B82F6"/></a:hlink><a:folHlink><a:srgbClr val="808080"/></a:folHlink>
    </a:clrScheme>
    <a:fontScheme name="AlphaPulse">
      <a:majorFont><a:latin typeface="Arial"/><a:ea typeface="Microsoft YaHei"/><a:cs typeface=""/></a:majorFont>
      <a:minorFont><a:latin typeface="Arial"/><a:ea typeface="Microsoft YaHei"/><a:cs typeface=""/></a:minorFont>
    </a:fontScheme>
    <a:fmtScheme name="Office">
      <a:fillStyleLst><a:solidFill><a:schemeClr val="phClr"/></a:solidFill><a:solidFill><a:schemeClr val="phClr"/></a:solidFill><a:solidFill><a:schemeClr val="phClr"/></a:solidFill></a:fillStyleLst>
      <a:lnStyleLst><a:ln w="6350"><a:solidFill><a:schemeClr val="phClr"/></a:solidFill></a:ln><a:ln w="6350"><a:solidFill><a:schemeClr val="phClr"/></a:solidFill></a:ln><a:ln w="6350"><a:solidFill><a:schemeClr val="phClr"/></a:solidFill></a:ln></a:lnStyleLst>
      <a:effectStyleLst><a:effectStyle><a:effectLst/></a:effectStyle><a:effectStyle><a:effectLst/></a:effectStyle><a:effectStyle><a:effectLst/></a:effectStyle></a:effectStyleLst>
      <a:bgFillStyleLst><a:solidFill><a:schemeClr val="phClr"/></a:solidFill><a:solidFill><a:schemeClr val="phClr"/></a:solidFill><a:solidFill><a:schemeClr val="phClr"/></a:solidFill></a:bgFillStyleLst>
    </a:fmtScheme>
  </a:themeElements>
</a:theme>`);

  // 5. 打包下载
  const zipBlob = await zip.generateAsync({
    type: "blob",
    mimeType: "application/vnd.openxmlformats-officedocument.presentationml.presentation",
    compression: "DEFLATE",
  });

  const filename = `AlphaPulse-${date}.pptx`;
  downloadBlob(zipBlob, "application/vnd.openxmlformats-officedocument.presentationml.presentation", filename);
  return filename;
}
