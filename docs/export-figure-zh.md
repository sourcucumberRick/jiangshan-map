# 出图功能：中文使用说明

这个分支新增了两套出图方式，底层是同一张“干净版面”：

- **网页里点按钮**：适合临时改年份、图层、尺寸。
- **命令行脚本**：适合固定尺寸、批量、可重复的成图。

出图版面会隐藏顶栏、时间轴、搜索框、右侧“史志”侧栏，只保留地图、标题、图例和比例尺。

---

## 一、先装依赖（Windows）

在项目根目录打开 PowerShell：

```powershell
cd "C:\Users\HP\Desktop\社会研究中心\EN Book\江山时序\jiangshan-map"
```

建议单独建一个虚拟环境（你的 Python 是 uv 管理的，直接 `pip install` 可能报 `externally-managed-environment`）：

```powershell
py -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install -r scripts\requirements-export.txt
```

如果 PowerShell 不允许激活脚本，不用激活，直接这样装：

```powershell
py -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r scripts\requirements-export.txt
```

依赖只有 **selenium**；还需要电脑上有 **Google Chrome**。Selenium 会自动匹配 ChromeDriver。

---

## 二、生成老师要求的那张图

```powershell
python scripts\export_figure.py `
  --year -108 `
  --layers polities,provinces,terrain `
  --lang en `
  --only-main `
  --hide-hydro-labels `
  --width 3600 --height 2400 `
  --out exports\western-han-108bce-modern-china-capitals-3600.png
```

如果没激活虚拟环境，把 `python` 换成 `.\.venv\Scripts\python.exe`：

```powershell
.\.venv\Scripts\python.exe scripts\export_figure.py --year -108 --layers polities,provinces,terrain --lang en --only-main --hide-hydro-labels --width 3600 --height 2400 --out exports\western-han-108bce-modern-china-capitals-3600.png
```

参数含义：

| 参数 | 作用 |
| :-- | :-- |
| `--year -108` | 公元前 108 年；负数表示 BCE |
| `--layers polities,provinces,terrain` | 历史疆域 + 现代省界 + 地形 |
| `--lang en` | 地图文字用英文 |
| `--only-main` | 不显示周边政权（同时隐藏周边国家轮廓） |
| `--hide-hydro-labels` | 不显示河流、湖泊、山脉名称，但保留水系线条 |
| `--width 3600 --height 2400` | 输出 3600×2400 PNG（12×8 英寸，300 dpi 级别） |
| `--out ...` | 输出路径；`exports\` 目录会自动创建 |

**首都默认会标**：`长安 / Western Han capital` 和 `北京 / PRC capital`。
不想要首都就加 `--no-capitals`。

想要小一点的网页版，把宽高改成 `--width 2400 --height 1600`。

---

## 三、在网页里点按钮出图

先启动本地服务器：

```powershell
python -m http.server 8000
```

浏览器打开：

```text
http://localhost:8000
```

1. 在顶部工具栏点 **出图 / Export**。
2. 年份填 `-108`。
3. 图层只勾选：**历史疆域、现代省界、山川水系**；其余（州道政区、古地名、关河丝路、重大事件、现代省名）取消。
4. 在“标注”里：
   - 勾选 **仅主政权**
   - 取消 **河流名称**
   - 保留 **标注首都**
5. 点 **预览** 看效果，或点 **下载 PNG** 直接下载。

下载的是当前窗口的 2× PNG；要固定 3600×2400，请用上面的命令行。

---

## 四、常见问题

**1. 提示 `externally-managed-environment`**

你的 Python 由 uv 管理，不要直接装到系统环境。用上面的 `.venv`。

**2. 提示找不到 Chrome / ChromeDriver**

安装 Google Chrome；Selenium 4.20+ 会自动下载匹配的驱动。第一次运行需要联网。

**3. 想换标题**

加参数：

```powershell
--title "Western Han and Modern China" `
--subtitle "Territorial comparison, 108 BCE · Historical territory over modern provincial boundaries"
```

**4. 想用和“下载 PNG”完全相同的 canvas 渲染**

加 `--method canvas`：

```powershell
python scripts\export_figure.py --year -108 --layers polities,provinces,terrain --lang en --only-main --hide-hydro-labels --method canvas --width 2400 --height 1600 --out exports\han-108bce-canvas.png
```

**5. 想恢复周边政权或河流名称**

去掉 `--only-main` / `--hide-hydro-labels` 即可。

---

## 五、输出与版权

- 历史疆域是**示意性近似**，不是测绘边界；图脚已经注明。
- 现代省界来自 **DataV GeoAtlas**，图脚已标注，正式出版前请再核对它的使用条款。
- 历史政区（`prefectures`）图层来自 **CHGIS V6**，仅限学术、非商业使用；这张图**没有使用**该图层。如果勾选它，图脚会自动加 CHGIS 说明。
