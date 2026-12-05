
const SUPABASE_URL = "https://jkcxlbnluujdcsiflwyv.supabase.co/rest/v1/";
const SUPABASE_ANON_KEY = "sb_publishable_mzPHxU5uy7ZrlEsOZMQilQ_o2SeoJiK";

const supabaseClient = window.supabase.createClient(
  SUPABASE_URL,
  SUPABASE_ANON_KEY
);

const loginForm = document.getElementById("loginForm");
const message = document.getElementById("message");
const loginButton = document.getElementById("loginButton");

loginForm.addEventListener("submit", async (event) => {
  event.preventDefault();

  const email = document.getElementById("email").value.trim();
  const password = document.getElementById("password").value;

  message.textContent = "";
  loginButton.disabled = true;
  loginButton.textContent = "Entrando...";

  try {
    const { data, error } =
      await supabaseClient.auth.signInWithPassword({
        email,
        password
      });

    if (error) throw error;

    const { data: profile, error: profileError } =
      await supabaseClient
        .from("usuarios")
        .select("nome, perfil")
        .eq("id", data.user.id)
        .single();

    if (profileError) throw profileError;

    message.style.color = "#86efac";
    message.textContent =
      `Bem-vindo(a), ${profile.nome}! Perfil: ${profile.perfil}.`;

  } catch (error) {
    message.style.color = "#fca5a5";
    message.textContent =
      "Não foi possível entrar. Confira seu e-mail e senha.";
    console.error("Erro de login:", error.message);

  } finally {
    loginButton.disabled = false;
    loginButton.textContent = "Entrar";
  }
});
    
