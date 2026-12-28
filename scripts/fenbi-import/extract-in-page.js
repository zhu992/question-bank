(() => {
  const clean = (s) => (s || "")
    .replace(/\u00a0/g, " ")
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();

  const imgUrls = (el) => [...el.querySelectorAll("img")]
    .map(i => i.getAttribute("src") || "")
    .filter(u => u && !u.startsWith("data:"));

  const nodes = [...document.querySelectorAll("app-ti, app-materials")];
  let curMaterial = null;
  let gi = -1;
  const out = [];

  for (const node of nodes) {
    if (node.tagName.toLowerCase() === "app-materials") {
      const box = node.querySelector(".materials-container") || node;
      curMaterial = { text: clean(box.innerText).replace(/^材料\s*\n+/, ""), imgs: imgUrls(box), gi: ++gi };
      continue;
    }
    const ti = node;
    const no = clean((ti.querySelector(".title-index") || {}).innerText || "").replace(/\.$/, "");
    const type = clean((ti.querySelector(".title-type-name") || {}).innerText || "");
    const stemEl = ti.querySelector("app-format-html");
    const stem = clean(stemEl ? stemEl.innerText : "");
    const stemImgs = stemEl ? imgUrls(stemEl) : [];
    const options = [...ti.querySelectorAll(".choice-radio")].map((r, i) => ({
      key: String.fromCharCode(65 + i),
      text: clean((r.querySelector(".input-text") || {}).innerText || ""),
      imgs: imgUrls(r),
    }));
    const answer = clean((ti.querySelector(".correct-answer") || {}).innerText || "").replace(/\s+/g, "");
    const rate = clean((ti.querySelector(".correct-rate") || {}).innerText || "").replace(/\s+/g, "");
    // 解析里常夹着公式 / 示意图，按出现顺序拆成「文字 / 图片」片段，才能原位还原
    const segmentsOf = (el) => {
      const segs = [];
      const walk = (n) => {
        if (n.nodeType === 3) {
          segs.push({ t: "text", s: n.textContent });
          return;
        }
        if (n.nodeType !== 1) return;
        if (n.tagName === "IMG") {
          const src = n.getAttribute("src") || "";
          if (src && !src.startsWith("data:")) segs.push({ t: "img", s: src });
          return;
        }
        const block = /^(P|DIV|LI|TR|H[1-6]|SECTION|UL|OL)$/.test(n.tagName);
        for (const c of n.childNodes) walk(c);
        if (block) segs.push({ t: "br" });
      };
      if (el) walk(el);
      // 合并连续文字、去掉空段
      const merged = [];
      for (const s0 of segs) {
        const last = merged[merged.length - 1];
        if (s0.t === "br") {
          if (last && last.t === "text" && !last.s.endsWith("\n")) last.s += "\n";
          continue;
        }
        if (s0.t === "text") {
          if (last && last.t === "text") last.s += s0.s;
          else merged.push({ t: "text", s: s0.s });
        } else merged.push(s0);
      }
      return merged
        .map(x => x.t === "img" ? { img: x.s } : { text: clean(x.s) })
        .filter(x => (x.img ? true : !!x.text));
    };

    const sections = [...ti.querySelectorAll(".result-common-section")].map(s => {
      const c = s.querySelector(".content");
      return {
        label: clean((s.querySelector(".solution-title") || {}).innerText || ""),
        content: clean(c ? c.innerText : ""),
        segs: c ? segmentsOf(c) : [],
      };
    });
    const sec = (name) => sections.find(s => s.label === name) || {};
    const analysis = sec("解析").content || "";
    const analysisSegs = sec("解析").segs || [];
    const source = sec("来源").content || sec("题目来源").content || "";
    const kp = [...ti.querySelectorAll(".solution-keypoint-item-name")].map(e => clean(e.innerText)).filter(Boolean);
    out.push({ no, type, stem, stemImgs, options, answer, rate, analysis, analysisSegs, source, kp,
      material: curMaterial ? { text: curMaterial.text, imgs: curMaterial.imgs, gi: curMaterial.gi } : null });
  }

  window.__QB = JSON.stringify(out);
  return { count: out.length, len: window.__QB.length };
})()
