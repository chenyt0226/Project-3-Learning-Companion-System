# 星芽的 3D 组件

## 体验与构建

在仓库根目录运行以下命令。开发页默认位于 http://127.0.0.1:5173/ ，修改源码后刷新即可。构建后的 `dist/伴学星芽.html` 已包含脚本、样式和原有插图，可以单独复制、双击或离线打开。原型目录下的样板 HTML 会加载构建生成的 `../dist/companion.js`。

只想看 3D 星芽模型：打开 `A星芽交互原型-V2/星芽3D模型.html`（模板，加载 `../dist/companion.js`），或构建出的单文件 `dist/星芽3D模型.html`（双击即可，离线可用）。开发服务下对应 http://127.0.0.1:5173/3d 。页面只有 3D 模型和它的互动：拖动旋转、双击或 Home 回正、单击摸摸星芽（气泡 + 庆祝）。

```powershell
npm ci
npm run dev
# 另开终端
npm run validate
npm run typecheck
npm run build
npm test -- http://127.0.0.1:5173/
npm test
```

使用 Node.js 22 或更新版本。Windows 测试默认使用已安装的 Edge，其他平台使用 Playwright Chromium，可通过 `npx playwright install chromium` 安装。浏览器测试将截图保存在 `test-results/`。旧版 `A星芽交互原型-V2/build.cjs` 依赖未随仓库提供的 V1 原件，当前构建使用仓库中的 V2 演示样板。

在家园或伙伴成长页单击伙伴可获得鼓励。旋转、双击回正和方向键适用于独立的星芽 3D 模型。桌宠保留原有菜单。打开待完成的任务，点击「给我一点提示」可观察思考和讲解。完成免审任务、投喂成功、升级或预览正向通知可触发庆祝。人工审核仍由老师处理。

## 造型与资产

`public/models/xingya.obj` + `xingya.mtl` + `xingya-atlas.png` 是同一份网格的 OBJ 版本（`npm run obj` 由 `xingya.glb` 导出，26 个部件、8132 三角面，Y 轴向上、身高约 0.39）。三个文件需同目录存放，OBJ 才能找到贴图；Blender 导入时自动应用 MTL 与图集。OBJ 只有静态网格，不含运行时程序化模型（`model.ts`）的毛絨着色器与骨骼动作。

- 角色依据为 `A星芽交互原型-V2/xingya.png` 和 `joy.png`。星芽个性温和，沿用原型里的鼓励语气。保留奶油色梨形身体、墨青大耳、薄荷耳垫、象牙星、双叶芽、桃色脸颊、藏青眼睛、ω 嘴、星扣领巾和藤蔓尾灯。
- [三视图](assets/xingya-turnaround.png) 由内置 imagegen 根据原画生成。建模用站姿 A-pose 对齐正侧背，运行时遵循原画的坐姿。三视图是美术参考，轮廓和坐姿以后续代码为准。
- [xingya.json](xingya.json) 是 open-bot-avatar v1 几何定义。九段顺时针轮廓依次对应尾巴、灯球、左右耳、芽、躯干、左右脚和头，眼位独立。颜色和动画留在运行时。严格校验使用上游 0.5.2 的 validateAvatar、faceRoom、silhouetteSeams。
- [model.ts](model.ts) 为独立的 Three.js 程序化模型，正脸朝 +Z，Y 轴向上，三视图约 100 像素对应一个模型单位。头、双耳、芽、尾巴分层绑定，双臂采用肩肘双骨骼蒙皮。没有外部 GLB 和网络贴图。
- [plush.ts](plush.ts) 用 Canvas 生成可平铺的法线、粗糙度和绒面色纹。在三角面上按面积分配毛根，通过实例化顶点着色器梳理毛向，手臂绒毛共享蒙皮权重。灯笼使用透射玻璃、背面聚光着色、立体星芯和点光。
- [LearningCompanion3D.tsx](LearningCompanion3D.tsx) 为无 React 依赖的舞台类，管理透视相机、PMREM、灯光、接触阴影、射线拾取、旋转、资源回收及亮暗光照。暗色模式只调整角色灯光，页面延续原主题。
- [animation.ts](animation.ts) 混合姿态、弹簧形变和骨骼动作。[avatar.ts](avatar.ts) 注册 `<study-avatar>`，复用上游时钟、视线、眨眼和过渡。小窗或低配设备减少毛量，目标帧率为 30 或 60。离开视口停止绘制，系统减少动态效果时保留静态表情。无 WebGL2 时使用 [finish.ts](finish.ts) 的 Canvas 分层版本，降级后不支持自由旋转。
- [index.ts](index.ts) 对接任务和讲解，加上 [style.css](style.css) 和 [css.d.ts](css.d.ts) 完成样式集成。主入口在 `A星芽交互原型-V2/伴学星芽-演示样板.html`，家园视图同步维护 `apple.js`。商品小图和登录插图沿用原画。
- 根目录的 package.json、package-lock.json、tsconfig.json、.gitignore 配合 scripts 下的 build.mjs、validate.mjs 和 browser.mjs 提供构建和测试。原型的 check.cjs 验证已有业务流程。

