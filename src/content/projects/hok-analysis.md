---
title: '王者荣耀个人对局数据分析'
description: '在开源战绩看板的基础上本地部署和二次开发，接入王者营地数据，系统化分析自己的对局记录。'
stack: ['TypeScript', 'Next.js', 'React', 'SQLite', 'Prisma', 'Recharts']
pubDate: '2026-12-13'
order: 2
draft: false
---

## 背景

游戏内置的战绩页面只能逐局翻看，很难回答一些更系统的问题：哪些英雄和位置更适合自己、段位和巅峰赛分数是怎么变化的、输掉的对局有没有共同点。这个项目的目标，是把个人对局记录整理成可以统计和可视化的数据。

## 项目基础

本项目基于开源项目 [Honor-of-Kings-Match-Dashboard](https://github.com/lizupingsama/Honor-of-Kings-Match-Dashboard)。原项目是一个可自行部署的王者荣耀战绩看板：

- 通过王者营地接口获取指定玩家的对局记录；
- 展示段位与巅峰赛分数曲线、英雄数据和逐局明细；
- 技术栈为 Next.js、TypeScript、React、SQLite（Prisma）和 Recharts。

## 我的工作

**项目负责人 / AI 辅助开发**

- 在本地部署原项目并接入自己的王者营地对局数据；
- 借助 Claude Code 完成环境搭建、二次开发和调试；
- 对个人对局数据做体系化整理和分析。

## 分析结果

分析结论和图表正在整理中，完成后会更新到本页。

## 致谢与授权

感谢 [lizupingsama/Honor-of-Kings-Match-Dashboard](https://github.com/lizupingsama/Honor-of-Kings-Match-Dashboard) 的开源工作。本项目为非官方第三方工具，与腾讯及《王者荣耀》官方无关。页面中不展示任何玩家的游戏 ID 或个人信息。
