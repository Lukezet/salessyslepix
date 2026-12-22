# Guía de trabajo — Frontend

- Leer primero [el contexto compartido](../docs/CONTEXT.md) y las [instrucciones generales](../AGENTS.md). Estas reglas complementan las generales para la web.
- `src/main.jsx` define rutas, `App.jsx` coordina portal/sesión y `src/store` contiene estado Zustand. Mantener JavaScript ESM y componentes JSX.
- Consumir contratos normalizados desde `src/services`; no duplicar contratos API dentro de páginas.
- Componer rutas, menús, filtros y acciones desde las feature flags de la empresa, pero asumir que el backend también las valida.
- Tienda y publicaciones coexisten por módulos: no retirar carrito/checkout como consecuencia del plan inmobiliario original.
- El mapa sólo muestra coordenadas públicas; nunca revelar dirección privada en componentes, HTML o requests públicas.
- La reserva confirma sólo después de respuesta satisfactoria de API; mostrar conflictos y horarios no disponibles de forma clara.
- Para cambios funcionales ejecutar `npm test`, lint y build desde este repositorio. El script de pruebas Node habilita los módulos VM que requieren las pruebas existentes.

## Dirección visual — Administración premium

- Todo lo que está dentro de un cliente (`/:clientSlug/...`, incluidos `/:clientSlug/admin?...` y `/:clientSlug/ordersDashboard`) usa la identidad visual de ese cliente (variables `--tenant-*`). `AdminPage` envuelve esas pantallas en `tenant-product tenant-admin` (superficie clara con marca, definida en `index.css`); no copiar clases por página.
- El sistema oscuro `admin-premium` queda solo para la consola global de plataforma en `/admin` (Clientes, Módulos, Crear empresa), aislada de la identidad de cada cliente. «Panel» abre esa consola; «Gestión» abre el resumen de la empresa actual, también para `PlatformAdmin`.
- Para `PlatformAdmin`, la navegación superior usa `admin-navbar`: no mostrar el nombre del tenant ni aplicar el color de marca del portal público.
- El módulo `store` agrupa catálogo, categorías, carrito, ventas y cotización de dólar. Su visibilidad debe depender de la feature flag y el backend mantiene la validación de acceso.
- Al crear una empresa, el logo cargado se persiste con la empresa y se reutiliza en la tarjeta administrativa, el encabezado del portal y su favicon. La paleta extraída debe permanecer asociada a esa misma empresa.
- El favicon se resuelve por ruta: las rutas públicas de un cliente (`/:clientSlug` y `/:clientSlug/home`) usan su logo; las rutas administrativas conservan el icono general de Lepix.
- En el portal público, la identidad centrada es el logo si existe o el nombre en mayúsculas si no; ambos llevan al inicio del cliente. Un usuario con rol Admin o PlatformAdmin siempre ve el acceso Panel.
- La navegación de escritorio usa controles homogéneos separados por líneas verticales; no mezclar botones encapsulados con enlaces planos en la misma barra.
- Carrito, catálogo, cotización y operaciones de Tienda sólo se muestran si la configuración ya cargada de la empresa de la ruta habilita `store`; nunca usar valores por defecto para mostrarlos.
- Cada tarjeta de cliente ofrece previsualización, acceso y administración. La administración desactiva el portal de forma reversible, permite actualizar marca y modifica módulos de manera acumulativa (por ejemplo, Inmobiliaria + Tienda).
- Mantener la estética dark-luxe: base azul noche, paneles translúcidos, texto de alto contraste y acentos fríos azul/cian. No aplicar estos colores al storefront ni sobrescribir variables `--tenant-*`.
- Priorizar una jerarquía limpia: título grande, breve descripción y una acción primaria inequívoca. Evitar rótulos pequeños decorativos encima del título. Las acciones deben ser minimalistas y transparentes, con borde de color sólo en hover, focus o active.
- Todos los títulos del admin, incluido el rótulo central de navegación, deben usar `--heading-font`, peso 700 y espaciado sobrio; no introducir fuentes o pesos alternativos por sección.
- Reutilizar `admin-shell`, `admin-glass`, `admin-card`, `admin-primary`, `admin-secondary` y `admin-chip` antes de crear estilos ad hoc. Conservar foco visible, estados disabled y etiquetas accesibles.
