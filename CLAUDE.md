# admin-test — демо-версія адмінки

https://bi4huu8.github.io/admin-test/ (репозиторій BI4HUU8/admin-test, GitHub Pages з `main`). Для майбутніх власників магазинів: усе працює, але дані вигадані й лишаються в браузері відвідувача.

- Руками правляться лише `demo.js`, `demo.css`, `crm/index.html`, `tools/`, `README.md`. Решту пише `node tools/build.mjs` з `../crm/admin`: правку адмінки роби там, потім збери демо й запуш.
- `demo.js` підміняє `fetch` і `localStorage` до запуску адмінки. Нова адреса GitHub API чи CRM в адмінці — допиши відповідь туди.
- Справжніх даних, телефонів, адрес і токенів тут бути не може: репозиторій публічний. Напис зверху — «Версія лише для ознайомлення.»
- `.git-business_website-backup` не публікувати.
- CRM тут — `../CRM-DEMO` (https://bi4huu8.github.io/CRM-DEMO/): `demo.js` бере звідти `engine.js`. Змінив товари в `tools/data.mjs` — після `build.mjs` збери й CRM-DEMO, інакше склад не збіжиться.
