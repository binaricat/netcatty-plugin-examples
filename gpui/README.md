# Netcatty GPUI plugin SDK 0.2.0

[Download the starter kit](https://github.com/binaricat/netcatty-plugin-examples/releases/download/gpui-sdk-v0.2.0/netcatty-gpui-sdk-0.2.0.zip) · [Source](https://github.com/binaricat/netcatty-plugin-examples/tree/gpui-sdk-v0.2.0/gpui)

## 快速开始

适用于支持插件 API 0.2 的 Netcatty GPUI。请使用 Node.js 22.14+ 或 24 和 npm。解压后进入包含 `starter` 的目录。示例已包含 SDK、协议和 CLI 的本地 npm 包。首次安装需要联网获取 React 和 esbuild 等依赖。

```sh
cd starter
npm ci
npm run package
npm run check
```

在 GPUI 设置中打开「插件 → 浏览 → 导入 .ncpkg」，选择 `starter/plugin.ncpkg`，核对权限后启用。打开左侧的 **Click Counter**，点击 **Increment**，计数应从 0 变成 1。示例只需要视图权限。

修改 `src/index.jsx` 后重新打包。正式开发前请替换插件 ID、发布者、显示名称和视图 ID，并同步修改激活事件与注册调用。每次发布使用新版本号。GPUI 使用 `@netcatty/plugin-sdk/semantic-gpui`，先绑定环境，再注册视图。插件不直接访问浏览器 DOM。只声明实际使用的权限。

在示例目录中可以运行以下命令生成独立项目，项目将复用本地的三个工具包。

```sh
npx --no-install netcatty-plugin init ../my-plugin --id org.example.my-plugin --name "My Plugin"
cd ../my-plugin
npm install
npm run package
npm run check
```

## Quick start

Use Node.js 22.14+ or 24 with npm. Extract the release ZIP and run the first command block above. The starter includes local tarballs for all three Netcatty packages. npm downloads the remaining dependencies. In a GPUI client supporting API 0.2, import `starter/plugin.ncpkg` through Settings → Plugins → Browse. Review its permissions, enable it, then open **Click Counter** in the sidebar. Click **Increment** to verify the counter changes from 0 to 1.

Edit `src/index.jsx` and rebuild. For a new project, run the second command block from the starter. Pick a unique reverse-DNS ID and publisher. Keep the view ID consistent in the manifest, activation event and registration. Change the plugin version before distributing new builds.

| Package | Purpose |
| --- | --- |
| `@netcatty/plugin-sdk` | Plugin lifecycle, React components and GPUI rendering through `/semantic-gpui` |
| `@netcatty/plugin-contract` | Manifest schema, RPC types and API constants |
| `@netcatty/plugin-cli` | Project scaffolding, compatibility checks, archive validation and packaging |

The GPUI target uses `engines.api` set to `>=0.2.0 <0.3.0` and requires `views.host-drawn`. The contract schema keeps its original document ID. Use the package version and manifest API range for compatibility. The starter checks its two required features. Adjust the feature list for the actual target when adding capabilities. The desktop app is distributed separately.

## Build from source

From the repository's `gpui` directory, run `npm ci` followed by `npm run bundle`. This builds the three packages and creates a fresh `kit/starter` with local tarballs. Run `npm install` there to generate a lockfile, then `npm run package` and `npm run check`. Move any existing `kit` directory before rebuilding. SDK source and tooling are licensed under GPL-3.0-or-later. See [LICENSE](LICENSE).
