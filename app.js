// إعدادات Supabase
const SUPABASE_URL = "https://lgqjfryxctcvqgjanbpr.supabase.co";
const SUPABASE_ANON_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImxncWpmcnl4Y3RjdnFnamFuYnByIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTY3NDgxMTcsImV4cCI6MjExMjMyNDExN30.9aBNaJEioxVelzruUQUsbjX4DV0dReCCK6nnBTwkD3I";

const db = supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

const STATUS_LABELS = {
  todo: "للتنفيذ",
  doing: "قيد التنفيذ",
  done: "مكتملة",
};

const form = document.getElementById("task-form");
const titleInput = document.getElementById("title");
const descriptionInput = document.getElementById("description");
const submitBtn = document.getElementById("submit-btn");
const formMessage = document.getElementById("form-message");
const listMessage = document.getElementById("list-message");
const tasksBox = document.getElementById("tasks");
const countLabel = document.getElementById("count");

let tasks = [];

function escapeHtml(text) {
  return String(text)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function formatDate(value) {
  const date = new Date(value);
  return date.toLocaleDateString("ar-EG", {
    day: "numeric",
    month: "long",
  });
}

function setMessage(element, text, ok) {
  element.textContent = text;
  element.classList.toggle("ok", Boolean(ok));
}

function render() {
  countLabel.textContent = tasks.length ? `عدد المهام: ${tasks.length}` : "";

  if (tasks.length === 0) {
    tasksBox.innerHTML = '<p class="message muted">لا توجد مهام بعد. أضف أول مهمة من الأعلى.</p>';
    return;
  }

  tasksBox.innerHTML = tasks
    .map(function (task) {
      const options = Object.keys(STATUS_LABELS)
        .map(function (key) {
          const selected = key === task.status ? " selected" : "";
          return `<option value="${key}"${selected}>${STATUS_LABELS[key]}</option>`;
        })
        .join("");

      const description = task.description
        ? `<p>${escapeHtml(task.description)}</p>`
        : "";

      return `
        <article class="task ${task.status === "done" ? "done" : ""}" data-id="${task.id}">
          <div class="task-head">
            <h3>${escapeHtml(task.title)}</h3>
            <span class="date">${formatDate(task.created_at)}</span>
          </div>
          ${description}
          <div class="task-actions">
            <select class="status-select" data-id="${task.id}" aria-label="حالة المهمة">
              ${options}
            </select>
            <button type="button" class="delete-btn" data-id="${task.id}">حذف</button>
          </div>
        </article>
      `;
    })
    .join("");
}

async function loadTasks() {
  const { data, error } = await db
    .from("tasks")
    .select("id, title, description, status, created_at")
    .order("created_at", { ascending: false });

  if (error) {
    tasksBox.innerHTML = "";
    setMessage(listMessage, "تعذر تحميل المهام. تأكد من إعدادات Supabase.");
    console.error(error);
    return;
  }

  tasks = data;
  render();
}

async function addTask(event) {
  event.preventDefault();
  setMessage(formMessage, "", true);

  const title = titleInput.value.trim();
  const description = descriptionInput.value.trim();

  if (!title) {
    setMessage(formMessage, "اكتب اسم المهمة الأول.");
    return;
  }

  submitBtn.disabled = true;
  setMessage(formMessage, "جاري الحفظ...", true);

  const { data, error } = await db
    .from("tasks")
    .insert({ title: title, description: description, status: "todo" })
    .select()
    .single();

  submitBtn.disabled = false;

  if (error) {
    setMessage(formMessage, "حصلت مشكلة في الحفظ، جرب تاني.");
    console.error(error);
    return;
  }

  tasks.unshift(data);
  form.reset();
  render();
  setMessage(formMessage, "تمت إضافة المهمة.", true);
}

async function updateStatus(id, status) {
  const { error } = await db.from("tasks").update({ status: status }).eq("id", id);

  if (error) {
    setMessage(listMessage, "تعذر تحديث حالة المهمة.");
    console.error(error);
    return;
  }

  tasks = tasks.map(function (task) {
    return task.id === id ? { ...task, status: status } : task;
  });

  render();
  setMessage(listMessage, "تم تحديث الحالة.", true);
}

async function deleteTask(id) {
  const { error } = await db.from("tasks").delete().eq("id", id);

  if (error) {
    setMessage(listMessage, "تعذر حذف المهمة.");
    console.error(error);
    return;
  }

  tasks = tasks.filter(function (task) {
    return task.id !== id;
  });

  render();
  setMessage(listMessage, "تم حذف المهمة.", true);
}

form.addEventListener("submit", addTask);

tasksBox.addEventListener("change", function (event) {
  const select = event.target.closest(".status-select");
  if (!select) return;
  updateStatus(Number(select.dataset.id), select.value);
});

tasksBox.addEventListener("click", function (event) {
  const button = event.target.closest(".delete-btn");
  if (!button) return;
  deleteTask(Number(button.dataset.id));
});

loadTasks();
