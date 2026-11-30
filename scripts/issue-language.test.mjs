import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import vm from "node:vm";
import test from "node:test";

const jsRoot = new URL("../static/js/", import.meta.url);
const helper = await readFile(new URL("issue-language.js", jsRoot), "utf8");
const samples = [
  ["upload-seminar.js", "[Seminar]", "[组会]", "Date", "日期", "seminar-submission"],
  ["edit-seminar.js", "[Edit Seminar]", "[编辑组会]", "Original Seminar ID", "原始组会编号", "seminar-edit"],
  ["edit-publication.js", "[Edit Publication]", "[编辑论文]", "Original Publication ID", "原始论文编号", "publication-edit"],
  ["edit-team.js", "[Edit Team]", "[编辑团队]", "Name", "姓名", "team-edit"]
];
const data = {
  id: "2026-11-30-example", date: "2026-11-30", speaker: "Date", title: "How to edit",
  paperUrl: "https://arxiv.org/pdf/2603.07119", slidesUrl: "assets/seminars/2026/example/slides.pptx",
  imageUrl: "", codeUrl: "", videoUrl: "", abstract: "Title", tags: "IQA",
  year: "2026", type: "journal", authors: "Authors", venue: "Venue", note: "Note",
  pdfUrl: "https://arxiv.org/pdf/2603.07119", slideUrl: "", posterUrl: "",
  name: "Name", originalName: "Original Name", originalGroup: "current", targetGroup: "alumni",
  operation: "update", role: "", email: "name@example.org", degree: "MS", destination: "Destination",
  affiliation: "", address: "", profileUrl: ""
};

async function generator(filename, language = "en") {
  const selection = { language };
  const window = { VIELang: { get: () => selection.language } };
  const context = vm.createContext({ window, document: { addEventListener() {} }, URLSearchParams });
  vm.runInContext(helper, context, { filename: "issue-language.js" });
  const script = await readFile(new URL(filename, jsRoot), "utf8");
  // Expose the real private URL builder only inside this test context.
  assert.match(script, /\}\)\(\);\s*$/);
  vm.runInContext(script.replace(/\}\)\(\);\s*$/, "window.__buildIssueUrl = buildIssueUrl;\n})();"), context, {
    filename: fileURLToPath(new URL(filename, jsRoot))
  });
  return { build: window.__buildIssueUrl, selection };
}

function fields(body) {
  return Object.fromEntries([...body.matchAll(/^### (.+)\n([\s\S]*?)(?=^### |\s*$)/gm)].map((match) => [match[1], match[2].trim()]));
}

for (const [filename, englishPrefix, chinesePrefix, englishField, chineseField, label] of samples) {
  test(`${filename} follows the language at submission and preserves metadata`, async () => {
    const { build, selection } = await generator(filename);
    const english = new URL(build(data)).searchParams;
    assert.ok(english.get("title").startsWith(englishPrefix));
    assert.ok(english.get("body").includes(`### ${englishField}\n`));
    selection.language = "zh";
    const chinese = new URL(build(data)).searchParams;
    assert.ok(chinese.get("title").startsWith(chinesePrefix));
    assert.ok(chinese.get("body").includes(`### ${chineseField}\n`));
    assert.ok(chinese.get("body").startsWith("### " + (filename === "upload-seminar.js" ? "提交方法" : "编辑方法")));
    assert.equal(chinese.get("labels"), label);
    const enFields = fields(english.get("body"));
    const zhFields = fields(chinese.get("body"));
    for (const [en, zh] of [["Title", "标题"], ["Speaker", "报告人"], ["Name", "姓名"], ["Paper URL", "论文链接"], ["PDF URL", "PDF 链接"], ["Type", "类型"], ["Operation", "操作"], ["Target Group", "目标分组"]]) {
      if (en in enFields) assert.equal(zhFields[zh], enFields[en]);
    }
    assert.ok(!chinese.get("body").includes("Drag replacement"));
    selection.language = "en";
    assert.equal(new URL(build(data)).searchParams.get("body"), english.get("body"));
  });
}

test("Chinese team batch template preserves JSON keys and enum values", async () => {
  const { build } = await generator("edit-team.js", "zh");
  const changes = [{ operation: "update", originalGroup: "current", originalName: "李文静", targetGroup: "alumni", degree: "MS", year: "2026" }];
  const params = new URL(build(null, changes)).searchParams;
  assert.equal(params.get("title"), "[编辑团队] 批量更新 1 位成员");
  const body = fields(params.get("body"));
  assert.equal(body["操作"], "batch");
  assert.deepEqual(JSON.parse(body["批量变更"]), changes);
});
