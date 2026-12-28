/*
 * Збирає демо-версію з робочої адмінки ../crm/admin:   node tools/build.mjs
 *   1) копіює код адмінки (index.html — з підключеним demo.js і без перемикача сайтів, див. ONE_SITE), 2) пише тестові дані й фото (tools/data.mjs),
 *   3) збирає тестовий магазин у mahazyn/ (потрібен Google Chrome: генератор працює з DOM), 4) складає demo-files.json.
 * Робочої адмінки й справжніх даних не чіпає: звідти лише читає.
 */
import { copyFileSync, cpSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { make, images, samples } from "./data.mjs";

const OUT = join(dirname(fileURLToPath(import.meta.url)), ".."), CRM = join(OUT, "../crm"), SRC = join(CRM, "admin");
const json = (p) => JSON.parse(readFileSync(p, "utf8")), dump = (o) => JSON.stringify(o, null, 1) + "\n";
const write = (p, body) => { mkdirSync(dirname(join(OUT, p)), { recursive: true }); writeFileSync(join(OUT, p), body); };

/* ---------- 1. код ---------- */
for (const f of readdirSync(SRC)) if (f.endsWith(".js") || ["components.json", "starter.json", "kinds.json", "designs.json", "ig-words.json"].includes(f)) copyFileSync(join(SRC, f), join(OUT, f));
cpSync(join(SRC, "icons"), join(OUT, "icons"), { recursive: true });
const ROBOTS = '<meta name="robots" content="noindex, nofollow">', page = readFileSync(join(SRC, "index.html"), "utf8");
if (page.split(ROBOTS).length !== 2) throw new Error("index.html адмінки змінився: немає місця для demo.js");
/* У демо сайт один: перемикача, екрана «Сайти» й згадок про інші сайти відвідувач не бачить. Робоча адмінка їх має.
 * [файл, що знайти, на що замінити]. Знайшлося не рівно раз — адмінка змінилась: виправ зразок тут, а не прибирай перевірку. */
const ONE_SITE = [
	["index.html", /<button class="site-switch" data-act="sites-menu" title="[^"]*">(.*?)\$\{ic\("chevD", "i-sm chev"\)\}<\/button>/g, '<div class="site-switch">$1</div>'],
	["index.html", /\n\t+else if \(p\[0\] === "sites"\) \{.*\}(?=\n)/g, ""], // #/sites, #/sites/new, #/sites/add → «Сторінку не знайдено»
	["index.html", /\n\t+\$\{on \? `<p [^\n]*<a href="#\/sites">Сайти<\/a>\.<\/p>` : ""\}(?=\n)/g, ""], // Налаштування → Сховище і GitHub
	["sizes.js", / У кожного сайту свої розміри\./g, ""],
];
const oneSite = (file, text) => ONE_SITE.filter(([f]) => f === file).reduce((t, [, find, to]) => {
	if ([...t.matchAll(find)].length !== 1) throw new Error(`${file} адмінки змінився: не прибрати згадку про інші сайти (${find})`);
	return t.replace(find, to);
}, text);
write("sizes.js", oneSite("sizes.js", readFileSync(join(SRC, "sizes.js"), "utf8")));
write("index.html", oneSite("index.html", page).replace(ROBOTS, `${ROBOTS}
<meta http-equiv="Content-Security-Policy" content="connect-src 'self' blob: data:; form-action 'none'">
<link rel="stylesheet" href="demo.css">
<script src="demo.js" data-page="admin"></script>`));

/* ---------- 2. дані й фото ---------- */
const sharp = createRequire(join(CRM, "package.json"))("sharp");
rmSync(join(OUT, "media"), { recursive: true, force: true });
rmSync(join(OUT, "revisions"), { recursive: true, force: true });
mkdirSync(join(OUT, "media"), { recursive: true });
const media = [];
for (const [name, svg, alt] of images()) {
	const one = async (file, size) => {
		const img = sharp(Buffer.from(svg));
		const { data, info } = await (size ? img.resize({ width: size, height: size, fit: "inside" }) : img).webp({ quality: 82 }).toBuffer({ resolveWithObject: true });
		write(`media/${file}`, data);
		return { src: `media/${file}`, width: info.width, height: info.height, size: data.length };
	};
	const main = await one(`${name}.webp`), md = await one(`${name}-800.webp`, 800), sm = await one(`${name}-300.webp`, 300);
	media.push({ id: `TEST-M${media.length + 1}`, filename: `${name}.webp`, alt, created: "2026-12-01T09:00:00.000Z", src: main.src, mime: "image/webp", size: main.size, width: main.width, height: main.height, sizes: { md, sm } });
}
for (const [file, svg] of samples()) write(`media/${file}`, await sharp(Buffer.from(svg)).jpeg({ quality: 80 }).toBuffer());
const { defaultTexts } = await import(join(OUT, "generator.js"));
const { data, revisions, crm } = make({ base: json(join(SRC, "base.json")), starter: json(join(SRC, "starter.json")), clothes: json(join(SRC, "kinds.json")).find((k) => k.id === "clothes"), texts: defaultTexts("uk"), media });
write("base.json", dump(data));
for (const [p, list] of Object.entries(revisions)) write(p, dump(list));

/* ---------- 3. магазин ---------- */
const { chrome, inPage } = await import(join(CRM, "tests/chrome.mjs"));
const RUN = `<!doctype html><script type="module">
import { generateSite } from "./generator.js";
const [data, theme] = await Promise.all(["base.json", "components.json"].map(async (f) => (await fetch(f)).json()));
globalThis.READY = () => generateSite(data, theme, { fileLinks: false });
</script>`;
const br = await chrome();
let files;
try {
	const r = await inPage(br, (f) => (f === "run.html" ? RUN : /^[\w.-]+\.(js|json)$/.test(f) && existsSync(join(OUT, f)) ? readFileSync(join(OUT, f), "utf8") : null), "run.html", "READY()");
	if (r.errors.length) throw new Error(r.errors.join("\n"));
	files = r.value;
} finally { await br.close(); }
rmSync(join(OUT, "mahazyn"), { recursive: true, force: true });

/* ---------- 4. перелік файлів для вигаданого GitHub (demo.js) ---------- */
const sha = (b) => createHash("sha1").update(`blob ${b.length}\0`).update(b).digest("hex");
const entry = (b) => { b = Buffer.from(b); return [sha(b), b.length]; };
const own = (p) => entry(readFileSync(join(OUT, p)));
const list = (dir) => readdirSync(join(OUT, dir)).sort().map((f) => `${dir}/${f}`);
const site = { ".nojekyll": entry("") }, used = new Set();
for (const [p, body] of files) {
	site[p] = entry(body); // саме такий файл дала б публікація з адмінки; у mahazyn/ — він же зі смугою демо
	if (/\.(html|css|json)$/.test(p)) for (const m of body.matchAll(/(?:^|[^\w.-])media\/([\w.-]+\.(?:png|jpe?g|webp|svg))/g)) used.add("media/" + m[1]);
	if (p.startsWith("_") || p.startsWith(".")) continue;
	const up = "../".repeat(p.split("/").length);
	write("mahazyn/" + p, !p.endsWith(".html") ? body : body.replace(/<meta charset="utf-8">/i, (m) => `${m}\n<meta name="robots" content="noindex">\n<meta http-equiv="Content-Security-Policy" content="connect-src 'self'; form-action 'none'">\n<link rel="stylesheet" href="${up}demo.css">\n<script src="${up}demo.js" data-page="shop"></script>`));
	if (p.endsWith(".html") && !readFileSync(join(OUT, "mahazyn", p), "utf8").includes("demo.js")) throw new Error(`${p}: смугу демо не додано`);
}
for (const p of used) { site[p] = own(p); mkdirSync(join(OUT, "mahazyn/media"), { recursive: true }); copyFileSync(join(OUT, p), join(OUT, "mahazyn", p)); }
const files1 = Object.fromEntries(["base.json", "components.json", ...list("media"), ...list("revisions")].map((p) => [p, own(p)]));
const body = { saved: "2026-12-20T09:00:00Z", published: "2026-12-20T09:05:00Z", data: files1, site, crm };
write("demo-files.json", JSON.stringify({ version: sha(Buffer.from(JSON.stringify(body))).slice(0, 12), ...body }) + "\n");
write(".nojekyll", "");
console.log(`Готово: магазин — ${files.length} файлів, фото — ${media.length}, товарів — ${data.products.length}`);
