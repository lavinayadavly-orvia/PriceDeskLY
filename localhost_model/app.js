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
  "Data Cost": 2,
  Conduct: 3,
  "Pass Through Cost": 4,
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
];

const COMMERCIAL_MARGIN_VERSION = 2;

const PROJECT_INPUT_DEFAULTS = {
  "Hospital Program": {
    sites: 20,
    patients: 0,
    months: 12,
    forms: 1,
    pagesPerForm: 5,
    fieldsPerPage: 10,
    outputs: 20,
    reviewRounds: 1,
    complexity: "Medium",
    followUp: "Medium",
    trainingRounds: 1,
    ecApprovalNeeded: true,
    publicationSupportNeeded: true,
    postStudyCompletionSupportNeeded: false,
    dataCostBasis: "Per Record",
  },
};

const PROJECT_INPUT_LABELS = {
  "Hospital Program": {
    sites: "Number of Hospitals",
    patients: "Patients / Records Volume",
    months: "Program Duration (Months)",
    forms: "CRF / eCRF Forms",
    pagesPerForm: "Avg Pages per CRF / eCRF",
    fieldsPerPage: "Avg Fields per Page",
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
  return (Array.isArray(rows) ? rows : DEFAULT_FTE_ROWS)
    .filter((row) => {
      const role = String(row?.role || "").trim().toLowerCase();
      return row?.id !== "qa-reviewer" && role !== "quality reviewer";
    })
    .map((row, index) => ({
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
    commercialMarginVersion: COMMERCIAL_MARGIN_VERSION,
    manualIncludes,
    ptcIncludes: {},
    componentIncludeOverrides: {},
    componentMarginOverrides: {},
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
    const savedCommercialMarginVersion = asNumber(parsed.commercialMarginVersion, 1);
    const legacyDataCostKey = "Pass Through Cost - Data Cost";
    const standaloneDataCostKey = "Data Cost";
    const migratedRates = { ...(parsed.rates || {}) };
    if (Object.prototype.hasOwnProperty.call(migratedRates, legacyDataCostKey) && !Object.prototype.hasOwnProperty.call(migratedRates, standaloneDataCostKey)) {
      migratedRates[standaloneDataCostKey] = migratedRates[legacyDataCostKey];
    }
    const migratedMarginOverrides = { ...(parsed.componentMarginOverrides || {}) };
    if (Object.prototype.hasOwnProperty.call(migratedMarginOverrides, legacyDataCostKey) && !Object.prototype.hasOwnProperty.call(migratedMarginOverrides, standaloneDataCostKey)) {
      migratedMarginOverrides[standaloneDataCostKey] = migratedMarginOverrides[legacyDataCostKey];
    }
    const migratedPtcIncludes = { ...(parsed.ptcIncludes || {}) };
    const migratedComponentIncludeOverrides = {
      ...(parsed.componentIncludeOverrides || Object.fromEntries(Object.entries(parsed.manualIncludes || {}).filter(([, value]) => value === true))),
    };
    if (Object.prototype.hasOwnProperty.call(migratedPtcIncludes, legacyDataCostKey) && !Object.prototype.hasOwnProperty.call(migratedComponentIncludeOverrides, standaloneDataCostKey)) {
      migratedComponentIncludeOverrides[standaloneDataCostKey] = Boolean(migratedPtcIncludes[legacyDataCostKey]);
      delete migratedPtcIncludes[legacyDataCostKey];
    }
    const savedCommercialMargin = parsed.assumptions?.commercialMargin || {};
    const migratedCommercialMargin =
      savedCommercialMarginVersion >= COMMERCIAL_MARGIN_VERSION
        ? {
            fixed: asNumber(savedCommercialMargin.fixed, defaultState.assumptions.commercialMargin.fixed),
            variable: asNumber(savedCommercialMargin.variable, defaultState.assumptions.commercialMargin.variable),
          }
        : {
            fixed: defaultState.assumptions.commercialMargin.fixed,
            variable: defaultState.assumptions.commercialMargin.variable,
          };
    const migratedAssumptions = {
      ...(parsed.assumptions || {}),
      commercialMargin: migratedCommercialMargin,
    };
    const hydratedInputs = { ...defaultState.inputs, ...(parsed.inputs || {}) };
    if (!app.data.projectTypes.includes(hydratedInputs.projectType)) {
      hydratedInputs.projectType = defaultState.inputs.projectType;
    }
    if (!Object.prototype.hasOwnProperty.call(parsed.inputs || {}, "dataCostBasis")) {
      hydratedInputs.dataCostBasis = hydratedInputs.projectType === "Hospital Program" ? "Per Record" : "Per Patient";
    }
    return {
      ...defaultState,
      ...parsed,
      commercialMarginVersion: COMMERCIAL_MARGIN_VERSION,
      inputs: hydratedInputs,
      rates: { ...defaultState.rates, ...migratedRates },
      assumptions: hydrateAssumptions(defaultState.assumptions, migratedAssumptions),
      manualIncludes: { ...defaultState.manualIncludes, ...(parsed.manualIncludes || {}) },
      ptcIncludes: { ...defaultState.ptcIncludes, ...migratedPtcIncludes },
      componentIncludeOverrides: { ...defaultState.componentIncludeOverrides, ...migratedComponentIncludeOverrides },
      componentMarginOverrides: { ...defaultState.componentMarginOverrides, ...migratedMarginOverrides },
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

function currentProjectMappedComponents() {
  return app.data.projectComponents[app.state.inputs.projectType] || [];
}

function isDataCostComponent(name) {
  return name === "Data Cost" || app.data.components[name]?.bucket === "Data Cost";
}

function isRelevantForCurrentProject(name, options = {}) {
  const { includePtc = true, includeDataCost = true } = options;
  if (includeDataCost && isDataCostComponent(name)) return true;
  if (includePtc && isPtcComponent(name)) return true;
  return currentProjectMappedComponents().includes(name);
}

function visibleComponentRows(rows = app.rows) {
  return rows.filter((row) => isRelevantForCurrentProject(row.name, { includePtc: false, includeDataCost: true }));
}

function visibleRateEntries() {
  return Object.entries(app.data.components).filter(([name]) => isRelevantForCurrentProject(name, { includePtc: true, includeDataCost: true }));
}

function isPtcComponent(name) {
  return app.data.components[name]?.bucket === "Pass Through Cost";
}

const PTC_DUPLICATE_RULES = {
  "Pass Through Cost - Site Support": [/Site Staff Support/i, /Record Retrieval/i],
  "Pass Through Cost - EC Fee": [/Ethics Committee Fees/i],
  "Pass Through Cost - Site Overheads": [/Site Start-up and Administrative Fees/i],
};

function ptcDuplicateConflicts(name, rows) {
  const patterns = PTC_DUPLICATE_RULES[name] || [];
  if (!patterns.length) return [];
  return rows.filter((row) => row.included && row.bucket !== "Pass Through Cost" && patterns.some((pattern) => pattern.test(row.name)));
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
  if (!isRelevantForCurrentProject(name, { includePtc: true, includeDataCost: true })) {
    return false;
  }

  if (isPtcComponent(name)) {
    if (Object.prototype.hasOwnProperty.call(app.state.ptcIncludes || {}, name)) {
      return Boolean(app.state.ptcIncludes[name]);
    }
    return isDefaultIncluded(name);
  }

  if (Object.prototype.hasOwnProperty.call(app.state.componentIncludeOverrides || {}, name)) {
    return Boolean(app.state.componentIncludeOverrides[name]);
  }

  return app.state.inputs.useProjectTypeComponents ? isDefaultIncluded(name) : false;
}

function formSizingProfile() {
  const input = app.state.inputs;
  const formSizing = app.state.assumptions.formSizing || {};
  const baselinePages = asNumber(formSizing.baselinePagesPerForm, 5);
  const upliftPerAdditionalPage = asNumber(formSizing.upliftPerAdditionalPage, 0) / 100;
  const baselineFields = asNumber(formSizing.baselineFieldsPerPage, 10);
  const upliftPerAdditional10Fields = asNumber(formSizing.upliftPerAdditional10Fields, 0) / 100;
  const pagesPerForm = asNumber(input.pagesPerForm, baselinePages);
  const fieldsPerPage = asNumber(input.fieldsPerPage, baselineFields);
  const pageFactor = 1 + (pagesPerForm - baselinePages) * upliftPerAdditionalPage;
  const fieldFactor = 1 + ((fieldsPerPage - baselineFields) / 10) * upliftPerAdditional10Fields;
  const multiplier = Math.max(0.25, pageFactor * fieldFactor);
  return {
    pagesPerForm,
    fieldsPerPage,
    baselinePages,
    baselineFields,
    multiplier,
  };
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
  const formSizing = formSizingProfile();
  const postStudyMonths = input.postStudyCompletionSupportNeeded
    ? asNumber(postStudyCompletion.additionalMonths, 0)
    : 0;
  const publicationOutputs =
    input.publicationSupportNeeded && isPublicationOutputComponent(name)
      ? asNumber(publicationSupport.additionalOutputs, 0)
      : 0;

  if (basis === "Fixed") return { value: 1, label: "1 project" };
  if (basis === "Per Site") return { value: input.sites, label: `${input.sites} ${siteLabel}` };
  if (name === "Data Cost" || component.bucket === "Data Cost") {
    return { value: input.patients, label: `${input.patients} ${dataCostUnitLabel()}` };
  }
  if (basis === "Per Patient") return { value: input.patients, label: `${input.patients} ${patientLabel}` };
  if (basis === "Per Month") {
    const months = input.months + (isPostStudyMonthComponent(name) ? postStudyMonths : 0);
    return {
      value: months,
      label: postStudyMonths > 0 && isPostStudyMonthComponent(name) ? `${months} months incl. closeout` : `${months} months`,
    };
  }
  if (basis === "Per Form") {
    return {
      value: input.forms * formSizing.multiplier,
      label: `${input.forms} ${formLabel} x ${formSizing.multiplier.toFixed(2)} sizing factor (${formSizing.pagesPerForm} pages/form, ${formSizing.fieldsPerPage} fields/page)`,
    };
  }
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

function bucketMarginFor(bucket) {
  const margins = app.state.assumptions.commercialMargin || {};
  if (bucket === "Pass Through Cost") return 0;
  if (bucket === "Data Cost") return asNumber(margins.variable, 0);
  return asNumber(margins.fixed, 0);
}

function marginTypeForComponent(component) {
  if (component.bucket === "Pass Through Cost") return "PTC";
  if (component.bucket === "Data Cost") return "Variable";
  return "Fixed";
}

function isMarginEligibleComponent(component) {
  return component.bucket !== "Pass Through Cost";
}

function componentMarginFor(name, component) {
  if (!isMarginEligibleComponent(component)) return 0;
  if (Object.prototype.hasOwnProperty.call(app.state.componentMarginOverrides || {}, name)) {
    return asNumber(app.state.componentMarginOverrides[name], bucketMarginFor(component.bucket));
  }
  return bucketMarginFor(component.bucket);
}

function calculateRows() {
  const rows = Object.entries(app.data.components).map(([name, component]) => {
    const quantity = quantityFor(name, component);
    const multiplier = multiplierFor(name, component);
    const unitRate = Number(app.state.rates[name] || 0);
    const included = isIncluded(name);
    const baseCost = included ? quantity.value * unitRate * multiplier : 0;
    const marginPct = componentMarginFor(name, component);
    const profit = included ? baseCost * marginPct : 0;
    const total = baseCost + profit;

    return {
      name,
      bucket: component.bucket,
      basis: displayBasisLabel(name, component),
      unitType: component.unit,
      nature: component.nature,
      discount: component.discount,
      costCategory: component.costCategory || "",
      quantity,
      unitRate,
      multiplier,
      baseCost,
      marginPct,
      profit,
      included,
      total,
      duplicateConflicts: [],
    };
  });

  const selectedNonPtcRows = rows.filter((row) => row.included && row.bucket !== "Pass Through Cost");
  rows.forEach((row) => {
    if (row.bucket !== "Pass Through Cost") return;
    const conflicts = ptcDuplicateConflicts(row.name, selectedNonPtcRows);
    if (!conflicts.length) return;
    row.duplicateConflicts = conflicts.map((conflict) => conflict.name);
    row.included = false;
    row.baseCost = 0;
    row.profit = 0;
    row.total = 0;
  });

  app.rows = rows;
}

function totals() {
  const selected = app.rows.filter((row) => row.included);
  const byBucket = {
    Setup: 0,
    "Hard External Costs": 0,
    Conduct: 0,
    "Pass Through Cost": 0,
    "Data Cost": 0,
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
      "Data Cost": { value: 0, rows: [] },
      "FTE Workforce": { value: 0, rows: [] },
    },
    External: {
      Setup: { value: 0, rows: [] },
      Conduct: { value: 0, rows: [] },
      "Hard External Costs": { value: 0, rows: [] },
      "Data Cost": { value: 0, rows: [] },
      "FTE Workforce": { value: 0, rows: [] },
    },
  };
  const ptcBreakdown = {};

  selected.forEach((row) => {
    byBucket[row.bucket] = (byBucket[row.bucket] || 0) + row.total;
    if (row.bucket === "Pass Through Cost") {
      const key = ptcDisplayName(row.name);
      ptcBreakdown[key] ||= { value: 0, rows: [] };
      ptcBreakdown[key].value += row.total;
      ptcBreakdown[key].rows.push(row);
      return;
    }
    byNature[row.nature] = (byNature[row.nature] || 0) + row.total;
    const breakdownGroup = natureBucketBreakdown[row.nature]?.[row.bucket];
    if (breakdownGroup) {
      breakdownGroup.value += row.total;
      breakdownGroup.rows.push(row);
    }
  });
  const dataCost = selected.reduce((sum, row) => sum + (row.costCategory === "Data Cost" ? row.total : 0), 0);
  const componentProfit = selected.reduce((sum, row) => sum + row.profit, 0);
  const marginEligibleBaseCost = selected.reduce((sum, row) => sum + (isMarginEligibleComponent({ bucket: row.bucket, nature: row.nature }) ? row.baseCost : 0), 0);

  const fte = fteSummary();
  const includedFteCost = app.state.includeFteInTotal ? fte.commercialTotal : 0;
  byBucket.Conduct += includedFteCost;
  byNature.Internal += includedFteCost;
  if (includedFteCost > 0) {
    natureBucketBreakdown.Internal["FTE Workforce"].value += includedFteCost;
    natureBucketBreakdown.Internal["FTE Workforce"].rows = fte.rows
      .filter((row) => row.commercialCost > 0)
      .map((row) => ({ name: row.role, total: row.commercialCost }));
  }

  const splitTotals = {
    Internal: byNature.Internal || 0,
    External: byNature.External || 0,
    PTC: byBucket["Pass Through Cost"] || 0,
  };

  return {
    selected,
    byBucket,
    byNature,
    natureBucketBreakdown,
    ptcBreakdown,
    splitTotals,
    fteCost: includedFteCost,
    profit: componentProfit + (app.state.includeFteInTotal ? fte.profitValue : 0),
    marginEligibleBase: marginEligibleBaseCost + (app.state.includeFteInTotal ? fte.totalCost : 0),
    blendedMarginPct:
      marginEligibleBaseCost + (app.state.includeFteInTotal ? fte.totalCost : 0) > 0
        ? (componentProfit + (app.state.includeFteInTotal ? fte.profitValue : 0)) /
          (marginEligibleBaseCost + (app.state.includeFteInTotal ? fte.totalCost : 0))
        : 0,
    dataCost,
    fixedOnly: (byBucket.Setup || 0) + (byBucket["Hard External Costs"] || 0) + (byBucket.Conduct || 0),
    grand: Object.values(byBucket).reduce((sum, value) => sum + value, 0),
  };
}

function calculateFteRows() {
  const marginPct = bucketMarginFor("Conduct");
  return app.state.fteRows.map((row) => {
    const hourlyRate = asNumber(row.hourlyRate, 0);
    const hours = asNumber(row.hours, 0);
    const cost = hourlyRate * hours;
    const profit = cost * marginPct;
    return {
      ...row,
      hourlyRate,
      hours,
      cost,
      profit,
      commercialCost: cost + profit,
    };
  });
}

function fteSummary() {
  const rows = calculateFteRows();
  const totalHours = rows.reduce((sum, row) => sum + row.hours, 0);
  const totalCost = rows.reduce((sum, row) => sum + row.cost, 0);
  const profitValue = rows.reduce((sum, row) => sum + row.profit, 0);
  const commercialTotal = rows.reduce((sum, row) => sum + row.commercialCost, 0);
  const marginPct = bucketMarginFor("Conduct");
  return {
    rows,
    totalHours,
    totalCost,
    profitValue,
    commercialTotal,
    marginPct,
    blendedRate: totalHours > 0 ? totalCost / totalHours : 0,
  };
}

function scopeModeLabel(useProjectTypeComponents) {
  return useProjectTypeComponents ? "Standard scope" : "Custom scope";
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

    const includeDiff = Number(b.included) - Number(a.included);
    if (includeDiff !== 0) return includeDiff;

    const bucketDiff = (BUCKET_ORDER[a.bucket] ?? 9) - (BUCKET_ORDER[b.bucket] ?? 9);
    if (bucketDiff !== 0) return bucketDiff;

    const mappedA = mapped.indexOf(a.name);
    const mappedB = mapped.indexOf(b.name);
    const indexA = mappedA >= 0 ? mappedA : 1000 + masterNames.indexOf(a.name);
    const indexB = mappedB >= 0 ? mappedB : 1000 + masterNames.indexOf(b.name);
    return indexA - indexB;
  });
}

function sortForScopeControls(rows) {
  const mapped = app.data.projectComponents[app.state.inputs.projectType] || [];
  const masterNames = Object.keys(app.data.components);
  return [...rows].sort((a, b) => {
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
  $("#scopeMode").textContent = scopeModeLabel(input.useProjectTypeComponents);
  $("#inputGrid").innerHTML = `
    <label class="field">
      <span>Project Type</span>
      <select data-input="projectType">${optionList(app.data.projectTypes, input.projectType)}</select>
    </label>
    ${numberField("sites", labels.sites || "Number of Sites", input.sites)}
    ${numberField("patients", labels.patients || "Number of Patients", input.patients)}
    ${selectField(
      "dataCostBasis",
      "Data Cost Basis",
      ["Per Patient", "Per Record"],
      input.dataCostBasis || "Per Patient",
      "Sets the quantity unit for Data Cost only.",
    )}
    ${numberField("months", labels.months || "Study Duration (Months)", input.months)}
    ${numberField(
      "forms",
      labels.forms || "Number of Forms",
      input.forms,
      0,
      100000,
      "Form pricing scales with average pages and fields.",
    )}
    ${numberField("pagesPerForm", labels.pagesPerForm || "Avg Pages per Form", input.pagesPerForm, 1, 500)}
    ${numberField("fieldsPerPage", labels.fieldsPerPage || "Avg Fields per Page", input.fieldsPerPage, 1, 500)}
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
    <section class="scope-mode-card" aria-label="Component scope mode">
      <div class="scope-mode-copy">
        <span>Component Scope Mode</span>
        <small class="field-help">
          Standard scope loads the default project component set. Custom scope lets you curate the mix line by line.
        </small>
      </div>
      <div class="scope-mode-segment" role="tablist" aria-label="Component scope mode">
        <button
          class="scope-mode-option${input.useProjectTypeComponents ? " active" : ""}"
          type="button"
          data-scope-choice="auto"
          aria-pressed="${input.useProjectTypeComponents}"
        >
          <strong>Standard scope</strong>
          <small>Use project-type defaults</small>
        </button>
        <button
          class="scope-mode-option${input.useProjectTypeComponents ? "" : " active"}"
          type="button"
          data-scope-choice="manual"
          aria-pressed="${!input.useProjectTypeComponents}"
        >
          <strong>Custom scope</strong>
          <small>Build a line-by-line mix</small>
        </button>
      </div>
    </section>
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
      if (key === "projectType") {
        app.state.componentIncludeOverrides = {};
        app.state.ptcIncludes = {};
        app.state.ui.componentBucketFocus = "All";
      }
      if (key === "projectType") {
        if (PROJECT_INPUT_DEFAULTS[app.state.inputs.projectType]) {
          Object.assign(app.state.inputs, PROJECT_INPUT_DEFAULTS[app.state.inputs.projectType]);
        } else {
          app.state.inputs.dataCostBasis = "Per Patient";
        }
      }
      $("#scopeMode").textContent = scopeModeLabel(app.state.inputs.useProjectTypeComponents);
      refresh(
        key === "projectType" ||
          key === "ecApprovalNeeded" ||
          key === "publicationSupportNeeded" ||
          key === "postStudyCompletionSupportNeeded",
      );
    });
  });

  $$("[data-scope-choice]").forEach((button) => {
    button.addEventListener("click", (event) => {
      const nextAuto = event.currentTarget.dataset.scopeChoice === "auto";
      if (app.state.inputs.useProjectTypeComponents === nextAuto) return;

      if (!nextAuto) {
        app.state.componentIncludeOverrides = Object.fromEntries(
          app.rows
            .filter((row) => !isPtcComponent(row.name) && row.included)
            .map((row) => [row.name, true]),
        );
      }

      app.state.inputs.useProjectTypeComponents = nextAuto;
      $("#scopeMode").textContent = scopeModeLabel(nextAuto);
      refresh(false);
    });
  });
}

function multiplierLabel(value) {
  return `${asNumber(value, 0).toFixed(2)}x`;
}

function marginLabel(value) {
  return `${(asNumber(value, 0) * 100).toFixed(1)}%`;
}

function scopeEffectCards() {
  const input = app.state.inputs;
  const optionalScope = app.state.assumptions.optionalScope || {};
  const ecApproval = optionalScope.ecApproval || {};
  const publicationSupport = optionalScope.publicationSupport || {};
  const postStudyCompletion = optionalScope.postStudyCompletion || {};
  const formSizing = formSizingProfile();
  const summary = totals();
  const nonPtcIncluded = app.rows.filter((row) => row.included && !isPtcComponent(row.name)).length;
  const ptcIncluded = app.rows.filter((row) => row.included && isPtcComponent(row.name)).length;
  const margins = app.state.assumptions.commercialMargin || {};
  const complexityMultiplier = app.state.assumptions.complexity?.[input.complexity] || 1;
  const followUpMultiplier = app.state.assumptions.followUp?.[input.followUp]?.multiplier || 1;
  const trainingMultiplier = app.state.assumptions.training?.[String(input.trainingRounds)] || 1;
  const reviewMultiplier = app.state.assumptions.review?.[String(input.reviewRounds)] || 1;
  const riskMultiplier = app.state.assumptions.risk || 1;

  return [
    {
      label: 'Scope stack',
      value: scopeModeLabel(input.useProjectTypeComponents),
      detail: `${nonPtcIncluded} standard component(s) included${ptcIncluded ? ` · ${ptcIncluded} PTC option(s) active` : ''}`,
    },
    {
      label: 'Execution multipliers',
      value: `Complexity ${multiplierLabel(complexityMultiplier)} · Follow-up ${multiplierLabel(followUpMultiplier)}`,
      detail: `Training ${multiplierLabel(trainingMultiplier)} · Review ${multiplierLabel(reviewMultiplier)} · Risk ${multiplierLabel(riskMultiplier)}`,
    },
    {
      label: 'Form sizing',
      value: `${input.forms} form(s) · ${formSizing.pagesPerForm} page(s)/form · ${formSizing.fieldsPerPage} field(s)/page`,
      detail: `Per Form pricing uses a ${multiplierLabel(formSizing.multiplier)} sizing factor from the form sizing assumptions.`,
    },
    {
      label: 'Optional scope',
      value: `EC ${yesNo(input.ecApprovalNeeded)} · Publication ${yesNo(input.publicationSupportNeeded)} · Post-study ${yesNo(input.postStudyCompletionSupportNeeded)}`,
      detail: `EC package ${multiplierLabel(ecApproval.packageMultiplier || 1)} / fee ${multiplierLabel(ecApproval.feeMultiplier || 1)} · Publication +${asNumber(publicationSupport.additionalOutputs, 0)} output(s), review ${multiplierLabel(publicationSupport.reviewMultiplier || 1)} · Post-study +${asNumber(postStudyCompletion.additionalMonths, 0)} month(s), closeout ${multiplierLabel(postStudyCompletion.closeoutMultiplier || 1)}`,
    },
    {
      label: 'Data cost basis',
      value: `${dataCostBasis()} · ${input.patients} ${dataCostUnitLabel()}`,
      detail: `Data Cost uses the shared volume input with the editable ${dataCostBasis().toLowerCase()} rate in the Rate Card.`,
    },
    {
      label: 'Profitability',
      value: `Base cost + profit margin = ${money(summary.profit)} profit`,
      detail: `Fixed ${marginLabel(margins.fixed)} · Variable ${marginLabel(margins.variable)} · PTC ${marginLabel(0)}`,
    },
  ];
}

function scopeEffectMarkup() {
  return scopeEffectCards()
    .map(
      (card) => `
        <article class="input-impact-item">
          <span>${escapeHtml(card.label)}</span>
          <b>${escapeHtml(card.value)}</b>
          <p>${escapeHtml(card.detail)}</p>
        </article>`,
    )
    .join("");
}

function syncInputImpactCard() {
  const root = $("#inputScopeEffects");
  if (!root) return;
  root.innerHTML = scopeEffectMarkup();
}

function numberField(key, label, value, min = 0, max = 100000, help = "") {
  return `
    <label class="field">
      <span>${escapeHtml(label)}</span>
      ${help ? `<small class="field-help">${escapeHtml(help)}</small>` : ""}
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

function selectField(key, label, values, selected, help = "") {
  return `
    <label class="field">
      <span>${escapeHtml(label)}</span>
      ${help ? `<small class="field-help">${escapeHtml(help)}</small>` : ""}
      <select data-input="${key}">${optionList(values, selected)}</select>
    </label>
  `;
}

function dataCostBasis() {
  return app.state.inputs.dataCostBasis === "Per Record" ? "Per Record" : "Per Patient";
}

function dataCostUnitLabel() {
  return dataCostBasis() === "Per Record" ? "records" : "patients";
}

function displayBasisLabel(name, component) {
  if (name === "Data Cost" || component.bucket === "Data Cost") return dataCostBasis();
  return component.basis;
}

function renderKpis(summary) {
  const setText = (selector, value) => {
    const node = $(selector);
    if (node) node.textContent = value;
  };

  setText("#grandTotal", money(summary.grand));
  setText("#fixedOnlyTotal", money(summary.fixedOnly || 0));
  setText("#setupTotal", money(summary.byBucket.Setup || 0));
  setText("#externalBucketTotal", money(summary.byBucket["Hard External Costs"] || 0));
  setText("#conductTotal", money(summary.byBucket.Conduct || 0));
  setText("#fteTopTotal", money(summary.fteCost || 0));
  setText("#ptcTotal", money(summary.byBucket["Pass Through Cost"] || 0));
  setText("#dataCostTotal", money(summary.dataCost || 0));
  setText("#profitMarginTotal", money(summary.profit || 0));
  setText("#profitMarginLogic", `Fixed ${marginLabel(app.state.assumptions.commercialMargin?.fixed)} · Variable ${marginLabel(app.state.assumptions.commercialMargin?.variable)}`);
  setText("#internalTotal", money(summary.splitTotals.Internal || 0));
  setText("#externalNatureTotal", money(summary.splitTotals.External || 0));
  setText("#externalBucketLogic", "Included in Fixed");
  setText("#externalNatureLogic", "Hidden legacy split");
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

  const selected = [...visibleComponentRows(summary.selected)].sort((a, b) => b.total - a.total).slice(0, 15);
  const maxComponent = Math.max(...selected.map((row) => row.total), 1);
  $("#componentBars").innerHTML = selected.length
    ? selected.map((row) => barRow(row.name, row.total, pct(row.total, maxComponent))).join("")
    : `<p class="empty">No components selected.</p>`;

  const fixed = summary.fixedOnly || 0;
  const ptc = summary.splitTotals.PTC || 0;
  const externalVariable = Math.max(0, (summary.splitTotals.External || 0) - (summary.byBucket["Hard External Costs"] || 0));
  const grand = Math.max(fixed + externalVariable + ptc, 1);
  const fixedDegrees = (fixed / grand) * 360;
  const variableDegrees = ((fixed + externalVariable) / grand) * 360;
  $("#splitDonut").style.background = `conic-gradient(var(--green) 0deg ${fixedDegrees}deg, var(--amber) ${fixedDegrees}deg ${variableDegrees}deg, var(--ptc) ${variableDegrees}deg 360deg)`;
  $("#splitCenterTotal").textContent = money(fixed + externalVariable + ptc);
  $("#splitLegend").innerHTML = `
    ${legendRow("Fixed", fixed, "var(--green)")}
    ${legendRow("External Variable", externalVariable, "var(--amber)")}
    ${legendRow("PTC", ptc, "var(--ptc)")}
  `;
  renderHomeMixSummary(fixed, externalVariable, ptc, fixed + externalVariable + ptc);
  renderHomeScopeTables(summary);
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

function renderHomeMixSummary(fixed, externalVariable, ptc, total) {
  const root = $("#homeMixSummary");
  if (!root) return;

  const entries = [
    {
      label: "Fixed",
      value: fixed,
      tone: "fixed",
      detail: "Setup, fixed external, and conduct",
    },
    {
      label: "External Variable",
      value: externalVariable,
      tone: "variable",
      detail: "Usage-led external cost",
    },
    {
      label: "PTC",
      value: ptc,
      tone: "ptc",
      detail: "Bill-backed pass-through items",
    },
  ];

  root.innerHTML = `
    <div class="mix-summary-intro">
      <span>Composition</span>
      <strong>Commercial split</strong>
      <p>Home keeps the topline commercial structure visible. Line-item logic lives in Calculation.</p>
    </div>
    <div class="mix-summary-list">
      ${entries
        .map((entry) => `
          <article class="mix-summary-item ${entry.tone}">
            <div class="mix-summary-head">
              <span>${escapeHtml(entry.label)}</span>
              <b>${Math.round(pct(entry.value, total))}%</b>
            </div>
            <strong>${money(entry.value)}</strong>
            <p>${escapeHtml(entry.detail)}</p>
          </article>
        `)
        .join("")}
    </div>
  `;
}

function renderHomeScopeTables(summary) {
  const root = $("#homeScopeTables");
  if (!root) return;

  const orderedRows = sortForScopeControls(app.rows);
  const mappedNames = new Set(currentProjectMappedComponents());
  const fixedRows = orderedRows.filter(
    (row) => row.bucket !== "Pass Through Cost" && row.bucket !== "Data Cost" && mappedNames.has(row.name),
  );
  const externalVariableRows = orderedRows.filter((row) => row.bucket === "Data Cost");
  const ptcRows = orderedRows.filter((row) => row.bucket === "Pass Through Cost");

  root.innerHTML = `
    <div class="home-scope-head">
      <div>
        <h3>Scope Controls</h3>
        <p>Use include and exclude toggles here to test the live commercial mix without opening Calculation.</p>
      </div>
    </div>
    <div class="home-scope-grid">
      ${homeScopeCard("Fixed", "Core scoped components", "fixed", fixedRows, fixedRows.reduce((sum, row) => sum + row.total, 0))}
      ${homeScopeCard("Ext", "Usage-led external cost", "variable", externalVariableRows, externalVariableRows.reduce((sum, row) => sum + row.total, 0))}
      ${homeScopeCard("PTC", "Bill-backed pass-through items", "ptc", ptcRows, ptcRows.reduce((sum, row) => sum + row.total, 0))}
    </div>
  `;

  $$("[data-home-include]").forEach((control) => {
    control.addEventListener("change", (event) => {
      const name = event.currentTarget.dataset.homeInclude;
      if (isPtcComponent(name)) {
        app.state.ptcIncludes[name] = event.currentTarget.checked;
      } else {
        app.state.componentIncludeOverrides[name] = event.currentTarget.checked;
      }
      refresh(false);
    });
  });
}

function homeScopeCard(title, subtitle, tone, rows, total) {
  return `
    <article class="home-scope-card ${tone}">
      <div class="home-scope-card-head">
        <div class="home-scope-card-title">
          <strong>${escapeHtml(title)}</strong>
          <small>${escapeHtml(subtitle)}</small>
        </div>
        <div class="home-scope-card-meta">
          <span>${rows.length} items</span>
          <b>${money(total)}</b>
        </div>
      </div>
      ${
        rows.length
          ? `
            <div class="home-scope-table-wrap">
              <table class="home-scope-table">
                <thead>
                  <tr>
                    <th>In</th>
                    <th>Component</th>
                    <th>Unit Rate</th>
                    <th>Total</th>
                  </tr>
                </thead>
                <tbody>
                  ${rows.map((row) => homeScopeRow(row)).join("")}
                </tbody>
              </table>
            </div>
          `
          : `<p class="home-scope-empty">No components available for this project type.</p>`
      }
    </article>
  `;
}

function homeScopeRow(row) {
  const lockedByDuplicate = row.bucket === "Pass Through Cost" && row.duplicateConflicts?.length > 0;
  const detail = `${row.basis} · ${row.quantity.label || row.unitType}`;
  const duplicateNote = lockedByDuplicate
    ? `<small class="home-scope-note">Covered in Components: ${escapeHtml(row.duplicateConflicts.join(", "))}</small>`
    : "";
  const nameLabel = row.bucket === "Pass Through Cost" ? ptcDisplayName(row.name) : row.name;

  return `
    <tr class="${row.included ? "" : "home-scope-row-muted"}${lockedByDuplicate ? " home-scope-row-locked" : ""}">
      <td class="include-cell">
        <input
          type="checkbox"
          data-home-include="${escapeHtml(row.name)}"
          ${row.included ? "checked" : ""}
          ${lockedByDuplicate ? "disabled" : ""}
          aria-label="Include ${escapeHtml(nameLabel)}"
        />
      </td>
      <td class="home-scope-component">
        <strong>${escapeHtml(nameLabel)}</strong>
        <span>${escapeHtml(detail)}</span>
        ${duplicateNote}
      </td>
      <td class="money">${money(row.unitRate)}</td>
      <td class="money">${money(row.total)}</td>
    </tr>
  `;
}


function renderSplitBreakdown(summary) {
  const breakdownRoot = $("#splitBreakdown");
  if (!breakdownRoot) return;

  const fixedSections = buildFixedBreakdownSections(summary);
  const externalVariableSections = buildNatureBreakdownSections("External", summary.natureBucketBreakdown.External, [
    "Data Cost",
    "Conduct",
    "Setup",
    "FTE Workforce",
  ]);
  const ptcSections = buildPtcBreakdownSections(summary.ptcBreakdown);
  const externalVariable = Math.max(0, (summary.splitTotals.External || 0) - (summary.byBucket["Hard External Costs"] || 0));

  breakdownRoot.innerHTML = `
    ${splitBreakdownCard("Fixed", summary.fixedOnly || 0, "internal", fixedSections)}
    ${splitBreakdownCard("External Variable", externalVariable, "external", externalVariableSections)}
    ${splitBreakdownCard("PTC", summary.splitTotals.PTC || 0, "ptc", ptcSections)}
  `;
}

function buildFixedBreakdownSections(summary) {
  return [
    buildBucketBreakdownSection(summary, "Setup"),
    buildBucketBreakdownSection(summary, "Hard External Costs"),
    buildBucketBreakdownSection(summary, "Conduct"),
  ].filter(Boolean);
}

function buildBucketBreakdownSection(summary, bucket) {
  const value = summary.byBucket[bucket] || 0;
  if (value <= 0) return null;

  const examples = summary.selected
    .filter((row) => row.bucket === bucket)
    .sort((a, b) => b.total - a.total)
    .slice(0, 2)
    .map((row) => row.name);

  if (bucket === "Conduct" && summary.fteCost > 0 && !examples.includes("Included FTE workforce")) {
    examples.push("Included FTE workforce");
  }

  return {
    bucket,
    value,
    examples,
    nature: "Fixed",
  };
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

function buildPtcBreakdownSections(breakdown) {
  return Object.entries(breakdown || {})
    .map(([bucket, entry]) => ({
      bucket,
      value: entry.value,
      examples: entry.rows.map((row) => ptcDisplayName(row.name)),
      nature: "PTC",
    }))
    .sort((a, b) => b.value - a.value);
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
                <span>${escapeHtml(displayBucketLabel(section.bucket))}</span>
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
  const rows = visibleComponentRows(sortForModelView(app.rows));
  renderComponentBucketFilters(rows);
  $("#selectedCount").textContent = `${rows.filter((row) => row.included).length} included / ${rows.length} shown`;
  $("#componentRows").innerHTML = rows
    .map((row) => {
      return `
        <tr${row.included ? "" : " class=\"component-row-muted\""}>
          <td class="include-cell">
            <input type="checkbox" data-include="${escapeHtml(row.name)}"${row.included ? " checked" : ""} />
          </td>
          <td>${bucketPill(row.bucket)}</td>
          <td>${escapeHtml(row.name)}</td>
          <td>${escapeHtml(row.basis)}</td>
          <td>${escapeHtml(row.quantity.label)}</td>
          <td>
            <input
              class="table-input component-rate-input"
              type="number"
              min="0"
              step="100"
              data-component-rate="${escapeHtml(row.name)}"
              value="${escapeHtml(row.unitRate)}"
              aria-label="${escapeHtml(row.name)} unit rate"
            />
          </td>
          <td class="number">${row.multiplier.toFixed(2)}x</td>
          <td class="money">${money(row.baseCost)}</td>
          <td>
            <input
              class="table-input component-margin-input"
              type="number"
              min="0"
              step="1"
              data-component-margin="${escapeHtml(row.name)}"
              value="${escapeHtml((row.marginPct * 100).toFixed(1))}"
              aria-label="${escapeHtml(row.name)} margin percent"
            />
          </td>
          <td class="money">${money(row.profit)}</td>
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
        app.state.componentIncludeOverrides[name] = event.currentTarget.checked;
      }
      refresh();
    });
  });

  $$("[data-component-rate]").forEach((control) => {
    control.addEventListener("change", (event) => {
      const name = event.currentTarget.dataset.componentRate;
      app.state.rates[name] = asNumber(event.currentTarget.value, 0);
      refresh(false);
    });
  });

  $$("[data-component-margin]").forEach((control) => {
    control.addEventListener("change", (event) => {
      const name = event.currentTarget.dataset.componentMargin;
      const rawValue = event.currentTarget.value.trim();
      if (rawValue === "") {
        delete app.state.componentMarginOverrides[name];
      } else {
        app.state.componentMarginOverrides[name] = asNumber(rawValue, 50) / 100;
      }
      refresh(false, { skipAssumptions: true, skipRates: true });
      syncRateMarginDisplays();
    });
  });
}

function renderComponentBucketFilters(rows) {
  const root = $("#componentBucketFilters");
  if (!root) return;
  const buckets = [
    { value: "All", label: "All" },
    { value: "Setup", label: "Setup" },
    { value: "Hard External Costs", label: "Fixed External" },
    { value: "Conduct", label: "Conduct" },
    { value: "Data Cost", label: "External Variable" },
  ];
  if (!buckets.some((bucket) => bucket.value === app.state.ui.componentBucketFocus)) {
    app.state.ui.componentBucketFocus = "All";
  }
  const focus = app.state.ui.componentBucketFocus || "All";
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
    bucket === "Pass Through Cost" ? "pill pass-through" : bucket === "Hard External Costs" || bucket === "Data Cost" ? "pill external" : "pill";
  return `<span class="${className}">${escapeHtml(displayBucketLabel(bucket))}</span>`;
}

function naturePill(nature) {
  const className = nature === "External" ? "pill external" : "pill";
  return `<span class="${className}">${escapeHtml(nature)}</span>`;
}

function ptcDisplayName(name) {
  return name.replace(/^Pass Through Cost - /, "");
}

function displayBucketLabel(bucket) {
  if (bucket === "Hard External Costs") return "Fixed External";
  if (bucket === "Pass Through Cost") return "PTC";
  if (bucket === "Data Cost") return "External Variable";
  return bucket;
}

function renderRates() {
  const entries = visibleRateEntries();
  $("#rateCount").textContent = `${entries.length} rates`;
  $("#rateRows").innerHTML = entries
    .map(([name, component]) => {
      const appliedMargin = componentMarginFor(name, component);
      const marginEligible = isMarginEligibleComponent(component);
      return `
        <tr>
          <td>${escapeHtml(name)}</td>
          <td>${bucketPill(component.bucket)}</td>
          <td>${escapeHtml(displayBasisLabel(name, component))}</td>
          <td><input type="number" min="0" step="100" data-rate="${escapeHtml(name)}" value="${escapeHtml(app.state.rates[name])}" /></td>
          <td class="number" data-rate-margin-display="${escapeHtml(name)}">${marginEligible ? `${(appliedMargin * 100).toFixed(1)}%` : `Excluded`}</td>
          <td>${escapeHtml(marginTypeForComponent(component))}</td>
          <td>${naturePill(component.nature)}</td>
        </tr>
      `;
    })
    .join("");

  $$("[data-rate]").forEach((control) => {
    onValueChange(control, (event) => {
      app.state.rates[event.currentTarget.dataset.rate] = asNumber(event.currentTarget.value, 0);
      refresh(false, { skipRates: true });
      syncRateMarginDisplays();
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
          <td class="money" data-fte-commercial-cost="${escapeHtml(row.id)}">${money(row.commercialCost)}</td>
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
  $("#fteTotalCost").textContent = money(summary.commercialTotal);
  $("#fteBaseCost").textContent = money(summary.totalCost);
  $("#fteTotalHours").textContent = summary.totalHours.toLocaleString("en-IN");
  $("#fteProfitTotal").textContent = money(summary.profitValue);
  $("#fteMarginNote").textContent = `Fixed profitability applied to FTE workforce: ${(summary.marginPct * 100).toFixed(1)}%`;

  summary.rows.forEach((row) => {
    const costCell = $(`[data-fte-cost="${CSS.escape(String(row.id))}"]`);
    if (costCell) costCell.textContent = money(row.cost);
    const commercialCostCell = $(`[data-fte-commercial-cost="${CSS.escape(String(row.id))}"]`);
    if (commercialCostCell) commercialCostCell.textContent = money(row.commercialCost);
  });

  const ranked = [...summary.rows].sort((a, b) => b.commercialCost - a.commercialCost).slice(0, 10);
  const maxCost = Math.max(...ranked.map((row) => row.commercialCost), 1);
  $("#fteBars").innerHTML = ranked.length
    ? ranked.map((row) => barRow(row.role, row.commercialCost, pct(row.commercialCost, maxCost))).join("")
    : `<p class="empty">No FTE rows.</p>`;
}

function renderAssumptions() {
  renderSimpleAssumption("#complexityRows", app.state.assumptions.complexity, "complexity");
  renderFollowAssumption();
  renderSimpleAssumption("#trainingRows", app.state.assumptions.training, "training");
  renderSimpleAssumption("#reviewRows", app.state.assumptions.review, "review");
  renderFormSizingAssumption();
  renderCommercialMarginAssumption();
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
            const lockedByDuplicate = row.duplicateConflicts?.length > 0;
            const duplicateNote = lockedByDuplicate
              ? `<small class="ptc-duplicate-note">Covered in Components: ${escapeHtml(row.duplicateConflicts.join(", "))}</small>`
              : "";
            return `
              <article class="ptc-option${row.included ? "" : " is-muted"}${lockedByDuplicate ? " is-locked" : ""}" data-ptc-row="${escapeHtml(row.name)}">
                <div>
                  <strong>${escapeHtml(ptcDisplayName(row.name))}</strong>
                  <span data-ptc-detail="${escapeHtml(row.name)}">${escapeHtml(row.basis)} · ${escapeHtml(row.quantity.label || row.unitType)}</span>
                  ${duplicateNote}
                </div>
                <label class="switch ptc-switch" title="${lockedByDuplicate ? `Locked: already covered in Components` : `Include ${escapeHtml(ptcDisplayName(row.name))}`}">
                  <input type="checkbox" data-ptc-include="${escapeHtml(row.name)}"${row.included ? " checked" : ""}${lockedByDuplicate ? " disabled" : ""} aria-label="Include ${escapeHtml(ptcDisplayName(row.name))}" />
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
    if (!row) return;
    rowElement.classList.toggle("is-muted", !row.included);
    rowElement.classList.toggle("is-locked", Boolean(row.duplicateConflicts?.length));
  });

  $$("[data-ptc-include]").forEach((control) => {
    const row = ptcRows.get(control.dataset.ptcInclude);
    if (!row) return;
    control.checked = Boolean(row.included);
    control.disabled = Boolean(row.duplicateConflicts?.length);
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

function renderFormSizingAssumption() {
  const rows = app.state.assumptions.formSizing || {};
  const labels = {
    baselinePagesPerForm: "Baseline Pages per Form",
    upliftPerAdditionalPage: "Uplift per Additional Page (%)",
    baselineFieldsPerPage: "Baseline Fields per Page",
    upliftPerAdditional10Fields: "Uplift per Additional 10 Fields (%)",
  };

  $("#formSizingRows").innerHTML = Object.entries(rows)
    .map(([key, value]) => {
      const step = /uplift/i.test(key) ? "1" : "1";
      return `
        <label class="assumption-row">
          <span>${escapeHtml(labels[key] || key)}</span>
          <input type="number" min="0" step="${step}" data-form-sizing="${escapeHtml(key)}" value="${escapeHtml(value)}" />
        </label>
      `;
    })
    .join("");

  $$("[data-form-sizing]").forEach((control) => {
    onValueChange(control, (event) => {
      const key = event.currentTarget.dataset.formSizing;
      app.state.assumptions.formSizing[key] = asNumber(event.currentTarget.value, 0);
      refresh(false, { skipAssumptions: true });
    });
  });
}

function renderCommercialMarginAssumption() {
  const rows = app.state.assumptions.commercialMargin || {};
  const labels = {
    fixed: "Profitability on Fixed (%)",
    variable: "Profitability on Variable (%)",
  };
  $("#commercialMarginRows").innerHTML = Object.entries(labels)
    .map(([key, label]) => {
      const value = asNumber(rows[key], 0);
      return `
        <label class="assumption-row">
          <span>${escapeHtml(label)}</span>
          <input type="number" min="0" step="1" data-commercial-margin="${escapeHtml(key)}" value="${escapeHtml((value * 100).toFixed(1))}" />
        </label>
      `;
    })
    .join("");

  $$("[data-commercial-margin]").forEach((control) => {
    onValueChange(control, (event) => {
      const key = event.currentTarget.dataset.commercialMargin;
      app.state.assumptions.commercialMargin[key] = asNumber(event.currentTarget.value, 0) / 100;
      refresh(false, { skipAssumptions: true, skipRates: true });
      syncRateMarginDisplays();
    });
  });
}

function syncRateMarginDisplays() {
  $$("[data-rate-margin-display]").forEach((cell) => {
    const componentName = cell.dataset.rateMarginDisplay;
    const component = app.data.components[componentName];
    if (!component) return;
    cell.textContent = isMarginEligibleComponent(component)
      ? `${(componentMarginFor(componentName, component) * 100).toFixed(1)}%`
      : "Excluded";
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
          <td>${escapeHtml(displayBasisLabel(name, component))}</td>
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

function defaultCalculationTab(role = currentRole()) {
  const candidates = ["components", "rates", "fte", "assumptions", "masters"];
  return candidates.find((tab) => canAccessTab(tab, role)) || "components";
}

function currentCalculationTab() {
  return $(".tab.active")?.dataset.tab || defaultCalculationTab();
}

function setActivePage(pageName) {
  $$(".page-tab").forEach((button) => button.classList.toggle("active", button.dataset.page === pageName));
  $$(".page-view").forEach((panel) => panel.classList.toggle("active", panel.id === `page-${pageName}`));
  const shell = $("#appShell");
  if (shell) {
    shell.classList.toggle("page-home", pageName === "home");
    shell.classList.toggle("page-calculation", pageName === "calculation");
  }
}

function activateCalculationTab(tabName, updateHash = true) {
  if (!$(`#tab-${tabName}`) || !canAccessTab(tabName)) {
    tabName = defaultCalculationTab();
  }
  $$(".tab").forEach((button) => button.classList.toggle("active", button.dataset.tab === tabName));
  $$(".tab-panel").forEach((panel) => panel.classList.remove("active"));
  const panel = $(`#tab-${tabName}`);
  if (panel) panel.classList.add("active");
  if (updateHash) history.replaceState(null, "", `#${tabName}`);
}

function activatePage(pageName, updateHash = true, targetTab = null) {
  if (pageName !== "calculation") pageName = "home";
  setActivePage(pageName);
  if (pageName === "calculation") {
    activateCalculationTab(targetTab || currentCalculationTab(), updateHash);
  } else if (updateHash) {
    history.replaceState(null, "", "#home");
  }
}

function syncRouteFromHash(updateHash = false) {
  const route = location.hash.replace("#", "") || "home";
  const calculationTabs = new Set(["components", "rates", "fte", "assumptions", "masters"]);
  if (calculationTabs.has(route)) {
    activatePage("calculation", updateHash, route);
    return;
  }
  if (route === "calculation") {
    activatePage("calculation", updateHash, defaultCalculationTab());
    return;
  }
  activatePage("home", updateHash);
}

function wireTabs() {
  $$(".page-tab").forEach((button) => {
    button.addEventListener("click", () => {
      activatePage(button.dataset.page, true, defaultCalculationTab());
    });
  });

  $$(".tab").forEach((tab) => {
    tab.addEventListener("click", () => {
      activatePage("calculation", true, tab.dataset.tab);
    });
  });

  window.addEventListener("hashchange", () => {
    syncRouteFromHash(false);
  });

  $$("[data-go-tab]").forEach((button) => {
    button.addEventListener("click", () => {
      activatePage("calculation", true, button.dataset.goTab);
    });
  });

  $$("[data-go-page]").forEach((button) => {
    button.addEventListener("click", () => {
      activatePage(button.dataset.goPage, true, defaultCalculationTab());
    });
  });

  $("#toggleComponents").addEventListener("click", () => {
    app.state.ui.componentsCollapsed = !app.state.ui.componentsCollapsed;
    syncComponentsCollapse();
    persist();
  });

  $("#editAssumptions").addEventListener("click", () => {
    activatePage("calculation", true, "assumptions");
    const panel = $("#tab-assumptions");
    if (panel) panel.scrollTo({ top: 0, behavior: "smooth" });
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
    syncRouteFromHash(false);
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
  const response = await fetch("model_data.json?v=20260520-7");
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
  syncRouteFromHash(false);
  if (isSignedIn()) {
    showApp();
  } else {
    showLogin();
  }
}

init().catch((error) => {
  document.body.innerHTML = `<main class="app-main"><section class="inputs-panel"><h1>Model failed to load</h1><p>${escapeHtml(error.message)}</p></section></main>`;
});
