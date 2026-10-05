# ProjectEve Mod 接入规范 v1

日期：2026-10-03。本版是通用内容注册表的第一批可运行实现：外部文件夹、清单、依赖、加载顺序、数据覆盖、人物贴图、状态显示。用户不需要重新编译游戏。

注册键统一为 kind:id；新增玩法定义继续通过该注册表接入，不再给每类内容另造加载器。当前真正被游戏消费的键见下表，注册一个尚无消费者的键不会自动生成玩法。

## 已支持的内容

| 键 | 文件 | 生效位置 | 约束 |
|---|---|---|---|
| player:traveler | JSON | 玩家移动、加速、制动与转身 | moveSpeed 0.5–12；acceleration/braking 5–100；turnSpeed 90–1440 |
| enemy:skeleton | JSON | 山洞和区域 A 的占位近战敌人 | health 1–1000；moveSpeed 0.1–10；damage 1–100；detectionRange 2–30；windup 0.15–5；recovery 0.1–5 |
| reward:chapter-a | JSON | 宝箱和营地完成奖励 | chest/completion 整数 1–1000 |
| texture:player-skin | PNG/JPG | 人物身体/脸/护甲贴图 | 沿用当前模型 UV；不覆盖剑；建议 1–2K，文件不超过 8MB |

当前覆盖整条定义，按示例提供完整字段。非法数值使用整条内置默认值，并记入模组问题列表。数值调整在新场景初始化时消费；文件修改须重启游戏。

## 安装和启用

游戏旁 Mods/<模组ID>/mod.json，或用户存档目录 Mods/<模组ID>/mod.json。设置 → 模组可查看已加载模组数量、名称、版本与问题数量，复制两种目录路径。详细问题写入 Player.log。

完整示例在 Unity/ModExamples/eve.training。Windows 构建会将它放到 Mods/eve.training；默认 enabled=false。改为 true 后重启，玩家速度变为 7，敌人生命 40，宝箱物资 10、交付物资 15。退出或新建游戏会自动保存，试模组建议先备份单槽存档。

~~~text
Mods/
  eve.training/
    mod.json
    data/
      player.json
      enemy.json
      reward.json
~~~

~~~json
{
  "apiVersion": 1,
  "id": "eve.training",
  "name": "练习模式示例",
  "version": "1.0.0",
  "enabled": true,
  "priority": 10,
  "dependencies": [],
  "content": [
    { "kind": "player", "id": "traveler", "file": "data/player.json" },
    { "kind": "enemy", "id": "skeleton", "file": "data/enemy.json" },
    { "kind": "reward", "id": "chapter-a", "file": "data/reward.json" }
  ]
}
~~~

数据文件示例：

~~~json
{ "moveSpeed": 7, "acceleration": 40, "braking": 50, "turnSpeed": 1000 }
~~~

~~~json
{ "health": 40, "moveSpeed": 1.5, "damage": 8, "detectionRange": 7, "windup": 1.1, "recovery": 1.5 }
~~~

~~~json
{ "chest": 10, "completion": 15 }
~~~

人物换肤在 content 中加 texture / player-skin / textures/player.png，并在模组内部放入对应贴图。原贴图/UV参考 Assets/ThirdParty/Quaternius/Characters/Textures/Warrior_Texture.png。

## 加载规则

1. 启动时扫描游戏目录，再扫描用户目录。只扫描每个根下第一层子目录，不递归找未知包。
2. ID/kind 只能用小写字母开头、字母数字及点/横线/下划线，最长 64 字符。模组名称最长 80 字，版本最长 32 字。
3. 同 ID 的第二份模组拒绝加载，避免两个目录中同名副本悄悄替换。重复定义则按下面顺序覆盖，日志注明覆盖者。
4. 依赖必须先成功加载；剩余可加载候选按 priority 从小到大、相同优先级按 ID 字典序。较晚的定义覆盖较早的相同 kind:id。依赖优先于 priority。
5. 缺依赖、环依赖、依赖加载失败时，相关模组跳过，其他有效模组继续加载。一个包存在文件/清单问题时不提交该包的部分定义。
6. apiVersion 只接受 1；version 当前是展示字符串，dependencies 只检查 ID，尚无语义版本范围。
7. 文件必须在模组目录内，不接收绝对路径、目录逃逸或符号链接/目录联接。清单不超过 128KB，每包最多 256 项，每根最多扫描 128 个包；JSON不超过1MB，图像不超过8MB。
8. 开关为清单 enabled；没有游戏内开关和热重载。模组自身许可放在包中，数据/贴图来源由作者声明。

测试可用命令行 -eveMods <独立测试目录> 指定替代目录；自动化回归默认不加载用户 Mod，避免污染基线。

## 存档约定

当前存档升级至 v4，兼容 v1～v3。v4 新增魂契、营火和瓦恩救援标记；旧第一章存档补魂契，营火与瓦恩标记重新交互获得。奖励仍在获得时记录实际金额，读档不按当前 Mod 数值重新计算；禁用奖励模组不会抹掉已领物资，重新交付也不会重复奖励。对话内容尚未加入 Mod 消费接口。

尚未保存每个敌人的当前生命：未死亡敌人恢复为当前模组定义的满生命。Mod 变更会影响新场景敌人和移动参数；目前只有单人模式，无跨玩家 Mod 一致性协议。

## 后续扩展边界

- 第二批：正式装备/技能/词条/任务消费者与命名空间规范；沿用 kind:id 注册机制。
- 第三批：自定义地图/人物/动画的 Unity AssetBundle 加载、挂点和碰撞校验、引擎版本/渲染管线兼容检查及示例工程。不能把运行时 FBX 当可直接导入的资源。
- 第四批：脚本扩展 API、包版本范围、游戏内启用/禁用、存档所用模组清单与联机一致性。DLL/任意脚本加载尚未实现，不把数据 Mod 宣称为任意代码插件系统。

这几批属于明确的剩余工作，不是本版已有能力。
