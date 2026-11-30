import { readFile } from "node:fs/promises";

function fail(message) {
  throw new Error(message);
}

async function readText(path) {
  return readFile(path, "utf8");
}

async function readJson(path) {
  return JSON.parse(await readText(path));
}

async function checkUrl(url) {
  const response = await fetch(url, { method: "HEAD", redirect: "follow", signal: AbortSignal.timeout(15000) });
  if (!response.ok) fail(`${url} returned ${response.status}.`);
}

const source = await readJson("content-source.json");
const publicHtmlFiles = [
  "index.html",
  "home/index.html",
  "team/index.html",
  "publication/index.html",
  "presentation/index.html",
  "activity/index.html",
  "daily/index.html",
  "upload-seminar/index.html",
  "edit-seminar/index.html",
  "edit-publication/index.html",
  "edit-team/index.html"
];

if (source.schemaVersion !== 1) fail("content-source.json schemaVersion must be 1.");
if (source.repository !== "vie-group/vie-group-content") {
  fail("content-source.json repository must be vie-group/vie-group-content.");
}
for (const key of ["rawBaseUrl", "dataBaseUrl", "assetBaseUrl", "rssUrl"]) {
  if (!String(source[key] || "").startsWith("https://vie-group.github.io/vie-group-content/")) {
    fail(`content-source.json ${key} must use https://vie-group.github.io/vie-group-content/.`);
  }
}

const presentation = await readText("presentation/index.html");
if (!presentation.includes("/static/js/presentation-content.js")) {
  fail("presentation/index.html must load /static/js/presentation-content.js.");
}
if (!presentation.includes("/static/js/seminar-manage-links.js")) {
  fail("presentation/index.html must load /static/js/seminar-manage-links.js.");
}
if (!presentation.includes('id="content-seminar-rows"')) {
  fail("presentation/index.html must include #content-seminar-rows.");
}
if ((presentation.match(/<tr\b/gi) || []).length > 0) {
  fail("presentation/index.html must not contain static seminar rows.");
}

const presentationScript = await readText("static/js/presentation-content.js");
if (!presentationScript.includes("hasManageFlag()")) {
  fail("presentation-content.js must gate row edit links behind the manage flag.");
}
if (!presentationScript.includes('link.href = "/edit-seminar/?" + params.toString();')) {
  fail("presentation-content.js must link seminar rows to /edit-seminar/ with query parameters.");
}

const manageScript = await readText("static/js/seminar-manage-links.js");
if (!manageScript.includes('var manageParam = "manage";')) {
  fail("seminar-manage-links.js must use the manage query flag.");
}
if (!manageScript.includes("seminar-manage-enabled")) {
  fail("seminar-manage-links.js must enable hidden seminar management links.");
}
if (!manageScript.includes("[data-seminar-manage], [data-content-manage]")) {
  fail("seminar-manage-links.js must reveal generic content management links.");
}
if (!manageScript.includes('"/edit-team": true')) {
  fail("seminar-manage-links.js must preserve manage=1 on edit-team links.");
}

for (const file of publicHtmlFiles) {
  const html = await readText(file);
  if (html.includes('href="/upload-seminar"')) {
    if (!html.includes("/static/js/seminar-manage-links.js")) {
      fail(`${file} must load /static/js/seminar-manage-links.js when it links to upload-seminar.`);
    }
    if (!html.includes("data-seminar-manage")) {
      fail(`${file} must hide upload-seminar links behind data-seminar-manage.`);
    }
  }
}

const uploadScript = await readText("static/js/upload-seminar.js");
for (const page of ["upload-seminar", "edit-seminar", "edit-publication", "edit-team"]) {
  const html = await readText(`${page}/index.html`);
  const helperIndex = html.indexOf("/static/js/issue-language.js");
  if (helperIndex < 0 || helperIndex > html.indexOf(`/static/js/${page}.js`)) {
    fail(`${page}/index.html must load issue-language.js before its form script.`);
  }
}
if (!uploadScript.includes('var repoName = "vie-group-content";')) {
  fail("upload-seminar.js must open issues in vie-group-content.");
}

const editPage = await readText("edit-seminar/index.html");
if (!editPage.includes("/static/js/edit-seminar.js")) {
  fail("edit-seminar/index.html must load /static/js/edit-seminar.js.");
}

