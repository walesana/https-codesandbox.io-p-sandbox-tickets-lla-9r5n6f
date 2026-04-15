import React, { useEffect, useMemo, useState } from "react";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";

const APPS_SCRIPT_URL =
  "https://script.google.com/macros/s/AKfycbxM_R36Pj6g5kA7qJbLk_3Ze8AaeXJm3lTf9muKWNVI9WMRYCeSL30DYDNb8tinBQqEFw/exec";
const STATUS_OPTIONS = ["Recibido", "Abierto", "Cerrado"];

async function apiGetList() {
  const res = await fetch(`${APPS_SCRIPT_URL}?action=list`, {
    method: "GET",
  });

  if (!res.ok) {
    throw new Error("No se pudo obtener la lista de tickets");
  }

  return res.json();
}

async function apiPost(payload) {
  const res = await fetch(APPS_SCRIPT_URL, {
    method: "POST",
    headers: {
      "Content-Type": "text/plain;charset=utf-8",
    },
    body: JSON.stringify(payload),
  });

  if (!res.ok) {
    throw new Error("No se pudo completar la operación");
  }

  return res.json();
}

function Badge({ estado }) {
  const label = estado || "Recibido";
  const styles = {
    Recibido: "bg-violet-100 text-violet-800 border-violet-200",
    Abierto: "bg-sky-100 text-sky-800 border-sky-200",
    Cerrado: "bg-emerald-100 text-emerald-800 border-emerald-200",
  };

  return (
    <span
      className={`inline-flex rounded-full border px-2 py-1 text-xs font-medium ${
        styles[label] || "bg-slate-100 text-slate-700 border-slate-200"
      }`}
    >
      {label}
    </span>
  );
}

