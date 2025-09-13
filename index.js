const db = new Dexie("ContactsDatabase");
db.version(1).stores({
  contacts: "++id, name, phone, email",
});

let contacts = [];
let filteredContacts = [];
let editingContactId = null;

const elements = {
  addBtn: document.getElementById("addBtn"),
  searchInput: document.getElementById("searchInput"),
  contactModal: document.getElementById("contactModal"),
  closeModal: document.getElementById("closeModal"),
  cancelBtn: document.getElementById("cancelBtn"),
  contactForm: document.getElementById("contactForm"),
  nameInput: document.getElementById("name"),
  phoneInput: document.getElementById("phone"),
  emailInput: document.getElementById("email"),
  modalTitle: document.getElementById("modalTitle"),
  submitBtnText: document.getElementById("submitBtnText"),
  contactsTableBody: document.getElementById("contactsTableBody"),
  contactsTable: document.getElementById("contactsTable"),
  emptyState: document.getElementById("emptyState"),
};

document.addEventListener("DOMContentLoaded", function () {
  initializeApp();
  bindEvents();
});

async function initializeApp() {
  try {
    await loadContacts();
    renderContacts();
  } catch (error) {
    console.error("Error initializing app:", error);
  }
}

function bindEvents() {
  elements.addBtn.addEventListener("click", openAddModal);
  elements.closeModal.addEventListener("click", closeModal);
  elements.cancelBtn.addEventListener("click", closeModal);
  elements.contactForm.addEventListener("submit", handleFormSubmit);
  elements.searchInput.addEventListener("input", handleSearch);

  elements.contactModal.addEventListener("click", function (e) {
    if (e.target === elements.contactModal) {
      closeModal();
    }
  });

  document.addEventListener("keydown", function (e) {
    if (
      e.key === "Escape" &&
      elements.contactModal.classList.contains("show")
    ) {
      closeModal();
    }
  });
}

async function loadContacts() {
  try {
    contacts = await db.contacts.toArray();
    filteredContacts = [...contacts];
  } catch (error) {
    console.error("Error loading contacts:", error);
    contacts = [];
    filteredContacts = [];
  }
}

function renderContacts() {
  const tbody = elements.contactsTableBody;
  const table = elements.contactsTable;
  const emptyState = elements.emptyState;

  tbody.innerHTML = "";

  if (filteredContacts.length === 0) {
    table.style.display = "none";
    emptyState.classList.add("show");
    return;
  }

  table.style.display = "table";
  emptyState.classList.remove("show");

  filteredContacts.forEach((contact) => {
    const row = createContactRow(contact);
    tbody.appendChild(row);
  });
}

function createContactRow(contact) {
  const row = document.createElement("tr");

  row.innerHTML = `
    <td>${escapeHtml(contact.name)}</td>
    <td>${escapeHtml(contact.phone)}</td>
    <td>${escapeHtml(contact.email)}</td>
    <td>
      <button class="btn-delete" onclick="deleteContact(${
        contact.id
      })" title="Eliminar contacto">
        ×
      </button>
    </td>
  `;

  return row;
}

function escapeHtml(text) {
  const div = document.createElement("div");
  div.textContent = text;
  return div.innerHTML;
}

function openAddModal() {
  editingContactId = null;
  elements.modalTitle.textContent = "Añadir Contacto";
  elements.submitBtnText.textContent = "Guardar";
  resetForm();
  showModal();
}

function openEditModal(contactId) {
  const contact = contacts.find((c) => c.id === contactId);
  if (!contact) return;

  editingContactId = contactId;
  elements.modalTitle.textContent = "Editar Contacto";
  elements.submitBtnText.textContent = "Actualizar";

  elements.nameInput.value = contact.name;
  elements.phoneInput.value = contact.phone;
  elements.emailInput.value = contact.email;

  showModal();
}

function showModal() {
  console.log("Showing modal");
  if (elements.contactModal) {
    elements.contactModal.classList.add("show");

    if (elements.nameInput) {
      elements.nameInput.focus();
    }
  } else {
    console.error("Modal not found!");
  }
}