const editScript = await readText("static/js/edit-seminar.js");
if (!editScript.includes('var repoName = "vie-group-content";')) {
  fail("edit-seminar.js must open issues in vie-group-content.");
}
if (!editScript.includes('var issueLabel = "seminar-edit";')) {
  fail("edit-seminar.js must use the seminar-edit issue label.");
}

const teamPage = await readText("team/index.html");
if (!teamPage.includes("/static/js/team-content.js")) {
  fail("team/index.html must load /static/js/team-content.js.");
}
if (!teamPage.includes('id="content-team-sections"')) {
  fail("team/index.html must include #content-team-sections.");
}
if ((teamPage.match(/<td\b[^>]*text-align\s*:\s*center/gi) || []).length > 0) {
  fail("team/index.html must not contain static team member cells.");
}
if (!teamPage.includes('href="/edit-team"')) {
  fail("team/index.html must link to /edit-team.");
}
if (!teamPage.includes("data-content-manage")) {
  fail("team/index.html must hide edit-team behind data-content-manage.");
}

const teamContentScript = await readText("static/js/team-content.js");
if (!teamContentScript.includes('fetch(contentUrl("team.json", "dataBaseUrl")')) {
  fail("team-content.js must fetch team.json from the content repository.");
}
if (!teamContentScript.includes('link.href = "/edit-team/?" + params.toString();')) {
  fail("team-content.js must link team rows to /edit-team/ with query parameters.");
}

const teamEditPage = await readText("edit-team/index.html");
if (!teamEditPage.includes("/static/js/edit-team.js")) {
  fail("edit-team/index.html must load /static/js/edit-team.js.");
}
if (!teamEditPage.includes('id="team-drag-board"')) {
  fail("edit-team/index.html must include #team-drag-board for visual status editing.");
}
if (!teamEditPage.includes('id="team-mode-prompt"')) {
  fail("edit-team/index.html must prompt for add/edit team mode.");
}

const teamEditScript = await readText("static/js/edit-team.js");
if (!teamEditScript.includes('var repoName = "vie-group-content";')) {
  fail("edit-team.js must open issues in vie-group-content.");
}
if (!teamEditScript.includes('var issueLabel = "team-edit";')) {
  fail("edit-team.js must use the team-edit issue label.");
}
if (!teamEditScript.includes("selectRecordForTarget") || !teamEditScript.includes("data-team-drop-group")) {
  fail("edit-team.js must support drag-based team status editing.");
}
if (!teamEditScript.includes("Batch Changes") || !teamEditScript.includes("pendingChanges")) {
  fail("edit-team.js must support batch team status edits.");
}

const publicationPage = await readText("publication/index.html");
if (!publicationPage.includes("/static/js/publication-content.js")) {
  fail("publication/index.html must load /static/js/publication-content.js.");
}
if (!publicationPage.includes('id="content-publication-sections"')) {
  fail("publication/index.html must include #content-publication-sections.");
}
if ((publicationPage.match(/<li class="text"/g) || []).length > 0) {
  fail("publication/index.html must not contain static publication rows.");
}
if (!publicationPage.includes('href="/edit-publication"')) {
  fail("publication/index.html must link to /edit-publication.");
}
if (!publicationPage.includes("data-content-manage")) {
  fail("publication/index.html must hide edit-publication behind data-content-manage.");
}

const publicationContentScript = await readText("static/js/publication-content.js");
if (!publicationContentScript.includes('fetch(contentUrl("publications.json", "dataBaseUrl")')) {
  fail("publication-content.js must fetch publications.json from the content repository.");
}
if (!publicationContentScript.includes('link.href = "/edit-publication/?" + params.toString();')) {
  fail("publication-content.js must link publication rows to /edit-publication/ with query parameters.");
}

const publicationEditPage = await readText("edit-publication/index.html");
if (!publicationEditPage.includes("/static/js/edit-publication.js")) {
  fail("edit-publication/index.html must load /static/js/edit-publication.js.");
}

const publicationEditScript = await readText("static/js/edit-publication.js");
if (!publicationEditScript.includes('var repoName = "vie-group-content";')) {
  fail("edit-publication.js must open issues in vie-group-content.");
}
if (!publicationEditScript.includes('var issueLabel = "publication-edit";')) {
  fail("edit-publication.js must use the publication-edit issue label.");
}

for (const file of ["site.json", "news.json", "team.json", "publications.json", "seminars.json", "activities.json"]) {
  await checkUrl(`${source.dataBaseUrl}${file}`);
}
await checkUrl(source.rssUrl);

console.log("Site shell and content source configuration are valid.");