## 业务接口

### 奶蛙 BOT 成长伙伴

双击 `dist/奶蛙成长.html` 或访问开发服务的 `/milk`，可查看六个形态和四种伴学状态。家园、伙伴成长、桌宠和讲解共用当前形态。保留原型的 50 级经验表，按 Lv.1、2–10、11–20、21–30、31–40、41–50 依次显示奶蛋、奶豆、奶鼠、奶狗、奶蛙、奶格玛。原型示例账号从 Lv.8 开始。

点击「预览升级动画」可依次查看或重播五段换形。每段约 2.2 秒，从上一形态起跳，星光聚拢时换形，落地后接入新形态的待机动作。预览不会修改等级或经验。

在伴学原型里，确认升到 Lv.2、11、21、31、41 时，升级弹窗自动播放对应动画。同一形态内升级沿用庆祝动作。等级和经验在确认时更新，提前关闭弹窗会停止播放。开启系统「减少动态效果」时直接显示新形态。

```js
studyCompanion.setGrowthStage(1) // 1–6
player.innerHTML = studyCompanion.evolution(2) // 将奶蛋到奶豆的动画放进现有容器，目标阶段为 2–6
studyCompanion.setState('thinking')
studyCompanion.setState('working')
studyCompanion.setState('celebrate')
```

[六个 BOT v1 定义](milkyfrog.json) 按等级排列。内置 hatch-pet 和 imagegen 生成透明动作帧，按每行一个阶段、每行四帧组成 [WebP 图集](assets/milk.webp)，单帧 384×416。[绘制代码](milk.ts) 使用 open-bot-avatar 的时钟、头部朝向参数和状态变换，角色表情和四肢来自原画序列。图集随构建内联，使用 Canvas 2D，无毛绒材质、外部请求或自由旋转。此图集供项目使用，不是 Codex 桌面宠物安装包。固定预览用 `<study-avatar class="kitty" stage="3"></study-avatar>`。切换到原星芽用 `setCharacter()`。

```js
const pet = window.studyCompanion
pet.setState('thinking')  // 开始检索或批改
pet.setState('working')   // 收到首个讲解片段
pet.setState('idle')      // 结束、取消或出错
pet.setState('celebrate') // 答对、获奖或正向反馈，2.1 秒后回到 idle
pet.poke()                 // 鼓励气泡
```

新状态会取消旧的庆祝计时。默认讲解使用标明「本地示例」的分段文本。仓库没有真实 AI 服务。可在打开任务前传入异步迭代器，让首个非空片段触发 working。请求收到的任务字段仅有名称、说明与人工审核标记。关闭或替换弹窗会中止请求，晚到的片段不再写回。讲解不会判题或发奖。

```js
pet.setTutor(async function* (task, signal) {
  // streamHints 由应用提供，返回 AsyncIterable<string>，并响应取消信号。
  for await (const text of streamHints(task, { signal })) yield text
})
pet.cancel()
pet.setTutor()  // 恢复本地示例
pet.setCharacter(otherV1Definition)  // 校验通过后使用上游通用立体轮廓
pet.setCharacter()  // 切回星芽的专用毛绒模型
```

其他几何 JSON 可用上游通用渲染器直接展示。专属蒙皮和配饰需为新角色单独建模。原型只在页面内保存数据。

### 铁甲成长伙伴

双击 `dist/铁甲成长.html` 或访问开发服务的 `/armor`，可查看六阶红金动力装甲：铁蛋、铁芽、飞翼、重装、星核、天穹。页面与奶蛙成长手册保持同一套交互：六张阶段卡片、待机/思考/讲解/庆祝四种伴学状态，点击卡片依次切换多套动作，点击「预览升级动画」依次播放五段换形。视觉参考红金重甲英雄风格：高饱和赤红主甲、亮金饰条、深酒红阴影与象牙白高光；人形比例调整为更接近写实英雄的窄腰长腿与小头盔，并增加金色肩部翼刺、胸甲饰条与分层裙甲。

