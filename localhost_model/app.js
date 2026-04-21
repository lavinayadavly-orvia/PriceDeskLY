const currency = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  maximumFractionDigits: 0,
});

const app = {
  data: null,
  state: null,
  rows: [],
};

const LOGIN_CREDENTIALS = {
  admin: { userId: "AdminLY", password: "LY2026" },
  member: { userId: "TeamLY", password: "TeamLY2026" },
};

const TAB_ACCESS = {
  admin: new Set(["home", "components", "rates", "fte", "assumptions", "masters"]),
  member: new Set(["home", "components", "fte", "assumptions"]),
};

if ("scrollRestoration" in history) {
  history.scrollRestoration = "manual";
}

const $ = (selector) => document.querySelector(selector);
const $$ = (selector) => Array.from(document.querySelectorAll(selector));

function onValueChange(control, handler) {
  if (control.__valueChangeController) {
    control.__valueChangeController.abort();
  }

  const controller = new AbortController();
  control.__valueChangeController = controller;
  let previousValue = control.type === "checkbox" ? String(control.checked) : control.value;
  const wrapped = (event) => {
    const currentValue = control.type === "checkbox" ? String(control.checked) : control.value;
    if (currentValue !== previousValue) {
      previousValue = currentValue;
      handler(event);
    }
  };

  if (control.tagName === "SELECT" || control.type === "checkbox") {
    control.addEventListener("change", wrapped, { signal: controller.signal });
    return;
  }

  control.addEventListener("input", wrapped, { signal: controller.signal });
  control.addEventListener("change", wrapped, { signal: controller.signal });
}

const BUCKET_ORDER = {
  Setup: 0,
  "Hard External Costs": 1,
  Conduct: 2,
  "Pass Through Cost": 3,
};

const DEFAULT_FTE_ROWS = [
  { id: "pm", role: "Project Manager", hourlyRate: 2200, hours: 120 },
  { id: "scientific-lead", role: "Scientific Lead", hourlyRate: 3500, hours: 60 },
  { id: "medical-reviewer", role: "Medical Reviewer", hourlyRate: 3200, hours: 40 },
  { id: "biostatistician", role: "Biostatistician", hourlyRate: 3000, hours: 80 },
  { id: "data-manager", role: "Data Manager", hourlyRate: 1800, hours: 140 },
  { id: "ecrf-builder", role: "eCRF Builder", hourlyRate: 2000, hours: 60 },
  { id: "site-coordinator", role: "Site Coordinator", hourlyRate: 1500, hours: 100 },
  { id: "ethics-coordinator", role: "Ethics / Documentation Coordinator", hourlyRate: 1600, hours: 48 },
  { id: "analyst", role: "RWE Analyst", hourlyRate: 2400, hours: 90 },
  { id: "qa-reviewer", role: "Quality Reviewer", hourlyRate: 2100, hours: 32 },
];

const PROJECT_INPUT_DEFAULTS = {
  "Hospital Program": {
    sites: 20,
    patients: 0,
    months: 12,
    forms: 1,
    outputs: 20,
    reviewRounds: 1,
    complexity: "Medium",
    followUp: "Medium",
    trainingRounds: 1,
    ecApprovalNeeded: true,
    publicationSupportNeeded: true,
    postStudyCompletionSupportNeeded: false,
  },
};

const PROJECT_INPUT_LABELS = {
  "Hospital Program": {
    sites: "Number of Hospitals",
    patients: "Patients / Records",
    months: "Program Duration (Months)",
    forms: "CRF / eCRF Forms",
    outputs: "HCP Reports / Year",
    reviewRounds: "Sponsor Review Rounds",
  },
};

function asNumber(value, fallback = 0) {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
}

function money(value) {
  return currency.format(Math.round(asNumber(value)));
}

function pct(part, total) {
  return total > 0 ? Math.max(0, Math.min(100, (part / total) * 100)) : 0;
}

function optionList(values, selected) {
  return values
    .map((value) => `<option value="${escapeHtml(value)}"${value === selected ? " selected" : ""}>${escapeHtml(value)}</option>`)
    .join("");
}

