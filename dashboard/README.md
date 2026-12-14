# Fonte do dashboard

React + Tailwind + [evilcharts](https://evilcharts.com) (Recharts). O build vira um HTML único em `../assets/dashboard.html`; o mod troca `__AGITRACE_DADOS__` pelos registros.

```bash
bun install
bun run dev        # usa dados de exemplo (src/sample.ts)
bunx vite build && cp dist/index.html ../assets/dashboard.html
```
