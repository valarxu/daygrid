# 日格 DayGrid

<img src="apple-touch-icon.png" alt="像素日历与嫩芽" width="96" height="96">

[打开日格](https://schedule.blackmstone.site/) · 单页年历、农历、半小时计划和每日日志。

- 在全年和单月之间切换，点击月份或双指放大。2026 和 2027 年的放假、补班按中国大陆的安排标注。
- 把事务拖进时间格，长按向前或向后延长。可撤销和擦除，也可自定义事务。
- iPhone 上用 Safari 打开链接，点分享，选择“添加到主屏幕”，开启“作为网页 App 打开”。首次从主屏幕启动时保持联网，等待资源缓存完毕后可以离线使用。

## 数据和迁移

日程和日志仅存于当前浏览器的本地存储，网站没有登录或云端同步功能。不同设备、网址或主屏幕应用可能拥有独立存储。可以在原页面的设置中导出 JSON 备份，再在新页面的设置中选择“从备份恢复”。恢复会替换目标端已有的记录。请自行保管含个人内容的备份。

## 运行

本地可直接打开 `index.html`。生产环境使用 Docker Compose，启动后由本机回环地址提供 HTTP 服务。

```sh
docker compose up -d --build --wait
curl --fail http://127.0.0.1:18727/
```

宿主机 Nginx 配置示例在 `deploy/`。先加载 `daygrid-http.conf`，用 Certbot 的 webroot 模式通过 `/var/www/daygrid-acme` 申请证书，再加载 `daygrid-https.conf`。每次修改配置应先通过 `nginx -t`，再平滑重载。其他域名请替换示例中的站点名称和证书路径。

在服务器的项目目录内更新已发布的代码。

```sh
git pull --ff-only
docker compose up -d --build --wait
```

## 资源

日历数据由 `tools/generate-calendar.cjs` 使用 [lunar-javascript](assets/lunar-javascript-LICENSE.txt) 生成，字体使用 [Nunito Sans](assets/nunito-sans-LICENSE.txt)。图标的 SVG 源文件在 `assets/daygrid.svg`，可使用 `tools/render-icons.cjs` 导出 PNG。运行网站无需 Node.js。
