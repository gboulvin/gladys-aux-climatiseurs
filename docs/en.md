# AUX (climatiseurs)

Control your AUX air conditioners (the **AC Freedom** app) from Gladys, through the AUX cloud.

## Installation

1. In Gladys, open **Integrations**, then the external integrations store.
2. Search for **AUX (climatiseurs)** and click **Install**.
3. Wait for the container to start: the integration shows up in the list.

## Configuration

Your air conditioners must already be paired in the AC Freedom app. Then, in the **Configuration** tab:

- **AC Freedom e-mail** and **Password**: those of your AC Freedom account. They stay in the integration container and are only sent to the AUX cloud.
- **Server region**: Europe, USA, China or Russia, the one your account was created on.
- **Refresh interval**: how often the units are read from the cloud (120 s by default, one minute minimum).

Save, then use **Test the connection**: it tells how many air conditioners were found. The connection status is also shown at the top of the integration.

## Usage

Open the **Discovery** tab and add your air conditioners. Each one gets: power, mode (auto, cooling, heating, dry, fan), target temperature, room temperature, fan speed and vertical / horizontal swing. Features a model does not report simply stay empty.

The integration reads the units through the cloud, so a change made with the remote control or the app shows up at the next refresh. Commands are immediate.

## Scenes and dashboards

**Triggers**

- **Air conditioner error**: a unit reports a new error code (variable: error code).
- **Air conditioner connection changed**: a unit goes offline or comes back online (variable: online or not).

**Actions**

- **Set an air conditioner**: power, mode and target temperature in one command (output: settings applied).
- **Refresh the air conditioners**: reads every unit now (output: number of units refreshed).

**Widget**

- **Air conditioners**: the state, mode and temperatures of every unit, with a refresh button.

## Good to know

- AUX publishes no official API: the integration speaks the same protocol as the AC Freedom app, which AUX may change.
- Only the AUX cloud is used, no local connection.

## Help

A question or a problem? Ask on the [Gladys community forum](https://community.gladysassistant.com) or open an issue on the [GitHub repository](https://github.com/gboulvin/gladys-aux-climatiseurs/issues).
