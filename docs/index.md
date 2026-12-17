---
nav:
  title: 组件总览
  path: /components
group:
  title: 表格组件
  path: /components/table
hero:
  title: agglo-tree-table
  description: 面向金融报表与大数据场景的 React 树形聚合表格：严格 BigNumber 聚合、Map 分组、虚拟滚动、列管理与主题定制
  actions:
    - text: 快速开始
      link: /agglo-tree-table
features:
  - title: 数据推导视图
    emoji: 🧭
    description: 输入数据与配置经 useMemo 推导出分组树、聚合结果与可见行窗口，交互只改状态
  - title: 精确聚合
    emoji: 📊
    description: addBNkeys 全程 BigNumber 累加并返回精确十进制字符串；addkeys 数值求和；equalKeys 严格一致才显示
  - title: 多级树形分组
    emoji: 🌲
    description: 每层 Map 索引实现 O(n × 层级) 分组，支持展开/收起、全部展开、数字 rowKey 与稳定分组 key
  - title: 虚拟滚动
    emoji: 🚀
    description: 基于 rc-virtual-list 只渲染可见行窗口，适配万级以上的大数据表格
  - title: 列与分组管理
    emoji: 🎛️
    description: 列显示/隐藏、拖拽排序、分组与聚合配置；切换列可见性保留 render 与 ReactNode 标题
  - title: 可维护的工程质量
    emoji: ✅
    description: 纯函数树工具、不可变聚合、17 个 Vitest 测试、类型检查与 ESM/CJS 双格式构建
---

## 简介

`agglo-tree-table` 是一个面向金融报表和大数据场景的 React 树形表格组件。它把多级分组、BigNumber 精确聚合、虚拟滚动、列管理、分组管理和主题配置收在一个组件里。

组件按“数据决定视图”的原则组织：`dataSource`、`columns`、`groupKeys`、`AggregateKeys`、`sort`、展开状态等输入只维护一份状态，分组树、聚合结果、列宽覆盖与当前可见行都由状态推导出来。`ColumnManager`、`GroupManager` 和展开/收起操作只修改状态，不直接操作行 DOM。

## 组件列表

- [AggloTreeTable](./agglo-tree-table) - 聚合树形表格：分组、聚合、虚拟化、列管理与主题
- [VirtualTable](./virtual-table) - 底层虚拟表格组件
- [StickyContainer](./sticky-container) - 粘滞容器组件
- [ColumnManager](./column-manager) - 列管理器
- [GroupManager](./group-manager) - 分组与聚合配置管理器

## 数据流

```text
dataSource + groupKeys
        │  buildGroupedTree（每层 Map 索引）
        ▼
   分组树
        │  aggregateTree（addkeys / addBNkeys / equalKeys / sort）
        ▼
processedDataSource（分组行 + 聚合汇总行）
        │  VirtualTable（expandedRowKeys + 滚动位置 + 列宽覆盖 + 可见列）
        ▼
   当前可见行窗口 → DOM
```

- **分组**：`buildGroupedTree` 每层使用 Map 索引，复杂度 O(n × 分组层级)；不修改输入行，分组行 key 由完整分组路径生成。
- **聚合**：`aggregateTree` 不修改输入树；`addBNkeys` 全程使用 BigNumber 累加并返回精确十进制字符串；`addkeys` 转成数值后求和；`equalKeys` 用严格相等比较并正确处理 null / undefined。
- **渲染**：`VirtualTable` 维护 `expandedRowKeys`、滚动位置与列宽覆盖，展开/收起、全部展开/收起或容器 resize 后用户拖拽的列宽仍会保持；失效的展开 key 不再参与行渲染和图标判断。

## 安装

```bash
npm install agglo-tree-table
# 或
pnpm add agglo-tree-table
# 或
yarn add agglo-tree-table
```

## 快速开始

```tsx
import React from 'react';
import { AggloTreeTable } from 'agglo-tree-table';

const columns = [
  { title: '部门', dataIndex: 'department', width: 140 },
  { title: '组别', dataIndex: 'group', width: 140 },
  { title: '姓名', dataIndex: 'name', width: 120 },
  { title: '薪资', dataIndex: 'salary', width: 140 },
];

const data = [
  { id: '1', department: '技术部', group: '前端组', name: '张三', salary: '15000.00' },
  { id: '2', department: '技术部', group: '前端组', name: '李四', salary: '18000.50' },
  { id: '3', department: '技术部', group: '后端组', name: '王五', salary: '19000.00' },
  { id: '4', department: '产品部', group: '产品组', name: '赵六', salary: '20000.00' },
];

export default () => (
  <AggloTreeTable
    columns={columns}
    dataSource={data}
    rowKey="id"
    groupKeys={['department', 'group']}
    AggregateKeys={{ addBNkeys: ['salary'] }}
    expandable={{ showExpandAll: true }}
  />
);
```

`addBNkeys` 的分组汇总值是精确十进制字符串（例如 `'33000.5'`），展示时可直接渲染或交给金额格式化函数。

## 纯函数 API

树数据处理本身不依赖 React，可直接复用：

```ts
import { buildGroupedTree, aggregateTree, buildAggregatedTree } from 'agglo-tree-table';

const grouped = buildGroupedTree(rows, ['department', 'group'], 'id', 'expand');
const aggregated = aggregateTree(grouped, { addBNkeys: ['salary'] }, (a, b) =>
  String(a.department).localeCompare(String(b.department)),
);
const same = buildAggregatedTree(rows, ['department', 'group'], 'id', 'expand', {
  addBNkeys: ['salary'],
  equalKeys: ['currency'],
});
```

`TreeClass` 仍保留用于兼容旧代码：`creatTreeData` / `createTreeData` 生成分组树，`addTree` 返回聚合后的新树。

## 组件能力

- 多级分组：`groupKeys` 支持任意层级；`expandable` 支持默认展开、自定义展开图标、全部展开/收起与 ref 方法。
- 精确聚合：`addkeys`、`addBNkeys`、`equalKeys`。
- 动态列：`columns` 属性变化时同步列配置；`showColumnManagement` 支持显示/隐藏、嵌套列与拖拽排序，切换可见性保留 render / onCellClick / ReactNode 标题。
- 分组配置：`showGroupManagement` 让用户在界面上调整分组字段与聚合字段；`useHighPrecision` 控制新聚合字段默认进入 `addBNkeys` 还是 `addkeys`。
- 主题与布局：内置 `light` / `dark` / `antd` / `agGrid` 等主题，支持自定义 `TableTheme`、粘性表头与自适应列宽。

## 质量与开发

```bash
pnpm install
pnpm test        # Vitest + Testing Library，17 个测试
pnpm typecheck   # tsc --noEmit
pnpm build       # 输出 ESM / CJS / d.ts / style.css
pnpm dev         # 启动开发服务器
pnpm docs:dev    # 本地启动本文档站
pnpm docs:build  # 构建文档站
```

详细 API、示例与设计说明见 [AggloTreeTable 文档](./agglo-tree-table)；仓库源码与 issue 见 [GitHub](https://github.com/LiShaozheli/agglo-tree-table)。
