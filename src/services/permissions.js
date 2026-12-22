export const COMPANY_ROLES = [
  "Admin",
  "Employee",
  "Manager",
  "Cashier",
  "Operator",
  "InventoryManager",
  "RealEstateAgent",
  "RealEstateCoordinator",
  "Collector",
];

export const ROLE_LABELS = {
  Admin: "Administrador",
  Employee: "Empleado (anterior)",
  PlatformAdmin: "Administrador de plataforma",
  Manager: "Encargado",
  Cashier: "Cajero",
  Operator: "Operador",
  InventoryManager: "Responsable de inventario",
  RealEstateAgent: "Agente inmobiliario",
  RealEstateCoordinator: "Coordinador inmobiliario",
  Collector: "Cobrador",
};

const legacy = {
  Employee: [
    "orders.read",
    "orders.create",
    "orders.edit",
    "orders.progress",
    "inventory.read",
  ],
};

export function hasPermission(session, permission) {
  if (session?.permissions) return session.permissions.includes(permission);
  const roles = session?.roles ?? [];
  if (roles.includes("PlatformAdmin")) return true;
  if (permission === "users.manage") return Boolean(session?.isPrimaryAdmin);
  if (roles.includes("Admin")) return true;
  return roles.some((role) => legacy[role]?.includes(permission));
}

export const PERMISSION_LABELS = {
  "orders.read": "Consultar pedidos",
  "orders.create": "Crear pedidos",
  "orders.edit": "Editar pedidos",
  "orders.progress": "Actualizar preparación y entrega",
  "orders.cancel": "Cancelar pedidos",
  "catalog.manage": "Administrar catálogo y precios",
  "inventory.read": "Consultar inventario",
  "inventory.manage": "Organizar insumos y grupos",
  "inventory.adjust": "Ajustar existencias",
  "reports.read": "Consultar reportes",
  "users.manage": "Administrar usuarios",
  "collections.collect": "Ver préstamos y registrar cobros",
  "collections.manage": "Administrar préstamos y clientes",
  "cash.own": "Operar su caja · próximo módulo",
  "cash.supervise": "Supervisar cajas · próximo módulo",
  "payments.collect": "Registrar cobros · próximo módulo",
  "payments.refund": "Autorizar reintegros · próximo módulo",
  "inventory.receive": "Registrar recepciones · próximo módulo",
  "inventory.count": "Registrar conteos · próximo módulo",
  "inventory.produce": "Registrar producción · próximo módulo",
};
