const { defineConfig } = require("cypress");

module.exports = defineConfig({
  e2e: {
    baseUrl: "http://localhost:8080",
    supportFile: "cypress/support/e2e.js",
    video: false,
    // a suíte do assistente é longa (conversas com a IA e o dataset do ajuste fino): libera memória entre os testes
    experimentalMemoryManagement: true,
    defaultCommandTimeout: 8000,
    env: {
      // pausa (ms) após cada ação de interface; 0 desliga o modo lento (ver cypress/support/e2e.js)
      lentidao: 200,
      // 1 = fotografa a janela do Cypress no fim de cada cenário (prints da apresentação; ver cypress/support/e2e.js)
      prints: 0,
    },
    setupNodeEvents(on, config) {
      // nos prints, a janela fica em 1600 × 900 para a tela do sistema aparecer inteira ao lado da lista de testes
      on("before:browser:launch", (browser, launchOptions) => {
        if (!Number(config.env.prints)) return launchOptions;
        if (browser.name === "electron") {
          launchOptions.preferences.width = 1600;
          launchOptions.preferences.height = 900;
        } else if (browser.family === "chromium") {
          launchOptions.args.push("--window-size=1600,900");
        }
        return launchOptions;
      });
      return config;
    },
  },
});
