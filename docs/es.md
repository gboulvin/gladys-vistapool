# Vistapool

Supervise y controle sus controladores de piscina Vistapool (Sugar Valley / Hayward) desde Gladys, a través de la nube de Vistapool.

## Instalación

1. En Gladys, abra **Integraciones** y luego la tienda de integraciones externas.
2. Busque **Vistapool** y haga clic en **Instalar**.
3. Espere a que arranque el contenedor: la integración aparece en la lista.

## Configuración

Abra la pestaña **Configuración** e introduzca el **correo** y la **contraseña** de su cuenta de la aplicación Vistapool. Opcionalmente ajuste el rango de pH (mínimo y máximo, usado por el disparador de escena) y el intervalo de actualización (mínimo 60 s, 300 s por defecto). Guarde: la integración inicia sesión y muestra su estado. Una contraseña incorrecta se indica ahí.

## Uso

Abra **Descubrimiento**: se lista cada piscina de la cuenta. Cada piscina es un dispositivo con: temperatura del agua, pH y redox (si el controlador tiene el módulo), filtración, relés 1 a 4 y boost de electrólisis (interruptores, si existen). Los valores se leen de la nube en el intervalo elegido; un interruptor actúa sobre el controlador a través de la nube.

## Escenas y paneles

**Disparador** _pH fuera de rango_: se emite cuando el pH de una piscina baja del mínimo o supera el máximo (una vez por cruce). Variables: `ph`, `direction` (low/high).

**Acciones**: _Controlar la filtración_ (encender/apagar) y _Actualizar una piscina_ (salidas: temperatura, pH, redox).

**Widget** _Estado de la piscina_: temperatura, pH y redox en directo, y un botón para invertir la filtración.

## Ayuda

¿Una pregunta o un problema? Pregunte en el [foro de la comunidad de Gladys](https://community.gladysassistant.com) o abra una incidencia en el [repositorio de GitHub](https://github.com/gboulvin/gladys-vistapool/issues). Esta integración no está afiliada a Vistapool, Sugar Valley ni Hayward.
