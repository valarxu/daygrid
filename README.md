# 日格 DayGrid

<img src="apple-touch-icon.png" alt="像素日历与嫩芽" width="96" height="96">

[打开日格](https://schedule.blackmstone.site/) · 单页年历、农历、半小时计划和每日日志。

- 在全年和单月之间切换，点击月份或双指放大。2026 和 2027 年的放假、补班按中国大陆的安排标注。
- 每天 48 格，每格 30 分钟。「09:00 起」表示 09:00–09:30，点按格子查看完整时段。窄屏每行 4 格，宽屏每行 6 格。
- 手机滑动即可滚动页面。点选事务后点时间格可安排单格，长按事务或时间格约 0.4 秒，看到描边后拖动，可连续安排或延长。松手前可查看完整时段和时长，拖出网格取消。鼠标可以直接拖动。支持撤销、擦除和自定义事务。
- iPhone 上用 Safari 打开链接，点分享，选择“添加到主屏幕”，开启“作为网页 App 打开”。首次从主屏幕启动时保持联网，等待资源缓存完毕后可以离线使用。

## 像素场景

- 日历顶部和手机的“每日安排”页会按设备当地时间播放今天这个半小时的事务动画。没有安排时是湖边小屋。点击事务、放入格子或点开有安排的格子可以预览，约 12 秒后回到当前时间。
- 点击画面里的胶片图标可打开[场景预览](https://schedule.blackmstone.site/#scenes)，每 8 秒轮换一次。点选任一事务可以单独循环播放，点击“轮播”恢复轮换。场景预览不会修改日程。
- 10 个场景均为内置 Canvas 像素动画，无音频、无需外部素材，离线可用。页面切到后台时会停止绘制。遵循系统的减少动态效果偏好，手动暂停的选择保存在本机。
- 原有“健身”改为“运动”，“旅游”改为“出游”。原有安排沿用同一标识，颜色和动画保持不变。在“编辑事务”中可为自定义事务选择动画。

## 登录和同步

这是一个单账号的个人日程应用，账号名为 `admin`。密码由部署者在服务器本地设置，网站不开放注册。首次使用需要联网登录。可以在设置中修改密码，修改成功后其他设备的会话失效。

- 日程、事务、日志和每周开始日保存在服务器的 SQLite 数据库中。页面打开时，保存后自动上传，每隔约 6 秒检查远端更新，重新联网或切回页面也会检查。
- 登录后会在当前浏览器保留离线副本。离线时先保存到本机，联网并打开应用后补传。登录有效期为 30 天，到期后要联网重新登录。未上传的记录会保留到重新登录。清除网站数据会删除尚未同步的修改。
- 服务器按版本接收更新。如果两端同时修改了同一天的不同时间格，系统会合并。对同一格或同一篇日志的相互冲突的改动，点击顶部的冲突提示，选择要保留的版本。两篇非空日志也可以合并。未处理的备选版本保存在产生冲突的设备上。
- 登录凭证使用 HttpOnly Cookie。服务器只保存加盐的 scrypt 密码校验值和会话令牌的摘要。离线副本和数据库中的日程文本未加密，请只在可信设备上登录。退出前需要完成同步并处理冲突。退出会清除该浏览器的离线副本。

## 迁移旧数据

在曾经使用过日格的设备上，用原浏览器、原网址或原主屏幕应用进入新版。登录后，日格会自动合并该存储空间中旧版的 `daygrid.v1` 记录。等顶部显示“已同步”，再切换设备。浏览器与主屏幕应用可能各自保存记录，需要分别打开。

在不同网址或本地 HTML 文件中使用过旧版时，先在原页面的设置中导出 JSON 备份，再到新版的“设置与备份”选择“合并旧备份”。请妥善保管含有个人内容的文件。

## 部署

本地可直接打开 `index.html` 预览离线版。生产环境使用 Docker Compose。Web 容器仅绑定回环地址，API 容器无公网端口。宿主机 Nginx 配置示例在 `deploy/`。先加载 `daygrid-http.conf`，用 Certbot 的 webroot 模式通过 `/var/www/daygrid-acme` 申请证书，再加载 `daygrid-https.conf`。每次修改配置应先通过 `nginx -t`，再平滑重载。如果更换域名，同时修改 Nginx 配置、证书和 API 容器的 `APP_ORIGIN` 环境变量。

首次部署时，在服务器项目目录内的 Bash 终端执行下列命令。请设置独立的长密码。初始化命令只接受标准输入，已有账号时会拒绝覆盖。

```sh
docker compose up -d --build --wait api
read -rs -p 'Initial password: ' initial_password
printf '%s' "$initial_password" | docker compose exec -T api node server.mjs init
unset initial_password
docker compose up -d --build --wait
curl --fail http://127.0.0.1:18727/api/health
```

更新已部署的服务时保留 `planner` 数据卷。SQLite 数据库位于 API 容器中的 `/data/daygrid.sqlite`。容器重建会复用该卷。不要执行会删除数据卷的 `docker compose down -v`。建议定期导出独立备份。

```sh
git pull --ff-only
docker compose up -d --build --wait
```

## 测试

使用 Node.js 24 执行 `node --test tests/*`，覆盖合并规则、身份验证、版本冲突、会话撤销和数据库重启。测试使用临时数据库。

## 资源

日历数据由 `tools/generate-calendar.cjs` 使用 [lunar-javascript](assets/lunar-javascript-LICENSE.txt) 生成，字体使用 [Nunito Sans](assets/nunito-sans-LICENSE.txt)。图标的 SVG 源文件在 `assets/daygrid.svg`，可使用 `tools/render-icons.cjs` 导出 PNG。API 使用 Node.js 24 内置的 SQLite 模块。