function escapeHtml(value) {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

function normalizeFteRows(rows) {
  return (Array.isArray(rows) ? rows : DEFAULT_FTE_ROWS).map((row, index) => ({
    id: row.id || `role-${index}-${Date.now()}`,
    role: row.role || "New Role",
    hourlyRate: asNumber(row.hourlyRate, 0),
    hours: asNumber(row.hours, 0),
  }));
}

function cloneDefaults(data) {
  const rates = {};
  Object.entries(data.components).forEach(([name, component]) => {
    rates[name] = Number(component.rate || 0);
  });

  const manualIncludes = {};
  Object.keys(data.components).forEach((name) => {
    manualIncludes[name] = false;
  });

  return {
    inputs: { ...data.defaults },
    rates,
    assumptions: JSON.parse(JSON.stringify(data.assumptions)),
    manualIncludes,
    ptcIncludes: {},
    fteRows: normalizeFteRows(DEFAULT_FTE_ROWS),
    includeFteInTotal: true,
    ui: {
      componentsCollapsed: false,
      componentBucketFocus: "All",
    },
  };
}

function hydrateAssumptions(defaultAssumptions, savedAssumptions = {}) {
  const merged = JSON.parse(JSON.stringify(defaultAssumptions));
  Object.entries(savedAssumptions || {}).forEach(([group, value]) => {
    if (!(group in merged)) return;
    const defaultValue = merged[group];
    const canMergeGroup =
      value &&
      typeof value === "object" &&
      !Array.isArray(value) &&
      defaultValue &&
      typeof defaultValue === "object" &&
      !Array.isArray(defaultValue);

    if (!canMergeGroup) {
      merged[group] = value;
      return;
    }

    Object.keys(defaultValue).forEach((key) => {
      if (Object.prototype.hasOwnProperty.call(value, key)) {
        merged[group][key] = value[key];
      }
    });
  });
  return merged;
}

function hydrateFromStorage(defaultState) {
  try {
    const saved = localStorage.getItem("rwePricingModelState");
    if (!saved) return defaultState;
    const parsed = JSON.parse(saved);
    const hydratedInputs = { ...defaultState.inputs, ...(parsed.inputs || {}) };
    if (!app.data.projectTypes.includes(hydratedInputs.projectType)) {
      hydratedInputs.projectType = defaultState.inputs.projectType;
    }
    return {
      ...defaultState,
      ...parsed,
      inputs: hydratedInputs,
      rates: { ...defaultState.rates, ...(parsed.rates || {}) },
      assumptions: hydrateAssumptions(defaultState.assumptions, parsed.assumptions),
      manualIncludes: { ...defaultState.manualIncludes, ...(parsed.manualIncludes || {}) },
      ptcIncludes: { ...defaultState.ptcIncludes, ...(parsed.ptcIncludes || {}) },
      fteRows: normalizeFteRows(parsed.fteRows || defaultState.fteRows),
      includeFteInTotal:
        typeof parsed.includeFteInTotal === "boolean" ? parsed.includeFteInTotal : defaultState.includeFteInTotal,
      ui: { ...defaultState.ui, ...(parsed.ui || {}) },
    };
  } catch {
    return defaultState;
  }
}

function persist() {
  localStorage.setItem("rwePricingModelState", JSON.stringify(app.state));
}

function getSession() {
  try {
    const raw = localStorage.getItem("priceDeskLYSession");
    if (!raw) return null;
    const session = JSON.parse(raw);
    if (!session || !TAB_ACCESS[session.role]) return null;
    return session;
  } catch {
    return null;
  }
}

function currentRole() {
  return getSession()?.role || null;
}

function roleLabel(role) {
  return role === "admin" ? "Admin Access" : role === "member" ? "Member Access" : "Guest";
}

function showLogin() {
  $("#loginScreen").classList.remove("is-hidden");
  $("#appShell").classList.add("is-hidden");
  document.body.classList.add("login-active");
  document.body.classList.remove("modal-open");
  $("#sessionRoleBadge").textContent = roleLabel(null);
}

function showApp() {
  $("#loginScreen").classList.add("is-hidden");
  $("#appShell").classList.remove("is-hidden");
  document.body.classList.remove("login-active");
  $("#sessionRoleBadge").textContent = roleLabel(currentRole());
}

function isSignedIn() {
  return Boolean(getSession());
}

function canAccessTab(tabName, role = currentRole()) {
  if (!role || !TAB_ACCESS[role]) return false;
  return TAB_ACCESS[role].has(tabName);
}

function renderRoleAccess() {
  const role = currentRole();
  $("#sessionRoleBadge").textContent = roleLabel(role);
  $$(".tab").forEach((tab) => {
    tab.hidden = !canAccessTab(tab.dataset.tab, role);
  });
}

function isDefaultIncluded(name) {
  const projectType = app.state.inputs.projectType;
  return (app.data.projectComponents[projectType] || []).includes(name);
}

function isPtcComponent(name) {
  return app.data.components[name]?.bucket === "Pass Through Cost";
}

function isEthicsPreparationComponent(name) {
  return /Ethics Submission Package Preparation/i.test(name);
}

function isEthicsFeeComponent(name) {
  return /Ethics Committee Fees|Pass Through Cost - EC Fee/i.test(name);
}

function isEthicsComponent(name) {
  return isEthicsPreparationComponent(name) || isEthicsFeeComponent(name);
}

function isPublicationOutputComponent(name) {
  return /Final Report|Study Summary|Annual Analysis Report|HCP Level Reports|Analysis|Findings|Insight Generation|CME Summary|Periodic Analysis/i.test(
    name,
  );
}

function isPublicationReviewComponent(name) {
  return /Scientific|Review|Oversight|Final Report|Summary|Annual Analysis Report/i.test(name);
}

function isPostStudyMonthComponent(name) {
  return /Project Management|Coordination|Governance|Oversight/i.test(name);
}

function isPostStudyCloseoutComponent(name) {
  return /Final Report|Study Summary|Annual Analysis Report|HCP Level Reports|Summary|Analysis/i.test(name);
}

function yesNo(value) {
  return value ? "Yes" : "No";
}

function isIncluded(name) {
  if (isPtcComponent(name)) {
    if (Object.prototype.hasOwnProperty.call(app.state.ptcIncludes || {}, name)) {
      return Boolean(app.state.ptcIncludes[name]);
    }
    return isDefaultIncluded(name);
  }
  return app.state.inputs.useProjectTypeComponents ? isDefaultIncluded(name) : Boolean(app.state.manualIncludes[name]);
}

function quantityFor(name, component) {
  const input = app.state.inputs;
  const follow = app.state.assumptions.followUp[input.followUp] || { visitProxy: 1 };
  const passThrough = app.state.assumptions.passThroughCost || {};
  const optionalScope = app.state.assumptions.optionalScope || {};
  const publicationSupport = optionalScope.publicationSupport || {};
  const postStudyCompletion = optionalScope.postStudyCompletion || {};
  const basis = component.basis;
  const isHospitalProgram = input.projectType === "Hospital Program";
  const siteLabel = isHospitalProgram ? "hospitals" : "sites";
  const patientLabel = isHospitalProgram ? "records" : "patients";
  const formLabel = isHospitalProgram ? "CRF / eCRF forms" : "forms";
  const outputLabel = isHospitalProgram ? "HCP reports" : "outputs";
  const postStudyMonths = input.postStudyCompletionSupportNeeded
    ? asNumber(postStudyCompletion.additionalMonths, 0)
    : 0;
  const publicationOutputs =
    input.publicationSupportNeeded && isPublicationOutputComponent(name)
      ? asNumber(publicationSupport.additionalOutputs, 0)
      : 0;

  if (basis === "Fixed") return { value: 1, label: "1 project" };
  if (basis === "Per Site") return { value: input.sites, label: `${input.sites} ${siteLabel}` };
  if (basis === "Per Patient") return { value: input.patients, label: `${input.patients} ${patientLabel}` };
  if (basis === "Per Month") {
    const months = input.months + (isPostStudyMonthComponent(name) ? postStudyMonths : 0);
    return {
      value: months,
      label: postStudyMonths > 0 && isPostStudyMonthComponent(name) ? `${months} months incl. closeout` : `${months} months`,
    };
  }
  if (basis === "Per Form") return { value: input.forms, label: `${input.forms} ${formLabel}` };
  if (basis === "Per Output") {
    const outputs = input.outputs + publicationOutputs;
    return {
      value: outputs,
      label:
        publicationOutputs > 0 && isPublicationOutputComponent(name)
          ? `${outputs} ${outputLabel} incl. publication support`
          : `${outputs} ${outputLabel}`,
    };
  }
  if (basis === "Per Review Round") return { value: input.reviewRounds, label: `${input.reviewRounds} rounds` };
  if (basis === "Per Site Per Month") {
    const months = input.months + (isPostStudyMonthComponent(name) ? postStudyMonths : 0);
    return {
      value: input.sites * months,
      label:
        postStudyMonths > 0 && isPostStudyMonthComponent(name)
          ? `${input.sites} ${siteLabel} x ${months} months incl. closeout`
          : `${input.sites} ${siteLabel} x ${months} months`,
    };
  }
  if (basis === "Per Site Per Onsite Visit") {
    const visits = asNumber(passThrough.onsiteVisitsPerHospitalYear1, 0);
    return {
      value: input.sites * visits,
      label: `${input.sites} ${siteLabel} x ${visits} onsite visits`,
    };
  }
  if (basis === "Per Patient Per Visit") {
    return {
      value: input.patients * Number(follow.visitProxy || 1),
      label: `${input.patients} ${patientLabel} x ${follow.visitProxy || 1} visit proxy`,
    };
  }
  return { value: 0, label: "" };
}

function multiplierFor(name, component) {
  const assumptions = app.state.assumptions;
  const input = app.state.inputs;
  const optionalScope = assumptions.optionalScope || {};
  const ecApproval = optionalScope.ecApproval || {};
  const publicationSupport = optionalScope.publicationSupport || {};
  const postStudyCompletion = optionalScope.postStudyCompletion || {};

  if (isEthicsComponent(name) && !input.ecApprovalNeeded) {
    return 0;
  }

  if (component.bucket === "Pass Through Cost") {
    const passThrough = assumptions.passThroughCost || {};
    let multiplier = (1 + asNumber(passThrough.markup, 0)) * (1 + asNumber(passThrough.contingency, 0));
    if (isEthicsFeeComponent(name)) {
      multiplier *= asNumber(ecApproval.feeMultiplier, 1);
    }
    return multiplier;
  }

  let multiplier = component.nature === "External" ? 1 : Number(assumptions.complexity[input.complexity] || 1);

  if (isEthicsPreparationComponent(name)) {
    multiplier *= asNumber(ecApproval.packageMultiplier, 1);
  }
  if (isEthicsFeeComponent(name)) {
    multiplier *= asNumber(ecApproval.feeMultiplier, 1);
  }

  const trainingHit = /Training|Toolkit|Site Engagement/i.test(name);
  if (trainingHit) {
    multiplier *= Number(assumptions.training[String(input.trainingRounds)] || 1);
  }

  const reviewHit = /Review|Oversight/i.test(name);
  if (reviewHit) {
    multiplier *= Number(assumptions.review[String(input.reviewRounds)] || 1);
  }

  const followHit = component.basis === "Per Patient Per Visit" || /Follow-up/i.test(name);
  if (followHit) {
    const follow = assumptions.followUp[input.followUp] || { multiplier: 1 };
    multiplier *= Number(follow.multiplier || 1);
  }

  if (input.publicationSupportNeeded && isPublicationReviewComponent(name)) {
    multiplier *= asNumber(publicationSupport.reviewMultiplier, 1);
  }

  if (input.postStudyCompletionSupportNeeded && isPostStudyCloseoutComponent(name)) {
    multiplier *= asNumber(postStudyCompletion.closeoutMultiplier, 1);
  }

  multiplier *= Number(assumptions.risk || 1);
  return multiplier;
}

function calculateRows() {
  app.rows = Object.entries(app.data.components).map(([name, component]) => {
    const quantity = quantityFor(name, component);
    const multiplier = multiplierFor(name, component);
    const unitRate = Number(app.state.rates[name] || 0);
    const included = isIncluded(name);
    const total = included ? quantity.value * unitRate * multiplier : 0;

    return {
      name,
      bucket: component.bucket,
      basis: component.basis,
      unitType: component.unit,
      nature: component.nature,
      discount: component.discount,
      costCategory: component.costCategory || "",
      quantity,
      unitRate,
      multiplier,
      included,
      total,
    };
  });
}

function totals() {
  const selected = app.rows.filter((row) => row.included);
  const byBucket = {
    Setup: 0,
    "Hard External Costs": 0,
    Conduct: 0,
    "Pass Through Cost": 0,
  };
  const byNature = {
    Internal: 0,
    External: 0,
  };
  const natureBucketBreakdown = {
    Internal: {
      Setup: { value: 0, rows: [] },
      Conduct: { value: 0, rows: [] },
      "Hard External Costs": { value: 0, rows: [] },
      "Pass Through Cost": { value: 0, rows: [] },
      "FTE Workforce": { value: 0, rows: [] },
    },
    External: {
      Setup: { value: 0, rows: [] },
      Conduct: { value: 0, rows: [] },
      "Hard External Costs": { value: 0, rows: [] },
      "Pass Through Cost": { value: 0, rows: [] },
      "FTE Workforce": { value: 0, rows: [] },
    },
  };

  selected.forEach((row) => {
    byBucket[row.bucket] = (byBucket[row.bucket] || 0) + row.total;
    byNature[row.nature] = (byNature[row.nature] || 0) + row.total;
    const breakdownGroup = natureBucketBreakdown[row.nature]?.[row.bucket];
    if (breakdownGroup) {
      breakdownGroup.value += row.total;
      breakdownGroup.rows.push(row);
    }
  });
  const dataCost = selected.reduce((sum, row) => sum + (row.costCategory === "Data Cost" ? row.total : 0), 0);

  const fte = fteSummary();
  const includedFteCost = app.state.includeFteInTotal ? fte.totalCost : 0;
  byBucket.Conduct += includedFteCost;
  byNature.Internal += includedFteCost;
  if (includedFteCost > 0) {
    natureBucketBreakdown.Internal["FTE Workforce"].value += includedFteCost;
    natureBucketBreakdown.Internal["FTE Workforce"].rows = fte.rows
      .filter((row) => row.cost > 0)
      .map((row) => ({ name: row.role, total: row.cost }));
  }

  return {
    selected,
    byBucket,
    byNature,
    natureBucketBreakdown,
    fteCost: includedFteCost,
    dataCost,
    fixedOnly: (byBucket.Setup || 0) + (byBucket["Hard External Costs"] || 0) + (byBucket.Conduct || 0),
    grand: Object.values(byBucket).reduce((sum, value) => sum + value, 0),
  };
}

function calculateFteRows() {
  return app.state.fteRows.map((row) => {
    const hourlyRate = asNumber(row.hourlyRate, 0);
    const hours = asNumber(row.hours, 0);
    return {
      ...row,
      hourlyRate,
      hours,
      cost: hourlyRate * hours,
    };
  });
}

function fteSummary() {
  const rows = calculateFteRows();
  const totalHours = rows.reduce((sum, row) => sum + row.hours, 0);
  const totalCost = rows.reduce((sum, row) => sum + row.cost, 0);
  const topRole = [...rows].sort((a, b) => b.cost - a.cost)[0];
  return {
    rows,
    totalHours,
    totalCost,
    blendedRate: totalHours > 0 ? totalCost / totalHours : 0,
    topRole: topRole && topRole.cost > 0 ? topRole.role : "-",
  };
}

function sortForModelView(rows) {
  const mapped = app.data.projectComponents[app.state.inputs.projectType] || [];
  const masterNames = Object.keys(app.data.components);
  const focus = app.state.ui.componentBucketFocus || "All";
  return [...rows].sort((a, b) => {
    if (focus !== "All") {
      const focusDiff = Number(b.bucket === focus) - Number(a.bucket === focus);
      if (focusDiff !== 0) return focusDiff;
    }

    const bucketDiff = (BUCKET_ORDER[a.bucket] ?? 9) - (BUCKET_ORDER[b.bucket] ?? 9);
    if (bucketDiff !== 0) return bucketDiff;

    const mappedA = mapped.indexOf(a.name);
    const mappedB = mapped.indexOf(b.name);
    const indexA = mappedA >= 0 ? mappedA : 1000 + masterNames.indexOf(a.name);
    const indexB = mappedB >= 0 ? mappedB : 1000 + masterNames.indexOf(b.name);
    return indexA - indexB;
  });
}

function renderInputs() {
  const input = app.state.inputs;
  const labels = PROJECT_INPUT_LABELS[input.projectType] || {};
  $("#scopeMode").textContent = input.useProjectTypeComponents ? "Mapped scope" : "Manual scope";
  $("#inputGrid").innerHTML = `
    <label class="field">
      <span>Project Type</span>
      <select data-input="projectType">${optionList(app.data.projectTypes, input.projectType)}</select>
    </label>
    ${numberField("sites", labels.sites || "Number of Sites", input.sites)}
    ${numberField("patients", labels.patients || "Number of Patients", input.patients)}
    ${numberField("months", labels.months || "Study Duration (Months)", input.months)}
    ${numberField("forms", labels.forms || "Number of Forms", input.forms)}
    ${numberField("outputs", labels.outputs || "Number of Outputs", input.outputs)}
    ${numberField("reviewRounds", labels.reviewRounds || "Number of Review Rounds", input.reviewRounds, 0, 5)}
    <label class="field">
      <span>Complexity Level</span>
      <select data-input="complexity">${optionList(Object.keys(app.state.assumptions.complexity), input.complexity)}</select>
    </label>
    <label class="field">
      <span>Follow-up Intensity</span>
      <select data-input="followUp">${optionList(Object.keys(app.state.assumptions.followUp), input.followUp)}</select>
    </label>
    ${numberField("trainingRounds", "Training Rounds", input.trainingRounds, 0, 5)}
    ${yesNoField("ecApprovalNeeded", "EC Approval Needed", input.ecApprovalNeeded)}
    ${yesNoField("publicationSupportNeeded", "Publication Support Needed", input.publicationSupportNeeded)}
    ${yesNoField(
      "postStudyCompletionSupportNeeded",
      "Post Study Completion Support Needed",
      input.postStudyCompletionSupportNeeded,
    )}
    <div class="toggle-row">
      <label class="field">
        <span>Use Project Type Components?</span>
      </label>
      <label class="switch" title="Toggle mapped project scope">
        <input type="checkbox" data-input="useProjectTypeComponents"${input.useProjectTypeComponents ? " checked" : ""} />
        <span class="slider"></span>
      </label>
    </div>
    <article class="input-impact-card">
      <strong>Commercial Scope Effects</strong>
      <ul id="inputScopeEffects">${scopeEffectItems()
        .map((item) => `<li>${escapeHtml(item)}</li>`)
        .join("")}</ul>
    </article>
  `;

  $$("[data-input]").forEach((control) => {
    onValueChange(control, (event) => {
      const key = event.currentTarget.dataset.input;
      if (event.currentTarget.type === "checkbox") {
        app.state.inputs[key] = event.currentTarget.checked;
      } else if (event.currentTarget.dataset.inputType === "boolean") {
        app.state.inputs[key] = event.currentTarget.value === "true";
      } else if (event.currentTarget.type === "number") {
        app.state.inputs[key] = asNumber(event.currentTarget.value, 0);
      } else {
        app.state.inputs[key] = event.currentTarget.value;
      }
      if (key === "projectType" && PROJECT_INPUT_DEFAULTS[app.state.inputs.projectType]) {
        Object.assign(app.state.inputs, PROJECT_INPUT_DEFAULTS[app.state.inputs.projectType]);
      }
      $("#scopeMode").textContent = app.state.inputs.useProjectTypeComponents ? "Mapped scope" : "Manual scope";
      refresh(
        key === "projectType" ||
          key === "ecApprovalNeeded" ||
          key === "publicationSupportNeeded" ||
          key === "postStudyCompletionSupportNeeded",
      );
    });
  });
}

function scopeEffectItems() {
  const input = app.state.inputs;
  const ecApproval = app.state.assumptions.optionalScope?.ecApproval || {};
  const publicationSupport = app.state.assumptions.optionalScope?.publicationSupport || {};
  const postStudyCompletion = app.state.assumptions.optionalScope?.postStudyCompletion || {};
  return [
    input.ecApprovalNeeded
      ? `EC pricing active: ethics submission and fee lines priced using ${asNumber(ecApproval.packageMultiplier, 1).toFixed(2)}x / ${asNumber(ecApproval.feeMultiplier, 1).toFixed(2)}x assumptions.`
      : "EC pricing suppressed: ethics submission and fee lines are set to zero.",
    input.publicationSupportNeeded
      ? `Publication support adds ${asNumber(publicationSupport.additionalOutputs, 0)} output(s) and ${asNumber(publicationSupport.reviewMultiplier, 1).toFixed(2)}x review intensity to reporting components.`
      : "Publication support is off: reporting remains at base output count.",
    input.postStudyCompletionSupportNeeded
      ? `Post-study support adds ${asNumber(postStudyCompletion.additionalMonths, 0)} month(s) of closeout coverage and ${asNumber(postStudyCompletion.closeoutMultiplier, 1).toFixed(2)}x closeout uplift.`
      : "Post-study completion support is off: no closeout months are added.",
  ];
}

function syncInputImpactCard() {
  const list = $("#inputScopeEffects");
  if (!list) return;
  list.innerHTML = scopeEffectItems().map((item) => `<li>${escapeHtml(item)}</li>`).join("");
}

function numberField(key, label, value, min = 0, max = 100000) {
  return `
    <label class="field">
      <span>${escapeHtml(label)}</span>
      <input data-input="${key}" type="number" min="${min}" max="${max}" step="1" value="${escapeHtml(value)}" />
    </label>
  `;
}

function yesNoField(key, label, value) {
  return `
    <label class="field">
      <span>${escapeHtml(label)}</span>
      <select data-input="${key}" data-input-type="boolean">
        <option value="true"${value ? " selected" : ""}>Yes</option>
        <option value="false"${!value ? " selected" : ""}>No</option>
      </select>
    </label>
  `;
}

function renderKpis(summary) {
  $("#grandTotal").textContent = money(summary.grand);
  $("#fixedOnlyTotal").textContent = money(summary.fixedOnly || 0);
  $("#setupTotal").textContent = money(summary.byBucket.Setup || 0);
  $("#externalBucketTotal").textContent = money(summary.byBucket["Hard External Costs"] || 0);
  $("#conductTotal").textContent = money(summary.byBucket.Conduct || 0);
  $("#fteTopTotal").textContent = money(summary.fteCost || 0);
  $("#ptcTotal").textContent = money(summary.byBucket["Pass Through Cost"] || 0);
  $("#dataCostTotal").textContent = money(summary.dataCost || 0);
  $("#internalTotal").textContent = money(summary.byNature.Internal || 0);
  $("#externalNatureTotal").textContent = money(summary.byNature.External || 0);
}

function renderBars(summary) {
  const bucketBars = $("#bucketBars");
  if (bucketBars) {
    const maxBucket = Math.max(...Object.values(summary.byBucket), 1);
    const bucketOrder = ["Setup", "Hard External Costs", "Conduct", "Pass Through Cost"];
    bucketBars.innerHTML = bucketOrder
      .map((bucket) => {
        const value = summary.byBucket[bucket] || 0;
        return barRow(bucket, value, pct(value, maxBucket));
      })
      .join("");
  }

  const selected = [...summary.selected].sort((a, b) => b.total - a.total).slice(0, 15);
  const maxComponent = Math.max(...selected.map((row) => row.total), 1);
  $("#componentBars").innerHTML = selected.length
    ? selected.map((row) => barRow(row.name, row.total, pct(row.total, maxComponent))).join("")
    : `<p class="empty">No components selected.</p>`;

  const internal = summary.byNature.Internal || 0;
  const external = summary.byNature.External || 0;
  const grand = Math.max(internal + external, 1);
  const internalDegrees = Math.round((internal / grand) * 360);
  $("#splitDonut").style.background = `conic-gradient(var(--green) 0deg ${internalDegrees}deg, var(--amber) ${internalDegrees}deg 360deg)`;
  $("#splitCenterTotal").textContent = money(internal + external);
  $("#splitLegend").innerHTML = `
    ${legendRow("Internal", internal, "var(--green)")}
    ${legendRow("External", external, "var(--amber)")}
  `;
  renderSplitBreakdown(summary);
}

function barRow(label, value, percent) {
  return `
    <div class="bar-row">
      <div class="bar-label">${escapeHtml(label)}</div>
      <div class="bar-track"><div class="bar-fill" style="width:${percent}%"></div></div>
      <div class="bar-value">${money(value)}</div>
    </div>
  `;
}

function legendRow(label, value, color) {
  return `
    <div class="legend-row">
      <span><i style="background:${color}"></i>${escapeHtml(label)}</span>
      <strong>${money(value)}</strong>
    </div>
  `;
}

function renderSplitBreakdown(summary) {
  const breakdownRoot = $("#splitBreakdown");
  if (!breakdownRoot) return;

  const internalSections = buildNatureBreakdownSections("Internal", summary.natureBucketBreakdown.Internal, [
    "Setup",
    "Conduct",
    "FTE Workforce",
  ]);
  const externalSections = buildNatureBreakdownSections("External", summary.natureBucketBreakdown.External, [
    "Hard External Costs",
    "Pass Through Cost",
    "Conduct",
    "Setup",
  ]);

  breakdownRoot.innerHTML = `
    ${splitBreakdownCard("Internal", summary.byNature.Internal || 0, "internal", internalSections)}
    ${splitBreakdownCard("External", summary.byNature.External || 0, "external", externalSections)}
  `;
}

function buildNatureBreakdownSections(nature, breakdown, order) {
  return order
    .map((bucket) => {
      const entry = breakdown[bucket];
      if (!entry || entry.value <= 0) return null;
      const examples = [...entry.rows]
        .sort((a, b) => b.total - a.total)
        .slice(0, 2)
        .map((row) => row.name);
      return {
        bucket,
        value: entry.value,
        examples,
        nature,
      };
    })
    .filter(Boolean);
}

function splitBreakdownCard(label, total, tone, sections) {
  const examples = sections
    .flatMap((section) => section.examples)
    .filter((value, index, array) => array.indexOf(value) === index)
    .slice(0, 3);

  return `
    <article class="split-breakdown-card ${tone}">
      <div class="split-breakdown-head">
        <strong>${escapeHtml(label)} includes</strong>
        <span>${money(total)}</span>
      </div>
      <div class="split-breakdown-rows">
        ${sections
          .map(
            (section) => `
              <div class="split-breakdown-row">
                <span>${escapeHtml(section.bucket)}</span>
                <b>${money(section.value)}</b>
              </div>`,
          )
          .join("")}
      </div>
      <p class="split-breakdown-note">
        ${examples.length ? `Key lines: ${escapeHtml(examples.join(", "))}` : "No priced lines in this split."}
      </p>
    </article>
  `;
}

function renderComponents(summary) {
  const autoMode = app.state.inputs.useProjectTypeComponents;
  const rows = sortForModelView(autoMode ? summary.selected : app.rows);
  renderComponentBucketFilters(autoMode ? summary.selected : app.rows);
  $("#selectedCount").textContent = `${summary.selected.length} components`;
  $("#componentRows").innerHTML = rows
    .map((row) => {
      const disabled = autoMode ? " disabled" : "";
      return `
        <tr>
          <td class="include-cell">
            <input type="checkbox" data-include="${escapeHtml(row.name)}"${row.included ? " checked" : ""}${disabled} />
          </td>
          <td>${bucketPill(row.bucket)}</td>
          <td>${escapeHtml(row.name)}</td>
          <td>${escapeHtml(row.basis)}</td>
          <td>${escapeHtml(row.quantity.label)}</td>
          <td class="money">${money(row.unitRate)}</td>
          <td class="number">${row.multiplier.toFixed(2)}x</td>
          <td class="money">${money(row.total)}</td>
          <td>${naturePill(row.nature)}</td>
        </tr>
      `;
    })
    .join("");

  $$("[data-include]").forEach((control) => {
    control.addEventListener("change", (event) => {
      const name = event.currentTarget.dataset.include;
      if (isPtcComponent(name)) {
        app.state.ptcIncludes[name] = event.currentTarget.checked;
      } else {
        app.state.manualIncludes[name] = event.currentTarget.checked;
      }
      refresh();
    });
  });
}

function renderComponentBucketFilters(rows) {
  const root = $("#componentBucketFilters");
  if (!root) return;
  const focus = app.state.ui.componentBucketFocus || "All";
  const buckets = [
    { value: "All", label: "All" },
    { value: "Setup", label: "Setup" },
    { value: "Hard External Costs", label: "Hard External" },
    { value: "Conduct", label: "Conduct" },
    { value: "Pass Through Cost", label: "PTC" },
  ];
  const counts = rows.reduce((memo, row) => {
    memo[row.bucket] = (memo[row.bucket] || 0) + 1;
    return memo;
  }, {});

  root.innerHTML = buckets
    .map((bucket) => {
      const count = bucket.value === "All" ? rows.length : counts[bucket.value] || 0;
      return `
        <button
          class="bucket-filter${focus === bucket.value ? " active" : ""}"
          type="button"
          data-bucket-focus="${escapeHtml(bucket.value)}"
          aria-pressed="${focus === bucket.value}"
        >
          <span>${escapeHtml(bucket.label)}</span>
          <b>${count}</b>
        </button>
      `;
    })
    .join("");

  $$("[data-bucket-focus]").forEach((button) => {
    button.addEventListener("click", (event) => {
      app.state.ui.componentBucketFocus = event.currentTarget.dataset.bucketFocus;
      renderComponents(totals());
      persist();
    });
  });
}

function syncComponentsCollapse() {
  const collapsed = Boolean(app.state.ui.componentsCollapsed);
  const button = $("#toggleComponents");
  const body = $("#componentsBody");
  if (!button || !body) return;

  body.classList.toggle("is-collapsed", collapsed);
  button.textContent = collapsed ? "+" : "−";
  button.setAttribute("aria-expanded", String(!collapsed));
  button.title = collapsed ? "Expand component table" : "Collapse component table";
}

function bucketPill(bucket) {
  const className =
    bucket === "Pass Through Cost" ? "pill pass-through" : bucket === "Hard External Costs" ? "pill external" : "pill";
  return `<span class="${className}">${escapeHtml(bucket)}</span>`;
}

function naturePill(nature) {
  const className = nature === "External" ? "pill external" : "pill";
  return `<span class="${className}">${escapeHtml(nature)}</span>`;
}

function ptcDisplayName(name) {
  return name.replace(/^Pass Through Cost - /, "");
}

function renderRates() {
  $("#rateCount").textContent = `${Object.keys(app.data.components).length} rates`;
  $("#rateRows").innerHTML = Object.entries(app.data.components)
    .map(([name, component]) => {
      return `
        <tr>
          <td>${escapeHtml(name)}</td>
          <td>${bucketPill(component.bucket)}</td>
          <td>${escapeHtml(component.basis)}</td>
          <td><input type="number" min="0" step="100" data-rate="${escapeHtml(name)}" value="${escapeHtml(app.state.rates[name])}" /></td>
          <td>${naturePill(component.nature)}</td>
        </tr>
      `;
    })
    .join("");

  $$("[data-rate]").forEach((control) => {
    onValueChange(control, (event) => {
      app.state.rates[event.currentTarget.dataset.rate] = asNumber(event.currentTarget.value, 0);
      refresh(false, { skipRates: true });
    });
  });
}

function renderFtePage() {
  const summary = fteSummary();
  $("#includeFteInTotal").checked = Boolean(app.state.includeFteInTotal);
  $("#fteRows").innerHTML = summary.rows
    .map((row, index) => {
      return `
        <tr>
          <td>
            <input class="role-input" type="text" data-fte-index="${index}" data-fte-field="role" value="${escapeHtml(row.role)}" />
          </td>
          <td>
            <input class="money-input" type="number" min="0" step="100" data-fte-index="${index}" data-fte-field="hourlyRate" value="${escapeHtml(row.hourlyRate)}" />
          </td>
          <td>
            <input class="money-input" type="number" min="0" step="1" data-fte-index="${index}" data-fte-field="hours" value="${escapeHtml(row.hours)}" />
          </td>
          <td class="money" data-fte-cost="${escapeHtml(row.id)}">${money(row.cost)}</td>
          <td class="include-cell">
            <button class="row-action" type="button" data-delete-fte="${index}" title="Remove role" aria-label="Remove role">&times;</button>
          </td>
        </tr>
      `;
    })
    .join("");

  $$("[data-fte-field]").forEach((control) => {
    onValueChange(control, (event) => {
      const index = Number(event.currentTarget.dataset.fteIndex);
      const field = event.currentTarget.dataset.fteField;
      if (!app.state.fteRows[index]) return;
      app.state.fteRows[index][field] = field === "role" ? event.currentTarget.value : asNumber(event.currentTarget.value, 0);
      syncFteSummary();
      syncCommercialSummary();
      persist();
    });
  });

  $$("[data-delete-fte]").forEach((button) => {
    button.addEventListener("click", (event) => {
      const index = Number(event.currentTarget.dataset.deleteFte);
      app.state.fteRows.splice(index, 1);
      renderFtePage();
      syncCommercialSummary();
      persist();
    });
  });

  syncFteSummary(summary);
}

function syncCommercialSummary() {
  const summary = totals();
  renderKpis(summary);
  renderBars(summary);
}

function syncPtcDrivenChanges() {
  calculateRows();
  const summary = totals();
  renderKpis(summary);
  renderBars(summary);
  renderComponents(summary);
  syncComponentsCollapse();
  renderRates();
  syncPtcOptionTotals();
  persist();
}

function syncFteSummary(summary = fteSummary()) {
  $("#fteTotalCost").textContent = money(summary.totalCost);
  $("#fteTotalHours").textContent = summary.totalHours.toLocaleString("en-IN");
  $("#fteBlendedRate").textContent = money(summary.blendedRate);
  $("#fteTopRole").textContent = summary.topRole;

  summary.rows.forEach((row) => {
    const costCell = $(`[data-fte-cost="${CSS.escape(String(row.id))}"]`);
    if (costCell) costCell.textContent = money(row.cost);
  });

  const ranked = [...summary.rows].sort((a, b) => b.cost - a.cost).slice(0, 10);
  const maxCost = Math.max(...ranked.map((row) => row.cost), 1);
  $("#fteBars").innerHTML = ranked.length
    ? ranked.map((row) => barRow(row.role, row.cost, pct(row.cost, maxCost))).join("")
    : `<p class="empty">No FTE rows.</p>`;
}

function renderAssumptions() {
  renderSimpleAssumption("#complexityRows", app.state.assumptions.complexity, "complexity");
  renderFollowAssumption();
  renderSimpleAssumption("#trainingRows", app.state.assumptions.training, "training");
  renderSimpleAssumption("#reviewRows", app.state.assumptions.review, "review");
  renderScopeQualifierAssumptions();
  renderPassThroughAssumption();
  $("#riskMultiplier").value = app.state.assumptions.risk;
  onValueChange($("#riskMultiplier"), (event) => {
    app.state.assumptions.risk = asNumber(event.currentTarget.value, 1);
    refresh(false, { skipAssumptions: true });
  });
}

function renderPassThroughAssumption() {
  const rows = app.state.assumptions.passThroughCost || {};
  const labels = {
    markup: "Pass Through Cost Markup",
    contingency: "Pass Through Cost Contingency",
    onsiteVisitsPerHospitalYear1: "Onsite Visits / Hospital, Year 1",
  };
  const ptcRows = app.rows.filter((row) => row.bucket === "Pass Through Cost");
  const activePtcCount = ptcRows.filter((row) => row.included).length;
  const scopeNote =
    activePtcCount === 0
      ? `<div class="ptc-scope-note" data-ptc-scope-note>Use the toggles below to include PTC options in the current price. PTC can be added to any project type.</div>`
      : "";

  $("#passThroughRows").innerHTML = `
    <div class="ptc-controls">
      ${Object.entries(rows)
        .map(([key, value]) => {
          const step = /markup|contingency/.test(key) ? "0.01" : "1";
          return `
            <label class="assumption-row">
              <span>${escapeHtml(labels[key] || key)}</span>
              <input type="number" min="0" step="${step}" data-pass-through="${escapeHtml(key)}" value="${escapeHtml(value)}" />
            </label>
          `;
        })
        .join("")}
    </div>
    <div class="ptc-options">
      <div class="ptc-options-head">
        <h3>PTC Options</h3>
        <span data-ptc-count>${activePtcCount} active / ${ptcRows.length} options</span>
      </div>
      ${scopeNote}
      <div class="ptc-option-list">
        ${ptcRows
          .map((row) => {
            return `
              <article class="ptc-option${row.included ? "" : " is-muted"}" data-ptc-row="${escapeHtml(row.name)}">
                <div>
                  <strong>${escapeHtml(ptcDisplayName(row.name))}</strong>
                  <span data-ptc-detail="${escapeHtml(row.name)}">${escapeHtml(row.basis)} · ${escapeHtml(row.quantity.label || row.unitType)}</span>
                </div>
                <label class="switch ptc-switch" title="Include ${escapeHtml(ptcDisplayName(row.name))}">
                  <input type="checkbox" data-ptc-include="${escapeHtml(row.name)}"${row.included ? " checked" : ""} aria-label="Include ${escapeHtml(ptcDisplayName(row.name))}" />
                  <span class="slider"></span>
                </label>
                <input type="number" min="0" step="100" data-ptc-rate="${escapeHtml(row.name)}" value="${escapeHtml(row.unitRate)}" aria-label="${escapeHtml(ptcDisplayName(row.name))} unit rate" />
                <b data-ptc-total="${escapeHtml(row.name)}">${money(row.total)}</b>
              </article>
            `;
          })
          .join("")}
      </div>
    </div>
  `;

  $$("[data-pass-through]").forEach((control) => {
    const handler = (event) => {
      const key = event.currentTarget.dataset.passThrough;
      app.state.assumptions.passThroughCost[key] = asNumber(event.currentTarget.value, 0);
      syncPtcDrivenChanges();
    };
    control.addEventListener("input", handler);
    control.addEventListener("change", handler);
  });

  $$("[data-ptc-rate]").forEach((control) => {
    const handler = (event) => {
      app.state.rates[event.currentTarget.dataset.ptcRate] = asNumber(event.currentTarget.value, 0);
      syncPtcDrivenChanges();
    };
    control.addEventListener("input", handler);
    control.addEventListener("change", handler);
  });

  $$("[data-ptc-include]").forEach((control) => {
    control.addEventListener("change", (event) => {
      app.state.ptcIncludes[event.currentTarget.dataset.ptcInclude] = event.currentTarget.checked;
      syncPtcDrivenChanges();
    });
  });
}

function syncPtcOptionTotals() {
  const ptcList = app.rows.filter((row) => row.bucket === "Pass Through Cost");
  const ptcRows = new Map(ptcList.map((row) => [row.name, row]));
  const activeCount = ptcList.filter((row) => row.included).length;
  const countCell = $("[data-ptc-count]");
  if (countCell) countCell.textContent = `${activeCount} active / ${ptcList.length} options`;
  const scopeNote = $("[data-ptc-scope-note]");
  if (scopeNote) scopeNote.classList.toggle("is-hidden", activeCount > 0);

  $$("[data-ptc-total]").forEach((cell) => {
    const row = ptcRows.get(cell.dataset.ptcTotal);
    if (row) cell.textContent = money(row.total);
  });

  $$("[data-ptc-detail]").forEach((cell) => {
    const row = ptcRows.get(cell.dataset.ptcDetail);
    if (row) cell.textContent = `${row.basis} · ${row.quantity.label || row.unitType}`;
  });

  $$("[data-ptc-row]").forEach((rowElement) => {
    const row = ptcRows.get(rowElement.dataset.ptcRow);
    if (row) rowElement.classList.toggle("is-muted", !row.included);
  });

  $$("[data-ptc-include]").forEach((control) => {
    const row = ptcRows.get(control.dataset.ptcInclude);
    if (row) control.checked = Boolean(row.included);
  });
}

function renderSimpleAssumption(selector, rows, group) {
  $(selector).innerHTML = Object.entries(rows)
    .map(([key, value]) => {
      return `
        <label class="assumption-row">
          <span>${escapeHtml(key)}</span>
          <input type="number" min="0" step="0.05" data-assumption-group="${group}" data-assumption-key="${escapeHtml(key)}" value="${escapeHtml(value)}" />
        </label>
      `;
    })
    .join("");

  $$(`[data-assumption-group="${group}"]`).forEach((control) => {
    onValueChange(control, (event) => {
      const groupKey = event.currentTarget.dataset.assumptionGroup;
      const key = event.currentTarget.dataset.assumptionKey;
      app.state.assumptions[groupKey][key] = asNumber(event.currentTarget.value, 1);
      refresh(false, { skipAssumptions: true });
    });
  });
}

function renderFollowAssumption() {
  $("#followRows").innerHTML = Object.entries(app.state.assumptions.followUp)
    .map(([key, row]) => {
      return `
        <label class="assumption-row follow-row">
          <span>${escapeHtml(key)}</span>
          <input type="number" min="0" step="0.05" data-follow="${escapeHtml(key)}" data-follow-field="multiplier" value="${escapeHtml(row.multiplier)}" />
          <input type="number" min="0" step="1" data-follow="${escapeHtml(key)}" data-follow-field="visitProxy" value="${escapeHtml(row.visitProxy)}" />
        </label>
      `;
    })
    .join("");

  $$("[data-follow]").forEach((control) => {
    onValueChange(control, (event) => {
      const key = event.currentTarget.dataset.follow;
      const field = event.currentTarget.dataset.followField;
      app.state.assumptions.followUp[key][field] = asNumber(event.currentTarget.value, field === "visitProxy" ? 1 : 1);
      refresh(false, { skipAssumptions: true });
    });
  });
}

function renderScopeQualifierAssumptions() {
  const optionalScope = app.state.assumptions.optionalScope || {};
  const rows = [
    {
      label: "EC Approval - Package Multiplier",
      group: "ecApproval",
      key: "packageMultiplier",
      step: "0.05",
      value: optionalScope.ecApproval?.packageMultiplier ?? 1,
    },
    {
      label: "EC Approval - Fee Multiplier",
      group: "ecApproval",
      key: "feeMultiplier",
      step: "0.05",
      value: optionalScope.ecApproval?.feeMultiplier ?? 1,
    },
    {
      label: "Publication Support - Additional Outputs",
      group: "publicationSupport",
      key: "additionalOutputs",
      step: "1",
      value: optionalScope.publicationSupport?.additionalOutputs ?? 0,
    },
    {
      label: "Publication Support - Review Multiplier",
      group: "publicationSupport",
      key: "reviewMultiplier",
      step: "0.05",
      value: optionalScope.publicationSupport?.reviewMultiplier ?? 1,
    },
    {
      label: "Post Study - Additional Months",
      group: "postStudyCompletion",
      key: "additionalMonths",
      step: "1",
      value: optionalScope.postStudyCompletion?.additionalMonths ?? 0,
    },
    {
      label: "Post Study - Closeout Multiplier",
      group: "postStudyCompletion",
      key: "closeoutMultiplier",
      step: "0.05",
      value: optionalScope.postStudyCompletion?.closeoutMultiplier ?? 1,
    },
  ];

  $("#scopeQualifierRows").innerHTML = rows
    .map((row) => {
      return `
        <label class="assumption-row scope-row">
          <span>${escapeHtml(row.label)}</span>
          <input
            type="number"
            min="0"
            step="${row.step}"
            data-scope-group="${escapeHtml(row.group)}"
            data-scope-key="${escapeHtml(row.key)}"
            value="${escapeHtml(row.value)}"
          />
        </label>
      `;
    })
    .join("");

  $$("[data-scope-group]").forEach((control) => {
    onValueChange(control, (event) => {
      const group = event.currentTarget.dataset.scopeGroup;
      const key = event.currentTarget.dataset.scopeKey;
      const isIntegerField = key === "additionalOutputs" || key === "additionalMonths";
      if (!app.state.assumptions.optionalScope[group]) {
        app.state.assumptions.optionalScope[group] = {};
      }
      app.state.assumptions.optionalScope[group][key] = asNumber(event.currentTarget.value, isIntegerField ? 0 : 1);
      refresh(false, { skipAssumptions: true });
    });
  });
}

function renderMasters() {
  $("#mappingList").innerHTML = Object.entries(app.data.projectComponents)
    .map(([projectType, components]) => {
      return `
        <article class="mapping-group">
          <h3>${escapeHtml(projectType)}</h3>
          <ul>${components.map((component) => `<li>${escapeHtml(component)}</li>`).join("")}</ul>
        </article>
      `;
    })
    .join("");

  $("#masterRows").innerHTML = Object.entries(app.data.components)
    .map(([name, component]) => {
      return `
        <tr>
          <td>${escapeHtml(name)}</td>
          <td>${bucketPill(component.bucket)}</td>
          <td>${escapeHtml(component.basis)}</td>
          <td>${escapeHtml(component.unit)}</td>
          <td>${naturePill(component.nature)}</td>
        </tr>
      `;
    })
    .join("");
}

function refresh(rebuildInputs = true, options = {}) {
  calculateRows();
  const summary = totals();
  if (rebuildInputs) renderInputs();
  else syncInputImpactCard();
  renderKpis(summary);
  renderBars(summary);
  renderComponents(summary);
  syncComponentsCollapse();
  if (!options.skipRates) renderRates();
  if (!options.skipFte) renderFtePage();
  if (!options.skipAssumptions) renderAssumptions();
  renderMasters();
  persist();
}

function activateTab(tabName, updateHash = true) {
  if (!$(`#tab-${tabName}`)) tabName = "home";
  if (!canAccessTab(tabName)) tabName = "home";
  $$(".tab").forEach((button) => button.classList.toggle("active", button.dataset.tab === tabName));
  $$(".tab-panel").forEach((panel) => panel.classList.remove("active"));
  $(`#tab-${tabName}`).classList.add("active");
  if (updateHash) history.replaceState(null, "", `#${tabName}`);
}

function wireTabs() {
  $$(".tab").forEach((tab) => {
    tab.addEventListener("click", () => {
      activateTab(tab.dataset.tab);
    });
  });

  window.addEventListener("hashchange", () => {
    activateTab(location.hash.replace("#", "") || "home", false);
  });

  $$("[data-go-tab]").forEach((button) => {
    button.addEventListener("click", () => {
      activateTab(button.dataset.goTab);
    });
  });

  const homeButton = $("#homeButton");
  if (homeButton) {
    homeButton.addEventListener("click", () => {
      activateTab("home");
    });
  }

  $("#toggleComponents").addEventListener("click", () => {
    app.state.ui.componentsCollapsed = !app.state.ui.componentsCollapsed;
    syncComponentsCollapse();
    persist();
  });

  $("#editAssumptions").addEventListener("click", () => {
    activateTab("assumptions");
    window.scrollTo({ top: 0, behavior: "smooth" });
  });

  $("#addFteRole").addEventListener("click", () => {
    app.state.fteRows.push({
      id: `custom-${Date.now()}`,
      role: "New Role",
      hourlyRate: 0,
      hours: 0,
    });
    renderFtePage();
    syncCommercialSummary();
    persist();
  });

  onValueChange($("#includeFteInTotal"), (event) => {
    app.state.includeFteInTotal = event.currentTarget.checked;
    syncCommercialSummary();
    persist();
  });
}

function wireInfoModal() {
  const modal = $("#pricingInfoModal");
  const openButton = $("#dashboardInfoButton");
  const closeButton = $("#pricingInfoClose");
  if (!modal || !openButton || !closeButton) return;

  const openModal = () => {
    modal.classList.remove("is-hidden");
    document.body.classList.add("modal-open");
    closeButton.focus();
  };

  const closeModal = () => {
    modal.classList.add("is-hidden");
    document.body.classList.remove("modal-open");
    openButton.focus();
  };

  openButton.addEventListener("click", openModal);
  closeButton.addEventListener("click", closeModal);
  modal.addEventListener("click", (event) => {
    if (event.target === modal) closeModal();
  });
  window.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && !modal.classList.contains("is-hidden")) closeModal();
  });
}

