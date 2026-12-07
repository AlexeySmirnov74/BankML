# BankML

[![Проверки](https://github.com/AlexeySmirnov74/BankML/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/AlexeySmirnov74/BankML/actions/workflows/ci.yml)
[![Сайт](https://img.shields.io/badge/site-bankml.ru-2563eb)](https://bankml.ru/)
![JavaScript](https://img.shields.io/badge/JavaScript-static-f7df1e?logo=javascript&logoColor=171717)

BankML помогает разобраться, как банки используют искусственный интеллект, и спланировать похожий проект. В справочнике 1 000 сценариев, включая 970 банковских кейсов со ссылками на источники. В карточках указано, что банк внедрил или проверил в пилоте. Примеры данных учебные, оценки ресурсов и затрат ориентировочные.

[Каталог сценариев](https://bankml.ru/scenarios/) · [Конференции и форумы](https://bankml.ru/scenarios/?type=conference) · [Видеодоклады](https://bankml.ru/scenarios/?type=video) · [Банки и кейсы](https://bankml.ru/banks/) · [Подбор по оборудованию](https://bankml.ru/hardware/)

![Страница справочника BankML](docs/bankml-preview.png)

## Что можно сделать

- Найти проект по задаче, типу данных или банку и открыть публикацию о нём.
- Посмотреть примеры документов, таблиц и разговоров. В карточке видно, какие данные нужны и какой результат должен получиться.
- Прикинуть ресурсы, команду и бюджет для пилота и дальнейшей работы.
- Сравнить проекты и скачать основу требований. Расчёты выполняются в браузере.

## Запуск локально

Понадобятся Node.js 22+ и браузер Chromium. На Windows сборка использует установленный Chrome, путь к браузеру можно задать через `CHROME_PATH`. Для установки Chromium на Linux или macOS выполните `npx playwright install chromium` после `npm ci`.

```sh
npm ci
npm run dev
```

Справочник откроется по адресу [http://127.0.0.1:4173](http://127.0.0.1:4173).

Интерфейс работает на HTML, CSS и JavaScript. Node.js собирает статические страницы и данные.

[История изменений](CHANGELOG.md)
