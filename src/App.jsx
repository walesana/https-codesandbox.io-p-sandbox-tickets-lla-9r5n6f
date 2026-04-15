import React, { useEffect, useMemo, useState } from "react";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";

const APPS_SCRIPT_URL =
  "https://script.google.com/macros/s/AKfycbyoPb7_FOz8yvnVe5tjEuOINoVtZRKUSE4Xvk-16oqwdFHcVk4cv75GbN-eQ-20YNFkKg/exec";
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

function IconTicket() {
  return <span style={{ fontSize: 22 }}>🎫</span>;
}

function IconRefresh() {
  return <span>🔄</span>;
}

function IconPdf() {
  return <span>📄</span>;
}

function IconSearch() {
  return <span>🔎</span>;
}

function IconMail() {
  return <span>✉️</span>;
}

function IconDept() {
  return <span>🏢</span>;
}

function IconTime() {
  return <span>🕒</span>;
}

function IconStatus() {
  return <span>📌</span>;
}

function Badge({ estado }) {
  const label = estado || "Recibido";

  const classMap = {
    Recibido: "badge-recibido",
    Abierto: "badge-abierto",
    Cerrado: "badge-cerrado",
  };

  return (
    <span
      className={classMap[label] || "badge-recibido"}
      style={{
        display: "inline-flex",
        alignItems: "center",
        gap: 6,
        borderRadius: 999,
        padding: "6px 12px",
        fontSize: 12,
        fontWeight: 700,
      }}
    >
      <IconStatus />
      {label}
    </span>
  );
}

function StatCard({ title, value, icon }) {
  return (
    <div
      className="stat-card"
      style={{
        padding: 18,
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        gap: 14,
      }}
    >
      <div>
        <p
          style={{
            margin: 0,
            color: "#64748b",
            fontSize: 14,
            fontWeight: 500,
          }}
        >
          {title}
        </p>
        <h3
          style={{
            marginTop: 8,
            fontSize: 28,
            fontWeight: 800,
            color: "#0f172a",
          }}
        >
          {value}
        </h3>
      </div>

      <div
        style={{
          width: 52,
          height: 52,
          borderRadius: 16,
          display: "grid",
          placeItems: "center",
          background: "rgba(124,140,248,0.12)",
          fontSize: 22,
        }}
      >
        {icon}
      </div>
    </div>
  );
}