function wireLogin() {
  $("#loginForm").addEventListener("submit", (event) => {
    event.preventDefault();
    const userId = $("#loginUserId").value.trim();
    const password = $("#loginPassword").value;
    const error = $("#loginError");
    let role = null;

    if (userId === LOGIN_CREDENTIALS.admin.userId && password === LOGIN_CREDENTIALS.admin.password) {
      role = "admin";
    } else if (userId === LOGIN_CREDENTIALS.member.userId && password === LOGIN_CREDENTIALS.member.password) {
      role = "member";
    }

    if (!role) {
      error.classList.remove("is-hidden");
      return;
    }

    error.classList.add("is-hidden");
    localStorage.setItem("priceDeskLYSession", JSON.stringify({ role, userId }));
    renderRoleAccess();
    showApp();
    activateTab(location.hash.replace("#", "") || "home", false);
  });

  $("#logoutButton").addEventListener("click", () => {
    localStorage.removeItem("priceDeskLYSession");
    history.replaceState(null, "", "#home");
    $("#loginUserId").value = "";
    $("#loginPassword").value = "";
    $("#loginError").classList.add("is-hidden");
    showLogin();
  });
}

async function init() {
  const response = await fetch("model_data.json?v=20260421-9");
  app.data = await response.json();
  app.state = hydrateFromStorage(cloneDefaults(app.data));
  wireLogin();
  wireTabs();
  wireInfoModal();
  $("#resetModel").addEventListener("click", () => {
    localStorage.removeItem("rwePricingModelState");
    app.state = cloneDefaults(app.data);
    refresh();
  });
  refresh();
  renderRoleAccess();
  activateTab(location.hash.replace("#", "") || "home", false);
  if (isSignedIn()) {
    showApp();
  } else {
    showLogin();
  }
}

init().catch((error) => {
  document.body.innerHTML = `<main class="layout"><section class="inputs-panel"><h1>Model failed to load</h1><p>${escapeHtml(error.message)}</p></section></main>`;
});