export default function App() {
  const [tickets, setTickets] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [search, setSearch] = useState("");
  const [filterStatus, setFilterStatus] = useState("Todos");
  const [updatingId, setUpdatingId] = useState("");

  async function loadTickets() {
    try {
      setLoading(true);
      setError("");
      const result = await apiGetList();

      if (!result.success) {
        throw new Error(result.message || "Error al cargar tickets");
      }

      setTickets(result.data || []);
    } catch (err) {
      setError(err.message || "Ocurrió un error inesperado");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadTickets();
  }, []);

  async function handleStatusChange(ticket, estado) {
    try {
      setUpdatingId(ticket.id);
      setError("");
      setSuccess("");

      const result = await apiPost({
        action: "updateStatus",
        id: ticket.id,
        estado,
      });

      if (!result.success) {
        throw new Error(result.message || "No se pudo actualizar el estado");
      }

      setTickets((prev) =>
        prev.map((item) => (item.id === ticket.id ? { ...item, estado } : item))
      );

      setSuccess(`Ticket ${ticket.id} actualizado a ${estado}`);
    } catch (err) {
      setError(err.message || "Error al actualizar estado");
    } finally {
      setUpdatingId("");
    }
  }

  const filteredTickets = useMemo(() => {
    const term = search.trim().toLowerCase();

    return tickets.filter((ticket) => {
      const matchesSearch = !term
        ? true
        : [
            ticket.id,
            ticket.nombre,
            ticket.correo,
            ticket.departamento,
            ticket.problema,
            ticket.detalle,
            ticket.estado,
          ]
            .filter(Boolean)
            .some((value) => String(value).toLowerCase().includes(term));

      const matchesStatus =
        filterStatus === "Todos"
          ? true
          : (ticket.estado || "Recibido") === filterStatus;

      return matchesSearch && matchesStatus;
    });
  }, [tickets, search, filterStatus]);

  const todayTickets = useMemo(() => {
    return tickets.filter((ticket) => isToday(ticket.timestamp));
  }, [tickets]);

  const stats = useMemo(() => {
    return {
      total: tickets.length,
      hoy: todayTickets.length,
      recibidos: tickets.filter((t) => (t.estado || "Recibido") === "Recibido")
        .length,
      abiertos: tickets.filter((t) => (t.estado || "Recibido") === "Abierto")
        .length,
      cerrados: tickets.filter((t) => (t.estado || "Recibido") === "Cerrado")
        .length,
    };
  }, [tickets, todayTickets]);

  function exportPdf(mode = "all") {
    const source = mode === "today" ? todayTickets : filteredTickets;
    const title =
      mode === "today" ? "Tickets recibidos hoy" : "Reporte de tickets";

    const doc = new jsPDF();

    doc.setFontSize(16);
    doc.text(title, 14, 18);
    doc.setFontSize(10);
    doc.text(`Generado: ${new Date().toLocaleString("es-ES")}`, 14, 25);

    autoTable(doc, {
      startY: 32,
      head: [
        [
          "TKT",
          "Fecha",
          "Nombre",
          "Correo",
          "Departamento",
          "Problema",
          "Detalle",
          "Estado",
        ],
      ],
      body: source.map((ticket) => [
        ticket.id || "",
        formatDateTime(ticket.timestamp),
        ticket.nombre || "",
        ticket.correo || "",
        ticket.departamento || "",
        truncate(ticket.problema || "", 28),
        truncate(ticket.detalle || "", 28),
        ticket.estado || "Recibido",
      ]),
      styles: {
        fontSize: 8,
        cellPadding: 2,
      },
      headStyles: {
        fillColor: [30, 41, 59],
      },
    });

    doc.save(
      mode === "today" ? "tickets-recibidos-hoy.pdf" : "reporte-tickets.pdf"
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <div className="mx-auto max-w-7xl p-4 md:p-6">
        <header className="mb-6 rounded-3xl bg-white p-5 shadow-sm ring-1 ring-slate-200">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
            <div>
              <h1 className="text-2xl font-bold md:text-3xl">
                Panel de tickets
              </h1>
              <p className="mt-1 text-sm text-slate-600 md:text-base">
                Tickets recibidos desde tu Google Form.
              </p>
            </div>

            <div className="flex flex-col gap-2 sm:flex-row">
              <button
                onClick={() => exportPdf("today")}
                className="rounded-2xl border border-slate-300 bg-white px-4 py-3 text-sm font-medium transition hover:bg-slate-100"
              >
                PDF del día
              </button>
              <button
                onClick={() => exportPdf("all")}
                className="rounded-2xl border border-slate-300 bg-white px-4 py-3 text-sm font-medium transition hover:bg-slate-100"
              >
                PDF filtrado
              </button>
              <button
                onClick={loadTickets}
                className="rounded-2xl bg-slate-900 px-4 py-3 text-sm font-medium text-white shadow-sm transition hover:opacity-90"
              >
                Recargar
              </button>
            </div>
          </div>
        </header>

        <section className="mb-6 grid grid-cols-2 gap-4 lg:grid-cols-5">
          <StatCard title="Total" value={stats.total} />
          <StatCard title="Hoy" value={stats.hoy} />
          <StatCard title="Recibidos" value={stats.recibidos} />
          <StatCard title="Abiertos" value={stats.abiertos} />
          <StatCard title="Cerrados" value={stats.cerrados} />
        </section>

        <section className="mb-6 rounded-3xl bg-white p-4 shadow-sm ring-1 ring-slate-200">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <div>
              <h2 className="text-lg font-semibold">Filtros</h2>
              <p className="text-sm text-slate-600">
                Busca por ticket, nombre, correo, departamento o problema.
              </p>
            </div>

            <div className="flex w-full flex-col gap-3 md:flex-row lg:max-w-2xl">
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Buscar..."
                className="w-full rounded-2xl border border-slate-300 px-4 py-3 text-sm outline-none transition focus:border-slate-900"
              />

              <select
                value={filterStatus}
                onChange={(e) => setFilterStatus(e.target.value)}
                className="rounded-2xl border border-slate-300 px-4 py-3 text-sm outline-none transition focus:border-slate-900"
              >
                <option>Todos</option>
                {STATUS_OPTIONS.map((status) => (
                  <option key={status} value={status}>
                    {status}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </section>

        <section className="mb-6 rounded-3xl bg-white p-5 shadow-sm ring-1 ring-slate-200">
          <div className="mb-4 flex items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-semibold">Tickets recibidos hoy</h2>
              <p className="text-sm text-slate-600">
                Basado en la columna Marca temporal.
              </p>
            </div>
            <span className="rounded-full bg-slate-100 px-3 py-1 text-sm font-medium text-slate-700">
              {todayTickets.length}
            </span>
          </div>

          {todayTickets.length === 0 ? (
            <p className="text-sm text-slate-500">No hay tickets del día.</p>
          ) : (
            <div className="space-y-3">
              {todayTickets.map((ticket) => (
                <TodayTicketRow key={ticket.id} ticket={ticket} />
              ))}
            </div>
          )}
        </section>

        {error && (
          <div className="mb-4 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
            {error}
          </div>
        )}

        {success && (
          <div className="mb-4 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700">
            {success}
          </div>
        )}

        {loading ? (
          <div className="rounded-3xl bg-white p-8 text-center shadow-sm ring-1 ring-slate-200">
            Cargando tickets...
          </div>
        ) : filteredTickets.length === 0 ? (
          <div className="rounded-3xl bg-white p-8 text-center shadow-sm ring-1 ring-slate-200">
            No hay tickets para mostrar.
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
            {filteredTickets.map((ticket) => (
              <article
                key={ticket.id}
                className="rounded-3xl bg-white p-5 shadow-sm ring-1 ring-slate-200"
              >
                <div className="mb-4 flex items-start justify-between gap-3">
                  <div>
                    <h3 className="text-lg font-semibold">
                      {ticket.nombre || "Sin nombre"}
                    </h3>
                    <p className="mt-1 text-sm text-slate-500">
                      Ticket: {ticket.id}
                    </p>
                  </div>
                  <Badge estado={ticket.estado} />
                </div>

                <div className="space-y-2 text-sm text-slate-700">
                  <p>
                    <span className="font-medium">Fecha:</span>{" "}
                    {formatDateTime(ticket.timestamp)}
                  </p>
                  <p>
                    <span className="font-medium">Correo:</span>{" "}
                    {ticket.correo || "-"}
                  </p>
                  <p>
                    <span className="font-medium">Departamento:</span>{" "}
                    {ticket.departamento || "-"}
                  </p>
                  <p>
                    <span className="font-medium">Problema:</span>{" "}
                    {ticket.problema || "-"}
                  </p>
                  <p>
                    <span className="font-medium">Detalle:</span>{" "}
                    {ticket.detalle || "-"}
                  </p>
                  <p>
                    <span className="font-medium">Notificado:</span>{" "}
                    {ticket.notificado || "No"}
                  </p>
                </div>

                <div className="mt-5 flex flex-col gap-2 sm:flex-row sm:items-center">
                  <label className="text-sm font-medium text-slate-700">
                    Cambiar estado:
                  </label>
                  <select
                    value={ticket.estado || "Recibido"}
                    disabled={updatingId === ticket.id}
                    onChange={(e) => handleStatusChange(ticket, e.target.value)}
                    className="rounded-2xl border border-slate-300 px-4 py-2.5 text-sm outline-none transition focus:border-slate-900 disabled:opacity-60"
                  >
                    {STATUS_OPTIONS.map((status) => (
                      <option key={status} value={status}>
                        {status}
                      </option>
                    ))}
                  </select>
                </div>
              </article>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

function StatCard({ title, value }) {
  return (
    <div className="rounded-3xl bg-white p-4 shadow-sm ring-1 ring-slate-200">
      <p className="text-sm text-slate-500">{title}</p>
      <p className="mt-2 text-2xl font-bold">{value}</p>
    </div>
  );
}

function TodayTicketRow({ ticket }) {
  return (
    <div className="flex flex-col gap-2 rounded-2xl border border-slate-200 p-3 md:flex-row md:items-center md:justify-between">
      <div>
        <p className="font-medium text-slate-900">{ticket.id}</p>
        <p className="text-sm text-slate-600">
          {ticket.nombre || "Sin nombre"}
        </p>
      </div>
      <div className="flex items-center gap-3">
        <span className="text-sm text-slate-500">
          {formatDateTime(ticket.timestamp)}
        </span>
        <Badge estado={ticket.estado} />
      </div>
    </div>
  );
}

function formatDateTime(value) {
  if (!value) return "-";

  const date = new Date(value.replace(" ", "T"));
  if (Number.isNaN(date.getTime())) return String(value);

  return new Intl.DateTimeFormat("es-ES", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

function isToday(value) {
  if (!value) return false;

  const date = new Date(value.replace(" ", "T"));
  if (Number.isNaN(date.getTime())) return false;

  const today = new Date();

  return (
    date.getFullYear() === today.getFullYear() &&
    date.getMonth() === today.getMonth() &&
    date.getDate() === today.getDate()
  );
}

function truncate(text, max) {
  if (!text) return "";
  return text.length > max ? `${text.slice(0, max)}...` : text;
}
