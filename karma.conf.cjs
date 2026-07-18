const path = require("path");

module.exports = function (config) {
  config.set({
    basePath: "",
    frameworks: ["jasmine", "@angular-devkit/build-angular"],
    plugins: [
      require("karma-jasmine"),
      require("karma-chrome-launcher"),
      require("karma-coverage"),
      require("karma-jasmine-html-reporter"),
      require("@angular-devkit/build-angular/plugins/karma")
    ],
    browsers: ["ChromeHeadlessNoSandbox"],
    customLaunchers: {
      ChromeHeadlessNoSandbox: {
        base: "ChromeHeadless",
        flags: ["--no-sandbox", "--disable-dev-shm-usage", "--disable-gpu"]
      }
    },
    reporters: ["progress", "kjhtml"],
    coverageReporter: {
      dir: path.join(__dirname, "coverage"),
      subdir: ".",
      reporters: [{ type: "html" }, { type: "json" }]
    },
    client: {
      clearContext: false
    },
    browserDisconnectTimeout: 120000,
    browserDisconnectTolerance: 2,
    browserNoActivityTimeout: 120000,
    captureTimeout: 120000,
    restartOnFileChange: true
  });
};
