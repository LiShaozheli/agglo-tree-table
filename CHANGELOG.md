# Changelog

## 1.1.0 — 2026-12-17

### Fixed

- `addBNkeys` 聚合改为全流程 BigNumber 累加，最终返回精确十进制字符串，不再在每一步转成 JS `number` 导致大额或小数精度丢失。
- `addkeys` 先把值转换为有限数值再相加，避免数字字符串被拼接；非数值/空值按 0 处理。
- `equalKeys` 正确处理首个值为 `null` / `undefined` 的情况；只有所有子项严格相等时才显示值，否则显示空字符串。
- 分组改为每层 Map 索引（O(n × 分组层级)），不再对每组重复扫描整个列表；分组行 key 由完整分组路径生成，稳定且区分 `undefined` / `null` 等值。
- 聚合过程不修改输入行或输入树；排序不再使用恒返回 1 的默认比较器。
- `AggloTreeTable` 的 `processedDataSource` 改为 `useMemo` 直接派生，避免首屏空表闪烁与多余渲染；`columns`、`groupKeys`、`AggregateKeys` 属性变化会正确同步，内联数组/对象引用变化不会重置本地状态。
- `VirtualTable` 用户拖拽后的列宽在展开、收起、全部展开/收起和容器尺寸变化后保持；展开 key 统一归一化为字符串，数据变化后失效的 key 不再影响展开图标和行渲染。
- `ColumnManager` 切换列可见性时不再使用 `JSON.parse(JSON.stringify(columns))`，保留 `render`、`onCellClick`、ReactNode 标题等不可序列化字段；行 hover 改用 CSS 变量，不再直接修改 DOM style。
- `VirtualTable` 现在把 `height` 与 `itemHeight` 真正传给 `rc-virtual-list`：设置 `height` 后只渲染可见窗口附近的行，默认展开列不再依赖 `expandRowByClick`；支持点击整行展开（交互控件除外）、自定义 `childrenColumnName`、数据更新后表头全部展开使用最新行键。
- 修复字符串列宽（如 `'80px'`、`'20%'`）在比例缩放时被算成 0 的问题；嵌套分组父列的 `visible: false` 现在会隐藏整个分支。
- `ColumnManager` 支持把子列拖到其他父分组、把分组列连同子树拖到其他分组，并正确切换带 `dataIndex` 的父级列整组可见性；`GroupManager` 同时展示并可分别移除 `addkeys` 与 `addBNkeys` 标签。
- `StickyContainer` 修复固定元素高度旧闭包问题，减少重复 DOM 扫描，并同步监听容器滚动与水平偏移；`TableHeader` 拖拽列宽时同步更新表头与单元格宽度。
- 导出 `TableTheme`、`ColumnManager`、`GroupManager` 及其 Props 类型；React peer 范围收紧为 `^17 || ^18 || ^19`（构建产物使用 `react/jsx-runtime`）。
- 完整行类型泛型：`VirtualTable<T>`、`AggloTreeTable<T>`、`VirtualTableColumn<T>`、`ExpandableProps<T>`、`AggregateKeysType<T>`、`DataTreeType<T>`、`AggregateKeysConfig<T>`、`TreeSort<T>`、`TreeClass<T>` 与 `buildGroupedTree<T>` / `buildAggregatedTree<T>`；`rowKey`、列 `dataIndex`、`groupKeys`、`AggregateKeys`、`sort` 及 `render` / `onCellClick` / `onRow` / `expandIcon` 的 `record` 受行类型约束，支持 `dataSource` 自动推断与显式 `<AggloTreeTable<Row>>`；新增 `NoInferRow<T>` 辅助类型。
- 基础无障碍：表格、行、表头、单元格增加 `role="table"/"row"/"columnheader"/"cell"`；展开列使用 `role="button"`、`aria-expanded`、展开/收起标签并支持 Enter/Space；`expandRowByClick` 行支持 Enter/Space；ColumnManager / GroupManager 主要按钮、勾选框、选择框带 `aria-label` 与基础键盘操作。

### Added

- 导出纯函数 `buildGroupedTree`、`aggregateTree`、`buildAggregatedTree` 及类型 `DataTreeType`、`AggregateKeysConfig`、`TreeSort`、`VirtualTableColumn`；`TreeClass` 保留为兼容包装并新增 `createTreeData` 拼写。
- 引入 Vitest + Testing Library 单元测试（32 个运行时测试、6 个测试文件）与泛型正反例类型测试（`src/type-inference.test-d.tsx`），覆盖聚合精度/边界、分组稳定性、自定义子项字段、虚拟列表接线、默认展开、行点击/键盘展开、aria 状态、全部展开刷新、字符串列宽、父级隐藏、列配置同步、展开 key 归一化、列宽保持与列管理器跨父级移动。
- `typecheck` 脚本、`vitest.config.ts`、`packageManager` / `engines` 字段、库 `exports` 映射；修正 `main` 指向 `dist/index.cjs.js`，构建输出 `dist/index.es.js`、`dist/index.cjs.js`、`dist/index.d.ts`、`dist/style.css`。
- README 补充“设计思想：由数据推导视图”、纯函数 API、测试说明，并移除未实现的 `displayColumns` 属性描述。
- pnpm lockfile 升级到 v9，移除过期的 `yarn.lock`；构建外部化运行时依赖并关闭 `publicDir` 拷贝。
- 文档站新增 2000 行虚拟滚动 Live Demo，并更新 README/docs 中 `height` 虚拟滚动、`expandRowByClick`、API 属性与 React 17+ 要求说明。

## 1.0.4

- 上一发布版本（README 中记录的功能与示例）。
