/* Тестові дані демо-версії: base.json, components.json лишається заводським, фото малюються тут же. Усе вигадане й позначене як тестове. */
export const PLACE = { data: "demo/testovyi-mahazyn", site: "demo/testovyi-mahazyn-sait" };
const AT = "2026-12-20T09:00:00.000Z", MADE = "2026-12-01T09:00:00.000Z";
const rec = (id, slug, title, x = {}) => ({ id, slug, title, status: "published", created: MADE, updated: AT, published: MADE, deleted: null, ...x });
const block = (type, key, values) => ({ _type: type, _key: key, summary: String(values.headline || values.text || values.body?.pt || "").slice(0, 60), values });
const text = (key, headline, pt) => block("marketing_text", key, { headline, body: { pt } });

/* ---------- товари ---------- */
const CATS = [["TEST-C1", "testovi-futbolky", "Тестові футболки", "tshirt"], ["TEST-C2", "testovi-khudi", "Тестові худі", "hoodie"], ["TEST-C3", "testovi-shtany", "Тестові штани", "pants"], ["TEST-C4", "testovi-aksesuary", "Тестові аксесуари", "bag"]];
const CHART = "Розмір | Груди, см | Талія, см\nS | 84–88 | 66–70\nM | 88–92 | 70–74\nL | 92–96 | 74–78\nXL | 96–102 | 78–84";
const RGB = { Білий: "#f5f5f4", Чорний: "#27272a", Синій: "#2563eb", Зелений: "#15803d", Сірий: "#a1a1aa", Червоний: "#dc2626", Бежевий: "#d6c3a5" };
// [slug, назва, вигляд, колір, модель, категорія, ціна, стара ціна, залишки по розмірах або один, інше]
const ITEMS = [
	["testova-futbolka-bila", "Тестова футболка, біла", "tshirt", "Білий", "TEST-F1", 0, 450, 550, { S: 12, M: 8, L: 0, XL: 5 }],
	["testova-futbolka-chorna", "Тестова футболка, чорна", "tshirt", "Чорний", "TEST-F1", 0, 450, null, { S: 7, M: 2, L: 9, XL: 4 }],
	["testova-futbolka-synia", "Тестова футболка, синя", "tshirt", "Синій", "TEST-F1", 0, 450, null, { S: 6, M: 6, L: 6 }],
	["testove-khudi-zelene", "Тестове худі, зелене", "hoodie", "Зелений", "TEST-H1", 1, 1290, 1590, { S: 4, M: 1, L: 3 }],
	["testove-khudi-sire", "Тестове худі, сіре", "hoodie", "Сірий", "TEST-H1", 1, 1290, null, { M: 5, L: 5, XL: 5 }],
	["testovi-shtany-chorni", "Тестові штани, чорні", "pants", "Чорний", "TEST-S1", 2, 990, null, { S: 10, M: 10, L: 10 }],
	["testovi-shtany-bezhevi", "Тестові штани, бежеві", "pants", "Бежевий", "TEST-S1", 2, 990, null, { S: 3, M: 3, L: 3 }],
	["testova-sumka-chervona", "Тестова сумка, червона", "bag", "Червоний", "", 3, 690, 790, 14],
	["testova-kepka-synia", "Тестова кепка, синя", "cap", "Синій", "", 3, 320, null, 2],
	["testova-sumka-nemaie", "Тестова сумка, немає в наявності", "bag", "Сірий", "", 3, 690, null, 0],
	["testovyi-tovar-chernetka", "Тестовий товар: чернетка", "cap", "Зелений", "", 3, 350, null, 6, { status: "draft", published: null }],
	["testovyi-tovar-u-koshyku", "Тестовий товар: видалено в кошик", "bag", "Бежевий", "", 3, 500, null, 1, { deleted: AT }],
];
const MIN = 2, SIZE = "розмір";

