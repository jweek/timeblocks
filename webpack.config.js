const path = require("path");
const HtmlWebpackPlugin = require("html-webpack-plugin");
const webpack = require("webpack");

const mode =
  process.env.NODE_ENV == "production" ? "production" : "development";

// Common config shared by both ESM and CJS
const commonConfig = {
  mode: mode,
  module: {
    rules: [
      {
        test: /\.ts$/,
        use: "ts-loader",
        exclude: /node_modules/,
      },
      {
        test: /\.js$/,
        exclude: /node_modules/,
        use: {
          loader: "babel-loader",
          options: {
            presets: ["@babel/preset-env"],
          },
        },
      },
    ],
  },
  resolve: {
    extensions: [".ts", ".js"],
  },
};

// ESM configuration
const esmConfig = Object.assign({}, commonConfig, {
  entry: {
    timeblocks:
      mode == "development" ? "./src/lib/index_dev.ts" : "./src/lib/index.ts",
  },
  output: {
    path: path.resolve(__dirname, "dist"),
    filename: "timeblocks-esm.js",
    libraryTarget: "umd",
    globalObject: "this",
  },
  devServer: {
    port: 8085,
    static: "./dist",
    hot: true,
  },
  plugins: getPlugins("esm"),
});
/*
// CJS configuration NOT USED 
const cjsConfig = Object.assign({}, commonConfig, {
  output: {
    path: path.resolve(__dirname, "dist"),
    filename: "timeblocks-cjs.js",
    libraryTarget: "commonjs2",
    globalObject: "this",
  },
  plugins: getPlugins("cjs"),
});
*/
const workerConfig = Object.assign({}, commonConfig, {
  entry: {
    worker: "./src/lib/worker/tbworker.ts",
  },
  output: {
    path: path.resolve(__dirname, "dist"),
    filename: "tb-worker.js",
    libraryTarget: "umd",
  },
  plugins: getPlugins("worker"),
});

function getPlugins(target) {
  const plugins = [
    new webpack.DefinePlugin({
      MODE: JSON.stringify(mode),
      IS_DEBUG: mode !== "production",
    }),
  ];

  if (mode === "development") {
    if (target === "esm") {
      plugins.push(
        new HtmlWebpackPlugin({
          template: "./src/test.html",
          filename: "test.html",
          inject: "head",
        }),
        new HtmlWebpackPlugin({
          template: "./src/workertest.html",
          filename: "workertest.html",
          inject: "head",
        })
      );
    }
  }

  return plugins;
}
module.exports =
  mode === "production" ? [esmConfig, workerConfig] : [esmConfig, workerConfig]; // cjsConfig NOT USED
