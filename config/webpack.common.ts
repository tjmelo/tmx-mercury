const htmlWebpackPlugin = require("html-webpack-plugin");
const webpack = require("webpack");
const { ModuleFederationPlugin } = require("webpack").container;
const dependencies = require('../package.json')

// Deploy path used for standalone assets and the default router basename.
// GitHub Pages builds set PUBLIC_URL=/tmx-mercury/; local builds use "/".
const publicUrl = `${(process.env.PUBLIC_URL || "").replace(/\/+$/, "")}/`;

const tmxMercury = {
  // Keep webpack's default `output.publicPath: "auto"`. It resolves chunks from
  // the URL of the script that loaded them, so the same build works both
  // standalone (absolute script URLs from index.html) and as a Module
  // Federation remote served from the host's own origin. A fixed publicPath
  // would point the host at its own origin and break remote chunk loading.
  module: {
    rules: [
      {
        test: /\.scss$/,
        use: [
          {
            loader: "css-loader",
            options: {
              exportType: "string",
            },
          },
          "sass-loader",
        ],
      },
      {
        test: /\.(js|jsx|tsx|ts)$/,
        exclude: /node_modules/,
        use: {
          loader: "babel-loader",
          options: {
            presets: [
              "@babel/preset-env",
              ["@babel/preset-react", { runtime: "automatic" }],
              "@babel/preset-typescript",
            ],
            plugins: ["@babel/plugin-transform-runtime"],
          },
        },
      },
      {
        test: /\.(png|jpe?g|gif)$/i,
        use: [
          {
            loader: "file-loader",
          },
        ],
      },
    ],
  },
  resolve: {
    extensions: ["", ".js", ".jsx", ".tsx", ".ts"],
  },
  plugins: [
    new webpack.DefinePlugin({
      "process.env.PUBLIC_URL": JSON.stringify(publicUrl),
    }),
    new htmlWebpackPlugin({
        template: "./public/index.html",
        filename: "index.html",
        favicon: "./public/favicon.png",
        publicPath: publicUrl
    }),
    // GitHub Pages (and `serve`) use this file as the SPA fallback for deep links.
    new htmlWebpackPlugin({
        template: "./public/index.html",
        filename: "404.html",
        favicon: "./public/favicon.png",
        publicPath: publicUrl
    }),
    new ModuleFederationPlugin({
      name: 'TmxMercury',
      filename: 'remoteEntry.js',
      exposes: {
        './TmxMercury': './src/App.tsx',
      },
      shared: {
        react: {
          singleton: true,
          requiredVersion: dependencies.react
        },
        "react-dom": {
          singleton: true,
          requiredVersion: dependencies["react-dom"]
        },
      },
    }),
  ],
};

module.exports = tmxMercury;
