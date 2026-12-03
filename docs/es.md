# AUX (climatiseurs)

Controla tus aires acondicionados AUX (app **AC Freedom**) desde Gladys, a través de la nube de AUX.

## Instalación

1. En Gladys, abre **Integraciones** y luego la tienda de integraciones externas.
2. Busca **AUX (climatiseurs)** y haz clic en **Instalar**.
3. Espera a que arranque el contenedor: la integración aparece en la lista.

## Configuración

Tus equipos deben estar ya emparejados en la app AC Freedom. Después, en la pestaña **Configuración**:

- **Correo de AC Freedom** y **Contraseña**: los de tu cuenta AC Freedom. Se quedan en el contenedor de la integración y solo se envían a la nube de AUX.
- **Región del servidor**: Europa, Estados Unidos, China o Rusia, la región donde se creó tu cuenta.
- **Intervalo de actualización**: con qué frecuencia se leen los equipos en la nube (120 s por defecto, mínimo un minuto).

Guarda y usa **Probar la conexión**: indica cuántos aires acondicionados se han encontrado. El estado de la conexión también se muestra arriba en la integración.

## Uso

Abre la pestaña **Descubrimiento** y añade tus aires acondicionados. Cada uno recibe: encendido, modo (automático, frío, calor, seco, ventilador), temperatura objetivo, temperatura de la habitación, velocidad del ventilador y oscilación vertical / horizontal. Lo que un modelo no informa se queda vacío.

La integración lee los equipos a través de la nube: un cambio hecho con el mando o la app aparece en la siguiente actualización. Las órdenes son inmediatas.

## Escenas y paneles

**Disparadores**

- **Error de un aire acondicionado**: un equipo informa de un nuevo código de error (variable: código de error).
- **Conexión de un aire acondicionado cambiada**: un equipo se desconecta o vuelve a conectarse (variable: conectado o no).

**Acciones**

- **Ajustar un aire acondicionado**: encendido, modo y temperatura objetivo en una sola orden (salida: ajustes aplicados).
- **Actualizar los aires acondicionados**: lee todos los equipos ahora (salida: número de equipos actualizados).

**Widget**

- **Aires acondicionados**: estado, modo y temperaturas de cada equipo, con un botón de actualización.

## Conviene saber

- AUX no publica una API oficial: la integración usa el mismo protocolo que la app AC Freedom, que AUX puede cambiar.
- Solo se usa la nube de AUX, sin conexión local.

## Ayuda

¿Una pregunta o un problema? Pregunta en el [foro de la comunidad de Gladys](https://community.gladysassistant.com) o abre una incidencia en el [repositorio de GitHub](https://github.com/gboulvin/gladys-aux-climatiseurs/issues).
