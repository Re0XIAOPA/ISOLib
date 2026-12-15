# Office

Office 2021 / LTSC 2024

## 目录

- `office-2021/` — 版本：2021
- `office-ltsc-2024/` — 版本：ltsc-2024

## 新增一个系统

1. 在本目录下新建系统文件夹，名字用产品 slug（全小写、短横线），例如 `windows-12/`。
2. 放一个 `product.json`，最少包含：

```json
{
  "slug": "windows-12",
  "family": "office",
  "name": "Windows 12",
  "short_name": "Win 12",
  "vendor": "Microsoft",
  "official_url": "https://www.microsoft.com/software-download",
  "accent": "#0071e3",
  "mark": "12",
  "featured": false,
  "tags": ["桌面系统", "x64"],
  "tags_en": ["Desktop", "x64"],
  "tagline": "一句话说明这个系统定位",
  "tagline_en": "One line about this system",
  "description": "两三句详细介绍。",
  "description_en": "Two or three sentences in English.",
  "cadence": "更新节奏",
  "cadence_en": "Release cadence",
  "order": 99
}
```

3. 新建 `versions/`，一个版本一个 JSON，字段见 `office/office-2021/README.md`。
4. 跑构建和链接扫描。

> 版本文件按「产品 + 版本号」拆分；语言、架构、消费者版/商业版写在 `variants` 数组里，不要为每种语言建目录。
