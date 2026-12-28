/* Reusable UI Component Renderers for WorkSphere */
window.WSComponents = (function () {
  const esc = function (str) {
    return String(str == null ? "" : str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  };

  function safeImageUrl(url) {
    const trimmed = String(url || "").trim();
    if (!trimmed) return "";
    if (/^(https?:\/\/|data:image\/)/i.test(trimmed)) return trimmed;
    return "";
  }

  function getInitials(name) {
    const parts = String(name || "WS").trim().split(/\s+/).filter(Boolean);
    if (parts.length === 0) return "WS";
    if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
    return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
  }

  function formatDate(dateStr) {
    if (!dateStr) return "—";
    const d = new Date(dateStr + "T00:00:00");
    if (isNaN(d.getTime())) return esc(dateStr);
    return d.toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric"
    });
  }

  function calcTenure(dateStr) {
    if (!dateStr) return "—";
    const start = new Date(dateStr + "T00:00:00");
    const now = new Date();
    if (isNaN(start.getTime()) || start > now) return "New Hire";
    let months = (now.getFullYear() - start.getFullYear()) * 12 + (now.getMonth() - start.getMonth());
    if (now.getDate() < start.getDate()) months -= 1;
    if (months < 1) return "Less than 1 mo";
    const yrs = Math.floor(months / 12);
    const rem = months % 12;
    if (yrs === 0) return `${rem} mo${rem === 1 ? "" : "s"}`;
    if (rem === 0) return `${yrs} yr${yrs === 1 ? "" : "s"}`;
    return `${yrs} yr${yrs === 1 ? "" : "s"}, ${rem} mo${rem === 1 ? "" : "s"}`;
  }

  function renderAvatar(emp, sizeClass) {
    const cls = sizeClass || "avatar";
    const initials = esc(getInitials(emp.name));
    const grad = emp.avatarColor || window.WS_AVATAR_GRADIENTS[0];
    const url = safeImageUrl(emp.avatarUrl);
    if (url) {
      return `<div class="${cls}" style="background:${esc(grad)}">
        <img src="${esc(url)}" alt="${esc(emp.name)}" onerror="this.remove(); this.parentElement.textContent='${initials}';" />
      </div>`;
    }
    return `<div class="${cls}" style="background:${esc(grad)}">${initials}</div>`;
  }

  function getDeptMeta(deptName, departments) {
    const found = (departments || []).find(
      (d) => d.name.toLowerCase() === String(deptName || "").toLowerCase()
    );
    if (found) return found;
    return {
      name: deptName || "General",
      lead: "Unassigned",
      description: "Organizational team and operations.",
      color: "#06b6d4",
      gradient: "linear-gradient(135deg, #06b6d4, #0284c7)",
      icon: "building"
    };
  }

  function renderStatusButton(emp) {
    const isActive = emp.status === "Active";
    const cls = isActive ? "active" : "on-leave";
    const label = isActive ? "Active" : "On Leave";
    const nextLabel = isActive ? "On Leave" : "Active";
    return `<button class="status-toggle-btn ${cls}" data-action="toggle-status" data-id="${esc(emp.id)}" title="Click to switch status to ${nextLabel}">
      <span class="status-dot"></span>
      <span>${label}</span>
    </button>`;
  }

  /* ---------------------------------------------------------
     Dashboard View
     --------------------------------------------------------- */
  function renderDashboard(state) {
    const { employees, departments } = state;
    const total = employees.length;
    const active = employees.filter((e) => e.status === "Active").length;
    const onLeave = employees.filter((e) => e.status === "On Leave").length;
    const deptCount = departments.length;
    const activePct = total ? Math.round((active / total) * 100) : 0;
    const leavePct = total ? Math.round((onLeave / total) * 100) : 0;

    // Department counts
    const deptStats = departments.map((dept) => {
      const count = employees.filter((e) => e.department === dept.name).length;
      return { ...dept, count };
    });
    // Include any department referenced by employees not in list
    employees.forEach((emp) => {
      if (!deptStats.some((d) => d.name === emp.department)) {
        const meta = getDeptMeta(emp.department, departments);
        const count = employees.filter((e) => e.department === emp.department).length;
        deptStats.push({ ...meta, count });
      }
    });
    const maxDept = Math.max(1, ...deptStats.map((d) => d.count));

    // Donut SVG geometry
    const r = 64;
    const circ = 2 * Math.PI * r;
    const activeLen = total ? (active / total) * circ : 0;
    const leaveLen = total ? (onLeave / total) * circ : 0;

    // Recent joiners (sorted by joiningDate desc)
    const recent = [...employees]
      .sort((a, b) => String(b.joiningDate || "").localeCompare(String(a.joiningDate || "")))
      .slice(0, 6);

    const barsHtml = deptStats
      .sort((a, b) => b.count - a.count)
      .map((d) => {
        const width = Math.round((d.count / maxDept) * 100);
        const share = total ? Math.round((d.count / total) * 100) : 0;
        return `<div class="dept-bar-item" data-action="filter-dept" data-dept="${esc(d.name)}" title="View ${esc(d.name)} employees">
          <div class="dept-bar-top">
            <span class="dept-bar-name">
              <span class="dept-dot" style="background:${esc(d.color || "#06b6d4")}"></span>
              ${esc(d.name)}
            </span>
            <span class="dept-bar-count">${d.count} employee${d.count === 1 ? "" : "s"} · ${share}%</span>
          </div>
          <div class="dept-bar-track">
            <div class="dept-bar-fill" style="width:${width}%; background:${esc(d.gradient || "#06b6d4")}"></div>
          </div>
        </div>`;
      })
      .join("");

    const cardsHtml = recent.length
      ? recent.map((emp) => renderEmployeeCard(emp, departments)).join("")
      : `<div class="empty-state">
          <div class="empty-state-icon">${window.wsIcon("users")}</div>
          <h3>No employees yet</h3>
          <p>Add your first team member to populate the WorkSphere dashboard.</p>
          <button class="btn btn-primary btn-sm" data-action="open-add">${window.wsIcon("plus")} Add Employee</button>
        </div>`;

    return `
      <section class="hero-banner">
        <div class="hero-content">
          <div class="hero-eyebrow">${window.wsIcon("sparkles")} Workforce Command Center</div>
          <h2 class="hero-title">Welcome back, Priya</h2>
          <p class="hero-desc">
            You have <strong>${active} active</strong> team members across <strong>${deptCount} departments</strong>${onLeave ? ` and <strong>${onLeave} on leave</strong>` : ""}. All updates sync automatically to local storage.
          </p>
        </div>
        <div class="hero-actions">
          <button class="btn btn-hero-outline btn-sm" data-action="go-view" data-view="employees">
            ${window.wsIcon("users")}
            <span>View Directory</span>
          </button>
          <button class="btn btn-primary btn-sm" data-action="open-add">
            ${window.wsIcon("plus")}
            <span>Add Employee</span>
          </button>
        </div>
      </section>

      <section class="stats-grid" aria-label="Key workforce metrics">
        <button class="stat-card" data-accent="navy" data-action="quick-filter-status" data-status="All">
          <div class="stat-card-top">
            <span class="stat-label">Total Employees</span>
            <div class="stat-icon navy">${window.wsIcon("users")}</div>
          </div>
          <div class="stat-value">${total}</div>
          <div class="stat-meta">
            <span class="stat-pill navy">Full Roster</span>
            <span>Click to browse all</span>
          </div>
        </button>

        <button class="stat-card" data-accent="emerald" data-action="quick-filter-status" data-status="Active">
          <div class="stat-card-top">
            <span class="stat-label">Active Employees</span>
            <div class="stat-icon emerald">${window.wsIcon("user-check")}</div>
          </div>
          <div class="stat-value">${active}</div>
          <div class="stat-meta">
            <span class="stat-pill emerald">${activePct}% Active</span>
            <span>Currently working</span>
          </div>
        </button>

        <button class="stat-card" data-accent="cyan" data-action="go-view" data-view="departments">
          <div class="stat-card-top">
            <span class="stat-label">Departments</span>
            <div class="stat-icon cyan">${window.wsIcon("building")}</div>
          </div>
          <div class="stat-value">${deptCount}</div>
          <div class="stat-meta">
            <span class="stat-pill cyan">Avg ${deptCount ? (total / deptCount).toFixed(1) : 0} / team</span>
            <span>Manage teams</span>
          </div>
        </button>

        <button class="stat-card" data-accent="amber" data-action="quick-filter-status" data-status="On Leave">
          <div class="stat-card-top">
            <span class="stat-label">On Leave</span>
            <div class="stat-icon amber">${window.wsIcon("calendar-clock")}</div>
          </div>
          <div class="stat-value">${onLeave}</div>
          <div class="stat-meta">
            <span class="stat-pill amber">${leavePct}% Away</span>
            <span>Manage status</span>
          </div>
        </button>
      </section>

      <section class="dashboard-grid">
        <div class="panel">
          <div class="panel-header">
            <div>
              <h3 class="panel-title">Employees by Department</h3>
              <p class="panel-subtitle">Click any department bar to filter the directory</p>
            </div>
            <button class="btn btn-ghost btn-xs" data-action="go-view" data-view="departments">
              Manage ${window.wsIcon("arrow-right")}
            </button>
          </div>
          <div class="panel-body">
            <div class="dept-bar-list">${barsHtml}</div>
          </div>
        </div>

        <div class="panel">
          <div class="panel-header">
            <div>
              <h3 class="panel-title">Availability Status</h3>
              <p class="panel-subtitle">Real-time Active vs. On Leave breakdown</p>
            </div>
            <button class="btn btn-ghost btn-xs" data-action="go-view" data-view="leave">
              Board ${window.wsIcon("arrow-right")}
            </button>
          </div>
          <div class="panel-body">
            <div class="donut-layout">
              <div class="donut-wrap">
                <svg viewBox="0 0 160 160" aria-label="Employee status chart">
                  <circle cx="80" cy="80" r="${r}" fill="none" stroke="#eef3f9" stroke-width="18" />
                  <circle cx="80" cy="80" r="${r}" fill="none" stroke="#06b6d4" stroke-width="18"
                    stroke-dasharray="${activeLen.toFixed(1)} ${circ.toFixed(1)}"
                    stroke-linecap="round" />
                  <circle cx="80" cy="80" r="${r}" fill="none" stroke="#f59e0b" stroke-width="18"
                    stroke-dasharray="${leaveLen.toFixed(1)} ${circ.toFixed(1)}"
                    stroke-dashoffset="${(-activeLen).toFixed(1)}"
                    stroke-linecap="butt" />
                </svg>
                <div class="donut-center">
                  <span class="donut-pct">${activePct}%</span>
                  <span class="donut-lbl">Active Rate</span>
                </div>
              </div>
              <div class="donut-legend">
                <div class="legend-item">
                  <div class="legend-left">
                    <span class="legend-swatch" style="background:#06b6d4"></span>
                    <div>
                      <div class="legend-name">Active</div>
                      <div class="legend-sub">${activePct}% of workforce</div>
                    </div>
                  </div>
                  <div class="legend-val">${active}</div>
                </div>
                <div class="legend-item">
                  <div class="legend-left">
                    <span class="legend-swatch" style="background:#f59e0b"></span>
                    <div>
                      <div class="legend-name">On Leave</div>
                      <div class="legend-sub">${leavePct}% of workforce</div>
                    </div>
                  </div>
                  <div class="legend-val">${onLeave}</div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section class="panel">
        <div class="panel-header">
          <div>
            <h3 class="panel-title">Recently Joined Employees</h3>
            <p class="panel-subtitle">Select any profile card to view full details or toggle status</p>
          </div>
          <button class="btn btn-secondary btn-xs" data-action="go-view" data-view="employees">
            View All (${total}) ${window.wsIcon("arrow-right")}
          </button>
        </div>
        <div class="panel-body">
          <div class="cards-grid">${cardsHtml}</div>
        </div>
      </section>
    `;
  }

  /* ---------------------------------------------------------
     Employee Profile Card
     --------------------------------------------------------- */
  function renderEmployeeCard(emp, departments) {
    const dept = getDeptMeta(emp.department, departments);
    return `
      <article class="emp-card">
        <div class="emp-card-top">
          <div class="emp-card-identity" data-action="view-emp" data-id="${esc(emp.id)}" role="button" tabindex="0">
            ${renderAvatar(emp, "avatar")}
            <div style="min-width:0">
              <h4 class="emp-card-name">${esc(emp.name)}</h4>
              <p class="emp-card-role">${esc(emp.designation)}</p>
            </div>
          </div>
          <span class="emp-id-badge">${esc(emp.id)}</span>
        </div>

        <div class="emp-card-meta">
          <div class="meta-line">
            <span class="dept-dot" style="background:${esc(dept.color || "#06b6d4")}"></span>
            <span><strong>${esc(emp.department)}</strong>${emp.location ? ` · ${esc(emp.location)}` : ""}</span>
          </div>
          <div class="meta-line">
            ${window.wsIcon("mail")}
            <span title="${esc(emp.email)}">${esc(emp.email)}</span>
          </div>
          <div class="meta-line">
            ${window.wsIcon("phone")}
            <span>${esc(emp.phone)}</span>
          </div>
          <div class="meta-line">
            ${window.wsIcon("calendar")}
            <span>Joined ${formatDate(emp.joiningDate)}</span>
          </div>
        </div>

        <div class="emp-card-footer">
          ${renderStatusButton(emp)}
          <div class="row-actions">
            <button class="icon-btn icon-btn-cyan" data-action="view-emp" data-id="${esc(emp.id)}" title="View Details" aria-label="View details for ${esc(emp.name)}">
              ${window.wsIcon("eye")}
            </button>
            <button class="icon-btn icon-btn-cyan" data-action="edit-emp" data-id="${esc(emp.id)}" title="Edit Employee" aria-label="Edit ${esc(emp.name)}">
              ${window.wsIcon("edit")}
            </button>
            <button class="icon-btn icon-btn-danger" data-action="delete-emp" data-id="${esc(emp.id)}" title="Delete Employee" aria-label="Delete ${esc(emp.name)}">
              ${window.wsIcon("trash")}
            </button>
          </div>
        </div>
      </article>
    `;
  }

  /* ---------------------------------------------------------
     Employee Directory View
     --------------------------------------------------------- */
  function renderDirectory(state, filtered) {
    const { employees, departments, filters, viewMode, sort } = state;
    const deptOptions = departments.map((d) => d.name);
    const desigOptions = [...new Set(employees.map((e) => e.designation).filter(Boolean))].sort();

    const hasFilters =
      Boolean(filters.search.trim()) ||
      filters.department !== "All" ||
      filters.designation !== "All" ||
      filters.status !== "All";

    const chips = [];
    if (filters.search.trim()) {
      chips.push(`<span class="filter-chip">Search: "${esc(filters.search.trim())}" <button data-action="clear-filter" data-key="search" aria-label="Clear search">&times;</button></span>`);
    }
    if (filters.department !== "All") {
      chips.push(`<span class="filter-chip">Dept: ${esc(filters.department)} <button data-action="clear-filter" data-key="department" aria-label="Clear department">&times;</button></span>`);
    }
    if (filters.designation !== "All") {
      chips.push(`<span class="filter-chip">Role: ${esc(filters.designation)} <button data-action="clear-filter" data-key="designation" aria-label="Clear designation">&times;</button></span>`);
    }
    if (filters.status !== "All") {
      chips.push(`<span class="filter-chip">Status: ${esc(filters.status)} <button data-action="clear-filter" data-key="status" aria-label="Clear status">&times;</button></span>`);
    }

    const sortArrow = (col) => {
      if (sort.key !== col) return "";
      return `<span class="sort-indicator">${sort.dir === "asc" ? "▲" : "▼"}</span>`;
    };

    let bodyHtml = "";
    if (filtered.length === 0) {
      bodyHtml = `
        <div class="empty-state">
          <div class="empty-state-icon">${window.wsIcon("search")}</div>
          <h3>No matching employees found</h3>
          <p>${hasFilters ? "Try adjusting or clearing your search and filter selections." : "Get started by adding your first employee record."}</p>
          ${hasFilters
            ? `<button class="btn btn-secondary btn-sm" data-action="reset-filters">Reset All Filters</button>`
            : `<button class="btn btn-primary btn-sm" data-action="open-add">${window.wsIcon("plus")} Add Employee</button>`}
        </div>
      `;
    } else if (viewMode === "grid") {
      bodyHtml = `<div class="cards-grid">${filtered.map((emp) => renderEmployeeCard(emp, departments)).join("")}</div>`;
    } else {
      const rows = filtered.map((emp) => {
        const dept = getDeptMeta(emp.department, departments);
        return `
          <tr>
            <td><span class="emp-id-badge">${esc(emp.id)}</span></td>
            <td>
              <div class="emp-cell" data-action="view-emp" data-id="${esc(emp.id)}">
                ${renderAvatar(emp, "avatar avatar-sm")}
                <div>
                  <div class="emp-name">${esc(emp.name)}</div>
                  <div class="emp-email">${esc(emp.email)}</div>
                </div>
              </div>
            </td>
            <td>${esc(emp.phone)}</td>
            <td>
              <span class="dept-pill">
                <span class="dept-dot" style="background:${esc(dept.color || "#06b6d4")}"></span>
                ${esc(emp.department)}
              </span>
            </td>
            <td><strong style="color:var(--navy-900);font-weight:600">${esc(emp.designation)}</strong></td>
            <td style="white-space:nowrap">${formatDate(emp.joiningDate)}</td>
            <td>${renderStatusButton(emp)}</td>
            <td>
              <div class="row-actions">
                <button class="icon-btn icon-btn-cyan" data-action="view-emp" data-id="${esc(emp.id)}" title="View Details" aria-label="View ${esc(emp.name)}">
                  ${window.wsIcon("eye")}
                </button>
                <button class="icon-btn icon-btn-cyan" data-action="edit-emp" data-id="${esc(emp.id)}" title="Edit Employee" aria-label="Edit ${esc(emp.name)}">
                  ${window.wsIcon("edit")}
                </button>
                <button class="icon-btn icon-btn-danger" data-action="delete-emp" data-id="${esc(emp.id)}" title="Delete Employee" aria-label="Delete ${esc(emp.name)}">
                  ${window.wsIcon("trash")}
                </button>
              </div>
            </td>
          </tr>
        `;
      }).join("");

      bodyHtml = `
        <div class="panel">
          <div class="table-wrap">
            <table class="data-table">
              <thead>
                <tr>
                  <th class="sortable" data-sort="id">ID ${sortArrow("id")}</th>
                  <th class="sortable" data-sort="name">Employee ${sortArrow("name")}</th>
                  <th>Phone</th>
                  <th class="sortable" data-sort="department">Department ${sortArrow("department")}</th>
                  <th class="sortable" data-sort="designation">Designation ${sortArrow("designation")}</th>
                  <th class="sortable" data-sort="joiningDate">Joining Date ${sortArrow("joiningDate")}</th>
                  <th class="sortable" data-sort="status">Status ${sortArrow("status")}</th>
                  <th style="text-align:right">Actions</th>
                </tr>
              </thead>
              <tbody>${rows}</tbody>
            </table>
          </div>
        </div>
      `;
    }

    return `
      <div class="toolbar-card">
        <div class="toolbar-search">
          <span class="search-icon">${window.wsIcon("search")}</span>
          <input
            type="text"
            id="dir-search-input"
            value="${esc(filters.search)}"
            placeholder="Search by name or employee ID (e.g. WS-1001)..."
            aria-label="Search employees"
          />
          <button class="search-clear ${filters.search ? "" : "hidden"}" data-action="clear-filter" data-key="search" aria-label="Clear search">&times;</button>
        </div>

        <select id="filter-department" class="filter-select" aria-label="Filter by department">
          <option value="All">All Departments</option>
          ${deptOptions.map((d) => `<option value="${esc(d)}" ${filters.department === d ? "selected" : ""}>${esc(d)}</option>`).join("")}
        </select>

        <select id="filter-designation" class="filter-select" aria-label="Filter by designation">
          <option value="All">All Designations</option>
          ${desigOptions.map((d) => `<option value="${esc(d)}" ${filters.designation === d ? "selected" : ""}>${esc(d)}</option>`).join("")}
        </select>

        <select id="filter-status" class="filter-select" aria-label="Filter by status">
          <option value="All" ${filters.status === "All" ? "selected" : ""}>All Statuses</option>
          <option value="Active" ${filters.status === "Active" ? "selected" : ""}>Active</option>
          <option value="On Leave" ${filters.status === "On Leave" ? "selected" : ""}>On Leave</option>
        </select>

        ${hasFilters ? `<button class="btn btn-ghost btn-sm" data-action="reset-filters">Reset</button>` : ""}

        <div class="view-toggle" role="group" aria-label="Toggle layout">
          <button class="view-toggle-btn ${viewMode === "table" ? "active" : ""}" data-action="set-view-mode" data-mode="table">
            ${window.wsIcon("list")} <span>Table</span>
          </button>
          <button class="view-toggle-btn ${viewMode === "grid" ? "active" : ""}" data-action="set-view-mode" data-mode="grid">
            ${window.wsIcon("grid")} <span>Cards</span>
          </button>
        </div>
      </div>

      <div class="results-meta-bar">
        <div>Showing <strong>${filtered.length}</strong> of <strong>${employees.length}</strong> employees</div>
        <div class="active-filter-chips">${chips.join("")}</div>
      </div>

      ${bodyHtml}
    `;
  }

  /* ---------------------------------------------------------
     Departments View
     --------------------------------------------------------- */
  function renderDepartments(state) {
    const { employees, departments } = state;
    const total = employees.length;

    const cards = departments.map((dept) => {
      const members = employees.filter((e) => e.department === dept.name);
      const activeCount = members.filter((e) => e.status === "Active").length;
      const leaveCount = members.filter((e) => e.status === "On Leave").length;
      const share = total ? Math.round((members.length / total) * 100) : 0;

      const stack = members
        .slice(0, 4)
        .map((m) => renderAvatar(m, "avatar"))
        .join("");
      const more = members.length > 4
        ? `<div class="avatar-stack-more">+${members.length - 4}</div>`
        : "";

      return `
        <article class="dept-card">
          <div class="dept-card-top">
            <div style="display:flex;align-items:center;gap:12px;">
              <div class="dept-icon-box" style="background:${esc(dept.gradient || "#06b6d4")}">
                ${window.wsIcon(dept.icon || "building")}
              </div>
              <div>
                <h3 class="dept-card-title">${esc(dept.name)}</h3>
                <p class="dept-card-lead">Lead: ${esc(dept.lead || "Unassigned")}</p>
              </div>
            </div>
            <span class="stat-pill cyan">${share}%</span>
          </div>

          <p class="dept-card-desc">${esc(dept.description || "Dedicated team driving core business operations.")}</p>

          <div class="dept-stats-strip">
            <div>
              <div class="dept-stat-num">${members.length}</div>
              <div class="dept-stat-lbl">Total</div>
            </div>
            <div>
              <div class="dept-stat-num" style="color:var(--emerald-600)">${activeCount}</div>
              <div class="dept-stat-lbl">Active</div>
            </div>
            <div>
              <div class="dept-stat-num" style="color:var(--amber-600)">${leaveCount}</div>
              <div class="dept-stat-lbl">On Leave</div>
            </div>
          </div>

          <div class="dept-bar-track">
            <div class="dept-bar-fill" style="width:${share}%; background:${esc(dept.gradient || "#06b6d4")}"></div>
          </div>

          <div class="dept-card-avatars">
            <div class="avatar-stack">
              ${members.length ? stack + more : `<span style="font-size:12px;color:var(--text-muted)">No members yet</span>`}
            </div>
            <button class="btn btn-secondary btn-xs" data-action="filter-dept" data-dept="${esc(dept.name)}">
              View Team ${window.wsIcon("arrow-right")}
            </button>
          </div>
        </article>
      `;
    }).join("");

    return `
      <div class="dept-header-row">
        <div>
          <h2 style="font-family:var(--font-display);font-size:18px;margin:0;color:var(--navy-900)">
            Organization Departments (${departments.length})
          </h2>
          <p style="margin:3px 0 0;font-size:13px;color:var(--text-muted)">
            Track team distribution, leads, and availability across HR, IT, Finance, Marketing, and Sales.
          </p>
        </div>
        <button class="btn btn-primary btn-sm" data-action="open-add-dept">
          ${window.wsIcon("plus")} <span>New Department</span>
        </button>
      </div>

      <div class="dept-grid">${cards}</div>
    `;
  }

  /* ---------------------------------------------------------
     Leave & Status Management View
     --------------------------------------------------------- */
  function renderLeaveBoard(state) {
    const { employees } = state;
    const activeList = employees.filter((e) => e.status === "Active");
    const leaveList = employees.filter((e) => e.status === "On Leave");

    const renderRow = (emp) => `
      <div class="status-row-card">
        <div class="status-row-left" data-action="view-emp" data-id="${esc(emp.id)}">
          ${renderAvatar(emp, "avatar avatar-sm")}
          <div style="min-width:0">
            <div class="status-row-name">${esc(emp.name)} <span class="emp-id-badge" style="margin-left:6px;font-size:10.5px;padding:2px 6px">${esc(emp.id)}</span></div>
            <div class="status-row-sub">${esc(emp.designation)} · ${esc(emp.department)}</div>
          </div>
        </div>
        ${renderStatusButton(emp)}
      </div>
    `;

    return `
      <div class="dept-header-row">
        <div>
          <h2 style="font-family:var(--font-display);font-size:18px;margin:0;color:var(--navy-900)">
            Employee Status &amp; Leave Board
          </h2>
          <p style="margin:3px 0 0;font-size:13px;color:var(--text-muted)">
            Click any status badge to instantly switch an employee between Active and On Leave.
          </p>
        </div>
        <div style="display:flex;gap:8px;flex-wrap:wrap">
          <span class="stat-pill emerald" style="padding:6px 12px;font-size:12.5px">${activeList.length} Active</span>
          <span class="stat-pill amber" style="padding:6px 12px;font-size:12.5px">${leaveList.length} On Leave</span>
        </div>
      </div>

      <div class="status-board-grid">
        <div class="panel">
          <div class="panel-header" style="background:#fffdf5">
            <div>
              <h3 class="panel-title" style="color:var(--amber-600)">On Leave (${leaveList.length})</h3>
              <p class="panel-subtitle">Currently away from active duty</p>
            </div>
            <div class="stat-icon amber" style="width:36px;height:36px">${window.wsIcon("calendar-clock")}</div>
          </div>
          <div class="panel-body">
            ${leaveList.length
              ? `<div class="status-list">${leaveList.map(renderRow).join("")}</div>`
              : `<div class="empty-state" style="padding:30px 18px">
                  <div class="empty-state-icon">${window.wsIcon("check-circle")}</div>
                  <h3>Everyone is active!</h3>
                  <p style="margin-bottom:0">No employees are currently marked On Leave.</p>
                </div>`}
          </div>
        </div>

        <div class="panel">
          <div class="panel-header" style="background:#f5fdfa">
            <div>
              <h3 class="panel-title" style="color:var(--emerald-600)">Active Workforce (${activeList.length})</h3>
              <p class="panel-subtitle">Currently available and working</p>
            </div>
            <div class="stat-icon emerald" style="width:36px;height:36px">${window.wsIcon("user-check")}</div>
          </div>
          <div class="panel-body">
            ${activeList.length
              ? `<div class="status-list">${activeList.map(renderRow).join("")}</div>`
              : `<div class="empty-state" style="padding:30px 18px">
                  <h3>No active employees</h3>
                  <p style="margin-bottom:0">Toggle a status badge to activate a team member.</p>
                </div>`}
          </div>
        </div>
      </div>
    `;
  }

  /* ---------------------------------------------------------
     Employee Details Slide-Over Drawer Content
     --------------------------------------------------------- */
  function renderDetailsDrawer(emp, departments) {
    const dept = getDeptMeta(emp.department, departments);
    const isActive = emp.status === "Active";

    return `
      <div class="drawer-hero">
        <button class="icon-btn drawer-close-btn" data-close-modal="details-drawer" aria-label="Close details">
          ${window.wsIcon("x")}
        </button>
        <div class="drawer-profile-head">
          ${renderAvatar(emp, "avatar-lg")}
          <div style="min-width:0">
            <h2 id="details-name" class="drawer-profile-name">${esc(emp.name)}</h2>
            <p class="drawer-profile-role">${esc(emp.designation)}</p>
            <div class="drawer-badges">
              <span class="drawer-id-pill">${esc(emp.id)}</span>
              ${renderStatusButton(emp)}
            </div>
          </div>
        </div>
      </div>

      <div class="drawer-actions-bar">
        <button class="btn ${isActive ? "btn-secondary" : "btn-primary"} btn-sm" data-action="toggle-status" data-id="${esc(emp.id)}">
          ${window.wsIcon("clock")}
          <span>${isActive ? "Mark On Leave" : "Mark Active"}</span>
        </button>
        <button class="btn btn-navy btn-sm" data-action="edit-emp" data-id="${esc(emp.id)}">
          ${window.wsIcon("edit")}
          <span>Edit</span>
        </button>
        <button class="btn btn-danger btn-sm" data-action="delete-emp" data-id="${esc(emp.id)}">
          ${window.wsIcon("trash")}
          <span>Delete</span>
        </button>
      </div>

      <div class="drawer-body">
        <div>
          <h3 class="info-section-title">Contact Information</h3>
          <div class="info-list">
            <div class="info-item">
              <span class="info-item-label">${window.wsIcon("mail")} Email</span>
              <span class="info-item-val">
                <span>${esc(emp.email)}</span>
                <button class="copy-mini-btn" data-action="copy-text" data-text="${esc(emp.email)}" title="Copy email" aria-label="Copy email">
                  ${window.wsIcon("copy")}
                </button>
              </span>
            </div>
            <div class="info-item">
              <span class="info-item-label">${window.wsIcon("phone")} Phone</span>
              <span class="info-item-val">
                <span>${esc(emp.phone)}</span>
                <button class="copy-mini-btn" data-action="copy-text" data-text="${esc(emp.phone)}" title="Copy phone" aria-label="Copy phone">
                  ${window.wsIcon("copy")}
                </button>
              </span>
            </div>
            <div class="info-item">
              <span class="info-item-label">${window.wsIcon("map-pin")} Location</span>
              <span class="info-item-val">${esc(emp.location || "Not specified")}</span>
            </div>
          </div>
        </div>

        <div>
          <h3 class="info-section-title">Employment Details</h3>
          <div class="info-list">
            <div class="info-item">
              <span class="info-item-label">${window.wsIcon("building")} Department</span>
              <span class="info-item-val">
                <span class="dept-dot" style="background:${esc(dept.color || "#06b6d4")}"></span>
                ${esc(emp.department)}
              </span>
            </div>
            <div class="info-item">
              <span class="info-item-label">${window.wsIcon("briefcase")} Designation</span>
              <span class="info-item-val">${esc(emp.designation)}</span>
            </div>
            <div class="info-item">
              <span class="info-item-label">${window.wsIcon("calendar")} Joining Date</span>
              <span class="info-item-val">${formatDate(emp.joiningDate)}</span>
            </div>
            <div class="info-item">
              <span class="info-item-label">${window.wsIcon("clock")} Tenure</span>
              <span class="info-item-val">${calcTenure(emp.joiningDate)}</span>
            </div>
            <div class="info-item">
              <span class="info-item-label">${window.wsIcon("user")} Manager</span>
              <span class="info-item-val">${esc(emp.manager || "Not assigned")}</span>
            </div>
          </div>
        </div>

        <div>
          <h3 class="info-section-title">Profile Notes</h3>
          <div class="notes-box">${esc(emp.notes || "No additional notes added for this employee yet. Click Edit to add bio, skills, or onboarding details.")}</div>
        </div>
      </div>
    `;
  }

  return {
    esc,
    getInitials,
    formatDate,
    renderAvatar,
    renderDashboard,
    renderDirectory,
    renderDepartments,
    renderLeaveBoard,
    renderDetailsDrawer
  };
})();