function TodayTicketRow({ ticket }) {
  return (
    <div
      style={{
        display: "flex",
        flexWrap: "wrap",
        alignItems: "center",
        justifyContent: "space-between",
        gap: 12,
        padding: 14,
        border: "1px solid rgba(203,213,225,0.7)",
        borderRadius: 18,
        background: "rgba(255,255,255,0.72)",
      }}
    >
      <div>
        <p
          style={{
            margin: 0,
            fontWeight: 700,
            color: "#0f172a",
          }}
        >
          {ticket.id}
        </p>
        <p
          style={{
            margin: "4px 0 0",
            color: "#64748b",
            fontSize: 14,
          }}
        >
          {ticket.nombre || "Sin nombre"}
        </p>
      </div>

      <div
        style={{
          display: "flex",
          flexWrap: "wrap",
          alignItems: "center",
          gap: 10,
        }}
      >
        <span
          style={{
            fontSize: 13,
            color: "#64748b",
          }}
        >
          {formatDateTime(ticket.timestamp)}
        </span>
        <Badge estado={ticket.estado} />
      </div>
    </div>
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

    doc.setFontSize(18);
    doc.text(title, 14, 18);

    doc.setFontSize(10);
    doc.text(`Generado: ${new Date().toLocaleString("es-ES")}`, 14, 26);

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
        fillColor: [99, 102, 241],
      },
    });

    doc.save(
      mode === "today" ? "tickets-recibidos-hoy.pdf" : "reporte-tickets.pdf"
    );
  }

  return (
    <div className="min-h-screen">
      <div
        style={{
          maxWidth: 1280,
          margin: "0 auto",
          padding: 20,
        }}
      >
        <header
          style={{
            padding: 24,
            marginBottom: 20,
          }}
        >
          <div
            style={{
              display: "flex",
              flexWrap: "wrap",
              justifyContent: "space-between",
              gap: 18,
              alignItems: "center",
            }}
          >
            <div>
              <div
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 10,
                  marginBottom: 10,
                  padding: "8px 14px",
                  borderRadius: 999,
                  background: "rgba(124,140,248,0.10)",
                  color: "#4f46e5",
                  fontWeight: 700,
                  fontSize: 13,
                }}
              >
                <IconTicket />
                Sistema de Soporte
              </div>

              <h1
                style={{
                  fontSize: "clamp(28px, 4vw, 42px)",
                  fontWeight: 900,
                  marginBottom: 8,
                }}
              >
                Panel de Tickets
              </h1>

              <p
                style={{
                  margin: 0,
                  color: "#64748b",
                  fontSize: 15,
                }}
              >
                Visualiza tickets del formulario, cambia estados y genera
                reportes.
              </p>
            </div>

            <div
              style={{
                display: "flex",
                flexWrap: "wrap",
                gap: 10,
              }}
            >
              <button
                className="btn-secondary"
                onClick={() => exportPdf("today")}
              >
                <IconPdf />
                PDF del día
              </button>

              <button
                className="btn-secondary"
                onClick={() => exportPdf("all")}
              >
                <IconPdf />
                PDF filtrado
              </button>

              <button className="btn-primary" onClick={loadTickets}>
                <IconRefresh />
                Recargar
              </button>
            </div>
          </div>
        </header>

        <section
          style={{
            marginBottom: 20,
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))",
            gap: 16,
          }}
        >
          <StatCard title="Total" value={stats.total} icon="📊" />
          <StatCard title="Hoy" value={stats.hoy} icon="📅" />
          <StatCard title="Recibidos" value={stats.recibidos} icon="📥" />
          <StatCard title="Abiertos" value={stats.abiertos} icon="🟦" />
          <StatCard title="Cerrados" value={stats.cerrados} icon="✅" />
        </section>

        <section
          style={{
            padding: 20,
            marginBottom: 20,
          }}
        >
          <div
            style={{
              display: "flex",
              flexWrap: "wrap",
              justifyContent: "space-between",
              gap: 14,
              alignItems: "center",
            }}
          >
            <div>
              <h2
                style={{
                  fontSize: 22,
                  fontWeight: 800,
                  marginBottom: 6,
                }}
              >
                Filtros
              </h2>
              <p
                style={{
                  margin: 0,
                  color: "#64748b",
                  fontSize: 14,
                }}
              >
                Busca por ticket, nombre, correo, departamento o descripción.
              </p>
            </div>

            <div
              style={{
                display: "flex",
                flexWrap: "wrap",
                gap: 12,
                width: "100%",
                maxWidth: 720,
              }}
            >
              <div
                style={{
                  flex: 1,
                  minWidth: 220,
                  position: "relative",
                }}
              >
                <span
                  style={{
                    position: "absolute",
                    left: 14,
                    top: "50%",
                    transform: "translateY(-50%)",
                    opacity: 0.7,
                  }}
                >
                  <IconSearch />
                </span>
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Buscar ticket..."
                  style={{ paddingLeft: 40 }}
                />
              </div>

              <div style={{ minWidth: 200 }}>
                <select
                  value={filterStatus}
                  onChange={(e) => setFilterStatus(e.target.value)}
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
          </div>
        </section>

        <section
          style={{
            padding: 20,
            marginBottom: 20,
          }}
        >
          <div
            style={{
              display: "flex",
              flexWrap: "wrap",
              justifyContent: "space-between",
              alignItems: "center",
              gap: 12,
              marginBottom: 16,
            }}
          >
            <div>
              <h2
                style={{
                  fontSize: 22,
                  fontWeight: 800,
                  marginBottom: 6,
                }}
              >
                Tickets recibidos hoy
              </h2>
              <p
                style={{
                  margin: 0,
                  color: "#64748b",
                  fontSize: 14,
                }}
              >
                Basado en la columna de marca temporal.
              </p>
            </div>

            <div
              style={{
                minWidth: 48,
                height: 48,
                padding: "0 16px",
                borderRadius: 999,
                display: "grid",
                placeItems: "center",
                background: "rgba(124,140,248,0.12)",
                color: "#4338ca",
                fontWeight: 800,
              }}
            >
              {todayTickets.length}
            </div>
          </div>

          {todayTickets.length === 0 ? (
            <p style={{ margin: 0, color: "#64748b" }}>
              No hay tickets del día.
            </p>
          ) : (
            <div
              style={{
                display: "grid",
                gap: 12,
              }}
            >
              {todayTickets.map((ticket) => (
                <TodayTicketRow key={ticket.id} ticket={ticket} />
              ))}
            </div>
          )}
        </section>

        {error && (
          <div
            className="error-message"
            style={{
              marginBottom: 16,
            }}
          >
            {error}
          </div>
        )}

        {success && (
          <div
            className="success-message"
            style={{
              marginBottom: 16,
            }}
          >
            {success}
          </div>
        )}

        {loading ? (
          <section
            style={{
              padding: 30,
              textAlign: "center",
            }}
          >
            Cargando tickets...
          </section>
        ) : filteredTickets.length === 0 ? (
          <section
            style={{
              padding: 30,
              textAlign: "center",
            }}
          >
            No hay tickets para mostrar.
          </section>
        ) : (
          <section
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(320px, 1fr))",
              gap: 18,
            }}
          >
            {filteredTickets.map((ticket) => (
              <article
                key={ticket.id}
                style={{
                  padding: 20,
                }}
              >
                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    gap: 12,
                    alignItems: "flex-start",
                    marginBottom: 16,
                  }}
                >
                  <div>
                    <h3
                      style={{
                        fontSize: 20,
                        fontWeight: 800,
                        marginBottom: 6,
                      }}
                    >
                      {ticket.nombre || "Sin nombre"}
                    </h3>
                    <p
                      style={{
                        margin: 0,
                        color: "#64748b",
                        fontSize: 14,
                        fontWeight: 600,
                      }}
                    >
                      Ticket: {ticket.id}
                    </p>
                  </div>

                  <Badge estado={ticket.estado} />
                </div>

                <div
                  style={{
                    display: "grid",
                    gap: 10,
                    marginBottom: 18,
                  }}
                >
                  <InfoRow
                    icon={<IconTime />}
                    label="Fecha"
                    value={formatDateTime(ticket.timestamp)}
                  />
                  <InfoRow
                    icon={<IconMail />}
                    label="Correo"
                    value={ticket.correo || "-"}
                  />
                  <InfoRow
                    icon={<IconDept />}
                    label="Departamento"
                    value={ticket.departamento || "-"}
                  />
                  <InfoRow
                    icon="🧩"
                    label="Problema"
                    value={ticket.problema || "-"}
                  />
                  <InfoRow
                    icon="📝"
                    label="Detalle"
                    value={ticket.detalle || "-"}
                  />
                  <InfoRow
                    icon="📬"
                    label="Notificado"
                    value={ticket.notificado || "No"}
                  />
                </div>

                <div
                  style={{
                    display: "flex",
                    flexWrap: "wrap",
                    alignItems: "center",
                    gap: 10,
                    marginTop: 4,
                  }}
                >
                  <label
                    style={{
                      fontSize: 14,
                      fontWeight: 700,
                      color: "#334155",
                    }}
                  >
                    Cambiar estado:
                  </label>

                  <div style={{ flex: 1, minWidth: 160 }}>
                    <select
                      value={ticket.estado || "Recibido"}
                      disabled={updatingId === ticket.id}
                      onChange={(e) =>
                        handleStatusChange(ticket, e.target.value)
                      }
                    >
                      {STATUS_OPTIONS.map((status) => (
                        <option key={status} value={status}>
                          {status}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              </article>
            ))}
          </section>
        )}
      </div>
    </div>
  );
}

function InfoRow({ icon, label, value }) {
  return (
    <div
      style={{
        display: "grid",
        gridTemplateColumns: "28px 110px 1fr",
        alignItems: "start",
        gap: 8,
      }}
    >
      <div
        style={{
          fontSize: 16,
          lineHeight: "22px",
        }}
      >
        {icon}
      </div>

      <div
        style={{
          fontSize: 14,
          fontWeight: 700,
          color: "#475569",
        }}
      >
        {label}:
      </div>

      <div
        style={{
          fontSize: 14,
          color: "#0f172a",
          wordBreak: "break-word",
        }}
      >
        {value}
      </div>
    </div>
  );
}

function formatDateTime(value) {
  if (!value) return "-";

  const date = new Date(String(value).replace(" ", "T"));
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

  const date = new Date(String(value).replace(" ", "T"));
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
