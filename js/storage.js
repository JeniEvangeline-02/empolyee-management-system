/* LocalStorage persistence layer for WorkSphere */
window.WSStorage = (function () {
  const EMP_KEY = "worksphere_employees_v1";
  const DEPT_KEY = "worksphere_departments_v1";

  function clone(val) {
    return JSON.parse(JSON.stringify(val));
  }

  function loadEmployees() {
    try {
      const raw = localStorage.getItem(EMP_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch (err) {
      console.warn("Failed to read employees from localStorage:", err);
    }
    const defaults = clone(window.WS_DEFAULT_EMPLOYEES);
    saveEmployees(defaults);
    return defaults;
  }

  function saveEmployees(list) {
    try {
      localStorage.setItem(EMP_KEY, JSON.stringify(list));
    } catch (err) {
      console.warn("Failed to save employees to localStorage:", err);
    }
  }

  function loadDepartments() {
    try {
      const raw = localStorage.getItem(DEPT_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch (err) {
      console.warn("Failed to read departments from localStorage:", err);
    }
    const defaults = clone(window.WS_DEFAULT_DEPARTMENTS);
    saveDepartments(defaults);
    return defaults;
  }

  function saveDepartments(list) {
    try {
      localStorage.setItem(DEPT_KEY, JSON.stringify(list));
    } catch (err) {
      console.warn("Failed to save departments to localStorage:", err);
    }
  }

  function resetAll() {
    const employees = clone(window.WS_DEFAULT_EMPLOYEES);
    const departments = clone(window.WS_DEFAULT_DEPARTMENTS);
    saveEmployees(employees);
    saveDepartments(departments);
    return { employees, departments };
  }

  return {
    loadEmployees,
    saveEmployees,
    loadDepartments,
    saveDepartments,
    resetAll
  };
})();
