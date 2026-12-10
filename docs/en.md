# SmartTub

Control and monitor your SmartTub spas from Gladys: water temperature, setpoint, jets, lighting, filtration and heating. The spa is reached through the SmartTub cloud (internet access required).

## Installation

1. In Gladys, open **Integrations**, then the external integrations store.
2. Search for **SmartTub** and click **Install**.
3. Wait for the container to start: the integration shows up in the list.

## Configuration

Open the **Configuration** tab and enter the **email** and **password** of your SmartTub account (the ones of the SmartTub mobile app). The password is stored as a secret. Click **Test the connection** to check them, then open the **Discovery** tab: every spa of the account is offered, add the ones you want. The _Refresh interval_ (120 s by default, one minute minimum) sets how often the spa is read.

## Devices and features

Each spa becomes one Gladys device with:

- water temperature, ambient temperature (read-only);
- target temperature (adjustable from 10 to 40 °C);
- heater, filtration and online indicators (read-only);
- one switch per jet pump, blower or circulation pump (on / off);
- for each light zone, an on/off switch and a brightness (the last color is kept).

## Scenes and dashboards

**Triggers**: _Spa error_ (code, title and description of the new error), _Spa offline_, _Spa back online_. Each can be filtered by spa.

**Actions**: _Set the spa temperature_, _Set the heat mode_ (economy, day, auto, ready, rest) and _Refresh the spa_, which returns the water temperature.

**Widget** _Spa status_: live water and target temperature, online, heating, filtration, heat mode and running jets, with buttons to change the heat mode and refresh. Pick the spa in the widget settings.

## Help

A question or a problem? Ask on the [Gladys community forum](https://community.gladysassistant.com) or open an issue on the [GitHub repository](https://github.com/gboulvin/gladys-smarttub/issues). Based on the Home Assistant [SmartTub](https://www.home-assistant.io/integrations/smarttub/) integration.
