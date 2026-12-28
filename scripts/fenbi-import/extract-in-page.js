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
    const sections = [...ti.querySelectorAll(".result-common-section")].map(s => ({
      label: clean((s.querySelector(".solution-title") || {}).innerText || ""),
      content: clean((s.querySelector(".content") || {}).innerText || ""),
    }));
    const find = (name) => (sections.find(s => s.label === name) || {}).content || "";
    const analysis = find("解析");
    const source = find("来源") || find("题目来源");
    const kp = [...ti.querySelectorAll(".solution-keypoint-item-name")].map(e => clean(e.innerText)).filter(Boolean);
    out.push({ no, type, stem, stemImgs, options, answer, rate, analysis, source, kp,
      material: curMaterial ? { text: curMaterial.text, imgs: curMaterial.imgs, gi: curMaterial.gi } : null });
  }

  window.__QB = JSON.stringify(out);
  return { count: out.length, len: window.__QB.length };
})()
