# SmartTub

Controle y supervise sus spas SmartTub desde Gladys: temperatura del agua, objetivo, chorros, iluminación, filtración y calefacción. El spa se controla a través de la nube de SmartTub (se necesita acceso a internet).

## Instalación

1. En Gladys, abra **Integraciones** y luego la tienda de integraciones externas.
2. Busque **SmartTub** y haga clic en **Instalar**.
3. Espere a que el contenedor arranque: la integración aparece en la lista.

## Configuración

Abra la pestaña **Configuración** e introduzca el **correo** y la **contraseña** de su cuenta SmartTub (los de la app móvil SmartTub). La contraseña se guarda como secreto. Pulse **Probar la conexión** para comprobarlos y abra la pestaña **Descubrimiento**: se ofrece cada spa de la cuenta, añada los que quiera. El _intervalo de actualización_ (120 s por defecto, mínimo un minuto) fija la frecuencia de lectura del spa.

## Dispositivos y funciones

Cada spa se convierte en un dispositivo de Gladys con:

- temperatura del agua y ambiente (solo lectura);
- temperatura objetivo (ajustable de 10 a 40 °C);
- indicadores de calefacción, filtración y conexión (solo lectura);
- un interruptor por bomba de chorros, soplador o bomba de circulación (encendido / apagado);
- por cada zona de luz, un interruptor y un brillo (se conserva el último color).

## Escenas y paneles

**Disparadores**: _Error del spa_ (código, título y descripción del nuevo error), _Spa sin conexión_, _Spa de nuevo en línea_. Cada uno se puede filtrar por spa.

**Acciones**: _Ajustar la temperatura del spa_, _Elegir el modo de calor_ (económico, día, automático, listo, reposo) y _Actualizar el spa_, que devuelve la temperatura del agua.

**Widget** _Estado del spa_: temperatura del agua y objetivo en vivo, conexión, calefacción, filtración, modo de calor y chorros activos, con botones para cambiar el modo y actualizar. Elija el spa en los ajustes del widget.

## Ayuda

¿Una pregunta o un problema? Pregunte en el [foro de la comunidad Gladys](https://community.gladysassistant.com) o abra una incidencia en el [repositorio de GitHub](https://github.com/gboulvin/gladys-smarttub/issues). Basada en la integración [SmartTub](https://www.home-assistant.io/integrations/smarttub/) de Home Assistant.
