---
nav:
  title: AggloTreeTable
  path: /components
group:
  title: 表格组件
  path: /components/table
---

# AggloTreeTable - 聚合树形表格

AggloTreeTable 是一个面向金融报表与大数据的 React 树形表格组件：支持多级数据分组、BigNumber 精确聚合、虚拟滚动、列管理、分组管理与主题定制。组件按“数据 + 配置 + 交互状态推导视图”的方式实现，所有展示结果都可以由输入状态重新计算。

## 设计思想：由数据推导视图

```text
dataSource + groupKeys
        │  buildGroupedTree（每层 Map 索引）
        ▼
   分组树
        │  aggregateTree（addkeys / addBNkeys / equalKeys / sort）
        ▼
processedDataSource（分组行 + 聚合行）
        │  VirtualTable（展开状态 + 列宽覆盖 + 可见列 + height 驱动虚拟窗口）
        ▼
   当前可见行窗口 → DOM
```

- `AggloTreeTable` 使用 `useMemo` 从 `dataSource`、`groupKeys`、`AggregateKeys`、`sort` 直接派生 `processedDataSource`。
- `GroupManager` / `ColumnManager` 的交互只更新配置状态；展开、收起、全部展开/收起只更新 `expandedRowKeys`。
- `VirtualTable` 把展开状态、滚动位置、列宽覆盖和可见列推导成最终渲染的列与可见行；拖拽过的列宽不会因展开/收起或容器 resize 而丢失。
- 分组与聚合本身由纯函数完成，不修改输入数据，可在非 React 环境或服务端复用。
- 设置 `height` 时，VirtualTable 把视口高度与 `itemHeight` 传给 `rc-virtual-list`，只挂载可见窗口附近的行；未设置 `height` 时表格自然展开、渲染全部行（适合小数据）。

## 代码演示

### 基础用法

通过 `groupKeys` 指定分组字段，`AggregateKeys` 指定聚合规则。

<code src="../examples/basic-example.tsx" title="基础示例" description="按部门、组别分组，展示普通求和、BigNumber 精确求和与 equalKeys"></code>

### 使用列管理功能

通过 `showColumnManagement` 启用列管理，支持列显示/隐藏、嵌套列与拖拽排序；切换可见性时会保留列的 `render`、`onCellClick` 与 ReactNode 标题。

<code src="../examples/column-management-example.tsx" title="列管理示例" description="展示内置列管理功能"></code>

### 使用全部展开/收起功能

通过 `expandable.showExpandAll` 显示全部展开/收起按钮，也通过 `ref` 调用 `expandAll` / `collapseAll`。

```tsx
import React, { useRef } from 'react';
import { AggloTreeTable, type AggloTreeTableHandles } from 'agglo-tree-table';

const columns = [
  { title: '资产类别', dataIndex: 'assetClass', width: 150 },
  { title: '行业', dataIndex: 'sector', width: 150 },
  { title: '标的', dataIndex: 'instrument', width: 150 },
  { title: '名义金额', dataIndex: 'notional', width: 140 },
];

const data = [
  { id: '1', assetClass: '股票', sector: '科技', instrument: 'AAPL', notional: '1000000.00' },
  { id: '2', assetClass: '股票', sector: '科技', instrument: 'GOOGL', notional: '2000000.00' },
  { id: '3', assetClass: '股票', sector: '金融', instrument: 'JPM', notional: '1500000.00' },
  { id: '4', assetClass: '债券', sector: '政府', instrument: 'T-Bond', notional: '3000000.00' },
];

export default () => {
  const ref = useRef<AggloTreeTableHandles>(null);

  return (
    <div>
      <button onClick={() => ref.current?.expandAll()}>全部展开</button>
      <button onClick={() => ref.current?.collapseAll()}>全部收起</button>
      <AggloTreeTable
        ref={ref}
        columns={columns}
        dataSource={data}
        groupKeys={['assetClass', 'sector']}
        AggregateKeys={{ addBNkeys: ['notional'] }}
        rowKey="id"
        expandable={{ showExpandAll: true }}
      />
    </div>
  );
};
```

### 嵌套表头示例

<code src="../examples/nested-header-example.tsx" title="嵌套表头示例" description="使用嵌套表头组织复杂的列结构"></code>

### 虚拟滚动（2000 行）

设置 `height` 后 `VirtualTable` 把视口高度与行高传给 `rc-virtual-list`，只渲染可见窗口附近的行；滚动时行内容动态替换。未设置 `height` 时会渲染全部行。

