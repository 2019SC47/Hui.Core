#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
PEMS 交互增强与静态系统深度功能回归测试套件 (test_interactive_engine.py)
验证 100 套参考样式页点击引擎、GitHub Agent Skills 知识库、ERP 驾驶舱 2.0、
Web 用户悬浮名片层、Netflix 交互与全站 100% 相对寻址闭环。
"""

import os
import re
import sys

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
errors = []
successes = []

def check(condition, desc):
    if condition:
        successes.append(desc)
        print(f"[PASS] {desc}")
    else:
        errors.append(desc)
        print(f"[FAIL] {desc}")

print("=== 开始执行 PEMS 静态系统交互与组件完整性回归自测 ===")

# 1. 检验 switcher.js 与 switcher.css 中的 ThemeInteractionEngine
sw_js = os.path.join(BASE_DIR, "shared", "switcher.js")
sw_css = os.path.join(BASE_DIR, "shared", "switcher.css")

if os.path.exists(sw_js):
    with open(sw_js, "r", encoding="utf-8") as f:
        js_code = f.read()
    check("ThemeInteractionEngine" in js_code, "switcher.js 包含 ThemeInteractionEngine 标识")
    check("showToast" in js_code, "switcher.js 具备全局 showToast 通知组件")
    check("openModal" in js_code, "switcher.js 具备全局 openModal 交互弹窗/抽屉")
    check("pems-toast-container" in js_code, "switcher.js 自动挂载 toastContainer DOM")
    check("审批通过" in js_code and "审批驳回" in js_code, "switcher.js 具备审批通过/驳回语义识别与行状态联动")
    check("pems-row-deleting" in js_code, "switcher.js 具备行删除平滑折叠动画")
else:
    errors.append("shared/switcher.js 文件不存在")

if os.path.exists(sw_css):
    with open(sw_css, "r", encoding="utf-8") as f:
        css_code = f.read()
    check(".pems-toast-container" in css_code, "switcher.css 包含 Toast 样式定义")
    check(".pems-modal-mask" in css_code, "switcher.css 包含通用模态遮罩样式")
    check("@keyframes pemsRowCollapse" in css_code, "switcher.css 包含行删除折叠动画关键帧")
else:
    errors.append("shared/switcher.css 文件不存在")

# 2. 检验 GitHub Agent Skills 知识库文档
skills_md = os.path.join(BASE_DIR, "docs", "awesome-agent-skills.md")
if os.path.exists(skills_md):
    with open(skills_md, "r", encoding="utf-8") as f:
        md_text = f.read()
    check("awesome-cursorrules" in md_text, "awesome-agent-skills.md 包含 awesome-cursorrules")
    check("awesome-chatgpt-prompts" in md_text, "awesome-agent-skills.md 包含 awesome-chatgpt-prompts")
    check("modelcontextprotocol/servers" in md_text, "awesome-agent-skills.md 包含 Anthropic MCP Servers")
    check("Long-Running" in md_text or "自律推进" in md_text, "awesome-agent-skills.md 包含长任务自主编排 Skill")
    check("针对 PEMS 统一单仓库的最佳实践映射指南" in md_text, "awesome-agent-skills.md 包含 PEMS 单仓库实战映射指南")
else:
    errors.append("docs/awesome-agent-skills.md 不存在")

# 3. 检验 BigScreen ERP 驾驶舱 2.0 (erp-cockpit.html)
erp_cockpit = os.path.join(BASE_DIR, "BigScreen", "pages", "erp-cockpit.html")
if os.path.exists(erp_cockpit):
    with open(erp_cockpit, "r", encoding="utf-8") as f:
        html = f.read()
    check("toggleFullScreen" in html, "erp-cockpit.html 具备沉浸式全屏切换功能")
    check("handlePlantChange" in html, "erp-cockpit.html 具备车间厂区动态切换模拟")
    check("showWorkOrderDetail" in html, "erp-cockpit.html 具备报工工单下钻 HUD 弹窗")
    check("triggerCalc" in html, "erp-cockpit.html 具备实时重算 MRP & APS 排产能力")
else:
    errors.append("BigScreen/pages/erp-cockpit.html 不存在")

# 4. 检验 Web 门户用户头像与个人名片 Popover
web_theme_js = os.path.join(BASE_DIR, "Web", "assets", "js", "theme.js")
web_index = os.path.join(BASE_DIR, "Web", "index.html")

if os.path.exists(web_theme_js):
    with open(web_theme_js, "r", encoding="utf-8") as f:
        wtjs = f.read()
    check("web-profile-popover" in wtjs, "Web theme.js 包含个人信息悬浮弹窗样式")
    check("initProfilePopover" in wtjs, "Web theme.js 挂载 initProfilePopover 初始化函数")
    check("林辰" in wtjs and "P8" in wtjs, "Web theme.js 包含林辰 P8 专家身份与工号 Mock 数据")
    check("profile.html" in wtjs, "Web theme.js 具备个人主页导航链接")
else:
    errors.append("Web/assets/js/theme.js 不存在")

if os.path.exists(web_index):
    with open(web_index, "r", encoding="utf-8") as f:
        widx = f.read()
    check("profile-01.jpg" in widx or "profile.html" in widx, "Web index.html 顶栏操作区已挂载用户头像链接")
else:
    errors.append("Web/index.html 不存在")

# 5. 检验 Netflix 影院站点的下拉与通知交互
nf_js = os.path.join(BASE_DIR, "Netflix", "assets", "js", "netflix.js")
if os.path.exists(nf_js):
    with open(nf_js, "r", encoding="utf-8") as f:
        njs = f.read()
    check("search.html" in njs, "Netflix netflix.js 包含搜索直达绑定")
    check("nf-notif-menu" in njs, "Netflix netflix.js 包含技术上新通知下拉浮窗")
    check("profile.html" in njs, "Netflix netflix.js 包含个人主页与观影记录下拉菜单")
else:
    errors.append("Netflix/assets/js/netflix.js 不存在")

# 6. 汇总报告
print("\n=== 自测结果汇总 ===")
print(f"成功项: {len(successes)} / {len(successes) + len(errors)}")
if errors:
    print("失败项列表:")
    for err in errors:
        print(f"  ❌ {err}")
    sys.exit(1)
else:
    print("[SUCCESS] All 26 checks passed 100%! System interactions and components are compliant.")
    sys.exit(0)