function closeModal() {
  console.log("Closing modal");
  if (elements.contactModal) {
    elements.contactModal.classList.remove("show");
  }
  resetForm();
  editingContactId = null;
}

function resetForm() {
  elements.contactForm.reset();
  clearValidationErrors();
}

function clearValidationErrors() {
  const inputs = elements.contactForm.querySelectorAll("input");
  inputs.forEach((input) => {
    input.classList.remove("error");
  });
}

async function handleFormSubmit(e) {
  e.preventDefault();

  const formData = {
    name: elements.nameInput.value.trim(),
    phone: elements.phoneInput.value.trim(),
    email: elements.emailInput.value.trim(),
  };

  if (!validateForm(formData)) {
    return;
  }

  try {
    if (editingContactId) {
      await updateContact(editingContactId, formData);
    } else {
      await addContact(formData);
    }

    closeModal();
    await loadContacts();
    applyCurrentFilter();
    renderContacts();
  } catch (error) {
    console.error("Error saving contact:", error);
    alert("Error al guardar el contacto. Por favor intenta de nuevo.");
  }
}

function validateForm(formData) {
  let isValid = true;

  if (!formData.name) {
    showFieldError(elements.nameInput, "El nombre es requerido");
    isValid = false;
  } else if (formData.name.length < 2) {
    showFieldError(
      elements.nameInput,
      "El nombre debe tener al menos 2 caracteres"
    );
    isValid = false;
  }

  if (!formData.phone) {
    showFieldError(elements.phoneInput, "El teléfono es requerido");
    isValid = false;
  } else if (!/^[\d\s\-\+\(\)]{7,}$/.test(formData.phone)) {
    showFieldError(elements.phoneInput, "Formato de teléfono inválido");
    isValid = false;
  }

  if (!formData.email) {
    showFieldError(elements.emailInput, "El correo es requerido");
    isValid = false;
  } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email)) {
    showFieldError(elements.emailInput, "Formato de correo inválido");
    isValid = false;
  }

  const existingContact = contacts.find(
    (c) =>
      c.email.toLowerCase() === formData.email.toLowerCase() &&
      c.id !== editingContactId
  );

  if (existingContact) {
    showFieldError(
      elements.emailInput,
      "Ya existe un contacto con este correo"
    );
    isValid = false;
  }

  return isValid;
}

function showFieldError(field, message) {
  field.classList.add("error");
  field.title = message;

  const removeError = () => {
    field.classList.remove("error");
    field.title = "";
    field.removeEventListener("input", removeError);
  };

  field.addEventListener("input", removeError);
}

// Agregar contacto
async function addContact(contactData) {
  try {
    await db.contacts.add({
      name: contactData.name,
      phone: contactData.phone,
      email: contactData.email,
      createdAt: new Date(),
    });
  } catch (error) {
    throw new Error("Error al agregar contacto");
  }
}

// Actualizar contacto
async function updateContact(id, contactData) {
  try {
    await db.contacts.update(id, {
      name: contactData.name,
      phone: contactData.phone,
      email: contactData.email,
      updatedAt: new Date(),
    });
  } catch (error) {
    throw new Error("Error al actualizar contacto");
  }
}

// Eliminar contacto
async function deleteContact(id) {
  const contact = contacts.find((c) => c.id === id);
  if (!contact) return;

  const confirmed = confirm(
    `¿Estás seguro de que quieres eliminar el contacto "${contact.name}"?`
  );

  if (confirmed) {
    try {
      await db.contacts.delete(id);
      await loadContacts();
      applyCurrentFilter();
      renderContacts();
    } catch (error) {
      console.error("Error deleting contact:", error);
      alert("Error al eliminar el contacto. Por favor intenta de nuevo.");
    }
  }
}

// Manejar búsqueda
function handleSearch() {
  applyCurrentFilter();
  renderContacts();
}