六阶造型由 [armor.ts](armor.ts) 用 Three.js 程序化建模与渲染，没有额外模型或网络贴图：从圆润的核心胚甲开始，逐阶长出四肢、肩甲、背部翼片、双联推进器、能量光翼与王冠头饰。装甲使用 PBR 金属材质与 `RoomEnvironment` 环境反射，胸口反应堆、眼缝、足底喷口和光翼由独立发光材质与叠加光晕驱动；页面使用深色战甲实验室风格。WebGL2 不可用时退回静态 Canvas 徽章。

人形战甲按肩、肘、腕、手指、腰、髋、膝、踝分层绑定：待机时有呼吸、重心与手指微动；思考时一手抬到下颌、另一手叉腰并单腿微屈；讲解时双臂前伸、手腕摆动并配合全息面板；庆祝时举臂挥手、屈膝弹跳；升级组装过程中肘膝收拢，锁定后展开。

头盔改为分层装甲面罩：盔壳、下颌护甲、深色密封边框、金色面甲、独立眉骨与眼眶、斜切发光眼缝、鼻梁、颧骨缝线和下巴通风口分层建模；高阶型号追加额头反应宝石、耳部模块与头冠。

升级动画约 3 秒：旧形态蓄能，胸甲与核心留在原地，按下一阶的宽高、厚度与赤红/亮金色进行连续缩放和变色形变，不飞出画面；头部、四肢与背部武装则拆解飞散。闪光换形后胸甲保持连续，新头部、四肢、背部武装依次飞入并锁定组装，最后展开光翼与光环，带胸部扫描线、锁定闪光、冲击波环与粒子。角色全程不转圈。系统开启「减少动态效果」时直接显示新形态。

点击卡片会按顺序轮换 8 套动作：挥手、敬礼、掌心炮、鞠躬、伸懒腰、蓄力蹲、摊手展示、欢呼；页面上的动作条可直接指定并让全部战甲演示。每套动作约 2 秒后回到待机。`armor-avatar` 元素可单独使用：

```html
<armor-avatar stage="3"></armor-avatar>
<armor-avatar stage="4" evolve></armor-avatar>
```

`stage` 为 1–6；`evolve` 表示从上一阶播放入场动画。元素内叠放 WebGL 画布与 2D 特效画布，特效画布同时写入 `data-phase`（`before` / `after` / `settled`）。页面提供 `window.armorGrowth.stages`、`actions`、`setState(state)`、`play(to)`（目标阶段 2–6）与 `playAction(id, target?)`，便于控制台或测试调用。建模、动画、场景与组件都在 [armor.ts](armor.ts)，页面骨架在 [铁甲成长.html](铁甲成长.html)，构建后输出单文件 `dist/铁甲成长.html`。

## 三视图生成提示词

使用内置 imagegen，输入图片为 `A星芽交互原型-V2/xingya.png`。

> Produce a professional wide landscape 3D character orthographic turnaround reference sheet, using the provided original Xingya study companion as the exact design reference. One clean white background, THREE same-scale full-body models across in one row, evenly spaced, fully visible, lots of room between silhouettes. Exactly front orthographic, perfect left-facing 90-degree side profile, and perfect 180-degree rear orthographic view. NO perspective or three-quarter view. Same neutral standing relaxed A pose in all 3 views, small rounded arms held slightly outward and down, little boot-like feet on identical baseline, big head, adorable very short plump body. Eye level camera, fine pale grey horizontal construction guides behind characters aligning leaf tip, eyes, shoulders and feet; discreet small grey labels FRONT, SIDE, BACK below the baseline. No title. Keep reference character identity precisely. Warm vanilla-cream, soft matte resin/clay designer toy finish, satin teal, subtle microtexture. Oversize deep petrol teal wing-shaped ears swept up to rounded points, soft pale mint cushion inner ears, ivory four-point star inset on each ear front, two small cream tufts. Exactly two lime sprout leaves, short curved green stem on crown. Tall dark shiny oval ink eyes with tiny white catchlights, peach round blush, tiny gentle w mouth. Rich deep teal scarf wrapped around neck, tied on character's left, short double knot ends and raised gold four-point sparkle brooch at front. One continuous thin curved dark-teal vine tail attached at lower back, curls to character's right (viewer left front; viewer right back), ending in a single luminous golden spherical lantern with teal leaf cap and glowing star. On rear show only back of ears, scarf and tail, no face or front markings. Very soft uniform studio lighting, no cast shadows, no ground plane, no texture on background. Meticulously consistent proportions and matching asymmetric accessories across views.
