---
nav:
  title: 组件总览
  path: /components
group:
  title: 表格组件
  path: /components/table
hero:
  title: agglo-tree-table
  description: 面向金融报表与大数据场景的 React 树形聚合表格：精确聚合、虚拟滚动、列管理与主题定制
  actions:
    - text: 查看在线示例
      link: /agglo-tree-table
    - text: GitHub
      link: https://github.com/LiShaozheli/agglo-tree-table
features:
  - title: 数据推导视图
    emoji: 🧭
    description: 数据与配置经纯函数推导出分组树、聚合结果和可见行窗口，交互只更新状态
  - title: 精确聚合
    emoji: 📊
    description: addBNkeys 全程 BigNumber 累加并返回精确十进制字符串；addkeys 数值求和；equalKeys 严格一致才展示
  - title: 多级树形分组
    emoji: 🌲
    description: 每层 Map 索引实现 O(n × 层级) 分组，支持展开/收起、全部展开与稳定分组 key
  - title: 虚拟滚动
    emoji: 🚀
    description: 传入 height 后由 rc-virtual-list 只渲染可见窗口；未传 height 时渲染全部行
  - title: 列与分组管理
    emoji: 🎛️
    description: 列显示/隐藏、拖拽排序、分组与聚合配置；切换可见性保留 render 与 ReactNode 标题
  - title: 双格式构建
    emoji: 📦
    description: 输出 ESM、CJS、类型声明与样式文件，带行类型泛型、Vitest 测试与基础键盘无障碍
---

## 从这里开始

- **[在线示例与组件文档](./agglo-tree-table)**：4 个可交互示例、设计思想、完整 Props / Handles / 聚合语义、纯函数 API。
- **[VirtualTable 文档](./virtual-table)**：底层虚拟表格的列、展开、主题与行为说明。
- **[ColumnManager 文档](./column-manager)**：列显示/隐藏、嵌套列、拖拽排序。
- **[GroupManager 文档](./group-manager)**：界面化配置分组与聚合字段。
- **[StickyContainer 文档](./sticky-container)**：粘性表头与滚动容器。
- **[GitHub 仓库](https://github.com/LiShaozheli/agglo-tree-table)** · **[npm 包](https://www.npmjs.com/package/agglo-tree-table)**

## 安装

```bash
npm install agglo-tree-table
# 或
pnpm add agglo-tree-table
```

## 快速入口

- 想先看效果：打开 [基础用法](./agglo-tree-table#基础用法)
- 想接业务数据：查看 [AggloTreeTableProps](./agglo-tree-table#agglotreetableprops) 与 [AggregateKeysType](./agglo-tree-table#aggregatekeystype)
- 想在非 React 场景复用分组聚合：查看 [纯函数工具](./agglo-tree-table#纯函数工具)
- 想了解实现与测试：见 [GitHub 仓库](https://github.com/LiShaozheli/agglo-tree-table) 与 [CHANGELOG](https://github.com/LiShaozheli/agglo-tree-table/blob/main/CHANGELOG.md)
