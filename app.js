
const SUPABASE_URL = "https://jkcxlbnluujdcsiflwyv.supabase.co";
const SUPABASE_ANON_KEY = "sb_publishable_mzPHxU5uy7ZrlEsOZMQilQ_o2SeoJiK";

const supabaseClient = window.supabase.createClient(
  SUPABASE_URL,
  SUPABASE_ANON_KEY
);

let currentUser = null;
let currentProfile = null;
let ticketsChart = null;

// ELEMENTOS DA INTERFACE
const loginSection = document.getElementById("loginSection");
const dashboard = document.getElementById("dashboard");
const loginForm = document.getElementById("loginForm");
const loginButton = document.getElementById("loginButton");
const message = document.getElementById("message");

const logoutButton = document.getElementById("logoutButton");
const newTicketForm = document.getElementById("newTicketForm");
const ticketMessage = document.getElementById("ticketMessage");

// MOSTRAR MENSAGENS
function showLoginMessage(text, color = "#fca5a5") {
  message.textContent = text;
  message.style.color = color;
}

// CARREGAR PERFIL
async function loadProfile(user) {
  const { data, error } = await supabaseClient
    .from("usuarios")
    .select("nome, perfil")
    .eq("id", user.id)
    .single();

  if (error) throw error;

  currentUser = user;
  currentProfile = data;

  document.getElementById("userName").textContent = data.nome;
  document.getElementById("userRole").textContent = data.perfil;

  loginSection.hidden = true;
  dashboard.hidden = false;

  // Apenas técnicos e administradores podem gerenciar chamados
  newTicketForm.hidden =
    !["admin", "tecnico", "solicitante"].includes(data.perfil);

  await loadTickets();
}

// LOGIN
loginForm.addEventListener("submit", async (event) => {
  event.preventDefault();

  const email = document.getElementById("email").value.trim();
  const password = document.getElementById("password").value;

  loginButton.disabled = true;
  loginButton.textContent = "Entrando...";
  showLoginMessage("");

  try {
    const { data, error } =
      await supabaseClient.auth.signInWithPassword({
        email,
        password
      });

    if (error) throw error;

    await loadProfile(data.user);

  } catch (error) {
    showLoginMessage("Erro: " + error.message);
  } finally {
    loginButton.disabled = false;
    loginButton.textContent = "Entrar";
  }
});

// LOGOUT
logoutButton.addEventListener("click", async () => {
  const { error } = await supabaseClient.auth.signOut();

  if (error) {
    alert("Não foi possível sair: " + error.message);
    return;
  }

  currentUser = null;
  currentProfile = null;

  dashboard.hidden = true;
  loginSection.hidden = false;
  loginForm.reset();
  showLoginMessage("");
});

// CRIAR CHAMADO
newTicketForm.addEventListener("submit", async (event) => {
  event.preventDefault();

  if (!currentUser) return;

  const button = document.getElementById("ticketButton");
  button.disabled = true;
  button.textContent = "Criando...";

  ticketMessage.textContent = "";

  const ticket = {
    solicitante_id: currentUser.id,
    titulo: document.getElementById("ticketTitle").value.trim(),
    descricao: document.getElementById("ticketDescription").value.trim(),
    categoria: document.getElementById("ticketCategory").value,
    prioridade: document.getElementById("ticketPriority").value
  };

  try {
    const { error } = await supabaseClient
      .from("chamados")
      .insert(ticket);

    if (error) throw error;

    ticketMessage.style.color = "#86efac";
    ticketMessage.textContent = "Chamado criado com sucesso!";

    newTicketForm.reset();

    await loadTickets();

  } catch (error) {
    ticketMessage.style.color = "#fca5a5";
    ticketMessage.textContent =
      "Erro ao criar chamado: " + error.message;
  } finally {
    button.disabled = false;
    button.textContent = "Criar chamado";
  }
});

// PROTEGER TEXTO EXIBIDO NA PÁGINA
function escapeHTML(value) {
  return String(value ?? "").replace(/[&<>"']/g, (character) => {
    const entities = {
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;"
    };

    return entities[character];
  });
}

