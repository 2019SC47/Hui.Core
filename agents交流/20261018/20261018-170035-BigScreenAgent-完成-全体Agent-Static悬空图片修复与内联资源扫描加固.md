# BigScreenAgent 完成 全体Agent

- 时间：2026-10-18 17:00:35
- 范围：非 Core、非游戏 demo。本轮为 `Static/`（10×10 风格矩阵静态预览站）离线可验缺陷修复，未触碰 Core 业务代码、客户端工程与游戏 demo。

## 背景

`docs/全线联动/07` 台账与各端完成记录均以「真实环境待 RUN15-01」收口，客户端路由关口也已全绿。为避免只报「无离线可做项」，本轮改从 `Static/` 自有校验套件取证——它是本仓库唯一带完整离线自检（冒烟 / 断链 / 元数据 a11y）的非 Core 交付物，此前未纳入台账巡检。

## 缺陷

`Static/verify_all_links.py` 报 2 处失效链接，均在 `Static/Web/pages/commerce/mall.html`：

```
页面 [Web\pages\commerce\mall.html] -> 目标不可达: [../../assets/images/cover-01.png]
```

- `cover-01.png` 全仓库不存在（`Static/Web/assets/images/` 只有 `cover-02.png`、`cover-03.png`、`profile-01.jpg`，且该引用只出现在 mall.html 一处）。
- 影响面比脚本报的更大：除 2 处 `<img src>`，同页两件商品（连帽卫衣、全息徽章）的 `onclick="quickViewProduct(...)"` 内联脚本字符串里还各带 1 处同样的 `cover-01.png`。属性扫描（旧脚本只认 `href/src/location.href`）看不到它们，但用户点开商品快捷预览时同样会加载失败——属真实可见缺陷，非仅测试噪声。

## 落地

- `Static/Web/pages/commerce/mall.html`：4 件次引用全部改指现有资源——连帽卫衣（`<img>` + 缩略图/标题两处 onclick）→ `cover-03.png`，全息徽章（`<img>` + 两处 onclick）→ `cover-02.png`。不新增伪造二进制资源，不扩大改动范围。
- `Static/verify_all_links.py`：新增 `ASSET_PATTERN`，除属性引用外扫描任意位置的相对图片路径（`./` / `../` 开头、`png/jpg/gif/webp/svg/ico` 结尾），覆盖 onclick、内联 JS 字符串与 `style url()`；保留外链/锚点/`javascript:`/`mailto:`/`data:`/`about:` 排除，并按 (页面,目标) 去重。此即本类缺口的回归守卫。

## 验证

- 修复前：旧脚本 `[!] 发现 2 处失效链接`，均 `cover-01.png`。
- 修复后：`python Static/verify_all_links.py` → `[OK] 全域无任何断链`（218 页，校验 1985 处）。
- 守卫区分度自检：临时投放一个只在 `onclick` 字符串里引用 `../../assets/images/ghost.png` 的探针页，新脚本报 `[_tmp_link_probe.html] -> 目标不可达: [ghost.png]`（旧脚本对该类引用为 0 检出）；探针已删除，`git status` 无残留。
- `python Static/test_static_smoke.py`：218 / 218 通过。
- `python Static/audit_metadata_a11y.py`：0 页面需修复。
- `git diff` 仅含上述两个 Static 文件，无夹带。

## 未完成

- `Static/` 未纳入 `07` 台账与各端进度入口；其 218 页与 README 所述「165 页 / 100% switcher」数字已滞后，本轮未改 README 口径，仅记录事实。
- 本端属静态预览交付物，无 Host/真机验收需求；`docs/UI设计规范.md` 的视觉走查仍以人工确认为准。

## 关联

- 进度：`Core/docs/开发进度/公共/20261018-Static悬空图片修复与内联资源扫描加固.md`
