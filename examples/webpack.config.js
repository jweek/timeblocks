const path = require("path");
const HtmlWebpackPlugin = require("html-webpack-plugin");
const CopyWebpackPlugin = require("copy-webpack-plugin");

const examples = ["blocks", "calendar", "query", "scrubber", "worker"];
const libraryDist = path.dirname(require.resolve("timeblocks"));
const uiDist = path.dirname(require.resolve("timeblocks-ui"));

module.exports = {
  mode: "development",
  devtool: "source-map",
  entry: Object.fromEntries(examples.map((name) => [name, `./${name}/index.ts`])),
  output: { path: path.resolve(__dirname, "dist"), filename: "[name].js", clean: true },
  module: {
    rules: [{ test: /\.ts$/, use: "ts-loader", exclude: /node_modules/ }],
  },
  resolve: { extensions: [".ts", ".js"] },
  devServer: { port: 8086, static: false },
  plugins: [
    new HtmlWebpackPlugin({ template: "./index.html", filename: "index.html", chunks: [] }),
    ...examples.map(
      (name) =>
        new HtmlWebpackPlugin({
          template: `./${name}/index.html`,
          filename: `${name}.html`,
          chunks: [name],
        })
    ),
    new CopyWebpackPlugin({
      patterns: [
        { from: path.join(libraryDist, "tb-worker.js"), to: "tb-worker.js" },
        { from: path.join(uiDist, "timeblocks-ui.css"), to: "timeblocks-ui.css" },
        { from: path.join(uiDist, "timeblocks-ui-corporate.css"), to: "timeblocks-ui-corporate.css" },
        { from: path.join(uiDist, "timeblocks-ui-playground.css"), to: "timeblocks-ui-playground.css" },
        { from: "shared/examples.css", to: "examples.css" },
      ],
    }),
  ],
};
