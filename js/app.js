/* WorkSphere – Main Application Controller */
(function () {
  const C = window.WSComponents;
  const Storage = window.WSStorage;

  const state = {
    currentView: "dashboard",
    viewMode: "table", // "table" | "grid"
    employees: Storage.loadEmployees(),
    departments: Storage.loadDepartments(),
    filters: {
      search: "",
      department: "All",
      designation: "All",
      status: "All"
    },
    sort: {
      key: "id",
      dir: "asc"
    },
    editingId: null,
    selectedId: null,
    pendingDeleteId: null,
    selectedAvatarColor: window.WS_AVATAR_GRADIENTS[0]
  };

  const VIEW_META = {
    dashboard: {
      title: "Dashboard",
      subtitle: "Overview of your workforce, departments, and status"
    },
    employees: {
      title: "Employee Directory",
      subtitle: "Search, filter, add, edit, and manage all employee records"
    },
    departments: {
      title: "Departments",
      subtitle: "Monitor team structure, leads, and headcount distribution"
    },
    leave: {
      title: "Leave & Status",
      subtitle: "Track availability and switch employees between Active and On Leave"
    }
  };

  /* ---------------------------------------------------------
     Utility Helpers
     --------------------------------------------------------- */
  function hydrateStaticIcons() {
    document.querySelectorAll("[data-icon]").forEach((el) => {
      const key = el.getAttribute("data-icon");
      el.innerHTML = window.wsIcon(key);
    });
  }

  function showToast(message, type) {
    const container = document.getElementById("toast-container");
    const toast = document.createElement("div");
    toast.className = `toast ${type || "info"}`;
    const iconName = type === "success" ? "check-circle" : type === "error" ? "alert-circle" : "sparkles";
    toast.innerHTML = `${window.wsIcon(iconName)}<span>${C.esc(message)}</span>`;
    container.appendChild(toast);
    setTimeout(() => {
      toast.classList.add("fade-out");
      setTimeout(() => toast.remove(), 240);
    }, 3000);
  }

  function generateNextId() {
    let maxNum = 1000;
    state.employees.forEach((emp) => {
      const m = String(emp.id || "").match(/(\d+)$/);
      if (m) {
        const num = parseInt(m[1], 10);
        if (num > maxNum) maxNum = num;
      }
    });
    return `WS-${maxNum + 1}`;
  }

  function getFilteredEmployees() {
    const q = state.filters.search.trim().toLowerCase();
    const list = state.employees.filter((emp) => {
      if (q) {
        const hit =
          String(emp.name || "").toLowerCase().includes(q) ||
          String(emp.id || "").toLowerCase().includes(q) ||
          String(emp.email || "").toLowerCase().includes(q) ||
          String(emp.designation || "").toLowerCase().includes(q);
        if (!hit) return false;
      }
      if (state.filters.department !== "All" && emp.department !== state.filters.department) {
        return false;
      }
      if (state.filters.designation !== "All" && emp.designation !== state.filters.designation) {
        return false;
      }
      if (state.filters.status !== "All" && emp.status !== state.filters.status) {
        return false;
      }
      return true;
    });

    const { key, dir } = state.sort;
    const mult = dir === "asc" ? 1 : -1;
    list.sort((a, b) => {
      const va = String(a[key] || "").toLowerCase();
      const vb = String(b[key] || "").toLowerCase();
      if (va < vb) return -1 * mult;
      if (va > vb) return 1 * mult;
      return 0;
    });
    return list;
  }

  /* ---------------------------------------------------------
     Rendering
     --------------------------------------------------------- */
  function updateChrome() {
    const meta = VIEW_META[state.currentView] || VIEW_META.dashboard;
    document.getElementById("page-title").textContent = meta.title;
    document.getElementById("page-subtitle").textContent = meta.subtitle;

    document.querySelectorAll(".nav-item[data-view]").forEach((btn) => {
      btn.classList.toggle("active", btn.getAttribute("data-view") === state.currentView);
    });

    const leaveCount = state.employees.filter((e) => e.status === "On Leave").length;
    document.getElementById("nav-badge-total").textContent = state.employees.length;
    document.getElementById("nav-badge-depts").textContent = state.departments.length;
    document.getElementById("nav-badge-leave").textContent = leaveCount;

    const globalInput = document.getElementById("global-search-input");
    if (globalInput && globalInput.value !== state.filters.search) {
      globalInput.value = state.filters.search;
    }
    const clearBtn = document.getElementById("global-search-clear");
    if (clearBtn) {
      clearBtn.classList.toggle("hidden", !state.filters.search);
    }
  }

  function render(preserveSearchFocus) {
    updateChrome();
    const container = document.getElementById("app-content");

    let caretPos = null;
    if (preserveSearchFocus) {
      const activeEl = document.activeElement;
      if (activeEl && activeEl.id === "dir-search-input") {
        caretPos = activeEl.selectionStart;
      }
    }

    if (state.currentView === "dashboard") {
      container.innerHTML = C.renderDashboard(state);
    } else if (state.currentView === "employees") {
      container.innerHTML = C.renderDirectory(state, getFilteredEmployees());
      bindDirectoryControls();
    } else if (state.currentView === "departments") {
      container.innerHTML = C.renderDepartments(state);
    } else if (state.currentView === "leave") {
      container.innerHTML = C.renderLeaveBoard(state);
    }

    if (preserveSearchFocus && caretPos !== null) {
      const dirInput = document.getElementById("dir-search-input");
      if (dirInput) {
        dirInput.focus();
        dirInput.setSelectionRange(caretPos, caretPos);
      }
    }

    // Refresh details drawer if open
    const drawer = document.getElementById("details-drawer");
    if (state.selectedId && !drawer.classList.contains("hidden")) {
      const emp = state.employees.find((e) => e.id === state.selectedId);
      if (emp) {
        document.getElementById("details-drawer-content").innerHTML = C.renderDetailsDrawer(emp, state.departments);
      } else {
        closeModal("details-drawer");
      }
    }
  }

  function bindDirectoryControls() {
    const searchInput = document.getElementById("dir-search-input");
    if (searchInput) {
      searchInput.addEventListener("input", (e) => {
        state.filters.search = e.target.value;
        render(true);
      });
    }

    const deptSel = document.getElementById("filter-department");
    if (deptSel) {
      deptSel.addEventListener("change", (e) => {
        state.filters.department = e.target.value;
        render();
      });
    }

    const desigSel = document.getElementById("filter-designation");
    if (desigSel) {
      desigSel.addEventListener("change", (e) => {
        state.filters.designation = e.target.value;
        render();
      });
    }

    const statusSel = document.getElementById("filter-status");
    if (statusSel) {
      statusSel.addEventListener("change", (e) => {
        state.filters.status = e.target.value;
        render();
      });
    }

    document.querySelectorAll("th.sortable[data-sort]").forEach((th) => {
      th.addEventListener("click", () => {
        const col = th.getAttribute("data-sort");
        if (state.sort.key === col) {
          state.sort.dir = state.sort.dir === "asc" ? "desc" : "asc";
        } else {
          state.sort.key = col;
          state.sort.dir = "asc";
        }
        render();
      });
    });
  }

  function navigateTo(view) {
    state.currentView = view;
    closeMobileSidebar();
    render();
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  /* ---------------------------------------------------------
     Mobile Sidebar
     --------------------------------------------------------- */
  function openMobileSidebar() {
    document.getElementById("sidebar").classList.add("open");
    document.getElementById("sidebar-backdrop").classList.add("open");
  }

  function closeMobileSidebar() {
    document.getElementById("sidebar").classList.remove("open");
    document.getElementById("sidebar-backdrop").classList.remove("open");
  }

  /* ---------------------------------------------------------
     Modals & Drawers
     --------------------------------------------------------- */
  function openModal(id) {
    document.getElementById(id).classList.remove("hidden");
    document.body.style.overflow = "hidden";
  }

  function closeModal(id) {
    document.getElementById(id).classList.add("hidden");
    const anyOpen = document.querySelector(".modal-overlay:not(.hidden), .drawer-overlay:not(.hidden)");
    if (!anyOpen) document.body.style.overflow = "";
    if (id === "details-drawer") state.selectedId = null;
    if (id === "delete-modal") state.pendingDeleteId = null;
  }

  function clearFormErrors() {
    document.querySelectorAll(".field-error").forEach((el) => (el.textContent = ""));
    document.querySelectorAll(".invalid").forEach((el) => el.classList.remove("invalid"));
  }

  function setFieldError(field, inputId, msg) {
    const errEl = document.querySelector(`[data-error-for="${field}"]`);
    if (errEl) errEl.textContent = msg;
    const input = document.getElementById(inputId);
    if (input) input.classList.add("invalid");
  }

  function renderAvatarSwatches() {
    const row = document.getElementById("avatar-color-swatches");
    row.innerHTML = window.WS_AVATAR_GRADIENTS.map((grad) => {
      const selected = grad === state.selectedAvatarColor ? "selected" : "";
      return `<button type="button" class="color-swatch ${selected}" style="background:${grad}" data-grad="${grad}" aria-label="Choose avatar color"></button>`;
    }).join("");
    row.querySelectorAll(".color-swatch").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.selectedAvatarColor = btn.getAttribute("data-grad");
        renderAvatarSwatches();
        updateAvatarPreview();
      });
    });
  }

  function updateAvatarPreview() {
    const preview = document.getElementById("form-avatar-preview");
    const name = document.getElementById("emp-name").value || "New Employee";
    const url = document.getElementById("emp-avatar-url").value.trim();
    const initials = C.getInitials(name);
    preview.style.background = state.selectedAvatarColor;
    if (url && /^(https?:\/\/|data:image\/)/i.test(url)) {
      preview.innerHTML = `<img src="${C.esc(url)}" alt="Preview" onerror="this.remove(); this.parentElement.textContent='${C.esc(initials)}';" />`;
    } else {
      preview.textContent = initials;
    }
  }

  function populateDeptDropdown() {
    const sel = document.getElementById("emp-department");
    sel.innerHTML = state.departments
      .map((d) => `<option value="${C.esc(d.name)}">${C.esc(d.name)}</option>`)
      .join("");

    const datalist = document.getElementById("designation-suggestions");
    const roles = new Set([
      "Software Engineer",
      "Senior Frontend Engineer",
      "Backend Engineer",
      "Cloud DevOps Engineer",
      "Engineering Manager",
      "HR Manager",
      "Talent Acquisition Specialist",
      "People Operations Lead",
      "Finance Controller",
      "Financial Analyst",
      "Marketing Lead",
      "UI/UX Brand Designer",
      "Content Strategist",
      "Regional Sales Director",
      "Account Executive",
      "Customer Success Manager",
      ...state.employees.map((e) => e.designation).filter(Boolean)
    ]);
    datalist.innerHTML = [...roles]
      .sort()
      .map((r) => `<option value="${C.esc(r)}"></option>`)
      .join("");
  }

  function openEmployeeModal(empId) {
    clearFormErrors();
    populateDeptDropdown();
    const form = document.getElementById("employee-form");
    form.reset();

    if (empId) {
      const emp = state.employees.find((e) => e.id === empId);
      if (!emp) return;
      state.editingId = emp.id;
      document.getElementById("employee-modal-title").textContent = "Edit Employee";
      document.getElementById("employee-modal-subtitle").textContent = `Updating record for ${emp.name} (${emp.id}).`;
      document.getElementById("employee-form-submit").innerHTML = `${window.wsIcon("check")}<span>Update Employee</span>`;

      document.getElementById("emp-id").value = emp.id;
      document.getElementById("emp-id").readOnly = true;
      document.getElementById("emp-name").value = emp.name;
      document.getElementById("emp-email").value = emp.email;
      document.getElementById("emp-phone").value = emp.phone;
      document.getElementById("emp-department").value = emp.department;
      document.getElementById("emp-designation").value = emp.designation;
      document.getElementById("emp-joining").value = emp.joiningDate;
      document.getElementById("emp-status").value = emp.status;
      document.getElementById("emp-location").value = emp.location || "";
      document.getElementById("emp-manager").value = emp.manager || "";
      document.getElementById("emp-avatar-url").value = emp.avatarUrl || "";
      document.getElementById("emp-notes").value = emp.notes || "";
      state.selectedAvatarColor = emp.avatarColor || window.WS_AVATAR_GRADIENTS[0];
    } else {
      state.editingId = null;
      document.getElementById("employee-modal-title").textContent = "Add New Employee";
      document.getElementById("employee-modal-subtitle").textContent = "Enter employee profile, role, and contact details.";
      document.getElementById("employee-form-submit").innerHTML = `${window.wsIcon("check")}<span>Save Employee</span>`;

      document.getElementById("emp-id").value = generateNextId();
      document.getElementById("emp-id").readOnly = false;
      document.getElementById("emp-joining").value = new Date().toISOString().slice(0, 10);
      document.getElementById("emp-status").value = "Active";
      state.selectedAvatarColor = window.WS_AVATAR_GRADIENTS[state.employees.length % window.WS_AVATAR_GRADIENTS.length];
    }

    renderAvatarSwatches();
    updateAvatarPreview();
    openModal("employee-modal");
    setTimeout(() => {
      document.getElementById("emp-name").focus();
    }, 80);
  }

  function handleEmployeeSubmit(e) {
    e.preventDefault();
    clearFormErrors();

    const id = document.getElementById("emp-id").value.trim().toUpperCase();
    const name = document.getElementById("emp-name").value.trim();
    const email = document.getElementById("emp-email").value.trim();
    const phone = document.getElementById("emp-phone").value.trim();
    const department = document.getElementById("emp-department").value.trim();
    const designation = document.getElementById("emp-designation").value.trim();
    const joiningDate = document.getElementById("emp-joining").value;
    const status = document.getElementById("emp-status").value;
    const location = document.getElementById("emp-location").value.trim();
    const manager = document.getElementById("emp-manager").value.trim();
    const avatarUrl = document.getElementById("emp-avatar-url").value.trim();
    const notes = document.getElementById("emp-notes").value.trim();

    let valid = true;
    if (!id) {
      setFieldError("id", "emp-id", "Employee ID is required.");
      valid = false;
    } else if (!state.editingId && state.employees.some((emp) => emp.id.toUpperCase() === id)) {
      setFieldError("id", "emp-id", "This Employee ID already exists.");
      valid = false;
    }

    if (!name) {
      setFieldError("name", "emp-name", "Full name is required.");
      valid = false;
    }
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      setFieldError("email", "emp-email", "Enter a valid work email address.");
      valid = false;
    }
    if (!phone) {
      setFieldError("phone", "emp-phone", "Phone number is required.");
      valid = false;
    }
    if (!department) {
      setFieldError("department", "emp-department", "Select a department.");
      valid = false;
    }
    if (!designation) {
      setFieldError("designation", "emp-designation", "Designation is required.");
      valid = false;
    }
    if (!joiningDate) {
      setFieldError("joiningDate", "emp-joining", "Joining date is required.");
      valid = false;
    }

    if (!valid) return;

    const record = {
      id,
      name,
      email,
      phone,
      department,
      designation,
      joiningDate,
      status,
      location,
      manager,
      avatarUrl,
      avatarColor: state.selectedAvatarColor,
      notes
    };

    if (state.editingId) {
      const idx = state.employees.findIndex((emp) => emp.id === state.editingId);
      if (idx !== -1) state.employees[idx] = record;
      Storage.saveEmployees(state.employees);
      showToast(`${name} updated successfully.`, "success");
    } else {
      state.employees.unshift(record);
      Storage.saveEmployees(state.employees);
      showToast(`${name} (${id}) added to WorkSphere.`, "success");
    }

    closeModal("employee-modal");
    render();
  }

  function openDetailsDrawer(empId) {
    const emp = state.employees.find((e) => e.id === empId);
    if (!emp) return;
    state.selectedId = empId;
    document.getElementById("details-drawer-content").innerHTML = C.renderDetailsDrawer(emp, state.departments);
    openModal("details-drawer");
  }

  function openDeleteModal(empId) {
    const emp = state.employees.find((e) => e.id === empId);
    if (!emp) return;
    state.pendingDeleteId = empId;
    document.getElementById("delete-modal-body").innerHTML = `
      <div class="delete-preview">
        ${C.renderAvatar(emp, "avatar")}
        <div>
          <div class="delete-preview-name">${C.esc(emp.name)}</div>
          <div class="delete-preview-meta">${C.esc(emp.id)} · ${C.esc(emp.designation)} · ${C.esc(emp.department)}</div>
        </div>
      </div>
    `;
    openModal("delete-modal");
  }

  function confirmDelete() {
    if (!state.pendingDeleteId) return;
    const emp = state.employees.find((e) => e.id === state.pendingDeleteId);
    state.employees = state.employees.filter((e) => e.id !== state.pendingDeleteId);
    Storage.saveEmployees(state.employees);
    const deletedName = emp ? emp.name : state.pendingDeleteId;
    closeModal("delete-modal");
    if (state.selectedId === (emp && emp.id)) closeModal("details-drawer");
    showToast(`${deletedName} removed from directory.`, "warning");
    render();
  }

  function toggleStatus(empId) {
    const emp = state.employees.find((e) => e.id === empId);
    if (!emp) return;
    emp.status = emp.status === "Active" ? "On Leave" : "Active";
    Storage.saveEmployees(state.employees);
    showToast(
      `${emp.name} is now ${emp.status}.`,
      emp.status === "Active" ? "success" : "warning"
    );
    render();
  }

  function handleDepartmentSubmit(e) {
    e.preventDefault();
    clearFormErrors();
    const name = document.getElementById("dept-name").value.trim();
    const lead = document.getElementById("dept-lead").value.trim() || "Unassigned";
    const description = document.getElementById("dept-desc").value.trim() || "Core organizational team.";

    if (!name) {
      setFieldError("deptName", "dept-name", "Department name is required.");
      return;
    }
    if (state.departments.some((d) => d.name.toLowerCase() === name.toLowerCase())) {
      setFieldError("deptName", "dept-name", "Department already exists.");
      return;
    }

    const colorPalette = ["#06b6d4", "#0f294a", "#0ea5e9", "#14b8a6", "#2563eb", "#0891b2"];
    const idx = state.departments.length % colorPalette.length;
    state.departments.push({
      name,
      lead,
      description,
      color: colorPalette[idx],
      gradient: window.WS_AVATAR_GRADIENTS[idx],
      icon: "building"
    });
    Storage.saveDepartments(state.departments);
    document.getElementById("department-form").reset();
    closeModal("department-modal");
    showToast(`Department "${name}" created.`, "success");
    render();
  }

  function exportCsv() {
    const headers = ["Employee ID", "Name", "Email", "Phone", "Department", "Designation", "Joining Date", "Status", "Location", "Manager"];
    const escapeCsv = (val) => `"${String(val == null ? "" : val).replace(/"/g, '""')}"`;
    const rows = state.employees.map((e) => [
      e.id, e.name, e.email, e.phone, e.department, e.designation, e.joiningDate, e.status, e.location || "", e.manager || ""
    ].map(escapeCsv).join(","));

    const csv = [headers.join(","), ...rows].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `worksphere-employees-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    showToast(`Exported ${state.employees.length} employees to CSV.`, "success");
  }

  function copyToClipboard(text) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(
        () => showToast("Copied to clipboard!", "success"),
        () => showToast("Copy failed.", "error")
      );
    } else {
      const ta = document.createElement("textarea");
      ta.value = text;
      document.body.appendChild(ta);
      ta.select();
      try {
        document.execCommand("copy");
        showToast("Copied to clipboard!", "success");
      } catch {
        showToast("Copy unavailable.", "error");
      }
      ta.remove();
    }
  }

  /* ---------------------------------------------------------
     Event Delegation
     --------------------------------------------------------- */
  function bindEvents() {
    // Sidebar view switching
    document.querySelectorAll(".nav-item[data-view]").forEach((btn) => {
      btn.addEventListener("click", () => navigateTo(btn.getAttribute("data-view")));
    });

    // Sidebar actions
    document.getElementById("sidebar-add-emp-btn").addEventListener("click", () => {
      closeMobileSidebar();
      openEmployeeModal(null);
    });
    document.getElementById("topbar-add-emp-btn").addEventListener("click", () => openEmployeeModal(null));
    document.getElementById("sidebar-export-btn").addEventListener("click", () => {
      closeMobileSidebar();
      exportCsv();
    });
    document.getElementById("sidebar-reset-btn").addEventListener("click", () => {
      closeMobileSidebar();
      openModal("reset-modal");
    });

    // Mobile drawer controls
    document.getElementById("menu-toggle-btn").addEventListener("click", openMobileSidebar);
    document.getElementById("sidebar-close-btn").addEventListener("click", closeMobileSidebar);
    document.getElementById("sidebar-backdrop").addEventListener("click", closeMobileSidebar);

    // Topbar global search
    const globalSearch = document.getElementById("global-search-input");
    globalSearch.addEventListener("input", (e) => {
      state.filters.search = e.target.value;
      if (state.currentView !== "employees" && e.target.value.trim().length > 0) {
        state.currentView = "employees";
      }
      render();
      // Keep topbar focus smooth
      globalSearch.focus();
    });
    document.getElementById("global-search-clear").addEventListener("click", () => {
      state.filters.search = "";
      render();
      globalSearch.focus();
    });

    // Form listeners
    document.getElementById("employee-form").addEventListener("submit", handleEmployeeSubmit);
    document.getElementById("emp-name").addEventListener("input", updateAvatarPreview);
    document.getElementById("emp-avatar-url").addEventListener("input", updateAvatarPreview);
    document.getElementById("department-form").addEventListener("submit", handleDepartmentSubmit);

    // Confirm buttons
    document.getElementById("confirm-delete-btn").addEventListener("click", confirmDelete);
    document.getElementById("confirm-reset-btn").addEventListener("click", () => {
      const data = Storage.resetAll();
      state.employees = data.employees;
      state.departments = data.departments;
      state.filters = { search: "", department: "All", designation: "All", status: "All" };
      closeModal("reset-modal");
      showToast("Demo data restored (12 employees, 5 departments).", "success");
      render();
    });

    // Global delegated clicks for dynamic UI actions & modal closes
    document.addEventListener("click", (e) => {
      // Close modals on [data-close-modal]
      const closeBtn = e.target.closest("[data-close-modal]");
      if (closeBtn) {
        closeModal(closeBtn.getAttribute("data-close-modal"));
        return;
      }

      // Close modal/drawer when clicking overlay backdrop directly
      if (e.target.classList.contains("modal-overlay") || e.target.classList.contains("drawer-overlay")) {
        closeModal(e.target.id);
        return;
      }

      const actionEl = e.target.closest("[data-action]");
      if (!actionEl) return;
      const action = actionEl.getAttribute("data-action");
      const id = actionEl.getAttribute("data-id");

      switch (action) {
        case "open-add":
          openEmployeeModal(null);
          break;
        case "open-add-dept":
          openModal("department-modal");
          setTimeout(() => document.getElementById("dept-name").focus(), 80);
          break;
        case "view-emp":
          openDetailsDrawer(id);
          break;
        case "edit-emp":
          openEmployeeModal(id);
          break;
        case "delete-emp":
          openDeleteModal(id);
          break;
        case "toggle-status":
          toggleStatus(id);
          break;
        case "go-view":
          navigateTo(actionEl.getAttribute("data-view"));
          break;
        case "filter-dept":
          state.filters.department = actionEl.getAttribute("data-dept");
          state.filters.designation = "All";
          state.filters.status = "All";
          navigateTo("employees");
          break;
        case "quick-filter-status":
          state.filters.status = actionEl.getAttribute("data-status");
          state.filters.department = "All";
          state.filters.designation = "All";
          navigateTo("employees");
          break;
        case "clear-filter": {
          const key = actionEl.getAttribute("data-key");
          state.filters[key] = key === "search" ? "" : "All";
          render();
          break;
        }
        case "reset-filters":
          state.filters = { search: "", department: "All", designation: "All", status: "All" };
          render();
          break;
        case "set-view-mode":
          state.viewMode = actionEl.getAttribute("data-mode");
          render();
          break;
        case "copy-text":
          copyToClipboard(actionEl.getAttribute("data-text"));
          break;
      }
    });

    // Keyboard: Escape closes topmost modal/drawer
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape") {
        const order = ["delete-modal", "reset-modal", "department-modal", "employee-modal", "details-drawer"];
        for (const modalId of order) {
          if (!document.getElementById(modalId).classList.contains("hidden")) {
            closeModal(modalId);
            break;
          }
        }
        closeMobileSidebar();
      }
    });
  }

  /* ---------------------------------------------------------
     Boot
     --------------------------------------------------------- */
  hydrateStaticIcons();
  bindEvents();
  render();
})();
