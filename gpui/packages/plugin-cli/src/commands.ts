import { spawn } from "node:child_process";
import { copyFile, mkdir, readdir, stat, writeFile } from "node:fs/promises";
import path from "node:path";

import type { PluginManifest } from "@netcatty/plugin-contract";

import {
  buildPluginPackage,
  validatePluginDirectory,
  validatePluginPackage,
} from "./archive.js";
import { readAndValidateManifest } from "./manifest.js";

export interface InitPluginOptions {
  readonly id: string;
  readonly name?: string;
}

export async function initPlugin(
  targetDirectory: string,
  options: InitPluginOptions,
): Promise<string> {
  const directory = path.resolve(targetDirectory);
  await mkdir(directory, { recursive: true });
  const existingEntries = await readdir(directory);
  if (existingEntries.length > 0) {
    throw new Error(`Target directory is not empty: ${directory}`);
  }
  const displayName = options.name?.trim() || options.id.split(".").at(-1) || options.id;
  const viewId = options.id + ".workbench";
  const packageName = options.id.replaceAll(".", "-");
  const manifest: PluginManifest = {
    manifestVersion: 1,
    id: options.id,
    name: packageName,
    displayName,
    description: "A GPUI Vault page",
    version: "0.1.0",
    publisher: options.id.split(".")[0] || "local",
    engines: { netcatty: ">=0.0.0", api: ">=0.2.0 <0.3.0" },
    main: { browser: "browser.js" },
    activationEvents: [`onView:${viewId}`],
    features: { required: ["views.host-drawn", "views.vault-pages"] },
    permissions: { required: ["views"], optional: [] },
    contributes: { views: [{ id: viewId, title: displayName, location: "vault-page", icon: {kind: "theme", name: "gauge"} }] },
  };
  const packages = ["contract", "sdk", "cli"] as const;
  const archive = (name: string) => `netcatty-plugin-${name}-0.2.0.tgz`;
  const vendor = path.resolve("vendor");
  const local = await Promise.all(packages.map(name =>
    stat(path.join(vendor, archive(name))).then(s => s.isFile(), () => false)
  ));
  if (local.every(Boolean)) {
    await mkdir(path.join(directory, "vendor"));
    for (const name of packages) {
      await copyFile(path.join(vendor, archive(name)), path.join(directory, "vendor", archive(name)));
    }
  }
  const spec = (name: string) => local.every(Boolean)
    ? "file:vendor/" + archive(name)
    : "https://github.com/binaricat/netcatty-plugin-examples/releases/download/gpui-sdk-v0.2.0/" + archive(name);
  const pkg = {
    name: packageName, version: manifest.version, private: true, type: "module",
    scripts: {
      build: "node build.mjs",
      package: "npm run build && netcatty-plugin pack dist --out plugin.ncpkg && netcatty-plugin validate plugin.ncpkg",
      check: "netcatty-plugin compatibility plugin.ncpkg --netcatty 0.0.0 --api 0.2.0 --features views.host-drawn,views.vault-pages",
    },
    dependencies: {
      "@netcatty/plugin-contract": spec("contract"), "@netcatty/plugin-sdk": spec("sdk"),
      react: "19.2.4", "react-dom": "19.2.4",
    },
    devDependencies: { "@netcatty/plugin-cli": spec("cli"), esbuild: "0.27.2" },
  };
  await mkdir(path.join(directory, "src"));
  await Promise.all([
    writeFile(path.join(directory, "netcatty.plugin.json"), JSON.stringify(manifest, null, 2) + "\n"),
    writeFile(path.join(directory, "package.json"), JSON.stringify(pkg, null, 2) + "\n"),
    writeFile(path.join(directory, "build.mjs"), `import { build } from "esbuild";
import { copyFile, mkdir, rm } from "node:fs/promises";
await rm("dist", { recursive: true, force: true });
await mkdir("dist");
await build({
  entryPoints: ["src/index.jsx"], outfile: "dist/browser.js",
  format: "esm", platform: "browser", target: "es2022", bundle: true, minify: true,
  define: { "process.env.NODE_ENV": '"production"' },
});
await copyFile("netcatty.plugin.json", "dist/netcatty.plugin.json");
`),
    writeFile(path.join(directory, "src/index.jsx"), `import React, { useState } from "react";
import { definePlugin } from "@netcatty/plugin-sdk";
import { Stack, Text, Button, registerHostReactView, bindEnvironment } from "@netcatty/plugin-sdk/semantic-gpui";

function Counter() {
  const [count, setCount] = useState(0);
  return <Stack direction="col" gap={12} layout={{ px: 20, py: 20 }}>
    <Text weight="semibold">Hello GPUI</Text>
    <Text>Clicks: {count}</Text>
    <Button title="Increment" onClick={() => setCount(n => n + 1)}>Increment</Button>
  </Stack>;
}

export default definePlugin({
  activate(context) {
    bindEnvironment(context.views, context.environment, context.clipboard);
    context.subscriptions.add(registerHostReactView(context.views, ${JSON.stringify(viewId)}, () => <Counter />));
  },
});
`),
  ]);
  await readAndValidateManifest(directory);
  return directory;
}

export async function validateTarget(target: string) {
  const resolved = path.resolve(target);
  const targetStats = await stat(resolved);
  if (targetStats.isDirectory()) {
    const result = await validatePluginDirectory(resolved);
    return { kind: "directory" as const, ...result };
  }
  if (targetStats.isFile() && resolved.endsWith(".ncpkg")) {
    const result = await validatePluginPackage(resolved);
    return { kind: "package" as const, ...result };
  }
  throw new Error("Validation target must be a plugin directory or .ncpkg file");
}

export async function buildPlugin(pluginDirectory: string): Promise<void> {
  const directory = path.resolve(pluginDirectory);
  await readAndValidateManifest(directory);
  const npmCommand = process.platform === "win32" ? "npm.cmd" : "npm";
  await new Promise<void>((resolve, reject) => {
    const child = spawn(npmCommand, ["run", "build", "--if-present"], {
      cwd: directory,
      env: process.env,
      shell: false,
      stdio: "inherit",
      windowsHide: true,
    });
    child.once("error", reject);
    child.once("exit", (code, signal) => {
      if (code === 0) resolve();
      else reject(new Error(`Plugin build failed (${signal ?? `exit ${String(code)}`})`));
    });
  });
  const staged = path.join(directory, "dist");
  const hasStagedManifest = await stat(path.join(staged, "netcatty.plugin.json"))
    .then(file => file.isFile(), () => false);
  await validatePluginDirectory(hasStagedManifest ? staged : directory);
}

export async function packPlugin(pluginDirectory: string, outputPath?: string) {
  const directory = path.resolve(pluginDirectory);
  const manifest = await readAndValidateManifest(directory);
  const resolvedOutput = outputPath
    ? path.resolve(outputPath)
    : path.join(path.dirname(directory), `${manifest.id}-${manifest.version}.ncpkg`);
  return buildPluginPackage(directory, resolvedOutput);
}