export function make({ base, starter, clothes, texts, media }) {
	const stock = [];
	const link = (id, name, price, n) => {
		stock.push({ slug: id, name, price_minor: price * 100, stock: n, min_stock: MIN, track: 1 });
		return { crmId: id, crmLinked: true, crmSeen: { name, price_minor: price * 100 } };
	};
	const collections = structuredClone(starter.collections), fields = collections.find((c) => c.slug === "products");
	collections.find((c) => c.slug === "pages").fields = structuredClone(base.collections.find((c) => c.slug === "pages").fields);
	fields.fields = fields.fields.filter((f) => !clothes.starter.dropFields.includes(f.slug));
	for (const [slug, list] of Object.entries(clothes.fields)) {
		const all = collections.find((c) => c.slug === slug).fields;
		for (const { after, ...f } of list) { const i = all.findIndex((x) => x.slug === after); all.splice(i < 0 ? all.length : i + 1, 0, structuredClone(f)); }
	}
	const products = ITEMS.map(([slug, title, , color, model, cat, price, compareAt, n, x = {}], i) => {
		const sku = `TEST-${String(i + 1).padStart(3, "0")}`, sizes = typeof n === "object";
		return rec(`TEST-P${i + 1}`, slug, title, {
			sku, brand: "Тестовий бренд", model, color, condition: "Нове", gender: "Унісекс", age: "Дорослі", season: "Усі сезони", material: sizes ? "Тестова тканина 100%" : "", care: sizes ? "Тестова порада: прати при 30°" : "",
			price, compareAt, currency: "UAH", description: `**Це тестовий товар.** Він показує, як виглядає картка в магазині.\n\n- Назву, ціну, опис і фото можна змінити\n- Розміри й залишки — теж\n\nСпробуйте: змініть ціну, натисніть «Зберегти», а потім «Опублікувати».`,
			image: `media/test-${i + 1}.webp`, image_alt: `Тестове фото: ${title}`, gallery: [], active: true, inStock: sizes ? Object.values(n).some((v) => v > 0) : n > 0, category: CATS[cat][0], size_chart: "",
			...(sizes ? { crmId: "", variants: Object.entries(n).map(([name, v], k) => ({ id: `s${k + 1}`, name, price: null, sku: "", inStock: v > 0, ...link(`${sku}-${name}`, `${title}, ${SIZE} ${name}`, price, v) })) } : { variants: [], ...link(sku, title, price, n) }),
			...x,
		});
	});
	const categories = CATS.map(([id, slug, title], i) => rec(id, slug, title, { description: `Тестова категорія. Тут може бути опис розділу «${title}».`, image: `media/test-cat-${i + 1}.webp`, size_chart: i < 3 ? CHART : "" }));

	const cart = structuredClone(starter.pages.find((p) => p.slug === "cart")), footer = structuredClone(starter.pages.find((p) => p.slug === "footer"));
	for (const p of [cart, footer]) Object.assign(p, { created: MADE, updated: AT, published: MADE });
	const pages = [
		rec("TEST-HOME", "home", "Головна", { blocks: [
			block("marketing_banner", "banner", { text: "Тестовий банер: тут може бути ваша акція.", link_label: "До каталогу", link_url: "/shop", tone: "brand" }),
			block("marketing_hero", "hero", { eyebrow: "Приклад головної сторінки", headline: "Тестовий магазин", subheadline: "Усі товари, ціни й контакти тут вигадані. Так може виглядати ваш магазин.", primary_cta_label: "До каталогу", primary_cta_url: "/shop", secondary_cta_label: "Контакти", secondary_cta_url: "/contact", image: { image: "media/test-banner-1.webp" }, centered: false }),
			block("shop_categories", "categories", { headline: "Тестові категорії", subheadline: "" }),
			block("shop_products", "products", { headline: "Тестові товари", subheadline: "", category_slug: "", limit: 8 }),
			block("shop_promo", "promo", { eyebrow: "Тестова акція", headline: "Худі зі знижкою.", body: "Приклад блока «Акція магазину». Текст, фото й кнопку можна змінити.", button_label: "Дивитися", button_url: "/shop/category/testovi-khudi", image: { image: "media/test-4.webp" } }),
			block("shop_benefits", "benefits", { headline: "Приклад переваг", items: [{ title: "Тестова перевага 1", description: "Напишіть, чому варто купувати у вас." }, { title: "Тестова перевага 2", description: "Наприклад, про доставку й оплату." }, { title: "Тестова перевага 3", description: "Або про повернення товару." }] }),
			block("marketing_testimonials", "reviews", { headline: "Приклад відгуків", testimonials: [{ quote: "Це не справжній відгук, а зразок тексту.", author: "Тестовий покупець 1", role: "Приклад" }, { quote: "Тут будуть слова ваших покупців.", author: "Тестовий покупець 2", role: "Приклад" }] }),
			block("marketing_faq", "faq", { headline: "Приклад запитань.", items: [{ question: "Це справжній магазин?", answer: "Ні. Це версія лише для ознайомлення, купити тут нічого не можна." }, { question: "Чи дійде замовлення?", answer: "Ні. Кошик працює, щоб показати весь шлях покупця, але нікуди нічого не надсилає." }] }),
		] }),
		rec("TEST-ABOUT", "pro-nas", "Про нас", { blocks: [
			block("marketing_split", "about", { eyebrow: "Приклад сторінки", headline: "Про тестовий магазин.", body: "Тут ви розкажете, хто ви й що продаєте.\n\nЦей текст — зразок, його можна змінити в адмінці.", points: "Тестовий пункт 1\nТестовий пункт 2\nТестовий пункт 3", image: { image: "media/test-banner-2.webp" }, image_first: false }),
			block("marketing_stats", "stats", { headline: "Приклад цифр.", subheadline: "Числа вигадані.", stats: [{ value: "123", label: "Тестових товари" }, { value: "45", label: "Тестових міст" }, { value: "6 днів", label: "Тестовий строк" }] }),
		] }),
		rec("TEST-DELIVERY", "dostavka-i-oplata", "Доставка і оплата", { blocks: [text("delivery", "Доставка і оплата", "Це зразок сторінки.\n\n## Доставка\n\n- Нова Пошта: відділення, поштомат, курʼєр\n- Самовивіз\n\n## Оплата\n\n- При отриманні\n- Переказ на картку\n\n## Повернення\n\nОпишіть тут свої умови.")] }),
		rec("TEST-CONTACT", "contact", "Контакти", { blocks: [
			block("marketing_hero", "contact-hero", { headline: "Контакти", subheadline: "Телефон, пошта й адреса вигадані.", centered: true }),
			block("marketing_contact", "contact", { headline: "Приклад контактів.", options: [{ icon: "phone", title: "Тестовий телефон", description: "+380 00 000 00 00", link_label: "", link_url: "" }, { icon: "email", title: "Тестова пошта", description: "test@example.com", link_label: "", link_url: "" }, { icon: "location", title: "Тестова адреса", description: "вул. Тестова, 1", link_label: "", link_url: "" }] }),
			block("marketing_form", "form", { headline: "Приклад форми.", subheadline: "Повідомлення нікуди не надсилається." }),
		] }),
		rec("TEST-PRIVACY", "privacy", "Політика конфіденційності", { blocks: [text("privacy", "Політика конфіденційності", "Це зразок сторінки, а не справжня політика.\n\nТестовий магазин не отримує й не зберігає персональних даних: замовлення й повідомлення нікуди не надсилаються.")] }),
		rec("TEST-DRAFT", "testova-chernetka", "Тестова чернетка", { status: "draft", published: null, blocks: [text("draft", "Чернетка", "Цю сторінку бачите лише ви: її ще не опубліковано.")] }),
		footer, cart,
		rec("TEST-PRODUCT", "product-template", "Товар", { blocks: [
			block("shop_product_detail", "detail", { button_label: "Додати в кошик", back_label: "← До каталогу", back_url: "/shop", payment_note: "", unavailable_label: "Немає в наявності", show_gallery: true, show_description: true }),
			text("info", "Доставка й оплата", "Приклад тексту, який видно під кожним товаром."),
		] }),
	];
	const item = (label, url, type = "page") => ({ label, url, type, classes: "" });
	const menus = [
		{ name: "primary", label: "Верх сайту", items: [item("Головна", "/"), item("Каталог", "/shop", "custom"), item("Про нас", "/pro-nas"), item("Контакти", "/contact")] },
		{ name: "footer_product", label: "Покупцям", items: [item("Доставка і оплата", "/dostavka-i-oplata"), item("Політика конфіденційності", "/privacy"), item("Кошик", "/cart")] },
		{ name: "footer_company", label: "Категорії", items: CATS.map(([, slug, title]) => item(title, "/shop/category/" + slug, "collection")) },
		{ name: "footer_support", label: "Контакти", items: [item("Контакти", "/contact")] },
	];
	const data = {
		version: 1,
		site: {
			title: "Тестовий магазин", tagline: "Приклад магазину одягу: усі дані вигадані.", url: "https://bi4huu8.github.io/admin-test/mahazyn", social: {}, seo: { titleSeparator: "—", manifest: false },
			orderApiUrl: "https://bi4huu8.github.io/admin-test/api/public/order", crmUrl: "https://bi4huu8.github.io/admin-test/crm", reading: {},
			business: { name: "Тестовий магазин", phone: "+380000000000", email: "test@example.com", street: "вул. Тестова, 1", city: "Тестове місто", country: "UA", hours: "Пн-Пт 09:00-18:00" },
			checkout: structuredClone({ ...base.site.checkout, delivery: base.site.checkout.delivery.filter((d) => d.id !== "delivery").map((d) => (d.id === "pickup" ? { ...d, note: "Тестова адреса: вул. Тестова, 1" } : d)) }),
			texts,
		},
		collections, blockTypes: base.blockTypes, pages, products, categories, menus, media,
		theme: { ...starter.theme, ...clothes.starter.theme, brandLight: "#4f46e5", brandDark: "#a5b4fc" }, redirects: [],
		admin: { github: { repo: PLACE.data, siteRepo: PLACE.site, branch: "main", siteBranch: "main", dir: "", mirror: false } },
	};
	const one = products[0], { id, status, created, updated, published, deleted, ...now } = one;
	const revisions = { [`revisions/${one.id}.json`]: [
		{ at: AT, data: now, note: "Тестова версія 2" },
		{ at: "2026-12-10T09:00:00.000Z", data: { ...now, title: "Тестова футболка", price: 500, compareAt: null }, note: "Тестова версія 1" },
	] };
	const orders = [
		{ id: 101, stage: "won", title: "Тестове худі, сіре, розмір M × 1", amount: 1290, ago: 5800 }, { id: 102, stage: "contacted", title: "Тестові штани, чорні, розмір L × 2", amount: 1980, ago: 2900 },
		{ id: 103, stage: "new", title: "Тестова футболка, біла, розмір S × 2", amount: 900, ago: 1500 }, { id: 104, stage: "new", title: "Тестова кепка, синя × 1", amount: 320, ago: 190 }, { id: 105, stage: "new", title: "Тестова сумка, червона × 1", amount: 690, ago: 25 },
	];
	return { data, revisions, crm: { products: stock, orders } };
}

