# 天气看板

纯静态单文件天气页面，数据来自和风天气 QWeather。

## 功能

- 当前天气（温度、体感、湿度、风力、气压、降水）
- 24 小时逐小时预报（温度曲线、降水概率）
- 3 / 7 天预报切换
- 气象预警（蓝 / 黄 / 橙 / 红分级，可展开详情与防御指南）
- 城市搜索（需开通 GeoAPI）、浏览器定位
- 本机打开次数与本次请求数统计

## 使用

1. 打开页面，点右上角齿轮。
2. 填写 API Host（控制台 → 设置中的专属域名）与 API Key。
3. 城市可搜索、定位，或直接填写城市 ID / 经纬度。

> Key 仅保存在浏览器 localStorage，不会写入代码或仓库。

## 部署到 GitHub Pages

1. 新建公开仓库（如 `weather-dashboard`）。
2. 将本目录全部文件上传到仓库根目录（`index.html` 必须在根目录）。
3. 仓库 **Settings → Pages → Source** 选择 `Deploy from a branch`，分支选 `main`、目录 `/ (root)`，保存。
4. 等待 1–2 分钟，通过 `https://<用户名>.github.io/<仓库名>/` 访问。

## 安全建议

- 在和风控制台为凭据配置「网站」应用限制，绑定 GitHub Pages 域名。
- 静态页面中的 Key 可被访问者查看，生产环境建议通过 Serverless 代理转发。

## 本地预览

直接用浏览器打开 `index.html` 即可；或在本目录运行：

```bash
python3 -m http.server 8000
```
