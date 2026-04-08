# BoneAge Electron Annotator

离线 Electron 标注工具，用于左手骨龄数据集的 **COCO Keypoints + ROI** 标注。

## 目标

- 17 个固定点位（0-16）
- 鼠标左键按顺序标注关键点
- 右键删除已有点
- 中键拖动画布，滚轮缩放
- 自动保存为 COCO 风格 `annotations.json`
- 从关键点导出固定尺寸 ROI patch

## 目录结构

```text
boneage-electron-annotator/
├── package.json
├── README.md
└── src/
    ├── main/
    │   ├── main.js
    │   ├── preload.js
    │   └── utils.js
    ├── renderer/
    │   ├── index.html
    │   ├── renderer.js
    │   └── styles.css
    └── shared/
        └── constants.js
```

## 安装与运行

```bash
cd /data/hxly/projects/boneage-electron-annotator
npm install
npm start
```

## 使用流程

1. 点击 **New project**。
2. 选择项目目录。
3. 选择图像目录。
4. 开始逐张标点。
5. 点击 **Save** 保存为 `annotations.json`。
6. 点击 **Export ROI** 生成 `roi_exports/`。

## 项目文件

创建项目后会在项目目录生成：

- `.annotator/project.json`：项目元数据
- `annotations.json`：COCO 风格标注
- `roi_exports/`：导出的 ROI patch 与 `roi_manifest.json`

## COCO 输出结构

导出的 `annotations.json` 包含：

- `images[]`
- `annotations[]`
- `categories[]`

其中每条 annotation 至少包含：

- `id`
- `image_id`
- `category_id`
- `bbox`
- `area`
- `iscrowd`
- `keypoints`
- `num_keypoints`
- `roi_size`

## 安全基线

本项目默认：

- `contextIsolation: true`
- `nodeIntegration: false`
- `sandbox: true`
- 所有文件读写都在 main process
- renderer 仅通过 preload 暴露最小 API
- 只加载本地资源，不访问远程 URL
- CSP 禁止远程脚本与网络连接

## 后续建议

下一步你可以继续加：

- 可编辑点位名称而不是 0-16
- 骨骺模板/参考图
- 快捷键（1 张图内快速切点）
- 撤销/重做
- 缺失点的更明确显示
- ROI 自定义为每个点不同尺寸
- 按参考数据集结构导入已有 JSON
