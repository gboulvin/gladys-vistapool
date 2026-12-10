# Vistapool

Monitor and control your Vistapool pool controllers (Sugar Valley / Hayward) from Gladys, through the Vistapool cloud.

## Installation

1. In Gladys, open **Integrations**, then the external integrations store.
2. Search for **Vistapool** and click **Install**.
3. Wait for the container to start: the integration shows up in the list.

## Configuration

Open the **Configuration** tab and enter the **email** and **password** of your Vistapool app account. Optionally set the pH band (minimum and maximum, used by the scene trigger) and the refresh interval (60 s minimum, 300 s by default). Save: the integration logs in and shows its status. A wrong password is reported there.

## Usage

Open **Discovery**: every pool of the account is listed once. Each pool is one device with: water temperature, pH and ORP (when the controller has the module), filtration, relays 1 to 4 and electrolysis boost (switches, when present). The values are read from the cloud at the chosen interval; a switch acts on the controller through the cloud.

## Scenes and dashboards

**Trigger** _pH out of range_: fired when the pH of a pool goes below the minimum or above the maximum (once per crossing). Variables: `ph`, `direction` (low/high).

**Actions**: _Switch the filtration_ (on/off) and _Refresh a pool_ (outputs: temperature, pH, ORP).

**Widget** _Pool status_: live temperature, pH and ORP of your pools, and a button to toggle the filtration.

## Help

A question or a problem? Ask on the [Gladys community forum](https://community.gladysassistant.com) or open an issue on the [GitHub repository](https://github.com/gboulvin/gladys-vistapool/issues). This integration is not affiliated with Vistapool, Sugar Valley or Hayward.
