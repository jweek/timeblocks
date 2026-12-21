const path = require("path");
const CopyWebpackPlugin = require("copy-webpack-plugin");

// One bundle per control, and one with all of them. The core is never inlined: a page loads
// timeblocks first, and the bundle reads it from there (a global in a browser, require in Node).
const bundles = {
  "timeblocks-ui-scrubber": "./src/index_scrubber.ts",
  "timeblocks-ui-calendar": "./src/index_calendar.ts",
  "timeblocks-ui-blocks": "./src/index_blocks.ts",
  "timeblocks-ui-query": "./src/index_query.ts",
  "timeblocks-ui": "./src/index.ts",
};

module.exports = {
  mode: "production",
  entry: bundles,
  output: {
    path: path.resolve(__dirname, "dist"),
    filename: "[name].js",
    library: { name: "TimeBlocksUI", type: "umd" },
    globalObject: "this",
  },
  externals: {
    timeblocks: { commonjs: "timeblocks", commonjs2: "timeblocks", amd: "timeblocks", root: "globalThis" },
  },
  module: {
    rules: [{ test: /\.ts$/, loader: "ts-loader", exclude: /node_modules/, options: { configFile: "tsconfig.json" } }],
  },
  resolve: { extensions: [".ts", ".js"] },
  optimization: { minimize: false },
  performance: { hints: false },
  plugins: [new CopyWebpackPlugin({ patterns: ["timeblocks-ui", "timeblocks-ui-corporate", "timeblocks-ui-playground"].map((name) => ({ from: `css/${name}.css`, to: `${name}.css` })) })],
};
