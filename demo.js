/*
 * Демо-версія: GitHub і CRM, яких немає. Адмінка (index.html) — та сама, що в робочому проєкті, і про демо не знає.
 * Цей файл стоїть перед її кодом і підміняє дві речі:
 *   localStorage — пише під ключами «demo:», тож інші сторінки цього домену не зачіпає; токен завжди вигаданий;
 *   fetch — запити до api.github.com отримують відповідь тут же, до CRM і кошика — від демо-CRM (../CRM-DEMO); у мережу вони не йдуть.
 * Збережене відвідувачем лежить у його браузері (IndexedDB «admin-demo»). Початкові дані — файли поруч, їх перелік — demo-files.json.
 */
(() => {
	const ROOT = new URL(".", document.currentScript.src).href, HERE = new URL(ROOT).pathname;
	const DATA = "demo/testovyi-mahazyn", SITE = "demo/testovyi-mahazyn-sait", NOTE = "Це демо-версія";
	const real = window.localStorage, P = "demo:", TOKEN = "admin:github:token";
	const realFetch = window.fetch.bind(window);
	let wiping = false;

	/* ---------- localStorage ---------- */
	const keys = () => Object.keys(real).filter((k) => k.startsWith(P)).map((k) => k.slice(P.length));
	const api = {
		getItem: (k) => real.getItem(P + k),
		setItem: (k, v) => { if (!wiping) real.setItem(P + k, k === TOKEN ? "demo" : v); }, // справжній токен, якщо його впишуть, ніде не лишиться
		removeItem: (k) => real.removeItem(P + k),
		clear: () => keys().forEach((k) => real.removeItem(P + k)),
		key: (i) => keys()[i] ?? null,
	};
	Object.defineProperty(window, "localStorage", { configurable: true, value: new Proxy({}, {
		get: (t, k) => (k === "length" ? keys().length : api[k] ?? (typeof k === "string" ? api.getItem(k) ?? undefined : undefined)),
		set: (t, k, v) => { api.setItem(k, String(v)); return true; },
		deleteProperty: (t, k) => { api.removeItem(k); return true; },
		has: (t, k) => k in api || keys().includes(k),
		ownKeys: () => keys(),
		getOwnPropertyDescriptor: (t, k) => (keys().includes(k) ? { value: api.getItem(k), writable: true, enumerable: true, configurable: true } : undefined),
	}) });

	/* ---------- IndexedDB: kv («state») і blobs (sha → байти) ---------- */
	let dbOpen = null;
	const db = () => (dbOpen ??= new Promise((ok, no) => {
		const r = indexedDB.open("admin-demo", 1);
		r.onupgradeneeded = () => { r.result.createObjectStore("kv"); r.result.createObjectStore("blobs"); };
		r.onsuccess = () => ok(r.result);
		r.onerror = () => no(r.error);
	}));
	const tx = async (store, mode, fn) => {
		const d = await db();
		return new Promise((ok, no) => {
			const t = d.transaction(store, mode), r = fn(t.objectStore(store));
			t.oncomplete = () => ok(r?.result);
			t.onerror = t.onabort = () => no(t.error);
		});
	};
	const kvGet = (k) => tx("kv", "readonly", (s) => s.get(k)), kvPut = (k, v) => tx("kv", "readwrite", (s) => s.put(v, k));
	const blobGet = (sha) => tx("blobs", "readonly", (s) => s.get(sha)), blobPut = (sha, v) => tx("blobs", "readwrite", (s) => s.put(v, sha));

	let seedLoad = null;
	const seed = () => (seedLoad ??= realFetch(ROOT + "demo-files.json", { cache: "no-cache" }).then((r) => r.json()));
	const wipe = async () => {
		await tx("kv", "readwrite", (s) => s.clear());
		await tx("blobs", "readwrite", (s) => s.clear());
		api.clear();
	};

	/* ---------- GitHub ----------
	 * state: { version, repos: { назва: { private, pages, branches: { гілка: коміт } } }, commits: { sha: { message, date, parent, tree, paths } }, trees: { sha: { шлях: [sha, розмір] } } } */
	const rnd = () => [...crypto.getRandomValues(new Uint8Array(20))].map((b) => b.toString(16).padStart(2, "0")).join("");
	const shaOf = async (bytes) => {
		const head = new TextEncoder().encode(`blob ${bytes.length}\0`), all = new Uint8Array(head.length + bytes.length);
		all.set(head);
		all.set(bytes, head.length);
		return [...new Uint8Array(await crypto.subtle.digest("SHA-1", all))].map((b) => b.toString(16).padStart(2, "0")).join("");
	};
	const fromB64 = (s) => Uint8Array.from(atob(s.replace(/\s/g, "")), (c) => c.charCodeAt(0));
	const reply = (status, body) => new Response(body === undefined || status === 204 ? null : JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
	const fail = (status, message) => reply(status, { message });

	async function load() {
		const s = await seed(), old = await kvGet("state");
		if (old?.version === s.version) return old;
		const st = { version: s.version, repos: {}, commits: {}, trees: {} };
		for (const [repo, files, date, message, pages] of [[DATA, s.data, s.saved, "Тестові дані"], [SITE, s.site, s.published, "Публікація тестового сайту", ROOT + "mahazyn/"]]) {
			const tree = rnd(), commit = rnd();
			st.trees[tree] = files;
			st.commits[commit] = { message, date, parent: null, tree, paths: Object.keys(files) };
			st.repos[repo] = { private: false, pages, branches: { main: commit } };
		}
		await kvPut("state", st);
		return st;
	}
	/** Дерева потрібні лише для верхівок гілок і щойно створені: решту прибираємо, щоб памʼять не росла. */
	function prune(st) {
		const keep = new Set(Object.values(st.repos).flatMap((r) => Object.values(r.branches)).map((c) => st.commits[c]?.tree));
		const names = Object.keys(st.trees);
		names.slice(0, -10).forEach((t) => keep.has(t) || delete st.trees[t]);
	}
	const addCommit = (st, message, tree, parent) => {
		const was = st.trees[st.commits[parent]?.tree] || {}, now = st.trees[tree], sha = rnd();
		const paths = [...new Set([...Object.keys(was), ...Object.keys(now)])].filter((p) => was[p]?.[0] !== now[p]?.[0]);
		st.commits[sha] = { message, date: new Date().toISOString().replace(/\.\d+/, ""), parent: parent || null, tree, paths };
		return sha;
	};
	async function readBlob(sha, path, repo) {
		const own = await blobGet(sha);
		if (own) return own;
		const r = await realFetch((repo === SITE ? ROOT + "mahazyn/" : ROOT) + path.split("/").map(encodeURIComponent).join("/"), { cache: "no-cache" });
		return r.ok ? new Uint8Array(await r.arrayBuffer()) : null;
	}
	async function github(method, url, body) {
		await window.demoReady; // спершу прибрати залишки попереднього демо
		const st = await load(), save = () => (prune(st), kvPut("state", st));
		const path = decodeURIComponent(url.pathname), q = url.searchParams;
		if (path === "/user") return reply(200, { login: "demo" });
		if (/^\/(user|orgs\/[^/]+)\/repos$/.test(path) && method === "POST") {
			const name = `${path.startsWith("/orgs/") ? path.split("/")[2] : "demo"}/${body.name}`.toLowerCase();
			st.repos[name] = { private: !!body.private, branches: {} };
			await save();
			return reply(201, { full_name: name, default_branch: "main" });
		}
		const m = /^\/repos\/([^/]+\/[^/]+)(\/.*)?$/.exec(path), name = m?.[1].toLowerCase(), repo = st.repos[name], rest = m?.[2] || "";
		if (!repo) return fail(404, `${NOTE}: справжніх репозиторіїв тут немає`);
		const heads = (b) => st.commits[repo.branches[b]];
		let x;
		if (!rest) return reply(200, { full_name: name, private: repo.private, default_branch: "main", permissions: { push: true } });
		if (rest === "/pages") {
			if (method === "GET") return repo.pages ? reply(200, { html_url: repo.pages, source: { branch: "main", path: "/" } }) : fail(404, "Not Found");
			return repo.pages ? (method === "POST" ? fail(409, "already enabled") : reply(204)) : fail(400, `${NOTE}: справжній сайт не створюється`);
		}
		if ((x = /^\/git\/ref\/heads\/(.+)$/.exec(rest))) {
			if (!Object.keys(repo.branches).length) return fail(409, "Git Repository is empty.");
			return repo.branches[x[1]] ? reply(200, { object: { sha: repo.branches[x[1]] } }) : fail(404, "Not Found");
		}
		if ((x = /^\/git\/commits\/(\w+)$/.exec(rest))) return st.commits[x[1]] ? reply(200, { sha: x[1], tree: { sha: st.commits[x[1]].tree } }) : fail(404, "Not Found");
		if ((x = /^\/git\/trees\/(\w+)$/.exec(rest))) {
			const t = st.trees[st.commits[x[1]]?.tree || x[1]];
			return t ? reply(200, { truncated: false, tree: Object.entries(t).map(([p, [sha, size]]) => ({ path: p, type: "blob", sha, size })) }) : fail(404, "Not Found");
		}
		if (rest === "/git/blobs") {
			const bytes = fromB64(body.content), sha = await shaOf(bytes);
			await blobPut(sha, bytes);
			return reply(201, { sha });
		}
		if (rest === "/git/trees") {
			const t = { ...(st.trees[body.base_tree] || {}) }, sha = rnd();
			for (const e of body.tree) {
				if (e.sha === null) { delete t[e.path]; continue; }
				if (e.content === undefined) { t[e.path] = [e.sha, (await blobGet(e.sha))?.length || 0]; continue; }
				const bytes = new TextEncoder().encode(e.content), s = await shaOf(bytes);
				await blobPut(s, bytes);
				t[e.path] = [s, bytes.length];
			}
			st.trees[sha] = t;
			await save();
			return reply(201, { sha });
		}
		if (rest === "/git/commits") {
			const sha = addCommit(st, body.message, body.tree, body.parents?.[0]);
			await save();
			return reply(201, { sha });
		}
		if (rest === "/git/refs" || (x = /^\/git\/refs\/heads\/(.+)$/.exec(rest))) {
			const b = x ? x[1] : body.ref.replace("refs/heads/", "");
			if (x && st.commits[body.sha].parent !== repo.branches[b]) return fail(422, "Update is not a fast forward");
			repo.branches[b] = body.sha;
			await save();
			return reply(200, { object: { sha: body.sha } });
		}
		if (rest === "/commits") {
			const out = [], p = q.get("path");
			for (let sha = repo.branches[q.get("sha") || "main"]; sha && out.length < (+q.get("per_page") || 30); sha = st.commits[sha].parent) {
				const c = st.commits[sha];
				if (!p || c.paths.some((f) => f === p || f.startsWith(p + "/"))) out.push({ sha, commit: { message: c.message, committer: { date: c.date } } });
			}
			return reply(200, out);
		}
		if ((x = /^\/contents\/(.+)$/.exec(rest))) {
			if (method === "PUT") {
				const bytes = fromB64(body.content), sha = await shaOf(bytes), tree = rnd(), b = body.branch || "main";
				await blobPut(sha, bytes);
				st.trees[tree] = { ...(st.trees[heads(b)?.tree] || {}), [x[1]]: [sha, bytes.length] };
				repo.branches[b] = addCommit(st, body.message, tree, repo.branches[b]);
				await save();
				return reply(201, { commit: { sha: repo.branches[b] } });
			}
			const f = st.trees[heads(q.get("ref") || "main")?.tree]?.[x[1]], bytes = f && (await readBlob(f[0], x[1], name));
			return bytes ? new Response(bytes, { status: 200 }) : fail(404, "Not Found");
		}
		return fail(400, `${NOTE}: ця дія тут не працює`);
	}

	/* ---------- CRM і кошик: демо-CRM (репозиторій CRM-DEMO) на цьому ж домені ----------
	 * Її двигун (engine.js) — справжній код CRM із базою в браузері: склад і замовлення в адмінці, магазині та CRM спільні. */
	const CRM_ROOT = new URL("../CRM-DEMO/", ROOT).href;
	let crmLoad = null;
	const crmDemo = () => (crmLoad ??= new Promise((ok, no) => {
		const el = document.createElement("script");
		el.src = CRM_ROOT + "engine.js";
		el.onload = () => ok(window.CrmDemo);
		el.onerror = () => { crmLoad = null; el.remove(); no(new Error("демо-CRM не завантажилась")); };
		document.head.append(el);
	}));
	const crm = async (url, init) => {
		try { return await (await crmDemo()).handle(url, init); } catch (e) { return reply(503, { error: e.message }); }
	};

	/* ---------- fetch ---------- */
	let queue = Promise.resolve(); // GitHub — по одному запиту: стан лежить одним записом
	window.fetch = async (input, init = {}) => {
		const url = new URL(input instanceof Request ? input.url : String(input), document.baseURI);
		const method = (init.method || (input instanceof Request && input.method) || "GET").toUpperCase();
		const body = typeof init.body === "string" ? JSON.parse(init.body) : undefined;
		if (url.hostname === "api.github.com") {
			const turn = queue.then(() => github(method, url, body));
			queue = turn.catch(() => {});
			return turn;
		}
		if (url.origin === location.origin && (url.pathname.startsWith("/api/") || url.pathname.startsWith(HERE + "api/"))) return crm(url, init);
		return realFetch(input, init);
	};
	navigator.sendBeacon = () => false;

	/* ---------- Адмінка: сайт уже підключено, і він один ----------
	 * Перемикача сайтів у демо немає (ONE_SITE у tools/build.mjs), тож створені тут раніше сайти й чужий ?site=… не відкриваємо: повернутися було б нічим. */
	const admin = document.currentScript.dataset.page === "admin", key = "admin:sites";
	const seedKeys = () => {
		if (!api.getItem(TOKEN)) api.setItem(TOKEN, "demo");
		let own = null;
		try { own = JSON.parse(api.getItem(key)).list.find((s) => s.github.repo === DATA); } catch { /* немає */ }
		api.setItem(key, JSON.stringify({ last: DATA, list: [own || { name: "Тестовий магазин", url: ROOT + "mahazyn", crm: CRM_ROOT.replace(/\/$/, ""), github: { repo: DATA, siteRepo: SITE, branch: "main", siteBranch: "main", dir: "", mirror: false } }] }));
	};
	/** Демо оновили, а в браузері лежить стан від попереднього: з новими файлами він не збігається. */
	window.demoReady = (async () => {
		const s = await seed(), was = api.getItem("version");
		if (was && was !== s.version) { await wipe(); if (admin) seedKeys(); }
		api.setItem("version", s.version);
	})().catch((e) => console.warn("Демо: початкові дані не прочитано", e));
	if (admin) {
		seedKeys();
		if (![null, DATA].includes(new URLSearchParams(location.search).get("site"))) history.replaceState(null, "", HERE + location.hash);
	}

	/* ---------- Смуга зверху ---------- */
	const page = document.currentScript.dataset.page || "shop";
	const bar = () => {
		if (window.parent !== window) return; // у рамці смуга зайва
		document.documentElement.classList.add("demo-" + page);
		const el = document.createElement("div");
		el.className = "demo-bar";
		el.setAttribute("role", "note");
		el.innerHTML = `<b>Версія лише для ознайомлення.</b><span></span>`;
		el.querySelector("span").textContent = page === "admin" ? "Дані тестові, зміни лишаються тільки у вашому браузері." : "Товари вигадані, замовлення нікуди не надсилаються.";
		if (page === "admin") {
			const b = document.createElement("button");
			b.type = "button";
			b.textContent = "Почати спочатку";
			b.title = "Повернути початкові тестові дані";
			b.onclick = async () => {
				if (!confirm("Повернути початкові тестові дані? Усе, що ви тут змінили, зникне.")) return;
				await wipe();
				await crmDemo().then((c) => c.reset()).catch(() => {}); // склад має збігатися з початковими товарами
				wiping = true; // адмінка, закриваючись, могла б дописати чернетку
				location.replace(HERE);
			};
			el.append(b);
		} else {
			const a = document.createElement("a");
			a.href = ROOT;
			a.textContent = "До адмінки";
			el.append(a);
		}
		document.body.prepend(el);
	};
	document.readyState === "loading" ? document.addEventListener("DOMContentLoaded", bar) : bar();
})();
