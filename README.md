> **声明 / License**：本项目是个人业余项目，仅供学习交流，**禁止商用**。
> 仓库只含代码，不含 VRM 模型 / VRMA 动作 / 音乐 / 房间素材（均为第三方版权，需自行合法获取）。
> 详见 [声明.md](声明.md) 与 [LICENSE](LICENSE)。

# VRM Tavern 看板娘

把 3D 的 VRM 角色放进 SillyTavern：右下角一个悬浮入口，点开是她的房间。
消息驱动表情与动作，可选 TTS 与口型；素材全部来自酒馆自己的 `assets` 目录。

- 只支持 **VRM**（不处理 FBX / Unity 模型），主程序与素材完全分离
- 不绑定角色卡：换卡照样开机，状态按聊天隔离
- 主程序约 740KB（gzip 约 187KB），素材由用户自备

## 两种装法

1. **酒馆助手脚本（推荐，最简单）**
   酒馆助手 → 脚本管理 → 新建 → 粘贴 `dist/vrm-tavern.js` → 启用 → 刷新页面

2. **扩展**
   把整个目录放进 `data/<用户>/extensions/third-party/st-vrm-tavern/`，在扩展面板启用

## 素材放哪

```
data/<用户>/assets/vrm/
├─ web/vrm-core.html     主程序（随包提供）
├─ model/*.vrm           模型
├─ animation/*.vrma      动作
├─ music/*.mp3           配乐
├─ scene/*.glb           房间（可选）
└─ assets.json           清单
```

详见 [docs/素材规范.md](docs/素材规范.md)。

## 许可

- 代码：MIT
- 素材：**不随包分发**。若使用 VRMA_MotionPack（pixiv 版权），请自行取得并遵守其条款，禁止以可提取形式再分发。
