# 万界剧本 · 开局一个系统

爽文短剧引擎网页游戏：120 种系统（王炸/狗屎五档）、40 人三幕乱斗、夺舍、地府投胎、弹幕围观、私域养成。
单文件 Node 服务（server.js，含内嵌网页客户端），唯一依赖 ws。

## 运行
npm install
npm start
默认端口 3000，可用环境变量 PORT 覆盖。

## 部署（Render）
New → Web Service → 连接本仓库
Build Command: npm install
Start Command: npm start

## 账号系统
- 不注册也能玩：游客档案按浏览器本地 uid 自动存档（data.json）。
- 注册：在登录页填用户名（3–16 位，字母/数字/下划线/中文）+ 密码（≥6 位），点「注册并绑定当前号」，当前游客档案（灵石/等级/系统）直接挂到该用户名下，不丢数据。
- 登录：换设备/换浏览器时用用户名+密码登录，即切回原档案。
- 存储：账号存 users.json（与 data.json 同目录），只存 scrypt 哈希 + 随机盐，绝不明文；users.json 与 data.json 均已在 .gitignore 中，不要提交、注意备份。
- 安全：登录失败统一提示「账号或密码不对」，不区分用户名不存在/密码错；密码比对用 timingSafeEqual。
- 注意：Render 等平台的免费磁盘是临时的，重启会丢 data.json/users.json；长期运营请挂持久磁盘或定期备份这两个文件。
