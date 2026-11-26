# DrawIt — Редактор диаграмм

Визуальный редактор диаграмм в браузере. Создавайте блок-схемы, UML-диаграммы, сетевые топологии и другие схемы с помощью drag-and-drop.

🔗 **[Демо](https://arladnice.github.io/drawit/)** · 💻 **[GitHub](https://github.com/Arladnice/drawit)**

## Возможности

- 🎨 **9 типов узлов** — прямоугольник, скруглённый, ромб, эллипс, текст, цилиндр, треугольник, группа (swimlane), изображения
- 🧩 **Mermaid & Text-to-Diagram** — двусторонний импорт/экспорт `flowchart TD/LR` (`.mmd`) и генерация диаграмм из текстовых списков шагов с авто-раскладкой Dagre
- 🔗 **Связи** — подписанные рёбра с inline-редактированием, стрелки, пунктир, анимация
- 📐 **Snap-to-grid & Snap-to-guides** — точное выравнивание при перетаскивании
- 🔄 **Undo / Redo** — полная история действий (Ctrl+Z / Ctrl+Y)
- 📦 **Группировка и шаблоны узлов** — swimlane-контейнеры и переиспользуемая библиотека кастомных шаблонов
- 🎯 **Выравнивание** — по левому/правому/верхнему/нижнему краю и по центру
- 📊 **Авто-раскладка** — вертикальная, горизонтальная, дерево (Dagre)
- 💾 **Экспорт** — PNG, SVG, PDF, JSON, Mermaid (`.mmd`)
- 📂 **Импорт** — загрузка диаграмм из JSON и Mermaid
- 📋 **Шаблоны** — готовые пресеты: блок-схема, UML, сеть и др.
- 🌙 **Тёмная / Светлая тема** — с сохранением в localStorage
- ✏️ **Настройка свойств** — цвета, размеры, шрифт, выравнивание и форматирование текста
- 🖱️ **Контекстные меню и горячие клавиши** — для нод, рёбер и холста

## Стек технологий

| Технология | Назначение |
|---|---|
| [Next.js 16](https://nextjs.org/) | Фреймворк |
| [React 19](https://react.dev/) | UI |
| [TypeScript](https://www.typescriptlang.org/) | Типизация |
| [ReactFlow 11](https://reactflow.dev/) | Canvas & Nodes |
| [Zustand 5](https://zustand-demo.pmnd.rs/) | State Management |
| [Tailwind CSS 4](https://tailwindcss.com/) | Стили |
| [Radix UI](https://www.radix-ui.com/) | UI компоненты |
| [Dagre](https://github.com/dagrejs/dagre) | Авто-раскладка |
| [Vitest](https://vitest.dev/) | Unit-тесты |
| [Playwright](https://playwright.dev/) | E2E тесты |

## Быстрый старт

```bash
# Установка зависимостей
npm install

# Запуск dev-сервера
npm run dev

# Открыть http://localhost:3000
```

## Тестирование

```bash
# E2E тесты (Playwright)
npx playwright test

# С UI
npx playwright test --ui
```

## Деплой

Автоматический деплой на GitHub Pages через GitHub Actions при пуше в `main`.

## Лицензия

MIT
