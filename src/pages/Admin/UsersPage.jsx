import { useCallback, useEffect, useState } from "react";
import {
  KeyRound,
  Pencil,
  Plus,
  ShieldCheck,
  UserCheck,
  UserRound,
  UserX,
  X,
} from "lucide-react";
import SidePanel from "../../components/SidePanel";
import PasswordInput from "../../components/auth/PasswordInput";
import { useAuth } from "../../store/auth";
import {
  hasPermission,
  PERMISSION_LABELS,
  ROLE_LABELS,
} from "../../services/permissions";
import {
  confirmPrimaryAdmin,
  createCompanyUser,
  getAssignableRoles,
  getUserAccessHistory,
  listCompanyUsers,
  resetCompanyUserPassword,
  setCompanyUserActive,
  updateCompanyUser,
} from "../../services/companyUsers";

const errorMessage = (error) =>
  error?.response?.data?.message ??
  error?.response?.data?.Message ??
  error?.message ??
  "No se pudo completar la operación.";
const eventLabels = {
  created: "Cuenta creada",
  updated: "Datos o roles actualizados",
  activated: "Cuenta activada",
  deactivated: "Cuenta desactivada",
  password_reset: "Acceso restablecido",
  password_changed: "Contraseña personal actualizada",
  primary_admin_confirmed: "Administrador principal confirmado",
};

