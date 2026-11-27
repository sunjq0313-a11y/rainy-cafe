# 交接：把"工作流系统"另开会话继续

## 给新会话的开场白（直接复制）
> 接手一个题目：把一套"验证闭环的多智能体交付系统"做成产品。仓库在
> /Users/sunjq/Documents/deepseek-harness/default-workspace/rainy-cafe，
> 先读 docs/DECISIONS.md、product/PRODUCT.md、AGENTS.md。
> 不追求盈利，目标是"让自己和同行都省事"。先给方案，不要动代码。

## 已定结论
- 不创收，做开源工具/方法
- 差异化：领域断言（playtest 库），编排层不重复造（reins / saddle 已有）
- 第一步不是写 CLI，而是补 `receipt`（闭合回执）+ `evidence`（证据归档）

## 已有资产
- `tests/verify.sh` 一行闸门、7 个玩法断言钩子（可作参考实现）
- `AGENTS.md` 规则、`docs/ARCH.md` 模块表、`docs/DECISIONS.md` 结论
- `product/PRODUCT.md` 产品设计初稿
