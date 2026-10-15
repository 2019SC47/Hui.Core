# -*- coding: utf-8 -*-
"""
深入优化 Static/shared/styles/ 下的 10 大美学流派专属微动效与高质感细节
"""

import os

STYLES_DIR = r"D:\Project\PEMS\Static\shared\styles"

theme_enhancements = {
    "style-s01-swiss.css": """
/* === 瑞士理性增强：反相悬停与极简黑红游标 === */
html { scroll-behavior: smooth; }
button, .btn, .nav-item { transition: background 0.12s ease, color 0.12s ease; }
button:hover, .btn:hover { background: #000 !important; color: #fff !important; }
table tbody tr { transition: background 0.1s; }
table tbody tr:hover { background: rgba(225, 29, 72, 0.06) !important; }
.swiss-cursor-dot { width: 6px; height: 6px; background: #E11D48; border-radius: 50%; display: inline-block; }
""",

    "style-s02-brutalism.css": """
/* === 新野兽派增强：物理弹跳硬阴影与复古按压 === */
html { scroll-behavior: smooth; }
button, .btn, .card, .panel, input, select {
  transition: transform 0.1s cubic-bezier(0, 0, 0.2, 1), box-shadow 0.1s cubic-bezier(0, 0, 0.2, 1);
}
button:hover, .btn:hover {
  transform: translate(-2px, -2px);
  box-shadow: 6px 6px 0px #000000 !important;
}
button:active, .btn:active {
  transform: translate(2px, 2px) !important;
  box-shadow: 1px 1px 0px #000000 !important;
}
table tbody tr:hover {
  background: #FEF08A !important;
  color: #000 !important;
}
.brutal-stripe {
  background: repeating-linear-gradient(45deg, #000, #000 10px, #FACC15 10px, #FACC15 20px);
}
""",

    "style-s03-geek-dark.css": """
/* === 极客暗黑增强：CRT 矩阵微光与终端光标闪烁 === */
html { scroll-behavior: smooth; }
@keyframes geekBlink { 0%, 100% { opacity: 1; } 50% { opacity: 0; } }
.geek-cursor::after {
  content: '▋';
  color: #00F2FE;
  animation: geekBlink 1s infinite;
  margin-left: 2px;
}
button, .btn {
  transition: all 0.15s ease;
}
button:hover, .btn:hover {
  box-shadow: 0 0 14px rgba(0, 242, 254, 0.6) !important;
  border-color: #00F2FE !important;
}
table tbody tr:hover {
  background: rgba(0, 242, 254, 0.08) !important;
  box-shadow: inset 2px 0 0 #00F2FE;
}
""",

    "style-s04-glass.css": """
/* === 柔光磨砂增强：流体环境色光晕与悬浮抬升 === */
html { scroll-behavior: smooth; }
.card, .panel, button, .btn {
  transition: transform 0.25s cubic-bezier(0.16, 1, 0.3, 1), box-shadow 0.25s cubic-bezier(0.16, 1, 0.3, 1);
}
.card:hover, .panel:hover {
  transform: translateY(-4px);
  box-shadow: 0 16px 36px rgba(99, 102, 241, 0.2) !important;
}
button:hover, .btn:hover {
  backdrop-filter: blur(20px) saturate(180%);
  border-color: rgba(255, 255, 255, 0.5) !important;
}
table tbody tr:hover {
  background: rgba(255, 255, 255, 0.12) !important;
  backdrop-filter: blur(12px);
}
""",

    "style-s05-cyber.css": """
/* === 赛博机能工业增强：机能斜切警示角与 HUD 脉冲 === */
html { scroll-behavior: smooth; }
@keyframes cyberPulse {
  0%, 100% { box-shadow: 0 0 8px rgba(0, 242, 254, 0.4); }
  50% { box-shadow: 0 0 20px rgba(236, 72, 153, 0.7); }
}
.cyber-hud-active {
  animation: cyberPulse 3s infinite;
}
button:hover, .btn:hover {
  text-shadow: 0 0 8px #00F2FE;
  box-shadow: inset 0 0 10px rgba(0, 242, 254, 0.3);
}
table tbody tr:hover {
  background: rgba(236, 72, 153, 0.12) !important;
  border-left: 3px solid #EC4899;
}
""",

    "style-s06-editorial.css": """
/* === 复古报刊增强：典雅衬线报头与双线边框 === */
html { scroll-behavior: smooth; }
.editorial-dropcap::first-letter {
  font-size: 3.2em;
  float: left;
  line-height: 0.8;
  margin-right: 8px;
  font-family: 'Playfair Display', Georgia, serif;
  color: #991B1B;
}
.editorial-double-line {
  border-top: 3px double #333;
  margin: 16px 0;
}
table tbody tr:hover {
  background: rgba(153, 27, 27, 0.05) !important;
}
""",

    "style-s07-fintech.css": """
/* === 金融高密增强：微型行情呼吸灯与等宽极速刷新 === */
html { scroll-behavior: smooth; }
@keyframes tickerFlash {
  0% { background-color: rgba(16, 185, 129, 0.3); }
  100% { background-color: transparent; }
}
.fin-up { color: #10B981; font-weight: 700; font-family: monospace; }
.fin-down { color: #EF4444; font-weight: 700; font-family: monospace; }
.fin-flash { animation: tickerFlash 1s ease-out; }
table tbody tr:hover {
  background: rgba(16, 185, 129, 0.06) !important;
}
""",

    "style-s08-organic.css": """
/* === 北欧有机增强：暖森大地色系呼吸与胶囊弹性 === */
html { scroll-behavior: smooth; }
.card, .panel, button, .btn {
  transition: all 0.2s cubic-bezier(0.34, 1.56, 0.64, 1);
}
button:hover, .btn:hover {
  transform: scale(1.03);
  box-shadow: 0 8px 20px rgba(194, 100, 62, 0.2) !important;
}
table tbody tr:hover {
  background: rgba(194, 100, 62, 0.08) !important;
}
""",

    "style-s09-vaporwave.css": """
/* === 蒸汽波增强：80s 霓虹粉紫发光与动感地平线 === */
html { scroll-behavior: smooth; }
@keyframes neonShimmer {
  0% { filter: hue-rotate(0deg); }
  100% { filter: hue-rotate(360deg); }
}
.vapor-neon-text {
  text-shadow: 0 0 10px #EC4899, 0 0 20px #8B5CF6;
}
button:hover, .btn:hover {
  box-shadow: 0 0 18px rgba(236, 72, 153, 0.6) !important;
}
table tbody tr:hover {
  background: rgba(139, 92, 246, 0.15) !important;
}
""",

    "style-s10-borderless.css": """
/* === 未来无界增强：弥散柔和环境漫反射与超椭圆 === */
html { scroll-behavior: smooth; }
.card, .panel {
  transition: box-shadow 0.3s ease, transform 0.3s ease;
}
.card:hover, .panel:hover {
  transform: translateY(-2px);
  box-shadow: 0 20px 40px rgba(37, 99, 235, 0.12) !important;
}
button:hover, .btn:hover {
  box-shadow: 0 8px 24px rgba(37, 99, 235, 0.3) !important;
}
table tbody tr:hover {
  background: rgba(37, 99, 235, 0.05) !important;
}
"""
}

def main():
    print("=== 开始对 10 大美学流派 CSS 进行专属微动效增强 ===")
    for filename, extra_css in theme_enhancements.items():
        file_path = os.path.join(STYLES_DIR, filename)
        if os.path.exists(file_path):
            with open(file_path, "r", encoding="utf-8") as f:
                content = f.read()
            if "=== 瑞士理性增强" not in content and "=== 新野兽派增强" not in content and "=== 极客暗黑增强" not in content and "=== 柔光磨砂增强" not in content and "=== 赛博机能工业增强" not in content and "=== 复古报刊增强" not in content and "=== 金融高密增强" not in content and "=== 北欧有机增强" not in content and "=== 蒸汽波增强" not in content and "=== 未来无界增强" not in content:
                with open(file_path, "a", encoding="utf-8") as f:
                    f.write(extra_css)
                print(f"[OK] Enhanced: {filename}")
            else:
                print(f"[SKIP] Already enhanced: {filename}")
    print("=== 10 大美学流派 CSS 优化完成 ===")

if __name__ == "__main__":
    main()