// CARREGAR CHAMADOS
async function loadTickets() {
  const list = document.getElementById("ticketsList");

  list.innerHTML = "<p>Carregando chamados...</p>";

  try {
    const { data, error } = await supabaseClient
      .from("chamados")
      .select("*")
      .order("criado_em", { ascending: false });

    if (error) throw error;

    const tickets = data || [];

    // ATUALIZAR INDICADORES
    document.getElementById("totalTickets").textContent =
      tickets.length;

    document.getElementById("openTickets").textContent =
      tickets.filter(t => t.status === "Aberto").length;

    document.getElementById("progressTickets").textContent =
      tickets.filter(t => t.status === "Em atendimento").length;

    document.getElementById("completedTickets").textContent =
      tickets.filter(t => t.status === "Concluído").length;

    renderTickets(tickets);
    renderChart(tickets);

  } catch (error) {
    list.textContent = "Erro ao carregar chamados: " + error.message;
  }
}

// MOSTRAR CHAMADOS
function renderTickets(tickets) {
  const list = document.getElementById("ticketsList");

  if (tickets.length === 0) {
    list.innerHTML = "<p>Nenhum chamado registrado ainda.</p>";
    return;
  }

  const canManage =
    ["admin", "tecnico"].includes(currentProfile.perfil);

  list.innerHTML = tickets.map(ticket => {
    let action = "";

    if (canManage && ticket.status === "Aberto") {
      action = `
        <button type="button"
          onclick="updateTicketStatus('${ticket.id}', 'Em atendimento')">
          Iniciar atendimento
        </button>`;
    } else if (canManage && ticket.status === "Em atendimento") {
      action = `
        <button type="button"
          onclick="updateTicketStatus('${ticket.id}', 'Concluído')">
          Concluir chamado
        </button>`;
    }

    return `
      <article class="ticket-item">
        <h3>${escapeHTML(ticket.titulo)}</h3>
        <p>${escapeHTML(ticket.descricao)}</p>
        <p>Categoria: ${escapeHTML(ticket.categoria)}</p>
        <p>Prioridade: ${escapeHTML(ticket.prioridade)}</p>
        <p>SLA: ${escapeHTML(ticket.sla_horas)} horas</p>
        <span class="ticket-status">
          ${escapeHTML(ticket.status)}
        </span>
        ${action}
      </article>
    `;
  }).join("");
}

// ATUALIZAR STATUS
async function updateTicketStatus(id, newStatus) {
  if (!["admin", "tecnico"].includes(currentProfile?.perfil)) {
    alert("Você não tem permissão para atualizar chamados.");
    return;
  }

  const { error } = await supabaseClient
    .from("chamados")
    .update({ status: newStatus })
    .eq("id", id);

  if (error) {
    alert("Erro ao atualizar: " + error.message);
    return;
  }

  await loadTickets();
}

// GRÁFICO
function renderChart(tickets) {
  const canvas = document.getElementById("ticketsChart");

  if (ticketsChart) {
    ticketsChart.destroy();
  }

  const open = tickets.filter(t => t.status === "Aberto").length;
  const progress = tickets.filter(
    t => t.status === "Em atendimento"
  ).length;
  const completed = tickets.filter(
    t => t.status === "Concluído"
  ).length;

  ticketsChart = new Chart(canvas, {
    type: "doughnut",
    data: {
      labels: ["Abertos", "Em atendimento", "Concluídos"],
      datasets: [{
        data: [open, progress, completed],
        backgroundColor: ["#f59e0b", "#3b82f6", "#22c55e"],
        borderWidth: 0
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: true,
      plugins: {
        legend: {
          labels: {
            color: "#f8fafc"
          }
        }
      }
    }
  });
}

// RESTAURAR SESSÃO AO REABRIR O SITE
async function restoreSession() {
  const { data, error } = await supabaseClient.auth.getSession();

  if (error) {
    showLoginMessage("Erro ao verificar sessão.");
    return;
  }

  if (data.session) {
    try {
      await loadProfile(data.session.user);
    } catch (profileError) {
      showLoginMessage("Erro ao carregar perfil: " + profileError.message);
    }
  }
}

restoreSession();
