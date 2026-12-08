module.exports = function (api) {
  api.cache(true);
  return {
    presets: ["babel-preset-expo"],
    // Drizzle migrations are .sql files that are imported as text.
    plugins: [["inline-import", { extensions: [".sql"] }]],
  };
};