// Aplicar filtro actual
function applyCurrentFilter() {
  const searchTerm = elements.searchInput.value.toLowerCase().trim();

  if (!searchTerm) {
    filteredContacts = [...contacts];
  } else {
    filteredContacts = contacts.filter((contact) => {
      return (
        contact.name.toLowerCase().includes(searchTerm) ||
        contact.phone.includes(searchTerm) ||
        contact.email.toLowerCase().includes(searchTerm)
      );
    });
  }

  // Ordenar contactos por nombre
  filteredContacts.sort((a, b) => a.name.localeCompare(b.name));
}

// Función de utilidad para formatear teléfono
function formatPhone(phone) {
  // Limpiar el teléfono de caracteres no numéricos
  const cleaned = phone.replace(/\D/g, "");

  // Formatear según el patrón común (XXX-XXXX)
  if (cleaned.length === 7) {
    return `${cleaned.slice(0, 3)}-${cleaned.slice(3)}`;
  } else if (cleaned.length === 10) {
    return `${cleaned.slice(0, 3)}-${cleaned.slice(3, 6)}-${cleaned.slice(6)}`;
  }

  return phone; // Devolver original si no coincide con patrones conocidos
}

// Función de utilidad para exportar contactos
async function exportContacts() {
  try {
    const contactsToExport = contacts.map((contact) => ({
      Nombre: contact.name,
      Teléfono: contact.phone,
      Correo: contact.email,
    }));

    const csvContent = convertToCSV(contactsToExport);
    downloadCSV(csvContent, "contactos.csv");
  } catch (error) {
    console.error("Error exporting contacts:", error);
    alert("Error al exportar contactos");
  }
}

// Convertir array a CSV
function convertToCSV(data) {
  if (!data.length) return "";

  const headers = Object.keys(data[0]);
  const csvContent = [
    headers.join(","),
    ...data.map((row) =>
      headers.map((header) => `"${row[header] || ""}"`).join(",")
    ),
  ].join("\n");

  return csvContent;
}

// Descargar archivo CSV
function downloadCSV(content, filename) {
  const blob = new Blob([content], { type: "text/csv;charset=utf-8;" });
  const link = document.createElement("a");

  if (link.download !== undefined) {
    const url = URL.createObjectURL(blob);
    link.setAttribute("href", url);
    link.setAttribute("download", filename);
    link.style.visibility = "hidden";
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  }
}

// Función para importar contactos desde CSV
function importContacts() {
  const input = document.createElement("input");
  input.type = "file";
  input.accept = ".csv";

  input.onchange = async function (e) {
    const file = e.target.files[0];
    if (!file) return;

    try {
      const text = await file.text();
      const contacts = parseCSV(text);

      for (const contact of contacts) {
        if (contact.Nombre && contact.Correo) {
          await addContact({
            name: contact.Nombre,
            phone: contact.Teléfono || "",
            email: contact.Correo,
          });
        }
      }

      await loadContacts();
      applyCurrentFilter();
      renderContacts();

      alert(`Se importaron ${contacts.length} contactos`);
    } catch (error) {
      console.error("Error importing contacts:", error);
      alert("Error al importar contactos");
    }
  };

  input.click();
}

// Parsear CSV simple
function parseCSV(text) {
  const lines = text.split("\n");
  const headers = lines[0].split(",").map((h) => h.replace(/"/g, "").trim());

  return lines
    .slice(1)
    .map((line) => {
      const values = line.split(",").map((v) => v.replace(/"/g, "").trim());
      const obj = {};
      headers.forEach((header, index) => {
        obj[header] = values[index] || "";
      });
      return obj;
    })
    .filter((obj) => Object.values(obj).some((val) => val.length > 0));
}

const style = document.createElement("style");
style.textContent = `
  .form-group input.error {
    border-color: #ef4444;
    background-color: #fef2f2;
  }
  
  .form-group input.error:focus {
    border-color: #ef4444;
    box-shadow: 0 0 0 3px rgba(239, 68, 68, 0.1);
  }
`;
document.head.appendChild(style);

window.deleteContact = deleteContact;
window.openEditModal = openEditModal;
window.exportContacts = exportContacts;
window.importContacts = importContacts;