<code src="../examples/virtual-scroll-example.tsx" title="虚拟滚动示例" description="2000 条明细，height=360，仅挂载可见行附近的行"></code>

## API

### AggloTreeTableProps

| 属性 | 说明 | 类型 | 默认值 |
| --- | --- | --- | --- |
| groupKeys | 用于分组的键，按层级顺序排列 | `string[]` | `-` |
| AggregateKeys | 数据聚合配置 | `AggregateKeysType` | `-` |
| sort | 树节点排序函数；不传则保持输入顺序 | `(a: any, b: any) => number` | `-` |
| columns | 表格列配置 | `VirtualTableColumn[]` | `-` |
| dataSource | 表格数据源 | `Array<Record<string, any>>` | `[]` |
| rowKey | 唯一行键 | `string` | `id`（未传时兜底） |
| showColumnManagement | 是否显示列管理器 | `boolean` | `false` |
| columnManagerPosition | 列管理器位置 | `'left' \| 'right'` | `'right'` |
| showGroupManagement | 是否显示分组管理器 | `boolean` | `false` |
| groupManagerPosition | 分组管理器位置 | `'top' \| 'bottom'` | `'top'` |
| useHighPrecision | 分组管理器新增聚合字段时默认归入 `addBNkeys` | `boolean` | `false` |
| width / height | 容器宽高 | `number \| string` | `'100%'` / `-` |
| resizable | 是否允许拖拽调整列宽 | `boolean` | `true` |
| theme | 内置主题名或自定义 `TableTheme` | `'default' \| 'antd' \| 'agGrid' \| 'light' \| 'dark' \| TableTheme` | `'light'` |
| loading | 加载状态 | `boolean` | `false` |
| expandable | 可展开配置 | `ExpandableProps` | `-` |

> `displayColumns` 在当前版本未实现，已从 API 中移除；请通过 `columns` 的 `visible` 字段或列管理器控制可见列。

### AggregateKeysType

| 属性 | 说明 | 类型 | 默认值 |
| --- | --- | --- | --- |
| addkeys | 普通数值求和的键：输入转 number 后相加，分组结果返回 number | `string[]` | `-` |
| addBNkeys | BigNumber 精确求和的键：全程 BigNumber 累加，分组结果返回精确十进制字符串（如 `'52000.5'`） | `string[]` | `-` |
| equalKeys | 仅当所有子项值严格相等时才显示该值；否则显示 `''`（包括 null / undefined 的边界处理） | `string[]` | `-` |

同一字段同时出现在多个列表时，优先级为 `addkeys` → `addBNkeys` → `equalKeys`。

### ExpandableProps

| 属性 | 说明 | 类型 | 默认值 |
| --- | --- | --- | --- |
| defaultExpandedRowKeys | 默认展开的行键，内部统一归一化为字符串（支持数字 rowKey） | `string[]` | `-` |
| childrenColumnName | 数据中子项列的名称 | `string` | `children` |
| expandDataIndex | 展开列的数据索引 | `string` | `expand` |
| expandRowByClick | 是否点击整行（按钮/链接/输入框等交互元素除外）切换展开；存在 `groupKeys` 时默认开启；为 `false` 时仍显示展开列，点击展开图标切换 | `boolean` | `false`（有分组时 `true`） |
| indentSize | 每级缩进像素 | `number` | `15` |
| expandColumnWidth | 展开列宽度 | `number` | `150` |
| expandColumnTitle | 展开列标题 | `ReactNode` | `-` |
| expandIcon | 自定义展开图标渲染器 | `(isExpend: boolean, value: ReactNode, record: Record<string, any>) => ReactNode` | `-` |
| showExpandAll | 是否显示全部展开/收起按钮 | `boolean` | `false` |
| onExpandAll / onCollapseAll | 全部展开/收起回调 | `() => void` | `-` |

### AggloTreeTableHandles

| 方法名 | 说明 | 类型 |
| --- | --- | --- |
| expandAll | 展开所有可展开节点 | `() => void` |
| collapseAll | 收起所有节点 | `() => void` |

## 纯函数工具

组件入口同时导出不依赖 React 的树数据工具：

