# Vistapool

Vistapool pool controllers via the cloud

_Intégration Vistapool pour Gladys Assistant._

An external integration for [Gladys Assistant](https://gladysassistant.com), built with the official SDK [`@gladysassistant/integration-sdk`](https://github.com/GladysAssistant/integration-sdk-js) (`^0.16.1`), from the [official JavaScript template](https://github.com/GladysAssistant/integration-template-js).

Reads and controls your Vistapool pools (temperature, pH, ORP, filtration, relays) through the Vistapool cloud, like the Home Assistant integration. Cloud only, worldwide.

## Install

From Gladys: **Integrations** → external integrations store → **Vistapool** → **Install**.

User documentation: [English](docs/en.md) · [Français](docs/fr.md) · [Deutsch](docs/de.md) · [Español](docs/es.md).

## Develop

```bash
npm install
npm test
npm run lint
npm run format:check
```

Edit in the browser: https://github.dev/gboulvin/gladys-vistapool · Open in a codespace: https://codespaces.new/gboulvin/gladys-vistapool

The Docker image is published by the **Release** workflow as `ghcr.io/gboulvin/gladys-vistapool:1.0.0`. SDK reference: [SDK README](https://github.com/GladysAssistant/integration-sdk-js#readme). Manifest and release process: [template README](https://github.com/GladysAssistant/integration-template-js#readme).

## License

[Apache-2.0](https://www.apache.org/licenses/LICENSE-2.0)
