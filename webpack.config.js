const path = require('path');

module.exports = {
  entry: './src/index.js',
  output: {
    path: path.resolve(__dirname, 'dist'),
    filename: 'handsontable-column-filter.js',
    library: {
      name: 'HandsontableColumnFilter',
      type: 'umd',
      export: 'default',
    },
    globalObject: 'this',
  },
  module: {
    rules: [
      {
        test: /\.js$/,
        exclude: /node_modules/,
        use: {
          loader: 'babel-loader',
          options: {
            presets: ['@babel/preset-env'],
          },
        },
      },
      {
        test: /\.css$/,
        use: ['style-loader', 'css-loader'],
      },
    ],
  },
  externals: {
    handsontable: {
      commonjs: 'handsontable',
      commonjs2: 'handsontable',
      amd: 'handsontable',
      root: 'Handsontable',
    },
  },
};