/* ---------- фото: намальована річ і великий напис, що це тест ---------- */
const SHAPE = {
	tshirt: '<path d="M400 420 L520 360 Q600 440 680 360 L800 420 L960 580 L850 690 L790 640 L790 1080 L410 1080 L410 640 L350 690 L240 580 Z"/>',
	hoodie: '<path d="M400 440 L500 390 Q600 250 700 390 L800 440 L980 940 L870 980 L790 760 L790 1100 L410 1100 L410 760 L330 980 L220 940 Z"/><path d="M500 880 L700 880 L750 1020 L450 1020 Z" fill="#0002"/><path d="M510 400 Q600 520 690 400" fill="none"/>',
	pants: '<path d="M430 340 L770 340 L830 1120 L650 1120 L600 600 L550 1120 L370 1120 Z"/><path d="M430 400 L770 400" fill="none"/>',
	bag: '<path d="M460 560 Q460 360 600 360 Q740 360 740 560" fill="none" stroke-width="28"/><path d="M340 560 L860 560 L920 1080 L280 1080 Z"/>',
	cap: '<path d="M320 800 Q320 500 600 500 Q880 500 880 800 Z"/><path d="M600 800 Q960 760 1040 880 Q860 900 600 860 Z"/>',
};
const label = (w, y, main, sub, k = 1) => `<g font-family="DejaVu Sans" text-anchor="middle"><rect x="0" y="${y}" width="${w}" height="${150 * k}" fill="#facc15"/><text x="${w / 2}" y="${y + 72 * k}" font-size="${62 * k}" font-weight="bold" fill="#1c1917">${main}</text><text x="${w / 2}" y="${y + 122 * k}" font-size="${34 * k}" fill="#1c1917">${sub}</text></g>`;
const thing = (shape, color, title) => `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="1500"><rect width="1200" height="1500" fill="#e7e5e4"/><g fill="${RGB[color]}" stroke="#57534e" stroke-width="8" stroke-linejoin="round">${SHAPE[shape]}</g>${label(1200, 1260, "ТЕСТОВЕ ФОТО", title)}</svg>`;
const wide = (bg, n) => `<svg xmlns="http://www.w3.org/2000/svg" width="1600" height="1067"><rect width="1600" height="1067" fill="${bg}"/><circle cx="1250" cy="260" r="180" fill="#fff3"/><circle cx="330" cy="760" r="280" fill="#fff2"/>${label(1600, 440, "ТЕСТОВЕ ФОТО", n, 1.25)}</svg>`;
export const images = () => [
	...ITEMS.map(([, title, shape, color], i) => [`test-${i + 1}`, thing(shape, color, title), `Тестове фото: ${title}`]),
	...CATS.map(([, , title, shape], i) => [`test-cat-${i + 1}`, thing(shape, ["Синій", "Зелений", "Бежевий", "Червоний"][i], title), `Тестове фото категорії: ${title}`]),
	["test-banner-1", wide("#4f46e5", "Замініть його своїм у розділі «Медіа»"), "Тестове фото для головної"],
	["test-banner-2", wide("#0f766e", "Замініть його своїм у розділі «Медіа»"), "Тестове фото для сторінки «Про нас»"],
];
/** Зразки блоків із components.json посилаються на ці файли; у медіатеці їх немає. */
export const samples = () => [["m14.jpg", "#475569"], ["m15.jpg", "#7c2d12"], ["m16.jpg", "#166534"], ["m17.jpg", "#1e3a8a"]].map(([f, c]) => [f, wide(c, "Зразок для блока")]);