```ts
import {
  buildGroupedTree,
  aggregateTree,
  buildAggregatedTree,
  type AggregateKeysConfig,
} from 'agglo-tree-table';

const tree = buildAggregatedTree(rows, ['department', 'group'], 'id', 'expand', {
  addkeys: ['age'],
  addBNkeys: ['salary'],
  equalKeys: ['performance'],
} satisfies AggregateKeysConfig);
```

| 导出 | 说明 |
| --- | --- |
| `buildGroupedTree(dataSource, groupKeys, rowKey, expandDataIndex, childrenColumnName?)` | 用每层 Map 索引构建多级分组树，复杂度 O(n × 分组层级)，不修改输入行；分组行 key 由完整路径生成；`childrenColumnName` 默认 `children` |
| `aggregateTree(tree, aggregateKeys, sort?, childrenColumnName?)` | 不可变地聚合与排序；返回新树，不修改输入；支持自定义子项字段 |
| `buildAggregatedTree(dataSource, groupKeys, rowKey, expandDataIndex, aggregateKeys?, sort?, childrenColumnName?)` | 分组 + 聚合 + 排序的一次性入口 |
| `TreeClass` | 兼容旧版的类包装；`creatTreeData` 保留并新增拼写正确的 `createTreeData`，`addTree` 返回聚合后的新树 |

## 质量与测试

- 32 个 Vitest + Testing Library 运行时测试（6 个测试文件）覆盖聚合边界、多级分组、稳定 key、自定义子项字段、虚拟列表高度接线、默认展开列、行点击展开、键盘展开与 aria 状态、数据更新后的全部展开、字符串列宽、父级列隐藏、列配置同步、数值展开 key、展开后的列宽保持；另有泛型正反例类型测试。
- 运行：`pnpm test`、`pnpm typecheck`、`pnpm build`。
- 构建产物：`dist/index.es.js`、`dist/index.cjs.js`、`dist/index.d.ts`、`dist/style.css`。

## TypeScript 泛型

`AggloTreeTable<T>`、`VirtualTable<T>`、`VirtualTableColumn<T>`、`ExpandableProps<T>`、`AggregateKeysType<T>` 与树工具函数都支持行类型泛型，默认 `T = Record<string, any>`：

```tsx | pure
import { AggloTreeTable, type VirtualTableColumn } from 'agglo-tree-table';

interface Position {
  id: string;
  department: string;
  salary: string;
  age: number;
}

const columns: VirtualTableColumn<Position>[] = [
  { title: '部门', dataIndex: 'department', render: (_value, record) => `${record.department} (${record.age})` },
  { title: '薪资', dataIndex: 'salary' },
];

<AggloTreeTable<Position>
  rowKey="id"
  columns={columns}
  dataSource={positions}
  groupKeys={['department']}
  AggregateKeys={{ addBNkeys: ['salary'], addkeys: ['age'] }}
  sort={(a, b) => a.age - b.age}
  onRow={record => ({ 'data-age': record.age })}
  expandable={{ expandIcon: (_open, _value, record) => record.id }}
/>;
```

- `rowKey`、列 `dataIndex`、`groupKeys`、`AggregateKeys`、`sort` 访问的字段以及 `render` / `onCellClick` / `onRow` / `expandIcon` 的 `record` 都受 `T` 约束。
- 不写显式泛型时 `T` 从 `dataSource` 推断；`NoInferRow<T>` 避免列配置干扰推断，并兼容未内置 `NoInfer` 的 TypeScript 版本。

## 无障碍基础

- 表格使用 `role="table"` / `row` / `columnheader` / `cell` 语义；展开列单元格使用 `role="button"`、`aria-expanded` 与展开/收起 `aria-label`，支持 `Enter` / `Space` 切换。
- `expandRowByClick` 行自身支持 `Enter` / `Space` 展开（按钮、链接、输入框等交互元素不触发行展开）。
- `ColumnManager` 与 `GroupManager` 的主要按钮、勾选框、选择框支持 `aria-label` 与基础键盘操作；复杂拖拽的完整键盘化暂不在支持范围内。

## 使用场景

- 金融持仓、估值、风险报表：按账簿、资产类别、交易对手等多维分组，金额字段使用 `addBNkeys` 保持精度。
- 中后台运营报表：需要列显示/隐藏、拖拽排序、列宽调整与主题统一。
- 数据量在万级以上的树形明细表：设置 `height` 后虚拟滚动只渲染可见窗口。

更多使用细节与变更记录见 [GitHub 仓库](https://github.com/LiShaozheli/agglo-tree-table) 与 `CHANGELOG.md`。
