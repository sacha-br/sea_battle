# 🚢 Морской бой (Battleship)

[![Поиграть в Морской бой](https://img.shields.io/badge/Поиграть_в_Морской_бой-GitHub_Pages-brightgreen?style=for-the-badge&logo=github)](https://sacha-br.github.io/sea_battle/)

Классическая и тактическая браузерная игра «Морской бой» с поддержкой одиночного режима против ИИ и онлайн-мультиплеера по ссылке. Построена на **Vue 3** (Composition API), **TypeScript**, **Vite** и **Firebase Realtime Database**.

---

## ✨ Возможности

* **Два набора правил:**
  * ⚓ **Классика:** стандартные пошаговые правила игры на поле 10×10.
  * 🧭 **Манёвр:** в свой ход игрок может либо выстрелить по полю противника, либо сдвинуть один из своих неповреждённых кораблей на 1 клетку по курсу (с сохранением дистанции от других судов).
* **Два режима игры:**
  * 🤖 **Против умного бота:** ИИ добивает раненые корабли по соседним клеткам и умеет совершать тактические манёвры в соответствующем режиме.
  * 🌐 **Онлайн-дуэль с другом:** создание комнаты по 5-значному коду или ссылке-приглашению (`?room=XXXXX`), синхронизация правил и готовности, обмен ходами в реальном времени (SSE) и поддержка матча-реванша.
* **Честный мультиплеер без раскрытия поля:** координаты кораблей хранятся только локально в браузере каждого игрока; через базу передаются только координаты выстрела, результат (`miss`, `hit`, `sunk`) и факт совершения манёвра.
* **Два способа расстановки флота:**
  * *Случайная генерация* в один клик.
  * *Ручная расстановка* с реактивным предпросмотром позиции и поворотом кораблей кнопкой, клавишей `R` или правым кликом мыши.
* **Адаптивный интерфейс:** корректно отображается на десктопе и мобильных устройствах.

---

## 🏗 Архитектура проекта

Приложение организовано по модульному принципу с разделением на UI-компоненты, переиспользуемые composables и чистую игровую логику:

```text
sea_battle/
├── .github/
│   └── workflows/
│       └── deploy.yml              # CI/CD пайплайн сборки и публикации на GitHub Pages
├── .vscode/
│   └── extensions.json             # Рекомендуемые расширения VS Code (Vue.volar)
├── index.html                      # Точка входа HTML
├── package.json                    # Зависимости и скрипты (dev, build, preview)
├── tsconfig.json                   # Конфигурация TypeScript (app + node)
├── vite.config.ts                  # Конфигурация сборщика Vite (base: '/sea_battle/')
└── src/
    ├── main.ts                     # Инициализация и монтирование приложения Vue
    ├── style.css                   # Глобальные стили, CSS-переменные и адаптивная сетка
    ├── vite-env.d.ts               # Декларации типов для Vite и .vue компонентов
    ├── App.vue                     # Корневой компонент: координация модулей и разметки
    ├── components/
    │   ├── GameBoard.vue           # Игровое поле 10×10 с предпросмотром и выбором судов
    │   ├── MultiplayerHeader.vue   # Переключатель режимов, правил и баннер комнаты
    │   ├── SetupControls.vue       # Кнопки управления флотом, старта и док кораблей
    │   └── ManeuverControls.vue    # Панель выбора направления сдвига в режиме «Манёвр»
    ├── composables/
    │   ├── useShipPlacement.ts     # Логика ручной и случайной расстановки, клавиша R
    │   ├── useOnlineRoom.ts        # Управление комнатой Firebase, URL ?room= и ссылкой
    │   └── useBattleEngine.ts      # Логика боя: выстрелы, манёвры, бот и обработка сети
    └── game/
        ├── types.ts                # Типы и интерфейсы (Grid, Ship, RuleSet, MoveDirection)
        ├── config.ts               # Константы (размер поля, алфавит, состав флота)
        ├── board.ts                # Чистые функции валидации, расстановки, обводки и сдвига
        ├── ai.ts                   # Класс BotAI: логика стрельбы и добивания
        └── firebaseNetwork.ts      # Класс FirebaseRoom: REST + SSE клиент без тяжелого SDK
```

---

## 🚀 Локальный запуск и настройка

Для работы онлайн-режима требуется база **Firebase Realtime Database**.

1. **Клонируйте репозиторий и установите зависимости:**
   ```bash
   git clone https://github.com/sacha-br/sea_battle.git
   cd sea_battle
   npm install
   ```

2. **Настройте переменные окружения:**
   Создайте файл `.env` в корне проекта и укажите URL вашей базы Firebase:
   ```env
   VITE_FIREBASE_DB_URL=https://firebaseio.com
   ```

3. **Настройте правила безопасности (Rules) в Firebase Console:**
   ```json
   {
     "rules": {
       "rooms": {
         ".read": false,
         ".write": false,
         "\$roomId": {
           ".read": "\$roomId.length === 5",
           ".write": "\$roomId.length === 5 && newData.exists()",
           ".validate": "newData.hasChildren(['turn'])",
           "ruleSet": {
             ".validate": "newData.val() === 'classic' || newData.val() === 'maneuver'"
           },
           "turn": {
             ".validate": "newData.val() === 'host' || newData.val() === 'guest'"
           },
           "hostReady": {
             ".validate": "newData.isBoolean()"
           },
           "guestJoined": {
             ".validate": "newData.isBoolean()"
           },
           "guestReady": {
             ".validate": "newData.isBoolean()"
           },
           "lastAction": {
             ".validate": "!newData.exists() || newData.hasChildren(['id', 'type', 'from'])"
           },
           "\$other": {
             ".validate": false
           }
         }
       }
     }
   }
   ```

4. **Запустите сервер разработки:**
   ```bash
   npm run dev
   ```
   Приложение откроется по адресу `http://localhost:5173/sea_battle/`.

---

## 🌐 Публикация на GitHub Pages

Деплой настроен через **GitHub Actions** (`.github/workflows/deploy.yml`):

1. В настройках репозитория (**Settings** → **Secrets and variables** → **Actions**) добавьте секрет `VITE_FIREBASE_DB_URL` со ссылкой на вашу базу Firebase.
2. В разделе **Settings** → **Pages** выберите источник **GitHub Actions**.
3. При каждом пуше в ветку `main` (или при ручном запуске через `workflow_dispatch`) проект автоматически проходит проверку типов (`vue-tsc -b`), собирается и публикуется.