export default function UsersPage() {
  const session = useAuth((s) => s);
  const authorized = hasPermission(session, "users.manage");
  const [search, setSearch] = useState("");
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);
  const [data, setData] = useState(null);
  const [roles, setRoles] = useState([]);
  const [history, setHistory] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [editor, setEditor] = useState(null);
  const [resetUser, setResetUser] = useState(null);
  const [action, setAction] = useState(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => {
      setQuery(search.trim());
      setPage(1);
    }, 300);
    return () => clearTimeout(timer);
  }, [search]);
  useEffect(() => {
    if (!authorized) return;
    let current = true;
    setLoading(true);
    Promise.all([
      listCompanyUsers(query, page),
      getAssignableRoles(),
      getUserAccessHistory(),
    ])
      .then(([users, available, events]) => {
        if (current) {
          setData(users);
          setRoles(available);
          setHistory(events);
          setError("");
        }
      })
      .catch((cause) => {
        if (current) setError(errorMessage(cause));
      })
      .finally(() => {
        if (current) setLoading(false);
      });
    return () => {
      current = false;
    };
  }, [authorized, query, page]);

  const reload = useCallback(async () => {
    const [users, events] = await Promise.all([
      listCompanyUsers(query, page),
      getUserAccessHistory(),
    ]);
    setData(users);
    setHistory(events);
  }, [query, page]);

  const runAction = async () => {
    setBusy(true);
    setError("");
    try {
      if (action.kind === "primary") await confirmPrimaryAdmin(action.user.id);
      else await setCompanyUserActive(action.user.id, !action.user.isActive);
      setAction(null);
      setNotice("Cambio guardado.");
      await reload();
    } catch (cause) {
      setError(errorMessage(cause));
    } finally {
      setBusy(false);
    }
  };

  const saved = async (message) => {
    setEditor(null);
    setResetUser(null);
    setNotice(message);
    await reload();
  };
  if (!authorized)
    return (
      <section className="admin-premium">
        <div className="admin-shell">
          <h1 className="admin-title">Usuarios</h1>
          <p className="admin-subtitle mt-3">
            Sólo el administrador principal puede administrar las cuentas de
            esta empresa. Si acabás de actualizar el sistema, volvé a iniciar
            sesión.
          </p>
        </div>
      </section>
    );

  return (
    <section className="admin-premium">
      <div className="admin-shell space-y-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="admin-title">Usuarios</h1>
            <p className="admin-subtitle mt-3">
              Cuentas y responsabilidades de tu empresa. Cada persona conserva
              su propio acceso.
            </p>
          </div>
          <button
            className="admin-primary inline-flex items-center gap-2 px-4 py-3"
            onClick={() =>
              setEditor({
                userName: "",
                email: "",
                roleNames: [],
                password: "",
              })
            }
          >
            <Plus size={18} />
            Nuevo usuario
          </button>
        </div>
        {error && (
          <p
            role="alert"
            className="rounded-xl border border-red-400/30 bg-red-400/10 p-4 text-red-100"
          >
            {error}
          </p>
        )}
        {notice && (
          <p
            role="status"
            className="rounded-xl bg-cyan-400/10 p-4 text-cyan-100"
          >
            {notice}
          </p>
        )}
        {data && !data.primaryAdminUserId && (
          <p className="rounded-xl border border-amber-300/30 bg-amber-400/10 p-4 text-amber-100">
            Esta empresa necesita confirmar su administrador principal. Desde la
            plataforma, elegí uno de sus administradores activos usando
            «Confirmar principal».
          </p>
        )}
        <div className="admin-glass overflow-hidden rounded-2xl">
          <div className="flex flex-wrap items-center justify-between gap-3 p-5">
            <label className="flex min-w-0 flex-1 items-center gap-3">
              <UserRound size={20} />
              <span className="sr-only">Buscar usuarios</span>
              <input
                type="search"
                maxLength={200}
                placeholder="Buscar por nombre o email"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                className="w-full max-w-md rounded-lg border border-slate-600 bg-slate-950/40 px-3 py-2 text-white"
              />
            </label>
            <span className="text-sm text-slate-300">
              {data?.users?.totalCount ?? 0} usuarios
            </span>
          </div>
          {loading ? (
            <p role="status" className="p-6">
              Cargando usuarios…
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-y border-white/10 text-slate-300">
                  <tr>
                    <th className="p-4">Persona</th>
                    <th className="p-4">Roles</th>
                    <th className="p-4">Estado</th>
                    <th className="p-4 text-right">Acciones</th>
                  </tr>
                </thead>
                <tbody>
                  {(data?.users?.items ?? []).map((user) => (
                    <tr key={user.id} className="border-b border-white/10">
                      <td className="p-4">
                        <p className="font-semibold text-white">
                          {user.userName}
                        </p>
                        <p className="mt-1 text-slate-300">{user.email}</p>
                        {user.isPrimaryAdmin && (
                          <span className="mt-2 inline-flex items-center gap-1 text-cyan-200">
                            <ShieldCheck size={15} />
                            Administrador principal
                          </span>
                        )}
                      </td>
                      <td className="p-4">
                        <div className="flex max-w-xs flex-wrap gap-2">
                          {user.roles.map((role) => (
                            <span key={role} className="admin-chip">
                              {ROLE_LABELS[role] ?? role}
                            </span>
                          ))}
                        </div>
                      </td>
                      <td className="p-4">
                        <span
                          className={
                            user.isActive
                              ? "text-emerald-200"
                              : "text-slate-400"
                          }
                        >
                          {user.isActive ? "Activo" : "Inactivo"}
                        </span>
                        {user.mustChangePassword && (
                          <p className="mt-1 text-xs text-amber-200">
                            Debe cambiar su contraseña
                          </p>
                        )}
                      </td>
                      <td className="p-4">
                        <div className="flex flex-wrap justify-end gap-2">
                          <button
                            className="admin-secondary inline-flex items-center gap-1 px-3 py-2"
                            onClick={() =>
                              setEditor({ ...user, roleNames: [...user.roles] })
                            }
                          >
                            <Pencil size={15} />
                            Editar
                          </button>
                          {user.id !== session.userId && (
                            <button
                              className="admin-secondary inline-flex items-center gap-1 px-3 py-2"
                              onClick={() => setResetUser(user)}
                            >
                              <KeyRound size={15} />
                              Restablecer acceso
                            </button>
                          )}
                          {!user.isPrimaryAdmin &&
                            user.id !== session.userId && (
                              <button
                                className="admin-secondary inline-flex items-center gap-1 px-3 py-2"
                                onClick={() =>
                                  setAction({ kind: "active", user })
                                }
                              >
                                {user.isActive ? (
                                  <UserX size={15} />
                                ) : (
                                  <UserCheck size={15} />
                                )}
                                {user.isActive ? "Desactivar" : "Activar"}
                              </button>
                            )}
                          {!data.primaryAdminUserId &&
                            session.roles.includes("PlatformAdmin") &&
                            user.isActive &&
                            user.roles.includes("Admin") && (
                              <button
                                className="admin-secondary px-3 py-2"
                                onClick={() =>
                                  setAction({ kind: "primary", user })
                                }
                              >
                                Confirmar principal
                              </button>
                            )}
                        </div>
                      </td>
                    </tr>
                  ))}
                  {!data?.users?.items?.length && (
                    <tr>
                      <td
                        colSpan={4}
                        className="p-8 text-center text-slate-300"
                      >
                        No hay usuarios para esta búsqueda.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          )}
          <div className="flex items-center justify-between gap-3 p-4">
            <span className="text-sm text-slate-300">
              Página {page} de {Math.max(1, data?.users?.totalPages ?? 1)}
            </span>
            <div className="flex gap-2">
              <button
                className="admin-secondary px-3 py-2"
                disabled={loading || page <= 1}
                onClick={() => setPage((p) => p - 1)}
              >
                Anterior
              </button>
              <button
                className="admin-secondary px-3 py-2"
                disabled={loading || page >= (data?.users?.totalPages ?? 1)}
                onClick={() => setPage((p) => p + 1)}
              >
                Siguiente
              </button>
            </div>
          </div>
        </div>
        <details className="admin-glass rounded-2xl p-5">
          <summary className="cursor-pointer font-semibold text-white">
            Actividad reciente de usuarios
          </summary>
          <p className="mt-3 text-sm text-slate-300">
            Últimas 100 operaciones. El historial se conserva al desactivar una
            cuenta.
          </p>
          <ul className="mt-4 max-h-80 space-y-3 overflow-y-auto">
            {history.map((event) => (
              <li
                key={event.id}
                className="border-t border-white/10 pt-3 text-sm"
              >
                <p className="text-white">
                  {eventLabels[event.action] ?? event.action} · {event.userName}
                </p>
                <p className="mt-1 text-slate-300">
                  {event.operatorName} ·{" "}
                  {new Date(
                    event.createdAt.endsWith("Z")
                      ? event.createdAt
                      : `${event.createdAt}Z`,
                  ).toLocaleString("es-AR")}
                </p>
                <details className="mt-2 text-slate-300">
                  <summary className="cursor-pointer">Ver cambios</summary>
                  <pre className="mt-2 overflow-x-auto whitespace-pre-wrap break-words text-xs">
                    {formatDetail(event.detail)}
                  </pre>
                </details>
              </li>
            ))}
            {!history.length && (
              <li className="text-sm text-slate-300">
                Sin movimientos registrados todavía.
              </li>
            )}
          </ul>
        </details>
        {editor && (
          <UserEditor
            user={editor}
            roles={roles}
            onClose={() => setEditor(null)}
            onSaved={saved}
            ownAccount={editor.id === session.userId}
          />
        )}
        {resetUser && (
          <ResetAccess
            user={resetUser}
            onClose={() => setResetUser(null)}
            onSaved={saved}
          />
        )}
        {action && (
          <SidePanel
            appearance="admin"
            label="Confirmar cambio de usuario"
            onClose={() => !busy && setAction(null)}
          >
            <div className="absolute right-0 top-0 h-full w-full max-w-lg overflow-y-auto bg-slate-950 p-6 text-white">
              <h2 className="text-xl font-bold">
                {action.kind === "primary"
                  ? "Confirmar administrador principal"
                  : action.user.isActive
                    ? "Desactivar usuario"
                    : "Activar usuario"}
              </h2>
              <p className="mt-4 text-slate-300">
                {action.user.userName} · {action.user.email}
              </p>
              <p className="mt-4 text-slate-300">
                {action.kind === "primary"
                  ? "Esta cuenta será responsable de crear usuarios y asignar roles en la empresa."
                  : "El cambio revoca las sesiones anteriores. Sus pedidos y su historial se conservan."}
              </p>
              {error && (
                <p role="alert" className="mt-4 text-red-200">
                  {error}
                </p>
              )}
              <div className="mt-6 flex gap-3">
                <button
                  disabled={busy}
                  className="admin-primary px-4 py-3"
                  onClick={runAction}
                >
                  {busy ? "Guardando…" : "Confirmar"}
                </button>
                <button
                  disabled={busy}
                  className="admin-secondary px-4 py-3"
                  onClick={() => setAction(null)}
                >
                  Volver
                </button>
              </div>
            </div>
          </SidePanel>
        )}
      </div>
    </section>
  );
}

function formatDetail(detail) {
  try {
    const value = JSON.parse(detail);
    const describe = (data) =>
      [
        data.UserName,
        data.Email,
        data.Roles?.map((role) => ROLE_LABELS[role] ?? role).join(", "),
      ]
        .filter(Boolean)
        .join(" · ");
    if (value.Before && value.After)
      return `Antes: ${describe(value.Before)}\nDespués: ${describe(value.After)}`;
    if (value.Roles) return describe(value);
    if (value.MustChangePassword)
      return "Se exigirá cambiar la contraseña al próximo ingreso.";
    if (value.PrimaryAdminUserId)
      return "Cuenta confirmada como administrador principal de esta empresa.";
    if (typeof value.IsActive === "boolean")
      return value.IsActive
        ? "Se habilitó el acceso a la cuenta."
        : "Se deshabilitó el acceso y se revocaron las sesiones anteriores.";
    return "Cambio registrado.";
  } catch {
    return "Cambio registrado.";
  }
}

function UserEditor({ user, roles, onClose, onSaved, ownAccount }) {
  const [draft, setDraft] = useState(user);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const logout = useAuth((s) => s.logout);
  const availableNames = new Set(roles.map((role) => role.name));
  const retained = user.roleNames.filter((name) => !availableNames.has(name));
  const submit = async (event) => {
    event.preventDefault();
    setSaving(true);
    setError("");
    try {
      const payload = {
        userName: draft.userName.trim(),
        email: draft.email.trim(),
        roleNames: draft.roleNames,
      };
      if (user.id) await updateCompanyUser(user.id, payload);
      else await createCompanyUser({ ...payload, password: draft.password });
      if (ownAccount) {
        logout();
        onClose();
        return;
      }
      await onSaved(
        user.id
          ? "Usuario actualizado. Deberá volver a iniciar sesión."
          : "Usuario creado. Compartí la contraseña temporal de forma privada; deberá cambiarla al ingresar.",
      );
    } catch (cause) {
      setError(errorMessage(cause));
    } finally {
      setSaving(false);
    }
  };
  return (
    <SidePanel
      appearance="admin"
      label={user.id ? "Editar usuario" : "Nuevo usuario"}
      onClose={() => !saving && onClose()}
    >
      <form
        onSubmit={submit}
        className="absolute right-0 top-0 h-full w-full max-w-2xl space-y-5 overflow-y-auto bg-slate-950 p-6 text-white"
      >
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-2xl font-bold">
            {user.id ? "Editar usuario" : "Nuevo usuario"}
          </h2>
          <button
            aria-label="Cerrar editor"
            type="button"
            disabled={saving}
            onClick={onClose}
            className="admin-secondary p-2"
          >
            <X size={20} />
          </button>
        </div>
        <label className="grid gap-2 text-sm">
          Nombre
          <input
            required
            maxLength={200}
            autoComplete="name"
            value={draft.userName}
            onChange={(event) =>
              setDraft((d) => ({ ...d, userName: event.target.value }))
            }
            className="rounded-lg border border-slate-600 bg-slate-900 p-3"
          />
        </label>
        <label className="grid gap-2 text-sm">
          Email
          <input
            required
            type="email"
            maxLength={200}
            autoComplete="email"
            value={draft.email}
            onChange={(event) =>
              setDraft((d) => ({ ...d, email: event.target.value }))
            }
            className="rounded-lg border border-slate-600 bg-slate-900 p-3"
          />
        </label>
        {!user.id && (
          <label className="grid gap-2 text-sm">
            Contraseña temporal
            <PasswordInput
              required
              minLength={12}
              maxLength={72}
              autoComplete="new-password"
              value={draft.password}
              onChange={(event) =>
                setDraft((d) => ({ ...d, password: event.target.value }))
              }
              className="rounded-lg border border-slate-600 bg-slate-900 p-3"
            />
            <span className="text-slate-300">
              Al menos 12 caracteres. Se exigirá cambiarla al primer ingreso.
            </span>
          </label>
        )}
        <fieldset className="space-y-3">
          <legend className="mb-3 font-semibold">Roles y permisos</legend>
          <p className="text-sm text-slate-300">
            Podés combinar responsabilidades. Los permisos de los roles
            seleccionados se suman.
          </p>
          {retained.map((name) => (
            <label
              key={name}
              className="flex items-center gap-3 rounded-xl border border-slate-700 p-4"
            >
              <input
                type="checkbox"
                checked={draft.roleNames.includes(name)}
                disabled={user.isPrimaryAdmin && name === "Admin"}
                onChange={(event) =>
                  setDraft((d) => ({
                    ...d,
                    roleNames: event.target.checked
                      ? [...d.roleNames, name]
                      : d.roleNames.filter((role) => role !== name),
                  }))
                }
                className="h-4 w-4 accent-cyan-400"
              />
              <span>
                {ROLE_LABELS[name] ?? name} ·{" "}
                {user.isPrimaryAdmin && name === "Admin"
                  ? "protegido en la cuenta principal"
                  : "asignación anterior"}
              </span>
            </label>
          ))}
          {roles.map((role) => (
            <label
              key={role.name}
              className="block rounded-xl border border-slate-700 p-4"
            >
              <span className="flex items-center gap-3">
                <input
                  type="checkbox"
                  checked={draft.roleNames.includes(role.name)}
                  onChange={(event) =>
                    setDraft((d) => ({
                      ...d,
                      roleNames: event.target.checked
                        ? [...d.roleNames, role.name]
                        : d.roleNames.filter((name) => name !== role.name),
                    }))
                  }
                  className="h-4 w-4 accent-cyan-400"
                />
                <span className="font-semibold">{role.label}</span>
              </span>
              <span className="mt-2 block text-sm text-slate-300">
                {role.description}
              </span>
              <span className="mt-2 block text-xs text-slate-400">
                {role.permissions
                  .map(
                    (permission) => PERMISSION_LABELS[permission] ?? permission,
                  )
                  .join(" · ")}
              </span>
            </label>
          ))}
          {!roles.length && (
            <p className="text-sm text-amber-200">
              No hay roles disponibles para los módulos habilitados.
            </p>
          )}
        </fieldset>
        {ownAccount && (
          <p className="text-sm text-amber-200">
            Al guardar tus propios datos tendrás que volver a iniciar sesión.
          </p>
        )}
        {error && (
          <p role="alert" className="text-red-200">
            {error}
          </p>
        )}
        <div className="flex gap-3 border-t border-white/10 pt-5">
          <button
            disabled={saving || !draft.roleNames.length}
            className="admin-primary px-4 py-3"
          >
            {saving ? "Guardando…" : "Guardar usuario"}
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={onClose}
            className="admin-secondary px-4 py-3"
          >
            Cancelar
          </button>
        </div>
      </form>
    </SidePanel>
  );
}

function ResetAccess({ user, onClose, onSaved }) {
  const [password, setPassword] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const submit = async (event) => {
    event.preventDefault();
    setSaving(true);
    setError("");
    try {
      await resetCompanyUserPassword(user.id, password);
      await onSaved(
        "Acceso restablecido. Compartí la nueva contraseña temporal de forma privada.",
      );
    } catch (cause) {
      setError(errorMessage(cause));
    } finally {
      setSaving(false);
    }
  };
  return (
    <SidePanel
      appearance="admin"
      label="Restablecer acceso"
      onClose={() => !saving && onClose()}
    >
      <form
        onSubmit={submit}
        className="absolute right-0 top-0 h-full w-full max-w-lg space-y-5 overflow-y-auto bg-slate-950 p-6 text-white"
      >
        <h2 className="text-xl font-bold">Restablecer acceso</h2>
        <p className="text-slate-300">
          {user.userName}. Se cerrarán sus sesiones y deberá cambiar la
          contraseña al ingresar.
        </p>
        <label className="grid gap-2 text-sm">
          Nueva contraseña temporal
          <PasswordInput
            required
            minLength={12}
            maxLength={72}
            autoComplete="new-password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            className="rounded-lg border border-slate-600 bg-slate-900 p-3"
          />
        </label>
        {error && (
          <p role="alert" className="text-red-200">
            {error}
          </p>
        )}
        <div className="flex gap-3">
          <button disabled={saving} className="admin-primary px-4 py-3">
            {saving ? "Guardando…" : "Restablecer"}
          </button>
          <button
            disabled={saving}
            type="button"
            onClick={onClose}
            className="admin-secondary px-4 py-3"
          >
            Cancelar
          </button>
        </div>
      </form>
    </SidePanel>
  );
}
